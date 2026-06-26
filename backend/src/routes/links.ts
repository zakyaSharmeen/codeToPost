import { Hono } from "hono";
import { eq, desc } from "drizzle-orm";
import { getDb } from "../db/index";
import { quizAttempts, topics } from "../db/schema";
import { requireAuth } from "../middleware/auth";
import type { HonoEnv } from "../types";

export const linksRoute = new Hono<HonoEnv>();
linksRoute.use("/links/*", requireAuth);

type TavilyResult = {
  title: string;
  url: string;
  content: string;
};

async function searchTavily(apiKey: string, query: string): Promise<TavilyResult[]> {
  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      search_depth: "basic",
      max_results: 3,
      include_answer: false,
    }),
  });
  if (!res.ok) return [];
  const data = await res.json() as { results: TavilyResult[] };
  return data.results ?? [];
}

// GET /api/links/for-fail — real learning links for the user's latest failed attempt
linksRoute.get("/links/for-fail", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const latestAttempt = await db
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(1)
    .get();

  if (!latestAttempt || latestAttempt.passed) {
    return c.json({ links: [] });
  }

  const userTopics = await db
    .select()
    .from(topics)
    .where(eq(topics.userId, user.id))
    .all();

  if (userTopics.length === 0) return c.json({ links: [] });

  const links: Array<{
    topicTitle: string;
    title: string;
    url: string;
    description: string;
  }> = [];

  for (const topic of userTopics) {
    const results = await searchTavily(
      c.env.TAVILY_API_KEY,
      `${topic.title} tutorial for developers`
    );
    for (const r of results.slice(0, 2)) {
      if (r.url) {
        links.push({
          topicTitle: topic.title,
          title: r.title,
          url: r.url,
          description: r.content.slice(0, 150).trim(),
        });
      }
    }
  }

  return c.json({ links });
});
