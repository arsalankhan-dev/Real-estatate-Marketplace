ALTER TABLE `properties` ADD `deleted_at` text;--> statement-breakpoint
CREATE INDEX `properties_deleted_at_idx` ON `properties` (`deleted_at`);