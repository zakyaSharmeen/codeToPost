-- Background job tracker (reused for quiz and posts in later parts)
CREATE TABLE IF NOT EXISTS "jobs" (
  "id"        TEXT    NOT NULL PRIMARY KEY,
  "userId"    TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "type"      TEXT    NOT NULL,
  "status"    TEXT    NOT NULL DEFAULT 'pending',
  "error"     TEXT,
  "createdAt" INTEGER NOT NULL,
  "updatedAt" INTEGER NOT NULL
);

-- Concepts extracted from commits (Part C)
CREATE TABLE IF NOT EXISTS "concepts" (
  "id"          TEXT    NOT NULL PRIMARY KEY,
  "userId"      TEXT    NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "jobId"       TEXT    NOT NULL REFERENCES "jobs"("id") ON DELETE CASCADE,
  "title"       TEXT    NOT NULL,
  "description" TEXT    NOT NULL,
  "createdAt"   INTEGER NOT NULL
);
