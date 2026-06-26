CREATE TABLE IF NOT EXISTS `linkedin_oauth_state` (
  `state` text PRIMARY KEY NOT NULL,
  `userId` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
  `postId` text NOT NULL,
  `expiresAt` integer NOT NULL
);
