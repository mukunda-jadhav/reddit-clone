CREATE TABLE `join_requests` (
	`community` text NOT NULL,
	`user` text NOT NULL,
	`message` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`community`, `user`)
);
