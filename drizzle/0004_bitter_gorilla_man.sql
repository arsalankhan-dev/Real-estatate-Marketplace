CREATE TABLE `admin_audit_events` (
	`audit_event_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`actor_id` text DEFAULT 'local-admin' NOT NULL,
	`action` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`outcome` text DEFAULT 'success' NOT NULL,
	`occurred_at` text NOT NULL,
	CONSTRAINT "admin_audit_events_actor_check" CHECK("actor_id" = 'local-admin'),
	CONSTRAINT "admin_audit_events_action_check" CHECK(
        "action" IN (
          'property.create',
          'property.update',
          'property.availability.update',
          'property.publish',
          'property.unpublish',
          'property.archive',
          'property.restore',
          'media.upload',
          'media.replace',
          'media.remove',
          'media.cleanup.retry'
        )
      ),
	CONSTRAINT "admin_audit_events_target_type_check" CHECK("target_type" IN ('property', 'media')),
	CONSTRAINT "admin_audit_events_target_id_check" CHECK(length(trim("target_id")) > 0),
	CONSTRAINT "admin_audit_events_outcome_check" CHECK("outcome" = 'success'),
	CONSTRAINT "admin_audit_events_utc_timestamp_check" CHECK(
        strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") IS NOT NULL
        AND strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") = "occurred_at"
      )
);
--> statement-breakpoint
CREATE INDEX `admin_audit_events_occurred_at_idx` ON `admin_audit_events` (`occurred_at`,`audit_event_pk`);--> statement-breakpoint
CREATE INDEX `admin_audit_events_target_idx` ON `admin_audit_events` (`target_type`,`target_id`,`occurred_at`);--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_media_objects` (
	`media_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`owner_property_pk` integer NOT NULL,
	`storage_object_ref` text NOT NULL,
	`upload_state` text DEFAULT 'pending' NOT NULL,
	`access_state` text DEFAULT 'private' NOT NULL,
	`rights_state` text DEFAULT 'pending' NOT NULL,
	`cleanup_state` text DEFAULT 'not_required' NOT NULL,
	`byte_size` integer,
	`mime_type` text,
	`width_px` integer,
	`height_px` integer,
	`content_sha256` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`owner_property_pk`) REFERENCES `properties`(`property_pk`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "media_public_id_check" CHECK(length(trim("public_id")) > 0),
	CONSTRAINT "media_storage_ref_check" CHECK(length(trim("storage_object_ref")) > 0),
	CONSTRAINT "media_byte_size_check" CHECK("byte_size" IS NULL OR "byte_size" >= 0),
	CONSTRAINT "media_width_check" CHECK("width_px" IS NULL OR "width_px" > 0),
	CONSTRAINT "media_height_check" CHECK("height_px" IS NULL OR "height_px" > 0),
	CONSTRAINT "media_dimensions_pair_check" CHECK(("width_px" IS NULL) = ("height_px" IS NULL)),
	CONSTRAINT "media_public_eligible_check" CHECK(
        "access_state" <> 'public_eligible'
        OR (
          "upload_state" = 'available'
          AND "rights_state" = 'cleared'
        )
      ),
	CONSTRAINT "media_cleanup_state_check" CHECK("cleanup_state" IN ('not_required', 'pending', 'complete'))
);
--> statement-breakpoint
INSERT INTO `__new_media_objects`("media_pk", "public_id", "owner_property_pk", "storage_object_ref", "upload_state", "access_state", "rights_state", "cleanup_state", "byte_size", "mime_type", "width_px", "height_px", "content_sha256", "created_at", "updated_at") SELECT "media_pk", "public_id", "owner_property_pk", "storage_object_ref", "upload_state", "access_state", "rights_state", 'not_required', "byte_size", "mime_type", "width_px", "height_px", "content_sha256", "created_at", "updated_at" FROM `media_objects`;--> statement-breakpoint
DROP TABLE `media_objects`;--> statement-breakpoint
ALTER TABLE `__new_media_objects` RENAME TO `media_objects`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_public_id_uq` ON `media_objects` (`public_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_storage_ref_uq` ON `media_objects` (`storage_object_ref`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_pk_owner_uq` ON `media_objects` (`media_pk`,`owner_property_pk`);--> statement-breakpoint
CREATE INDEX `media_objects_owner_property_idx` ON `media_objects` (`owner_property_pk`);
--> statement-breakpoint
CREATE INDEX `media_objects_cleanup_state_idx` ON `media_objects` (`cleanup_state`);