PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_admin_sessions` (
	`token_digest` text NOT NULL,
	`credential_fingerprint` text DEFAULT '0000000000000000000000000000000000000000000000000000000000000000' NOT NULL,
	`created_at` text NOT NULL,
	`expires_at` text NOT NULL,
	CONSTRAINT "admin_sessions_token_digest_check" CHECK(length("token_digest") = 64 AND "token_digest" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "admin_sessions_credential_fingerprint_check" CHECK(length("credential_fingerprint") = 64 AND "credential_fingerprint" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "admin_sessions_expiry_check" CHECK("expires_at" > "created_at")
);
--> statement-breakpoint
INSERT INTO `__new_admin_sessions`("token_digest", "credential_fingerprint", "created_at", "expires_at") SELECT "token_digest", '0000000000000000000000000000000000000000000000000000000000000000', "created_at", "expires_at" FROM `admin_sessions`;--> statement-breakpoint
DROP TABLE `admin_sessions`;--> statement-breakpoint
ALTER TABLE `__new_admin_sessions` RENAME TO `admin_sessions`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `admin_sessions_token_digest_uq` ON `admin_sessions` (`token_digest`);--> statement-breakpoint
CREATE INDEX `admin_sessions_expires_at_idx` ON `admin_sessions` (`expires_at`);