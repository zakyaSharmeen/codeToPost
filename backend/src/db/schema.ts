import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

// better-auth tables
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: integer("accessTokenExpiresAt", { mode: "timestamp" }),
  refreshTokenExpiresAt: integer("refreshTokenExpiresAt", { mode: "timestamp" }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" }),
  updatedAt: integer("updatedAt", { mode: "timestamp" }),
});

// ── Part B ──────────────────────────────────────────────────────────────────

export const githubInstallations = sqliteTable("github_installations", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
  installationId: text("installationId").notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

export const repos = sqliteTable("repos", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  installationId: text("installationId").notNull(),
  repoName: text("repoName").notNull(),
  repoFullName: text("repoFullName").notNull(),
  repoOwner: text("repoOwner").notNull(),
  selected: integer("selected", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});

export const githubOauthState = sqliteTable("github_oauth_state", {
  state: text("state").primaryKey(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
});

// ── Part C ──────────────────────────────────────────────────────────────────

export const jobs = sqliteTable("jobs", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // "concepts" | "quiz" | "posts"
  status: text("status").notNull().default("pending"), // "pending" | "running" | "done" | "failed"
  error: text("error"),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp" }).notNull(),
});

export const concepts = sqliteTable("concepts", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  jobId: text("jobId").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});

// ── Part D ──────────────────────────────────────────────────────────────────

export const topics = sqliteTable("topics", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  conceptId: text("conceptId").notNull().references(() => concepts.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});

// ── Part E ──────────────────────────────────────────────────────────────────

export const quizzes = sqliteTable("quizzes", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  jobId: text("jobId").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  questions: text("questions").notNull(), // JSON: QuestionFull[]
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});

export const quizAttempts = sqliteTable("quiz_attempts", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  quizId: text("quizId").notNull().references(() => quizzes.id, { onDelete: "cascade" }),
  answers: text("answers").notNull(), // JSON: GradedAnswer[]
  score: integer("score").notNull(),
  passed: integer("passed", { mode: "boolean" }).notNull().default(false),
  failedAt: integer("failedAt", { mode: "timestamp" }),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});

// ── Part H ──────────────────────────────────────────────────────────────────

export const linkedinOauthState = sqliteTable("linkedin_oauth_state", {
  state: text("state").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  postId: text("postId").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp" }).notNull(),
});

// ── Part G ──────────────────────────────────────────────────────────────────

export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  userId: text("userId").notNull().references(() => user.id, { onDelete: "cascade" }),
  jobId: text("jobId").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  blogTitle: text("blogTitle").notNull(),
  blogSlug: text("blogSlug").notNull(),
  blogContent: text("blogContent").notNull(),
  linkedinContent: text("linkedinContent").notNull(),
  twitterContent: text("twitterContent").notNull(),
  shared: integer("shared", { mode: "boolean" }).notNull().default(false),
  sharedAt: integer("sharedAt", { mode: "timestamp" }),
  createdAt: integer("createdAt", { mode: "timestamp" }).notNull(),
});
