-- A2: additive owner-supplied local-content media entity.
-- Server boundary: upload processing must decode/re-encode the bytes for one of
-- image/jpeg, image/png, or image/webp, verify the 5 MiB limit, dimensions,
-- and SHA-256 from the decoded/re-encoded result. Caller-supplied metadata,
-- including MIME, dimensions, size and checksum, is not byte verification.
-- Rollback: only after dependent application code is removed, drop in this safe
-- order: (1) visibility-clear trigger
-- `local_content_entries_owner_media_visibility_clear`; (2) owner eligibility
-- triggers `local_content_media_owner_insert_public_gate` and
-- `local_content_media_owner_update_public_gate`; (3) owner media guards
-- `local_content_media_owner_insert_guard` and
-- `local_content_media_owner_update_guard`; (4) provenance guard
-- `local_content_entries_owner_media_provenance_guard`; (5) table indexes
-- (automatically removed with the table); (6) DROP TABLE
-- `local_content_media`. This migration does not recover removed or overwritten
-- storage objects and does not prove that local external storage is restored.
-- This migration does not rebuild or alter local_content_entries, property media,
-- relation constraints, provenance columns, indexes, or existing row values.
-- Drizzle tracks this migration once in __drizzle_migrations; do not re-run it
-- by hand after the journal runner has applied 0008.

