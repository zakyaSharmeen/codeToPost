import { eq } from "drizzle-orm";
import { getDb } from "../db/index";
import { jobs, concepts, quizzes, posts } from "../db/schema";
import {
  getInstallationToken,
  getRecentCommits,
  getCommitDetail,
} from "../lib/github";
import type { Env } from "../types";

// ── Message types ─────────────────────────────────────────────────────────────

export type ConceptsJobMessage = {
  jobId: string;
  userId: string;
  installationId: string;
  repos: Array<{ owner: string; name: string; fullName: string }>;
};

export type QuizJobMessage = {
  type: "quiz";
  jobId: string;
  userId: string;
  topics: Array<{ title: string; description: string }>;
};

export type PostsJobMessage = {
  type: "posts";
  jobId: string;
  userId: string;
  topics: Array<{ title: string; description: string }>;
};

// ── Shared OpenRouter helper ──────────────────────────────────────────────────

const NOISE_RE = /^(merge|bump|chore|fix typo|formatting|whitespace|update readme|update changelog|version)/i;

function extractJson(raw: string): string {
  // Only match explicit ```json fences — avoids grabbing ```bash or other language blocks
  const jsonBlock = raw.match(/```json\s*([\s\S]*?)```/);
  if (jsonBlock) return jsonBlock[1].trim();
  const first = raw.indexOf("{");
  const last = raw.lastIndexOf("}");
  if (first !== -1 && last !== -1) return raw.slice(first, last + 1);
  return raw.trim();
}

