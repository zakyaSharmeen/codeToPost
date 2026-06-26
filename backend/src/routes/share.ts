import { Hono } from "hono";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { getDb } from "../db/index";
import { posts, quizAttempts, linkedinOauthState } from "../db/schema";
import type { HonoEnv } from "../types";

export const shareRoute = new Hono<HonoEnv>();

const REDIRECT_URI = "http://localhost:5173/api/share/linkedin/callback";
const FRONTEND_SHARE = "http://localhost:5173/share";

// ── POST /api/share/:postId ───────────────────────────────────────────────────
// Marks a post as shared (called when Blog/Twitter platforms are confirmed).
shareRoute.post("/share/:postId", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { postId } = c.req.param();

  const post = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, user.id)))
    .get();

  if (!post) return c.json({ error: "Post not found" }, 404);
  if (post.shared) return c.json({ error: "Already shared" }, 400);

  const passed = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, user.id), eq(quizAttempts.passed, true)))
    .get();

  if (!passed) return c.json({ error: "Must pass the quiz before sharing" }, 403);

  const now = new Date();
  await db
    .update(posts)
    .set({ shared: true, sharedAt: now })
    .where(eq(posts.id, postId))
    .run();

  return c.json({ success: true, sharedAt: now.toISOString() });
});

// ── GET /api/share/linkedin/auth-url ─────────────────────────────────────────
// Returns the LinkedIn OAuth URL so the frontend can redirect the user.
shareRoute.get("/share/linkedin/auth-url", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const postId = c.req.query("postId");

  if (!postId) return c.json({ error: "postId required" }, 400);

  // Verify post belongs to user and quiz is passed
  const post = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.userId, user.id)))
    .get();

  if (!post) return c.json({ error: "Post not found" }, 404);

  const passed = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, user.id), eq(quizAttempts.passed, true)))
    .get();

  if (!passed) return c.json({ error: "Must pass the quiz before sharing" }, 403);

  const state = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await db.insert(linkedinOauthState).values({ state, userId: user.id, postId, expiresAt }).run();

  const params = new URLSearchParams({
    response_type: "code",
    client_id: c.env.LINKEDIN_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    scope: "openid profile w_member_social",
    state,
  });

  return c.json({ url: `https://www.linkedin.com/oauth/v2/authorization?${params}` });
});

// ── GET /api/share/linkedin/callback ─────────────────────────────────────────
// LinkedIn redirects here. Exchanges code for token, posts on LinkedIn, redirects to frontend.
shareRoute.get("/share/linkedin/callback", async (c) => {
  const db = getDb(c.env);
  const { code, state, error } = c.req.query();

  if (error || !code || !state) {
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=${encodeURIComponent(error ?? "missing_params")}`);
  }

  const storedState = await db
    .select()
    .from(linkedinOauthState)
    .where(eq(linkedinOauthState.state, state))
    .get();

  if (!storedState || new Date() > storedState.expiresAt) {
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=invalid_state`);
  }

  await db.delete(linkedinOauthState).where(eq(linkedinOauthState.state, state)).run();

  // Exchange code for access token
  const tokenRes = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id: c.env.LINKEDIN_CLIENT_ID,
      client_secret: c.env.LINKEDIN_CLIENT_SECRET,
    }),
  });

  if (!tokenRes.ok) {
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=token_exchange_failed`);
  }

  const { access_token } = await tokenRes.json() as { access_token: string };

  // Get LinkedIn person URN via OpenID Connect userinfo
  const userinfoRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${access_token}` },
  });

  if (!userinfoRes.ok) {
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=userinfo_failed`);
  }

  const { sub } = await userinfoRes.json() as { sub: string };

  // Get post content
  const post = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, storedState.postId), eq(posts.userId, storedState.userId)))
    .get();

  if (!post) {
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=post_not_found`);
  }

  // Post to LinkedIn
  const liRes = await fetch("https://api.linkedin.com/v2/ugcPosts", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${access_token}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
    },
    body: JSON.stringify({
      author: `urn:li:person:${sub}`,
      lifecycleState: "PUBLISHED",
      specificContent: {
        "com.linkedin.ugc.ShareContent": {
          shareCommentary: { text: post.linkedinContent },
          shareMediaCategory: "NONE",
        },
      },
      visibility: {
        "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
      },
    }),
  });

  if (!liRes.ok) {
    const errText = await liRes.text();
    console.error("[linkedin post]", errText);
    return c.redirect(`${FRONTEND_SHARE}?linkedin=error&reason=post_failed`);
  }

  // Mark post as shared if not already
  const now = new Date();
  if (!post.shared) {
    await db
      .update(posts)
      .set({ shared: true, sharedAt: now })
      .where(eq(posts.id, post.id))
      .run();
  }

  return c.redirect(`${FRONTEND_SHARE}?linkedin=success`);
});
