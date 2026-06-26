-- GitHub App installation per user (one per user)
CREATE TABLE IF NOT EXISTS "github_installations" (
  "id"             TEXT    NOT NULL PRIMARY KEY,
  "userId"         TEXT    NOT NULL UNIQUE REFERENCES "user"("id") ON DELETE CASCADE,
  "installationId" TEXT    NOT NULL,
  "createdAt"      INTEGER NOT NULL,
  "updatedAt"      INTEGER NOT NULL
);

-- Repos available from the installation; user picks which ones to use
CREATE TABLE IF NOT EXISTS "repos" (
  "id"           TEXT    NOT NULL PRIMARY KEY,
  "userId"       TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "installationId" TEXT  NOT NULL,
  "repoName"     TEXT    NOT NULL,
  "repoFullName" TEXT    NOT NULL,
  "repoOwner"    TEXT    NOT NULL,
  "selected"     INTEGER NOT NULL DEFAULT 0,
  "createdAt"    INTEGER NOT NULL,
  UNIQUE("userId", "repoFullName")
);

-- Short-lived CSRF state tokens for the GitHub OAuth redirect
CREATE TABLE IF NOT EXISTS "github_oauth_state" (
  "state"     TEXT    NOT NULL PRIMARY KEY,
  "expiresAt" INTEGER NOT NULL
);
