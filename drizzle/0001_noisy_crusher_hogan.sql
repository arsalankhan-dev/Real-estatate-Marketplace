CREATE TABLE `media_objects` (
	`media_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`owner_property_pk` integer NOT NULL,
	`storage_object_ref` text NOT NULL,
	`upload_state` text DEFAULT 'pending' NOT NULL,
	`access_state` text DEFAULT 'private' NOT NULL,
	`rights_state` text DEFAULT 'pending' NOT NULL,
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
        OR ("upload_state" = 'available' AND "rights_state" = 'cleared')
      )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_public_id_uq` ON `media_objects` (`public_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_storage_ref_uq` ON `media_objects` (`storage_object_ref`);--> statement-breakpoint
CREATE UNIQUE INDEX `media_objects_pk_owner_uq` ON `media_objects` (`media_pk`,`owner_property_pk`);--> statement-breakpoint
CREATE INDEX `media_objects_owner_property_idx` ON `media_objects` (`owner_property_pk`);--> statement-breakpoint
CREATE TABLE `properties` (
	`property_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`public_id` text NOT NULL,
	`title` text,
	`purpose` text,
	`property_type` text,
	`city_key` text,
	`description` text,
	`availability_state` text,
	`approval_state` text,
	`public_authorized` integer DEFAULT 0 NOT NULL,
	`publication_state` text DEFAULT 'draft' NOT NULL,
	`published_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	CONSTRAINT "properties_public_id_check" CHECK(length(trim("public_id")) > 0),
	CONSTRAINT "properties_title_check" CHECK("title" IS NULL OR length(trim("title")) > 0),
	CONSTRAINT "properties_public_authorized_check" CHECK("public_authorized" IN (0, 1)),
	CONSTRAINT "properties_publication_check" CHECK("publication_state" IN ('draft', 'unpublished', 'published')),
	CONSTRAINT "properties_published_gate_check" CHECK(
        "publication_state" <> 'published'
        OR (
          "approval_state" = 'approved'
          AND "public_authorized" = 1
          AND "published_at" IS NOT NULL
        )
      )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `properties_public_id_uq` ON `properties` (`public_id`);--> statement-breakpoint
CREATE TABLE `property_images` (
	`property_image_pk` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`property_pk` integer NOT NULL,
	`media_pk` integer NOT NULL,
	`image_slot_id` text NOT NULL,
	`version_no` integer NOT NULL,
	`association_state` text DEFAULT 'active' NOT NULL,
	`is_current` integer DEFAULT 1 NOT NULL,
	`alt_text` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`property_pk`) REFERENCES `properties`(`property_pk`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`media_pk`,`property_pk`) REFERENCES `media_objects`(`media_pk`,`owner_property_pk`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "property_images_slot_check" CHECK(length(trim("image_slot_id")) > 0),
	CONSTRAINT "property_images_version_check" CHECK("version_no" > 0),
	CONSTRAINT "property_images_current_check" CHECK("is_current" IN (0, 1)),
	CONSTRAINT "property_images_sort_check" CHECK("sort_order" >= 0),
	CONSTRAINT "property_images_active_pair_check" CHECK(
        ("association_state" = 'active' AND "is_current" = 1)
        OR ("association_state" IN ('superseded', 'removed') AND "is_current" = 0)
      )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `property_images_slot_version_uq` ON `property_images` (`property_pk`,`image_slot_id`,`version_no`);--> statement-breakpoint
CREATE UNIQUE INDEX `property_images_one_current_uq` ON `property_images` (`property_pk`,`image_slot_id`) WHERE "is_current" = 1 AND "association_state" = 'active';--> statement-breakpoint
CREATE INDEX `property_images_public_order_idx` ON `property_images` (`property_pk`,`association_state`,`is_current`,`sort_order`,`property_image_pk`);