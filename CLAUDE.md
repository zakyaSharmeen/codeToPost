# CLAUDE.md — Project 3: Code-to-Post App

## What This App Does

A developer connects their GitHub, the app reads their recent commits, finds the key ideas (concepts), quizzes them to confirm they actually understand the code, and only after they pass the quiz (80%+) does it write blog/LinkedIn/Twitter posts for them to share.

**The one rule that must never break:** No posts until the user passes the quiz (80%+). Everything else is secondary to this.

---

## Project Folder Structure

```
project3/
├── frontend/                        # Vite + React app
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/              # Shared UI components (shadcn UI lives here)
│   │   │   └── ui/                  # shadcn generated components
│   │   ├── hooks/                   # Custom React hooks (TanStack Query hooks)
│   │   ├── lib/
│   │   │   ├── axios.ts             # Axios instance with base URL
│   │   │   └── utils.ts
│   │   ├── pages/                   # One file per route/page
│   │   │   ├── LoginPage.tsx
│   │   │   ├── DashboardPage.tsx
│   │   │   ├── GitHubConnectPage.tsx
│   │   │   ├── TopicsPage.tsx
│   │   │   ├── QuizPage.tsx
│   │   │   ├── PostsPage.tsx
│   │   │   └── HistoryPage.tsx
│   │   ├── router.tsx               # TanStack Router config
│   │   ├── main.tsx
│   │   └── App.tsx
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   └── package.json
│
├── backend/                         # Cloudflare Worker + Hono
│   ├── src/
│   │   ├── routes/                  # Hono route handlers
│   │   │   ├── auth.ts              # better-auth routes
│   │   │   ├── github.ts            # GitHub connect + repo fetch
│   │   │   ├── concepts.ts          # Part C — find concepts
│   │   │   ├── topics.ts            # Part D — topic selection
│   │   │   ├── quiz.ts              # Part E — quiz + grading
│   │   │   ├── links.ts             # Part F — learning links
│   │   │   ├── posts.ts             # Part G — write posts
│   │   │   ├── share.ts             # Part H — share posts
│   │   │   └── history.ts           # Part I — history
│   │   ├── db/
│   │   │   ├── schema.ts            # Drizzle schema (all tables)
│   │   │   └── index.ts             # Drizzle D1 client
│   │   ├── queue/
│   │   │   └── handler.ts           # Cloudflare Queue consumer (slow AI jobs)
│   │   ├── ai/
│   │   │   └── client.ts            # AI SDK setup via Cloudflare AI Gateway
│   │   ├── lib/
│   │   │   └── github.ts            # GitHub API fetch helpers
│   │   ├── middleware/
│   │   │   └── auth.ts              # Auth guard middleware
│   │   └── index.ts                 # Worker entry point, Hono app setup
│   ├── drizzle/                     # Drizzle migration files
│   ├── wrangler.toml                # Cloudflare Worker config (D1, Queue bindings)
│   ├── tsconfig.json
│   └── package.json
│
├── .env                             # Secret keys (never commit)
├── .gitignore
└── CLAUDE.md
```

---

## Tech Stack

### Backend (Cloudflare)

| Tool                  | Purpose                                              |
| --------------------- | ---------------------------------------------------- |
| Cloudflare Worker     | Server — all backend code runs here                  |
| Hono                  | Route definitions                                    |
| D1                    | SQLite database (users, quizzes, posts, etc.)        |
| Drizzle               | ORM to talk to D1                                    |
| better-auth           | Auth — handles login/signup tables automatically     |
| AI SDK                | Structured AI responses (fixed shape, not free text) |
| Cloudflare Queue      | Async background jobs for slow AI steps              |
| Cloudflare AI Gateway | AI connection layer                                  |

### Frontend

| Tool            | Purpose                                  |
| --------------- | ---------------------------------------- |
| Vite            | Build tool                               |
| TanStack Router | Page routing                             |
| TanStack Query  | Data fetching + polling for slow AI jobs |
| axios           | HTTP calls to the server (frontend only) |
| AI SDK          | AI-powered UI components                 |
| shadcn UI       | Ready-made UI components                 |

### Tool Rules

- **Frontend uses `axios`. Worker uses built-in `fetch`.** Never use axios inside the Worker.
- **Let better-auth create its own user tables.** Do not invent a custom user table.
- **Always use a fixed shape (schema) for AI responses** — never parse free text. Every AI call (concepts, quiz, grading, posts) must return a structured object.

---

## The User's Path (Steps 1–11)

```
Step 1:  Sign up / log in
Step 2:  Connect GitHub and pick repos
Step 3:  Click one button to start
Step 4:  App shows topic ideas
Step 5:  User picks 1 or 2 topics
Step 6:  App shows a quiz
Step 7:  User answers the quiz
Step 8:  App grades the quiz
         - Under 80%  → show learning links → wait period → NEW quiz (back to Step 6)
         - 80% or more → go to Step 9
Step 9:  App writes the posts (blog, LinkedIn, Twitter)
Step 10: User reads and edits the posts
Step 11: User clicks one button to share everywhere
```

The user always knows which step they are on. Never let them skip ahead.

---

## Build Order (Parts A–I)

Build one part at a time. Get it working and tested before moving to the next.

### Part A — Login

- better-auth only. Email + password.
- Sign up, log in, log out.
- Each user sees **only their own data** — always filter DB queries by the logged-in user.
- **Test:** Make 2 users. Confirm neither can see the other's data.

### Part B — Connect GitHub (read-only)

