import { Hono } from "hono";
import { eq, and, desc } from "drizzle-orm";
import { getDb } from "../db/index";
import { jobs, quizzes, quizAttempts, topics } from "../db/schema";
import { requireAuth } from "../middleware/auth";
import type { HonoEnv } from "../types";
import type { QuizJobMessage } from "../queue/handler";

// ── One place to change the wait duration ─────────────────────────────────────
const WAIT_DURATION_MS = 5 * 60 * 1000; // 5 min for dev; set to 24 * 60 * 60 * 1000 for prod

export const quizRoute = new Hono<HonoEnv>();
quizRoute.use("/quiz/*", requireAuth);

// POST /api/quiz/generate
quizRoute.post("/quiz/generate", async (c) => {
  try {
    const user = c.get("user");
    const db = getDb(c.env);

    const userTopics = await db.select().from(topics).where(eq(topics.userId, user.id)).all();
    if (userTopics.length === 0) {
      return c.json({ error: "No topics selected. Go back and pick topics." }, 400);
    }

    const jobId = crypto.randomUUID();
    const now = new Date();

    await db.insert(jobs).values({
      id: jobId,
      userId: user.id,
      type: "quiz",
      status: "pending",
      createdAt: now,
      updatedAt: now,
    }).run();

    const message: QuizJobMessage = {
      type: "quiz",
      jobId,
      userId: user.id,
      topics: userTopics.map((t) => ({ title: t.title, description: t.description })),
    };

    await c.env.AI_QUEUE.send(message);
    return c.json({ jobId });
  } catch (err) {
    console.error("quiz/generate error:", err);
    return c.json({ error: String(err) }, 500);
  }
});

// GET /api/quiz/status/:jobId
quizRoute.get("/quiz/status/:jobId", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const { jobId } = c.req.param();

  const job = await db.select().from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.userId, user.id)))
    .get();

  if (!job) return c.json({ error: "Job not found." }, 404);
  return c.json({ status: job.status, error: job.error ?? null });
});

// GET /api/quiz/current — latest quiz with answers stripped
quizRoute.get("/quiz/current", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const quiz = await db.select().from(quizzes)
    .where(eq(quizzes.userId, user.id))
    .orderBy(desc(quizzes.createdAt))
    .limit(1)
    .get();

  if (!quiz) return c.json({ quiz: null });

  const full = JSON.parse(quiz.questions) as QuestionFull[];
  const safe = full.map(({ id, type, question, options }) => ({ id, type, question, options }));
  return c.json({ quiz: { id: quiz.id, questions: safe, createdAt: quiz.createdAt } });
});

// GET /api/quiz/attempt/latest
quizRoute.get("/quiz/attempt/latest", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const attempt = await db.select().from(quizAttempts)
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(1)
    .get();

  if (!attempt) return c.json({ attempt: null });

  return c.json({
    attempt: { ...attempt, answers: JSON.parse(attempt.answers) },
  });
});

// GET /api/quiz/can-retry — server decides if wait is over
quizRoute.get("/quiz/can-retry", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);

  const latest = await db.select().from(quizAttempts)
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(1)
    .get();

  if (!latest || latest.passed || !latest.failedAt) {
    return c.json({ canRetry: true, retryAt: null, remainingMs: 0 });
  }

  const retryAt = new Date(latest.failedAt).getTime() + WAIT_DURATION_MS;
  const remainingMs = Math.max(0, retryAt - Date.now());

  return c.json({
    canRetry: remainingMs === 0,
    retryAt: new Date(retryAt).toISOString(),
    remainingMs,
  });
});

// POST /api/quiz/submit
quizRoute.post("/quiz/submit", async (c) => {
  const user = c.get("user");
  const db = getDb(c.env);
  const body = await c.req.json<{
    quizId: string;
    answers: Array<{ questionId: string; answer: string | number }>;
  }>();

  // Block submission if still in wait period
  const latestAttempt = await db.select().from(quizAttempts)
    .where(eq(quizAttempts.userId, user.id))
    .orderBy(desc(quizAttempts.createdAt))
    .limit(1)
    .get();

  if (latestAttempt && !latestAttempt.passed && latestAttempt.failedAt) {
    const retryAt = new Date(latestAttempt.failedAt).getTime() + WAIT_DURATION_MS;
    if (Date.now() < retryAt) {
      return c.json({ error: "Wait period not over yet." }, 403);
    }
  }

  const quiz = await db.select().from(quizzes)
    .where(and(eq(quizzes.id, body.quizId), eq(quizzes.userId, user.id)))
    .get();

  if (!quiz) return c.json({ error: "Quiz not found." }, 404);

  const questions = JSON.parse(quiz.questions) as QuestionFull[];
  const graded: GradedAnswer[] = [];
  let correct = 0;

  for (const q of questions) {
    const ua = body.answers.find((a) => a.questionId === q.id);
    const userAnswer = ua?.answer ?? "";

    if (q.type === "multiple_choice") {
      const isCorrect = Number(userAnswer) === q.correctIndex;
      if (isCorrect) correct++;
      graded.push({
        questionId: q.id,
        type: "multiple_choice",
        answer: userAnswer,
        correct: isCorrect,
        feedback: isCorrect
          ? "Correct!"
          : `The correct answer was: ${q.options![q.correctIndex!]}. ${q.explanation ?? ""}`,
      });
    } else {
      const result = await gradeShortAnswer(
        c.env.OPENROUTER_API_KEY,
        q.question,
        q.sampleAnswer!,
        String(userAnswer)
      );
      if (result.correct) correct++;
      graded.push({ questionId: q.id, type: "short_answer", answer: userAnswer, ...result });
    }
  }

  const score = Math.round((correct / questions.length) * 100);
  const passed = score >= 80;
  const now = new Date();

  await db.insert(quizAttempts).values({
    id: crypto.randomUUID(),
    userId: user.id,
    quizId: quiz.id,
    answers: JSON.stringify(graded),
    score,
    passed,
    failedAt: passed ? null : now,
    createdAt: now,
  }).run();

  return c.json({ score, passed, answers: graded });
});

// ── Types ─────────────────────────────────────────────────────────────────────

type QuestionFull = {
  id: string;
  type: "multiple_choice" | "short_answer";
  question: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  sampleAnswer?: string;
};

type GradedAnswer = {
  questionId: string;
  type: string;
  answer: string | number;
  correct: boolean;
  feedback: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

async function gradeShortAnswer(apiKey: string, question: string, sampleAnswer: string, userAnswer: string) {
  if (!userAnswer.trim()) return { correct: false, feedback: "No answer provided." };

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://codetopost.app",
        "X-Title": "Code to Post",
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b:free",
        messages: [{
          role: "user",
          content: `Grade this short-answer question. Be lenient — partial understanding counts.

Question: ${question}
Sample correct answer: ${sampleAnswer}
Student's answer: ${userAnswer}

Return JSON only: {"correct": true or false, "feedback": "one sentence"}`,
        }],
      }),
    });

    if (!res.ok) return { correct: true, feedback: "Grading unavailable — you've been given credit." };

    const data = await res.json() as { choices: { message: { content: string } }[] };
    const parsed = JSON.parse(data.choices[0].message.content) as { correct: boolean; feedback: string };
    return parsed;
  } catch {
    return { correct: true, feedback: "Grading unavailable — you've been given credit." };
  }
}
