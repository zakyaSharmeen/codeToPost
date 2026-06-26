import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { getDb } from "../db/index";
import { jobs, posts, quizAttempts, topics } from "../db/schema";
import { requireAuth } from "../middleware/auth";
import type { HonoEnv } from "../types";
import type { PostsJobMessage } from "../queue/handler";

export const postsRoute = new Hono<HonoEnv>();
postsRoute.use("/posts/*", requireAuth);

// POST /api/posts/generate — create job (only allowed after passing quiz)
postsRoute.post("/posts/generate", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const passed = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, user.id), eq(quizAttempts.passed, true)))
    .limit(1)
    .get();

  if (!passed) {
    return c.json({ error: "You must pass the quiz before generating posts." }, 403);
  }

  const userTopics = await db
    .select()
    .from(topics)
    .where(eq(topics.userId, user.id))
    .all();

  if (userTopics.length === 0) {
    return c.json({ error: "No topics selected." }, 400);
  }

  const jobId = crypto.randomUUID();
  const now = new Date();

  await db.insert(jobs).values({
    id: jobId,
    userId: user.id,
    type: "posts",
    status: "pending",
    createdAt: now,
    updatedAt: now,
  }).run();

  const message: PostsJobMessage = {
    type: "posts",
    jobId,
    userId: user.id,
    topics: userTopics.map((t) => ({ title: t.title, description: t.description })),
  };

  await c.env.AI_QUEUE.send(message);
  return c.json({ jobId });
});

// GET /api/posts/status/:jobId — poll job status
postsRoute.get("/posts/status/:jobId", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { jobId } = c.req.param();

  const job = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.userId, user.id)))
    .get();

  if (!job) return c.json({ error: "Job not found." }, 404);
  return c.json({ status: job.status, error: job.error ?? null });
});

// GET /api/posts/latest — get the most recent post for this user
postsRoute.get("/posts/latest", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const post = await db
    .select()
    .from(posts)
    .where(eq(posts.userId, user.id))
    .orderBy(desc(posts.createdAt))
    .limit(1)
    .get();

  if (!post) {
    const pendingJob = await db
      .select()
      .from(jobs)
      .where(and(eq(jobs.userId, user.id), eq(jobs.type, "posts")))
      .orderBy(desc(jobs.createdAt))
      .limit(1)
      .get();
    return c.json({ post: null, job: pendingJob ?? null });
  }

  return c.json({ post, job: null });
});

// PATCH /api/posts/:id — user edits a post field
postsRoute.patch("/posts/:id", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { id } = c.req.param();
  const body = await c.req.json<Partial<{
    blogTitle: string;
    blogSlug: string;
    blogContent: string;
    linkedinContent: string;
    twitterContent: string;
  }>>();

  const existing = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, id), eq(posts.userId, user.id)))
    .get();

  if (!existing) return c.json({ error: "Post not found." }, 404);

  const allowed = ["blogTitle", "blogSlug", "blogContent", "linkedinContent", "twitterContent"] as const;
  const update: Record<string, string> = {};
  for (const key of allowed) {
    if (body[key] !== undefined) update[key] = body[key] as string;
  }

  if (Object.keys(update).length === 0) {
    return c.json({ error: "Nothing to update." }, 400);
  }

  await db.update(posts).set(update).where(eq(posts.id, id)).run();
  const updated = await db.select().from(posts).where(eq(posts.id, id)).get();
  return c.json({ post: updated });
});
