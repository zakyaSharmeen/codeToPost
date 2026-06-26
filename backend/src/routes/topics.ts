import { Hono } from "hono";
import { eq, and, inArray } from "drizzle-orm";
import { getDb } from "../db/index";
import { topics, concepts, quizAttempts, quizzes } from "../db/schema";
import { requireAuth } from "../middleware/auth";
import type { HonoEnv } from "../types";

export const topicsRoute = new Hono<HonoEnv>();

topicsRoute.use("/topics/*", requireAuth);

// GET /api/topics/selected — return user's current topic selection
topicsRoute.get("/topics/selected", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const selected = await db
    .select()
    .from(topics)
    .where(eq(topics.userId, user.id))
    .all();

  return c.json({ topics: selected });
});

// POST /api/topics/select — save 1 or 2 chosen concept IDs
topicsRoute.post("/topics/select", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const body = await c.req.json<{ conceptIds: string[] }>();

  if (!Array.isArray(body.conceptIds) || body.conceptIds.length === 0 || body.conceptIds.length > 2) {
    return c.json({ error: "Pick 1 or 2 topics." }, 400);
  }

  // Verify all concepts belong to this user
  const owned = await db
    .select()
    .from(concepts)
    .where(and(inArray(concepts.id, body.conceptIds), eq(concepts.userId, user.id)))
    .all();

  if (owned.length !== body.conceptIds.length) {
    return c.json({ error: "One or more concepts not found." }, 400);
  }

  // Replace previous selection and clear old quiz state so the new run starts fresh
  await db.delete(quizAttempts).where(eq(quizAttempts.userId, user.id)).run();
  await db.delete(quizzes).where(eq(quizzes.userId, user.id)).run();
  await db.delete(topics).where(eq(topics.userId, user.id)).run();

  const now = new Date();
  for (const concept of owned) {
    await db.insert(topics).values({
      id: crypto.randomUUID(),
      userId: user.id,
      conceptId: concept.id,
      title: concept.title,
      description: concept.description,
      createdAt: now,
    }).run();
  }

  const saved = await db.select().from(topics).where(eq(topics.userId, user.id)).all();
  return c.json({ topics: saved });
});
