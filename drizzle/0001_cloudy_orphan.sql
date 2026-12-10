PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_inspections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`place_name` text NOT NULL,
	`address` text NOT NULL,
	`normalized_address` text NOT NULL,
	`district` text DEFAULT '' NOT NULL,
	`city` text NOT NULL,
	`latitude` real,
	`longitude` real,
	`inspected_at` text NOT NULL,
	`inspection_type` text DEFAULT 'Fiscalização' NOT NULL,
	`status` text DEFAULT '' NOT NULL,
	`team` text DEFAULT '' NOT NULL,
	`reference_number` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`duplicate_reason` text DEFAULT '' NOT NULL,
	`created_by` text DEFAULT '' NOT NULL,
	`source_key` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_inspections`("id", "place_name", "address", "normalized_address", "district", "city", "latitude", "longitude", "inspected_at", "inspection_type", "status", "team", "reference_number", "notes", "duplicate_reason", "created_by", "source_key", "created_at") SELECT "id", "place_name", "address", "normalized_address", "district", "city", "latitude", "longitude", "inspected_at", 'Fiscalização', '', "team", "reference_number", "notes", "duplicate_reason", "created_by", NULL, "created_at" FROM `inspections`;--> statement-breakpoint
DROP TABLE `inspections`;--> statement-breakpoint
ALTER TABLE `__new_inspections` RENAME TO `inspections`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `idx_inspections_source_key` ON `inspections` (`source_key`) WHERE "inspections"."source_key" IS NOT NULL;
