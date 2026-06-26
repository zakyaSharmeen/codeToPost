import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { getDb } from "../db/index";
import { jobs, concepts, githubInstallations, repos } from "../db/schema";
import type { HonoEnv } from "../types";
import type { ConceptsJobMessage } from "../queue/handler";

export const conceptsRoute = new Hono<HonoEnv>();

// POST /api/concepts/start — create a job and enqueue it
conceptsRoute.post("/concepts/start", requireAuth, async (c) => {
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

  const now = new Date();
  const jobId = crypto.randomUUID();

  await db.insert(jobs).values({
    id: jobId,
    userId: user.id,
    type: "concepts",
    status: "pending",
    createdAt: now,
    updatedAt: now,
  }).run();

  const message: ConceptsJobMessage = {
    jobId,
    userId: user.id,
    installationId: installation.installationId,
    repos: selectedRepos.map((r) => ({
      owner: r.repoOwner,
      name: r.repoName,
      fullName: r.repoFullName,
    })),
  };

  await c.env.AI_QUEUE.send(message);

  return c.json({ jobId });
});

// GET /api/concepts/status/:jobId — poll job status
conceptsRoute.get("/concepts/status/:jobId", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { jobId } = c.req.param();

  const job = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.userId, user.id)))
    .get();

  if (!job) return c.json({ error: "Job not found" }, 404);

  if (job.status !== "done") {
    return c.json({ status: job.status, error: job.error ?? null, concepts: null });
  }

  const userConcepts = await db
    .select()
    .from(concepts)
    .where(and(eq(concepts.jobId, jobId), eq(concepts.userId, user.id)))
    .all();

  return c.json({ status: "done", error: null, concepts: userConcepts });
});

// GET /api/concepts/latest — resume polling after a page refresh
conceptsRoute.get("/concepts/latest", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const [latestJob] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.userId, user.id), eq(jobs.type, "concepts")))
    .orderBy(desc(jobs.createdAt))
    .limit(1)
    .all();

  if (!latestJob) return c.json({ job: null, concepts: null });

  if (latestJob.status !== "done") {
    return c.json({ job: latestJob, concepts: null });
  }

  const userConcepts = await db
    .select()
    .from(concepts)
    .where(and(eq(concepts.jobId, latestJob.id), eq(concepts.userId, user.id)))
    .all();

  return c.json({ job: latestJob, concepts: userConcepts });
});
