import { Hono } from "hono";
import { cors } from "hono/cors";
import { authRoute } from "./routes/auth";
import { githubRoute } from "./routes/github";
import { conceptsRoute } from "./routes/concepts";
import { topicsRoute } from "./routes/topics";
import { quizRoute } from "./routes/quiz";
import { linksRoute } from "./routes/links";
import { postsRoute } from "./routes/posts";
import { shareRoute } from "./routes/share";
import { historyRoute } from "./routes/history";
import { handleQueue } from "./queue/handler";
import type { HonoEnv } from "./types";

const app = new Hono<HonoEnv>();

app.use(
  "*",
  cors({
    origin: ["http://localhost:5173", "https://project3-frontend.pages.dev"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.route("/api", authRoute);
app.route("/api", githubRoute);
app.route("/api", conceptsRoute);
app.route("/api", topicsRoute);
app.route("/api", quizRoute);
app.route("/api", linksRoute);
app.route("/api", postsRoute);
app.route("/api", shareRoute);
app.route("/api", historyRoute);

app.get("/health", (c) => c.json({ status: "ok" }));

app.get("/debug/ai", async (c) => {
  const key = c.env.OPENROUTER_API_KEY;
  const res = await fetch("https://openrouter.ai/api/v1/models", {
    headers: { Authorization: `Bearer ${key}` },
  });
  const data = await res.json() as { data: Array<{ id: string; pricing: { prompt: string } }> };
  const freeModels = data.data
    .filter((m) => m.id.includes(":free") || m.pricing?.prompt === "0")
    .map((m) => m.id);
  return c.json({ freeModels });
});

export default {
  fetch: app.fetch.bind(app),
  queue: handleQueue,
};
