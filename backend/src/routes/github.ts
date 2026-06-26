import { Hono } from "hono";
import { eq, and, lt } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { getDb } from "../db/index";
import { githubInstallations, repos, githubOauthState } from "../db/schema";
import {
  createGitHubJWT,
  getAppSlug,
  getInstallationToken,
  listInstallationRepos,
  getRecentCommits,
} from "../lib/github";
import type { HonoEnv } from "../types";

export const githubRoute = new Hono<HonoEnv>();

// ── GET /api/github/debug-jwt (DEV ONLY — remove before deploy) ──────────────
githubRoute.get("/github/debug-jwt", async (c) => {
  try {
    const appId = c.env.GITHUB_APP_ID;
    const key = c.env.GITHUB_APP_PRIVATE_KEY;
    if (!appId) return c.json({ step: "env", error: "GITHUB_APP_ID not set" }, 500);
    if (!key) return c.json({ step: "env", error: "GITHUB_APP_PRIVATE_KEY not set" }, 500);

    let jwt: string;
    try {
      jwt = await createGitHubJWT(appId, key);
    } catch (e) {
      return c.json({ step: "jwt", error: String(e) }, 500);
    }

    const res = await fetch("https://api.github.com/app", {
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "CodeToPost/1.0",
      },
    });
    const body = await res.json();
    return c.json({ step: "done", githubStatus: res.status, body });
  } catch (e) {
    return c.json({ step: "unknown", error: String(e) }, 500);
  }
});

// ── GET /api/github/status ────────────────────────────────────────────────────
// Returns whether the user has connected GitHub and which repos are selected.
githubRoute.get("/github/status", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const installation = await db
    .select()
    .from(githubInstallations)
    .where(eq(githubInstallations.userId, user.id))
    .get();

  if (!installation) return c.json({ connected: false, repos: [], installationId: null });

  const userRepos = await db
    .select()
    .from(repos)
    .where(eq(repos.userId, user.id))
    .all();

  return c.json({ connected: true, repos: userRepos, installationId: installation.installationId });
});

// ── GET /api/github/connect-url ───────────────────────────────────────────────
// Generates a GitHub App installation URL with a CSRF state token.
githubRoute.get("/github/connect-url", requireAuth, async (c) => {
  try {
    const db = getDb(c.env);

    await db
      .delete(githubOauthState)
      .where(lt(githubOauthState.expiresAt, new Date()))
      .run()
      .catch(() => {});

    const state = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await db.insert(githubOauthState).values({ state, expiresAt }).run();

    const slug = await getAppSlug(c.env.GITHUB_APP_ID, c.env.GITHUB_APP_PRIVATE_KEY);
    const url = `https://github.com/apps/${slug}/installations/new?state=${state}`;

    return c.json({ url });
  } catch (err) {
    console.error("[connect-url error]", err);
    return c.json({ error: String(err) }, 500);
  }
});

