PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_admin_audit_events` (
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
          'media.cleanup.retry',
          'admin.login',
          'admin.logout',
          'admin.session.invalidated'
        )
      ),
	CONSTRAINT "admin_audit_events_target_type_check" CHECK("target_type" IN ('property', 'media', 'admin')),
	CONSTRAINT "admin_audit_events_target_id_check" CHECK(length(trim("target_id")) > 0),
	CONSTRAINT "admin_audit_events_outcome_check" CHECK("outcome" IN ('success', 'failure', 'denied')),
	CONSTRAINT "admin_audit_events_event_shape_check" CHECK(
        (
          "action" IN (
            'property.create',
            'property.update',
            'property.availability.update',
            'property.publish',
            'property.unpublish',
            'property.archive',
            'property.restore'
          )
          AND "target_type" = 'property'
          AND "outcome" = 'success'
        )
        OR (
          "action" IN (
            'media.upload',
            'media.replace',
            'media.remove',
            'media.cleanup.retry'
          )
          AND "target_type" = 'media'
          AND "outcome" = 'success'
        )
        OR (
          "action" = 'admin.login'
          AND "target_type" = 'admin'
          AND "outcome" IN ('success', 'failure', 'denied')
        )
        OR (
          "action" IN ('admin.logout', 'admin.session.invalidated')
          AND "target_type" = 'admin'
          AND "outcome" = 'success'
        )
      ),
	CONSTRAINT "admin_audit_events_utc_timestamp_check" CHECK(
        strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") IS NOT NULL
        AND strftime('%Y-%m-%dT%H:%M:%fZ', "occurred_at") = "occurred_at"
      )
);
--> statement-breakpoint
INSERT INTO `__new_admin_audit_events`("audit_event_pk", "actor_id", "action", "target_type", "target_id", "outcome", "occurred_at") SELECT "audit_event_pk", "actor_id", "action", "target_type", "target_id", "outcome", "occurred_at" FROM `admin_audit_events`;--> statement-breakpoint
DROP TABLE `admin_audit_events`;--> statement-breakpoint
ALTER TABLE `__new_admin_audit_events` RENAME TO `admin_audit_events`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `admin_audit_events_occurred_at_idx` ON `admin_audit_events` (`occurred_at`,`audit_event_pk`);--> statement-breakpoint
CREATE INDEX `admin_audit_events_target_idx` ON `admin_audit_events` (`target_type`,`target_id`,`occurred_at`);