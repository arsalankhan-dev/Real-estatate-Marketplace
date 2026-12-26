PRAGMA foreign_keys=OFF;
--> statement-breakpoint
CREATE TABLE `__new_local_content_entries` (
	`entry_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`family` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`body` text NOT NULL,
	`synthetic_data` integer DEFAULT 1 NOT NULL,
	`provenance` text DEFAULT 'synthetic' NOT NULL,
	`publication_state` text DEFAULT 'draft' NOT NULL,
	`visibility_state` text DEFAULT 'private' NOT NULL,
	`is_indexable` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "local_content_entries_public_id_check" CHECK(length(trim("public_id")) > 0),
	CONSTRAINT "local_content_entries_family_check" CHECK("family" IN ('project', 'developer', 'marketer', 'agent', 'agency', 'editorial', 'author', 'location', 'information')),
	CONSTRAINT "local_content_entries_slug_check" CHECK(length(trim("slug")) > 0 AND "slug" = lower("slug") AND instr("slug", ' ') = 0 AND instr("slug", '/') = 0 AND instr("slug", '\\') = 0 AND instr("slug", '?') = 0 AND instr("slug", '#') = 0 AND instr("slug", '%') = 0),
	CONSTRAINT "local_content_entries_title_check" CHECK(length(trim("title")) > 0),
	CONSTRAINT "local_content_entries_summary_check" CHECK(length(trim("summary")) > 0),
	CONSTRAINT "local_content_entries_body_check" CHECK(length(trim("body")) > 0),
	CONSTRAINT "local_content_entries_synthetic_check" CHECK("synthetic_data" IN (0, 1)),
	CONSTRAINT "local_content_entries_provenance_check" CHECK("provenance" IN ('synthetic', 'owner_supplied')),
	CONSTRAINT "local_content_entries_publication_check" CHECK("publication_state" IN ('draft', 'published', 'unpublished', 'archived')),
	CONSTRAINT "local_content_entries_visibility_check" CHECK("visibility_state" IN ('private', 'public')),
	CONSTRAINT "local_content_entries_indexable_check" CHECK(
        "is_indexable" IN (0, 1)
        AND (
          "is_indexable" = 0
          OR ("publication_state" = 'published' AND "visibility_state" = 'public')
        )
      )
);
--> statement-breakpoint
INSERT INTO `__new_local_content_entries` (
	`entry_pk`, `public_id`, `family`, `slug`, `title`, `summary`, `body`,
	`synthetic_data`, `provenance`, `publication_state`, `visibility_state`,
	`is_indexable`, `created_at`, `updated_at`
)
SELECT
	`entry_pk`, `public_id`, `family`, `slug`, `title`, `summary`, `body`,
	`synthetic_data`,
	CASE
		WHEN `synthetic_data` = 0 THEN 'owner_supplied'
		ELSE 'synthetic'
	END,
	`publication_state`, `visibility_state`,
	`is_indexable`, `created_at`, `updated_at`
FROM `local_content_entries`;
--> statement-breakpoint
DROP TABLE `local_content_entries`;
--> statement-breakpoint
ALTER TABLE `__new_local_content_entries` RENAME TO `local_content_entries`;
--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_entries_public_id_uq` ON `local_content_entries` (`public_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_entries_family_slug_uq` ON `local_content_entries` (`family`,`slug`);
--> statement-breakpoint
CREATE INDEX `local_content_entries_public_listing_idx` ON `local_content_entries` (`family`,`publication_state`,`visibility_state`,`slug`);
--> statement-breakpoint
CREATE TRIGGER `local_content_entries_sync_synthetic_insert`
AFTER INSERT ON `local_content_entries`
WHEN (
	(`new`.`provenance` = 'synthetic' AND `new`.`synthetic_data` <> 1)
	OR (`new`.`provenance` = 'owner_supplied' AND `new`.`synthetic_data` <> 0)
)
BEGIN
	UPDATE `local_content_entries`
	SET `synthetic_data` = CASE
		WHEN `new`.`provenance` = 'synthetic' THEN 1
		ELSE 0
	END
	WHERE `entry_pk` = `new`.`entry_pk`;
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_entries_sync_synthetic_update`
AFTER UPDATE OF `provenance`, `synthetic_data` ON `local_content_entries`
WHEN (
	(`new`.`provenance` = 'synthetic' AND `new`.`synthetic_data` <> 1)
	OR (`new`.`provenance` = 'owner_supplied' AND `new`.`synthetic_data` <> 0)
)
BEGIN
	UPDATE `local_content_entries`
	SET `synthetic_data` = CASE
		WHEN `new`.`provenance` = 'synthetic' THEN 1
		ELSE 0
	END
	WHERE `entry_pk` = `new`.`entry_pk`;
END;
--> statement-breakpoint
PRAGMA foreign_keys=ON;
