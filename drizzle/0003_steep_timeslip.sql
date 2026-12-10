CREATE TABLE `location_geocode_cache` (
	`query_key` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`queried_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `location_geocode_control` (
	`id` text PRIMARY KEY NOT NULL,
	`next_allowed_at` integer DEFAULT 0 NOT NULL
);
