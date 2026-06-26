import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import { getDb } from "../db/index";
import { quizAttempts, posts, topics } from "../db/schema";
import { requireAuth } from "../middleware/auth";
import type { HonoEnv } from "../types";

export const historyRoute = new Hono<HonoEnv>();

// GET /api/history — all attempts, posts, and current topics for the logged-in user
historyRoute.get("/history", requireAuth, async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const [attempts, allPosts, allTopics] = await Promise.all([
    db.select().from(quizAttempts)
      .where(eq(quizAttempts.userId, user.id))
      .orderBy(desc(quizAttempts.createdAt))
      .all(),
    db.select().from(posts)
      .where(eq(posts.userId, user.id))
      .orderBy(desc(posts.createdAt))
      .all(),
    db.select().from(topics)
      .where(eq(topics.userId, user.id))
      .orderBy(desc(topics.createdAt))
      .all(),
  ]);

  return c.json({
    quizAttempts: attempts.map((a) => ({
      ...a,
      answers: JSON.parse(a.answers),
    })),
    posts: allPosts,
    topics: allTopics,
  });
});
