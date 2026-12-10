CREATE TABLE `inspections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`place_name` text NOT NULL,
	`address` text NOT NULL,
	`normalized_address` text NOT NULL,
	`district` text DEFAULT '' NOT NULL,
	`city` text NOT NULL,
	`latitude` real NOT NULL,
	`longitude` real NOT NULL,
	`inspected_at` text NOT NULL,
	`team` text DEFAULT '' NOT NULL,
	`reference_number` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`duplicate_reason` text DEFAULT '' NOT NULL,
	`created_by` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
