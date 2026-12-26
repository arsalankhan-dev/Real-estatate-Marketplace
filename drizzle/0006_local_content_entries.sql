CREATE TABLE `local_content_entries` (
	`entry_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`family` text NOT NULL,
	`slug` text NOT NULL,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`body` text NOT NULL,
	`synthetic_data` integer DEFAULT 1 NOT NULL,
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
	CONSTRAINT "local_content_entries_synthetic_check" CHECK("synthetic_data" = 1),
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
CREATE UNIQUE INDEX `local_content_entries_public_id_uq` ON `local_content_entries` (`public_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_entries_family_slug_uq` ON `local_content_entries` (`family`,`slug`);--> statement-breakpoint
CREATE INDEX `local_content_entries_public_listing_idx` ON `local_content_entries` (`family`,`publication_state`,`visibility_state`,`slug`);--> statement-breakpoint
CREATE TABLE `local_content_entry_relations` (
	`relation_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`source_entry_pk` integer NOT NULL,
	`target_entry_pk` integer NOT NULL,
	`relation_type` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`source_entry_pk`) REFERENCES `local_content_entries`(`entry_pk`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`target_entry_pk`) REFERENCES `local_content_entries`(`entry_pk`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "local_content_entry_relations_not_self_check" CHECK("source_entry_pk" <> "target_entry_pk"),
	CONSTRAINT "local_content_entry_relations_type_check" CHECK("relation_type" IN ('related', 'parent', 'located_in', 'authored_by', 'associated_with')),
	CONSTRAINT "local_content_entry_relations_sort_check" CHECK("sort_order" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_entry_relations_edge_uq` ON `local_content_entry_relations` (`source_entry_pk`,`target_entry_pk`,`relation_type`);--> statement-breakpoint
CREATE INDEX `local_content_entry_relations_source_order_idx` ON `local_content_entry_relations` (`source_entry_pk`,`sort_order`,`relation_pk`);--> statement-breakpoint
CREATE INDEX `local_content_entry_relations_target_idx` ON `local_content_entry_relations` (`target_entry_pk`,`source_entry_pk`);