- Use a **GitHub App** (not a token the user pastes in).
- Access must be **read-only** — the app can never write to anyone's repo.
- After connecting, user picks which repos to share (not all of them).
- Fetch recent commits using `fetch` from the Worker when the user clicks the button. No webhooks.
- **Never save raw source code** in the database. Read it, use it, discard it. Save only results (concepts, quizzes, posts).
- **Test:** Connect a test GitHub account, pick 1 repo, confirm read-only.

### Part C — Read Code, Find Concepts (first slow AI step)

- Look at recent commits (last day or last few commits).
- Extract **3 to 5 concepts** — short, clear ideas (e.g. "Saving user data in a database").
- Skip noise: renamed files, spacing fixes, version bumps.
- Use the AI SDK with a **fixed shape** for the concept list.
- **This is where you build the slow-AI pattern** — reuse it in Parts E and G.
- **Test:** Point at a repo with real changes. Confirm concepts are meaningful.

### Part D — Suggest Topics, User Picks

- Turn concepts into topic ideas for posts.
- Show them. User picks **1 or 2**.
- Save the choice.
- **Test:** Confirm the user's pick is saved correctly.

### Part E — Quiz (the heart of the app — go slow here)

- Generate a quiz for the chosen topics.
- **5 questions**, two types:
  - **Multiple choice** — user picks one answer. Graded right/wrong.
  - **Short answer** — user types a sentence or two. AI grades it and explains why right or wrong.
- Grade gives a **score in percent**.
- **Pass rule:** 80%+ = pass. Under 80% = fail.
- On fail: show learning links (Part F) + start a wait period. Give a **brand new quiz** after the wait — never reuse questions.
- **Wait logic:**
  - Save the exact timestamp of each failed attempt.
  - The server checks `now - fail_time > wait_duration`. Never let the browser control this.
  - The page may show a countdown for UX, but the server always decides whether the wait is truly over.
  - Store the wait duration in **one place** in the code so it's easy to change.
- **Test:** Fail on purpose. Confirm wait starts and blocks retry. Try to cheat (refresh, new tab, clock change) — none should bypass it. After wait, confirm questions are different.

### Part F — Learning Links

- When a user fails, show a few real links (articles, videos) about the topics they got wrong.
- Links must be **real** — use a web-search tool (AI SDK Tools / MCP) to find them. Never let the AI invent links from memory.
- Verify links match the right topic before showing them.
- **Test:** Fail a quiz on one topic. Confirm links are about that topic and actually open.

### Part G — Write Posts

- Only runs after the user passes (80%+).
- App writes three posts:
  - **Blog post** — title, slug (URL-form of the title, e.g. `my-first-post`), and full text.
  - **LinkedIn post** — shorter than the blog.
  - **Twitter post** — very short.
- Show all three. User can **read and edit** before sharing.
- Uses the same slow-AI pattern from Part C.
- **Test:** Pass a quiz. Confirm all three posts appear and are editable.

### Part H — Share Posts (build this last)

- One button to share.
- Posts go to their blog, LinkedIn, and Twitter.
- Show "Are you sure?" before sharing. Sharing cannot be undone.
- The AI **never posts on its own** — only when the user clicks and confirms.
- LinkedIn and Twitter each have their own approval/setup process — attempt yourself, ask for help if stuck.
- **Test:** Click share. Confirm the confirmation check appears and the post lands correctly.

### Part I — Keep History

- User can look back at:
  - Which topics they picked.
  - Every quiz attempt: questions, answers, score (save ALL attempts, not just the one they passed).
  - Posts written.
  - Posts shared and when.
- **Test:** Run the full flow once. Confirm history page shows everything.

---

## The Slow AI Pattern (learn once, reuse everywhere)

Cloudflare Workers time out on long requests. Every AI step (concepts, quiz, grading, posts) is slow. Use this pattern for all of them:

1. User clicks the button.
2. Server saves a "job to do" and immediately replies with a job ID.
3. A **Cloudflare Queue** picks up the job and does the AI work in the background.
4. Frontend uses **TanStack Query** to poll "is it done yet?" every few seconds.
5. While waiting, show a loading message to the user.

Build this pattern solid in Part C. Copy it for Parts E and G.

---

## What to Store in D1 (Never Store Raw Code)

| Table        | Fields                                                                 |
| ------------ | ---------------------------------------------------------------------- |
| User         | id, email, password — better-auth handles this                         |
| Repo         | which repos the user picked                                            |
| Concept      | ideas found in the code                                                |
| Topic        | topics the user picked                                                 |
| Quiz         | questions, for which topic, for which user                             |
| Quiz Attempt | user's answers, score, date/time, pass/fail, **exact fail timestamp**  |
| Post         | blog/LinkedIn/Twitter text, whether edited, whether shared, share date |

---

## Security Rules (Check With Mentor Before Going Live)

- **Secret keys** (AI key, GitHub key) go in Cloudflare Worker secrets via `wrangler`. Never type them in code. Never commit them to GitHub.
- **GitHub access is read-only.** Get it working read-only and show the mentor before connecting for real.

---

## The Non-Negotiable Rules

1. **No posts until the user passes the quiz (80%).** Never break this.
2. **On fail: wait period + brand new quiz.** Never reuse the same questions.
3. **Wait is checked server-side** by comparing timestamps. The browser never controls it.
4. **Never save the user's raw code.**
5. **A user only ever sees their own data.**
6. **GitHub access is read-only.**
7. **The AI never posts on its own.** Only when the user confirms.
8. **Build one part, test it, then start the next.**
