CREATE TABLE `infoscip_events` (
	`event_id` text PRIMARY KEY NOT NULL,
	`inspection_id` integer,
	`payload` text NOT NULL,
	`review` text DEFAULT '' NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`inspection_id`) REFERENCES `inspections`(`id`) ON UPDATE no action ON DELETE no action
);
