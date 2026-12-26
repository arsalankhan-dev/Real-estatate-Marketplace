CREATE TABLE `admin_login_rate_limits` (
	`bucket_hash` text PRIMARY KEY NOT NULL,
	`window_started_at` text NOT NULL,
	`attempt_count` integer NOT NULL,
	CONSTRAINT "admin_login_rate_limits_bucket_hash_check" CHECK(length("bucket_hash") = 64 AND "bucket_hash" NOT GLOB '*[^0-9a-f]*'),
	CONSTRAINT "admin_login_rate_limits_attempt_count_check" CHECK("attempt_count" > 0),
	CONSTRAINT "admin_login_rate_limits_utc_timestamp_check" CHECK(
        strftime('%Y-%m-%dT%H:%M:%fZ', "window_started_at") IS NOT NULL
        AND strftime('%Y-%m-%dT%H:%M:%fZ', "window_started_at") = "window_started_at"
      )
);
--> statement-breakpoint
CREATE INDEX `admin_login_rate_limits_window_idx` ON `admin_login_rate_limits` (`window_started_at`);
