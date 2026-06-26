-- better-auth tables
CREATE TABLE IF NOT EXISTS `user` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `email` text NOT NULL UNIQUE,
  `emailVerified` integer NOT NULL DEFAULT 0,
  `image` text,
  `createdAt` integer NOT NULL,
  `updatedAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `session` (
  `id` text PRIMARY KEY NOT NULL,
  `expiresAt` integer NOT NULL,
  `token` text NOT NULL UNIQUE,
  `createdAt` integer NOT NULL,
  `updatedAt` integer NOT NULL,
  `ipAddress` text,
  `userAgent` text,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS `account` (
  `id` text PRIMARY KEY NOT NULL,
  `accountId` text NOT NULL,
  `providerId` text NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `accessToken` text,
  `refreshToken` text,
  `idToken` text,
  `accessTokenExpiresAt` integer,
  `refreshTokenExpiresAt` integer,
  `scope` text,
  `password` text,
  `createdAt` integer NOT NULL,
  `updatedAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `verification` (
  `id` text PRIMARY KEY NOT NULL,
  `identifier` text NOT NULL,
  `value` text NOT NULL,
  `expiresAt` integer NOT NULL,
  `createdAt` integer,
  `updatedAt` integer
);

-- Part B
CREATE TABLE IF NOT EXISTS `github_installations` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL UNIQUE REFERENCES `user`(`id`) ON DELETE CASCADE,
  `installationId` text NOT NULL,
  `createdAt` integer NOT NULL,
  `updatedAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `repos` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `installationId` text NOT NULL,
  `repoName` text NOT NULL,
  `repoFullName` text NOT NULL,
  `repoOwner` text NOT NULL,
  `selected` integer NOT NULL DEFAULT 0,
  `createdAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `github_oauth_state` (
  `state` text PRIMARY KEY NOT NULL,
  `expiresAt` integer NOT NULL
);

-- Part C
CREATE TABLE IF NOT EXISTS `jobs` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `type` text NOT NULL,
  `status` text NOT NULL DEFAULT 'pending',
  `error` text,
  `createdAt` integer NOT NULL,
  `updatedAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `concepts` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `jobId` text NOT NULL REFERENCES `jobs`(`id`) ON DELETE CASCADE,
  `title` text NOT NULL,
  `description` text NOT NULL,
  `createdAt` integer NOT NULL
);

-- Part D
CREATE TABLE IF NOT EXISTS `topics` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `conceptId` text NOT NULL REFERENCES `concepts`(`id`) ON DELETE CASCADE,
  `title` text NOT NULL,
  `description` text NOT NULL,
  `createdAt` integer NOT NULL
);

-- Part E
CREATE TABLE IF NOT EXISTS `quizzes` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `jobId` text NOT NULL REFERENCES `jobs`(`id`) ON DELETE CASCADE,
  `questions` text NOT NULL,
  `createdAt` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `quiz_attempts` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `quizId` text NOT NULL REFERENCES `quizzes`(`id`) ON DELETE CASCADE,
  `answers` text NOT NULL,
  `score` integer NOT NULL,
  `passed` integer NOT NULL DEFAULT 0,
  `failedAt` integer,
  `createdAt` integer NOT NULL
);

-- Part G
CREATE TABLE IF NOT EXISTS `posts` (
  `id` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `jobId` text NOT NULL REFERENCES `jobs`(`id`) ON DELETE CASCADE,
  `blogTitle` text NOT NULL,
  `blogSlug` text NOT NULL,
  `blogContent` text NOT NULL,
  `linkedinContent` text NOT NULL,
  `twitterContent` text NOT NULL,
  `shared` integer NOT NULL DEFAULT 0,
  `sharedAt` integer,
  `createdAt` integer NOT NULL
);