PRAGMA foreign_keys=ON;
--> statement-breakpoint
CREATE TABLE `local_content_media` (
	`media_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`owner_entry_pk` integer NOT NULL,
	`storage_object_ref` text NOT NULL,
	`upload_state` text DEFAULT 'pending' NOT NULL,
	`mime_type` text,
	`width_px` integer,
	`height_px` integer,
	`byte_size` integer,
	`content_sha256` text,
	`rights_confirmation_state` text DEFAULT 'pending' NOT NULL,
	`rights_confirmed_at` text,
	`access_state` text DEFAULT 'private' NOT NULL,
	`public_preview_eligible` integer DEFAULT 0 NOT NULL,
	`lifecycle_state` text DEFAULT 'active' NOT NULL,
	`cleanup_state` text DEFAULT 'not_required' NOT NULL,
	`removed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`owner_entry_pk`) REFERENCES `local_content_entries`(`entry_pk`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "local_content_media_public_id_check" CHECK(length(trim("public_id")) > 0),
	CONSTRAINT "local_content_media_storage_ref_check" CHECK(length(trim("storage_object_ref")) > 0),
	CONSTRAINT "local_content_media_upload_state_check" CHECK("upload_state" IN ('pending', 'available', 'failed', 'removed')),
	CONSTRAINT "local_content_media_mime_check" CHECK("mime_type" IS NULL OR "mime_type" IN ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "local_content_media_byte_size_check" CHECK("byte_size" IS NULL OR ("byte_size" > 0 AND "byte_size" <= 5242880)),
	CONSTRAINT "local_content_media_width_check" CHECK("width_px" IS NULL OR "width_px" > 0),
	CONSTRAINT "local_content_media_height_check" CHECK("height_px" IS NULL OR "height_px" > 0),
	CONSTRAINT "local_content_media_dimensions_pair_check" CHECK(("width_px" IS NULL) = ("height_px" IS NULL)),
	CONSTRAINT "local_content_media_checksum_check" CHECK("content_sha256" IS NULL OR (length("content_sha256") = 64 AND "content_sha256" NOT GLOB '*[^0-9a-f]*')),
	CONSTRAINT "local_content_media_rights_state_check" CHECK("rights_confirmation_state" IN ('pending', 'confirmed')),
	CONSTRAINT "local_content_media_rights_timestamp_pair_check" CHECK(("rights_confirmation_state" = 'confirmed') = ("rights_confirmed_at" IS NOT NULL)),
	CONSTRAINT "local_content_media_rights_timestamp_check" CHECK("rights_confirmed_at" IS NULL OR (strftime('%Y-%m-%dT%H:%M:%fZ', "rights_confirmed_at") IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%fZ', "rights_confirmed_at") = "rights_confirmed_at")),
	CONSTRAINT "local_content_media_access_check" CHECK("access_state" IN ('private', 'public_eligible')),
	CONSTRAINT "local_content_media_preview_check" CHECK("public_preview_eligible" IN (0, 1)),
	CONSTRAINT "local_content_media_lifecycle_check" CHECK("lifecycle_state" IN ('active', 'removed')),
	CONSTRAINT "local_content_media_cleanup_state_check" CHECK("cleanup_state" IN ('not_required', 'pending', 'in_progress', 'complete', 'failed')),
	CONSTRAINT "local_content_media_removed_pair_check" CHECK(("lifecycle_state" = 'removed') = ("removed_at" IS NOT NULL)),
	CONSTRAINT "local_content_media_removed_timestamp_check" CHECK("removed_at" IS NULL OR (strftime('%Y-%m-%dT%H:%M:%fZ', "removed_at") IS NOT NULL AND strftime('%Y-%m-%dT%H:%M:%fZ', "removed_at") = "removed_at")),
	CONSTRAINT "local_content_media_cleanup_lifecycle_check" CHECK(("lifecycle_state" = 'active' AND "cleanup_state" IN ('not_required', 'complete', 'failed')) OR ("lifecycle_state" = 'removed' AND "cleanup_state" IN ('pending', 'in_progress', 'complete', 'failed'))),
	CONSTRAINT "local_content_media_public_preview_gate_check" CHECK("public_preview_eligible" = 0 OR ("lifecycle_state" = 'active' AND "upload_state" = 'available' AND "rights_confirmation_state" = 'confirmed' AND "rights_confirmed_at" IS NOT NULL AND "access_state" = 'public_eligible' AND "mime_type" IS NOT NULL AND "width_px" IS NOT NULL AND "height_px" IS NOT NULL AND "byte_size" IS NOT NULL AND "content_sha256" IS NOT NULL AND "cleanup_state" IN ('not_required', 'complete'))),
	CONSTRAINT "local_content_media_available_metadata_gate_check" CHECK("upload_state" <> 'available' OR ("lifecycle_state" = 'active' AND "rights_confirmation_state" = 'confirmed' AND "rights_confirmed_at" IS NOT NULL AND "mime_type" IS NOT NULL AND "width_px" IS NOT NULL AND "height_px" IS NOT NULL AND "byte_size" IS NOT NULL AND "content_sha256" IS NOT NULL AND "cleanup_state" IN ('not_required', 'complete'))),
	CONSTRAINT "local_content_media_public_access_gate_check" CHECK("access_state" <> 'public_eligible' OR ("lifecycle_state" = 'active' AND "upload_state" = 'available' AND "rights_confirmation_state" = 'confirmed' AND "rights_confirmed_at" IS NOT NULL AND "mime_type" IS NOT NULL AND "width_px" IS NOT NULL AND "height_px" IS NOT NULL AND "byte_size" IS NOT NULL AND "content_sha256" IS NOT NULL AND "cleanup_state" IN ('not_required', 'complete'))),
	CONSTRAINT "local_content_media_upload_removed_pair_check" CHECK(("upload_state" = 'removed') = ("lifecycle_state" = 'removed')),
	CONSTRAINT "local_content_media_removed_preview_clear_check" CHECK("lifecycle_state" <> 'removed' OR ("public_preview_eligible" = 0 AND "access_state" = 'private'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_media_public_id_uq` ON `local_content_media` (`public_id`);
--> statement-breakpoint
CREATE UNIQUE INDEX `local_content_media_storage_ref_uq` ON `local_content_media` (`storage_object_ref`);
--> statement-breakpoint
CREATE INDEX `local_content_media_owner_entry_idx` ON `local_content_media` (`owner_entry_pk`);
--> statement-breakpoint
CREATE INDEX `local_content_media_cleanup_state_idx` ON `local_content_media` (`cleanup_state`);
--> statement-breakpoint
CREATE INDEX `local_content_media_preview_idx` ON `local_content_media` (`owner_entry_pk`,`public_preview_eligible`,`lifecycle_state`,`media_pk`);
--> statement-breakpoint
CREATE TRIGGER `local_content_media_owner_insert_guard`
BEFORE INSERT ON `local_content_media`
WHEN NOT EXISTS (
	SELECT 1 FROM `local_content_entries`
	WHERE `entry_pk` = NEW.owner_entry_pk
	  AND `provenance` = 'owner_supplied'
)
BEGIN
	SELECT RAISE(ABORT, 'local content media requires an owner-supplied entry');
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_media_owner_update_guard`
BEFORE UPDATE OF `owner_entry_pk` ON `local_content_media`
WHEN NOT EXISTS (
	SELECT 1 FROM `local_content_entries`
	WHERE `entry_pk` = NEW.owner_entry_pk
	  AND `provenance` = 'owner_supplied'
)
BEGIN
	SELECT RAISE(ABORT, 'local content media requires an owner-supplied entry');
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_media_owner_insert_public_gate`
BEFORE INSERT ON `local_content_media`
WHEN (NEW.public_preview_eligible = 1 OR NEW.access_state = 'public_eligible')
 AND NOT EXISTS (
	SELECT 1 FROM `local_content_entries`
	WHERE `entry_pk` = NEW.owner_entry_pk
	  AND `provenance` = 'owner_supplied'
	  AND `publication_state` = 'published'
	  AND `visibility_state` = 'public'
)
BEGIN
	SELECT RAISE(ABORT, 'public preview media requires a published visible owner entry');
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_media_owner_update_public_gate`
BEFORE UPDATE OF `owner_entry_pk`, `access_state`, `public_preview_eligible` ON `local_content_media`
WHEN (NEW.public_preview_eligible = 1 OR NEW.access_state = 'public_eligible')
 AND NOT EXISTS (
	SELECT 1 FROM `local_content_entries`
	WHERE `entry_pk` = NEW.owner_entry_pk
	  AND `provenance` = 'owner_supplied'
	  AND `publication_state` = 'published'
	  AND `visibility_state` = 'public'
)
BEGIN
	SELECT RAISE(ABORT, 'public preview media requires a published visible owner entry');
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_entries_owner_media_provenance_guard`
BEFORE UPDATE OF `provenance` ON `local_content_entries`
WHEN OLD.provenance = 'owner_supplied'
 AND NEW.provenance <> 'owner_supplied'
 AND EXISTS (
	SELECT 1 FROM `local_content_media`
	WHERE `owner_entry_pk` = OLD.entry_pk
)
BEGIN
	SELECT RAISE(ABORT, 'cannot change owner-supplied provenance while local media exists');
END;
--> statement-breakpoint
CREATE TRIGGER `local_content_entries_owner_media_visibility_clear`
AFTER UPDATE OF `publication_state`, `visibility_state`, `provenance` ON `local_content_entries`
WHEN NEW.provenance <> 'owner_supplied'
 OR NEW.publication_state <> 'published'
 OR NEW.visibility_state <> 'public'
BEGIN
	UPDATE `local_content_media`
	SET `access_state` = 'private',
	    `public_preview_eligible` = 0,
	    `updated_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
	WHERE `owner_entry_pk` = NEW.entry_pk
	  AND (`access_state` = 'public_eligible' OR `public_preview_eligible` = 1);
END;
