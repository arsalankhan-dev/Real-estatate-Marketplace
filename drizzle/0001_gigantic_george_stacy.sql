CREATE TABLE `admin_sessions` (
	`token_digest` text NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	CONSTRAINT "admin_sessions_token_digest_check" CHECK(length("token_digest") = 64 AND "token_digest" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "admin_sessions_expiry_check" CHECK("expires_at" > "created_at")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `admin_sessions_token_digest_uq` ON `admin_sessions` (`token_digest`);--> statement-breakpoint
CREATE INDEX `admin_sessions_expires_at_idx` ON `admin_sessions` (`expires_at`);