// ── GET /api/github/callback ──────────────────────────────────────────────────
// GitHub redirects here after the user installs the App.
// Must be set as the "Setup URL" in the GitHub App settings.
githubRoute.get("/github/callback", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { installation_id, state } = c.req.query();

  const frontendBase = "http://localhost:5173/github";

  if (!installation_id || !state) {
    return c.redirect(`${frontendBase}?error=missing_params`);
  }

  // Verify state
  const storedState = await db
    .select()
    .from(githubOauthState)
    .where(eq(githubOauthState.state, state))
    .get();

  if (!storedState || new Date() > storedState.expiresAt) {
    return c.redirect(`${frontendBase}?error=invalid_state`);
  }

  // Consume the state
  await db.delete(githubOauthState).where(eq(githubOauthState.state, state)).run();

  const now = new Date();

  // Upsert the installation record
  const existing = await db
    .select()
    .from(githubInstallations)
    .where(eq(githubInstallations.userId, user.id))
    .get();

  if (existing) {
    await db
      .update(githubInstallations)
      .set({ installationId: installation_id, updatedAt: now })
      .where(eq(githubInstallations.userId, user.id))
      .run();
  } else {
    await db
      .insert(githubInstallations)
      .values({
        id: crypto.randomUUID(),
        userId: user.id,
        installationId: installation_id,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  // Sync repos from GitHub into the DB
  try {
    const token = await getInstallationToken(
      c.env.GITHUB_APP_ID,
      c.env.GITHUB_APP_PRIVATE_KEY,
      installation_id
    );
    const ghRepos = await listInstallationRepos(token);

    for (const r of ghRepos) {
      await db
        .insert(repos)
        .values({
          id: crypto.randomUUID(),
          userId: user.id,
          installationId: installation_id,
          repoName: r.name,
          repoFullName: r.full_name,
          repoOwner: r.owner.login,
          selected: false,
          createdAt: now,
        })
        .onConflictDoUpdate({
          target: [repos.userId, repos.repoFullName],
          set: { installationId: installation_id },
        })
        .run();
    }
  } catch (e) {
    console.error("Failed to sync repos:", e);
  }

  return c.redirect(`${frontendBase}?connected=true`);
});

// ── GET /api/github/repos ─────────────────────────────────────────────────────
// Returns repos from DB (synced at install time).
githubRoute.get("/github/repos", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const userRepos = await db
    .select()
    .from(repos)
    .where(eq(repos.userId, user.id))
    .all();
  return c.json(userRepos);
});

// ── POST /api/github/repos/select ─────────────────────────────────────────────
// User picks which repos to use. Body: { repoIds: string[] }
githubRoute.post("/github/repos/select", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { repoIds } = await c.req.json<{ repoIds: string[] }>();

  // Deselect all first, then select the chosen ones
  await db
    .update(repos)
    .set({ selected: false })
    .where(eq(repos.userId, user.id))
    .run();

  for (const id of repoIds) {
    await db
      .update(repos)
      .set({ selected: true })
      .where(and(eq(repos.id, id), eq(repos.userId, user.id)))
      .run();
  }

  const updated = await db
    .select()
    .from(repos)
    .where(eq(repos.userId, user.id))
    .all();

  return c.json(updated);
});

// ── POST /api/github/sync-repos ──────────────────────────────────────────────
// Re-fetches repos from GitHub and upserts them into the DB.
githubRoute.post("/github/sync-repos", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const installation = await db
    .select()
    .from(githubInstallations)
    .where(eq(githubInstallations.userId, user.id))
    .get();

  if (!installation) return c.json({ error: "GitHub not connected" }, 400);

  const token = await getInstallationToken(
    c.env.GITHUB_APP_ID,
    c.env.GITHUB_APP_PRIVATE_KEY,
    installation.installationId
  );
  const ghRepos = await listInstallationRepos(token);
  const now = new Date();

  // Delete existing repos for this user and re-insert fresh
  await db.delete(repos).where(eq(repos.userId, user.id)).run();

  for (const r of ghRepos) {
    await db.insert(repos).values({
      id: crypto.randomUUID(),
      userId: user.id,
      installationId: installation.installationId,
      repoName: r.name,
      repoFullName: r.full_name,
      repoOwner: r.owner.login,
      selected: false,
      createdAt: now,
    }).run();
  }

  const updated = await db.select().from(repos).where(eq(repos.userId, user.id)).all();
  return c.json({ synced: updated.length, repos: updated });
});

// ── POST /api/github/commits ──────────────────────────────────────────────────
// Fetches recent commits for the user's selected repos. Never stored.
githubRoute.post("/github/commits", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const installation = await db
    .select()
    .from(githubInstallations)
    .where(eq(githubInstallations.userId, user.id))
    .get();

  if (!installation) return c.json({ error: "GitHub not connected" }, 400);

  const selectedRepos = await db
    .select()
    .from(repos)
    .where(and(eq(repos.userId, user.id), eq(repos.selected, true)))
    .all();

  if (selectedRepos.length === 0) return c.json({ error: "No repos selected" }, 400);

  const token = await getInstallationToken(
    c.env.GITHUB_APP_ID,
    c.env.GITHUB_APP_PRIVATE_KEY,
    installation.installationId
  );

  const results = await Promise.all(
    selectedRepos.map(async (repo) => ({
      repo: repo.repoFullName,
      commits: await getRecentCommits(token, repo.repoOwner, repo.repoName, 10),
    }))
  );

  // Never store commits — return them directly for the AI to use
  return c.json(results);
});
