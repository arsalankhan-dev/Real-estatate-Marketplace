ALTER TABLE `local_content_entries` ADD `metadata_json` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `category` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `area_key` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `demo_address` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `price_pkr` integer;--> statement-breakpoint
ALTER TABLE `properties` ADD `area_size` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `area_unit` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `area_sq_ft` integer;--> statement-breakpoint
ALTER TABLE `properties` ADD `bedrooms` integer;--> statement-breakpoint
ALTER TABLE `properties` ADD `bathrooms` integer;--> statement-breakpoint
ALTER TABLE `properties` ADD `features_json` text;--> statement-breakpoint
ALTER TABLE `properties` ADD `is_demo` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `properties` ADD `agent_entry_pk` integer REFERENCES local_content_entries(entry_pk);--> statement-breakpoint
ALTER TABLE `properties` ADD `agency_entry_pk` integer REFERENCES local_content_entries(entry_pk);--> statement-breakpoint
ALTER TABLE `properties` ADD `project_entry_pk` integer REFERENCES local_content_entries(entry_pk);--> statement-breakpoint
ALTER TABLE `properties` ADD `location_entry_pk` integer REFERENCES local_content_entries(entry_pk);--> statement-breakpoint
CREATE INDEX `properties_city_purpose_type_idx` ON `properties` (`city_key`,`purpose`,`property_type`);--> statement-breakpoint
CREATE INDEX `properties_price_pkr_idx` ON `properties` (`price_pkr`);--> statement-breakpoint
CREATE INDEX `properties_agent_entry_idx` ON `properties` (`agent_entry_pk`);--> statement-breakpoint
CREATE INDEX `properties_agency_entry_idx` ON `properties` (`agency_entry_pk`);--> statement-breakpoint
CREATE INDEX `properties_project_entry_idx` ON `properties` (`project_entry_pk`);--> statement-breakpoint
CREATE INDEX `properties_location_entry_idx` ON `properties` (`location_entry_pk`);