async function openRouter(apiKey: string, prompt: string, retries = 2): Promise<string> {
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
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (res.status === 429 && retries > 0) {
    const retryAfter = Number(res.headers.get("Retry-After") ?? 15);
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
    return openRouter(apiKey, prompt, retries - 1);
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OpenRouter ${res.status}: ${text}`);
  }

  const data = await res.json() as { choices: { message: { content: string } }[] };
  return data.choices[0].message.content;
}

// ── Concepts job ──────────────────────────────────────────────────────────────

async function processConceptsJob(msg: ConceptsJobMessage, env: Env) {
  const db = getDb(env);
  const now = new Date();

  await db.update(jobs)
    .set({ status: "running", updatedAt: now })
    .where(eq(jobs.id, msg.jobId))
    .run();

  try {
    const token = await getInstallationToken(
      env.GITHUB_APP_ID,
      env.GITHUB_APP_PRIVATE_KEY,
      msg.installationId
    );

    const summaries: string[] = [];

    for (const repo of msg.repos) {
      const commits = await getRecentCommits(token, repo.owner, repo.name, 10);
      const meaningful = commits
        .filter((c) => !NOISE_RE.test(c.commit.message))
        .slice(0, 5);

      for (const commit of meaningful) {
        const detail = await getCommitDetail(token, repo.owner, repo.name, commit.sha);
        const files = (detail.files ?? [])
          .filter((f) => !/\.(lock|json|yaml|yml|md|txt|png|svg|ico)$/i.test(f.filename))
          .slice(0, 8)
          .map((f) => `  ${f.status}: ${f.filename}`)
          .join("\n");

        summaries.push(
          `Repo: ${repo.fullName}\nCommit: ${commit.commit.message.split("\n")[0]}\nDate: ${commit.commit.author.date}\nFiles changed:\n${files || "  (no relevant files)"}`
        );
      }
    }

    if (summaries.length === 0) {
      await db.update(jobs)
        .set({ status: "failed", error: "No meaningful commits found in the selected repos.", updatedAt: new Date() })
        .where(eq(jobs.id, msg.jobId))
        .run();
      return;
    }

    const raw = await openRouter(env.OPENROUTER_API_KEY, `You are reading a developer's recent Git commits and finding concepts worth writing about.

Here are the commits:

${summaries.join("\n\n---\n\n")}

Extract 3 to 5 concepts from these commits. Each concept must be:
- A clear, plain-English idea a developer would want to share (e.g. "Storing user sessions in a database")
- Something a reader could learn from
- NOT about trivial things: typos, formatting, dependency bumps, README edits

Return only concepts about real code changes.

Respond with JSON only in this exact format:
{"concepts": [{"title": "short title", "description": "one sentence explanation"}, ...]}`);

    const parsed = JSON.parse(extractJson(raw)) as { concepts: Array<{ title: string; description: string }> };
    const doneAt = new Date();

    for (const c of parsed.concepts.slice(0, 5)) {
      await db.insert(concepts).values({
        id: crypto.randomUUID(),
        userId: msg.userId,
        jobId: msg.jobId,
        title: c.title,
        description: c.description,
        createdAt: doneAt,
      }).run();
    }

    await db.update(jobs)
      .set({ status: "done", updatedAt: doneAt })
      .where(eq(jobs.id, msg.jobId))
      .run();
  } catch (err) {
    await db.update(jobs)
      .set({ status: "failed", error: String(err), updatedAt: new Date() })
      .where(eq(jobs.id, msg.jobId))
      .run();
  }
}

// ── Quiz job ──────────────────────────────────────────────────────────────────

async function processQuizJob(msg: QuizJobMessage, env: Env) {
  const db = getDb(env);
  const now = new Date();

  await db.update(jobs)
    .set({ status: "running", updatedAt: now })
    .where(eq(jobs.id, msg.jobId))
    .run();

  try {
    const topicList = msg.topics.map((t) => `- ${t.title}: ${t.description}`).join("\n");

    const raw = await openRouter(env.OPENROUTER_API_KEY, `You are creating a quiz for a developer who recently worked on these concepts:
${topicList}

Generate exactly 5 questions to test their understanding.
Use this mix: 3 multiple-choice questions, then 2 short-answer questions.

Rules:
- Multiple-choice: 4 options (index 0-3), one correct answer
- Short-answer: question requires 1-2 sentences, include a sample answer for grading

Return JSON only in this exact format:
{"questions":[
  {"id":"q1","type":"multiple_choice","question":"...","options":["A","B","C","D"],"correctIndex":2,"explanation":"Why this answer is correct"},
  {"id":"q2","type":"multiple_choice","question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"Why this answer is correct"},
  {"id":"q3","type":"multiple_choice","question":"...","options":["A","B","C","D"],"correctIndex":1,"explanation":"Why this answer is correct"},
  {"id":"q4","type":"short_answer","question":"...","sampleAnswer":"A good answer would mention..."},
  {"id":"q5","type":"short_answer","question":"...","sampleAnswer":"A good answer would mention..."}
]}`);

    const parsed = JSON.parse(extractJson(raw)) as { questions: unknown[] };

    const doneAt = new Date();
    await db.insert(quizzes).values({
      id: crypto.randomUUID(),
      userId: msg.userId,
      jobId: msg.jobId,
      questions: JSON.stringify(parsed.questions),
      createdAt: doneAt,
    }).run();

    await db.update(jobs)
      .set({ status: "done", updatedAt: doneAt })
      .where(eq(jobs.id, msg.jobId))
      .run();
  } catch (err) {
    await db.update(jobs)
      .set({ status: "failed", error: String(err), updatedAt: new Date() })
      .where(eq(jobs.id, msg.jobId))
      .run();
  }
}

// ── Posts job ─────────────────────────────────────────────────────────────────

async function processPostsJob(msg: PostsJobMessage, env: Env) {
  const db = getDb(env);
  const now = new Date();

  await db.update(jobs)
    .set({ status: "running", updatedAt: now })
    .where(eq(jobs.id, msg.jobId))
    .run();

  try {
    const topicList = msg.topics.map((t) => `- ${t.title}: ${t.description}`).join("\n");

    const raw = await openRouter(env.OPENROUTER_API_KEY, `You are a technical writing assistant for a software developer.

The developer recently worked on and passed a quiz about these topics:
${topicList}

Write 3 pieces of shareable content:

1. A blog post: compelling title, URL-friendly slug (lowercase, hyphens, no special chars), and full content (400-600 words with clear sections).
2. A LinkedIn post: professional tone, 150-200 words, highlight key learnings.
3. A Twitter/X post: punchy, under 280 characters, 2-3 relevant hashtags.

IMPORTANT RULES:
- The blog content must be plain prose only. Do NOT use backticks, code fences, or markdown code blocks anywhere inside the content string.
- Your entire response must be valid JSON with no extra text before or after it.

Return JSON only in this exact format:
{"blog":{"title":"...","slug":"...","content":"..."},"linkedin":"...","twitter":"..."}`);

    const parsed = JSON.parse(extractJson(raw)) as {
      blog: { title: string; slug: string; content: string };
      linkedin: string;
      twitter: string;
    };

    const doneAt = new Date();
    await db.insert(posts).values({
      id: crypto.randomUUID(),
      userId: msg.userId,
      jobId: msg.jobId,
      blogTitle: parsed.blog.title,
      blogSlug: parsed.blog.slug,
      blogContent: parsed.blog.content,
      linkedinContent: parsed.linkedin,
      twitterContent: parsed.twitter,
      createdAt: doneAt,
    }).run();

    await db.update(jobs)
      .set({ status: "done", updatedAt: doneAt })
      .where(eq(jobs.id, msg.jobId))
      .run();
  } catch (err) {
    await db.update(jobs)
      .set({ status: "failed", error: String(err), updatedAt: new Date() })
      .where(eq(jobs.id, msg.jobId))
      .run();
  }
}

// ── Queue entry point ─────────────────────────────────────────────────────────

export async function handleQueue(
  batch: MessageBatch<ConceptsJobMessage | QuizJobMessage | PostsJobMessage>,
  env: Env
): Promise<void> {
  for (const msg of batch.messages) {
    const body = msg.body as { type?: string };
    if (body.type === "posts") {
      await processPostsJob(msg.body as PostsJobMessage, env);
    } else if (body.type === "quiz") {
      await processQuizJob(msg.body as QuizJobMessage, env);
    } else {
      await processConceptsJob(msg.body as ConceptsJobMessage, env);
    }
    msg.ack();
  }
}
