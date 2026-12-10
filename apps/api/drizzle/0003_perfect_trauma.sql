CREATE TABLE `user_preferences` (
	`user_id` text PRIMARY KEY NOT NULL,
	`ui_lang` text DEFAULT 'auto' NOT NULL,
	`dictation_lang` text DEFAULT 'auto' NOT NULL,
	`default_output` text DEFAULT 'cursor' NOT NULL,
	`ai_cleanup` integer DEFAULT true NOT NULL,
	`auto_enter` integer DEFAULT false NOT NULL,
	`custom_vocab` text DEFAULT '' NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
