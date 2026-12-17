CREATE TABLE `records` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`at` text,
	`until` text,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`body` text NOT NULL,
	CONSTRAINT "records_body_is_json" CHECK(json_valid("records"."body"))
);
--> statement-breakpoint
CREATE INDEX `records_kind_at` ON `records` (`kind`,`at`);--> statement-breakpoint
CREATE TABLE `reminders` (
	`id` text PRIMARY KEY NOT NULL,
	`record_id` text NOT NULL,
	`due_at` text NOT NULL,
	`fired_at` text,
	FOREIGN KEY (`record_id`) REFERENCES `records`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `reminders_fired_due` ON `reminders` (`fired_at`,`due_at`);--> statement-breakpoint
CREATE INDEX `reminders_record` ON `reminders` (`record_id`);