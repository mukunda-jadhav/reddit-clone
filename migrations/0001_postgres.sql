CREATE TABLE "comments" (
	"id" text PRIMARY KEY NOT NULL,
	"post" text NOT NULL,
	"author" text NOT NULL,
	"body" text NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "communities" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"owner" text,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "communities_name_unique" ON "communities" ("name");--> statement-breakpoint
CREATE TABLE "members" (
	"community" text NOT NULL,
	"user" text NOT NULL,
	PRIMARY KEY("community", "user")
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" text PRIMARY KEY NOT NULL,
	"community" text NOT NULL,
	"author" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"image" text,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_name_unique" ON "profiles" ("name");--> statement-breakpoint
CREATE TABLE "votes" (
	"post" text NOT NULL,
	"user" text NOT NULL,
	"value" integer NOT NULL,
	PRIMARY KEY("post", "user")
);

CREATE TABLE "bans" (
	"community" text NOT NULL,
	"user" text NOT NULL,
	PRIMARY KEY("community", "user")
);
--> statement-breakpoint
CREATE TABLE "blocks" (
	"user" text NOT NULL,
	"target" text NOT NULL,
	PRIMARY KEY("user", "target")
);
--> statement-breakpoint
CREATE TABLE "comment_votes" (
	"comment" text NOT NULL,
	"user" text NOT NULL,
	"value" integer NOT NULL,
	PRIMARY KEY("comment", "user")
);
--> statement-breakpoint
CREATE TABLE "follows" (
	"user" text NOT NULL,
	"target" text NOT NULL,
	PRIMARY KEY("user", "target")
);
--> statement-breakpoint
CREATE TABLE "hidden" (
	"post" text NOT NULL,
	"user" text NOT NULL,
	PRIMARY KEY("post", "user")
);
--> statement-breakpoint
CREATE TABLE "invitations" (
	"community" text NOT NULL,
	"user" text NOT NULL,
	PRIMARY KEY("community", "user")
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"scope" text NOT NULL,
	"community" text,
	"recipient" text,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" text PRIMARY KEY NOT NULL,
	"sender" text NOT NULL,
	"recipient" text NOT NULL,
	"body" text NOT NULL,
	"media" text,
	"created" bigint NOT NULL,
	"seen" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX "messages_participants" ON "messages" ("sender","recipient","created");--> statement-breakpoint
CREATE TABLE "modlog" (
	"id" text PRIMARY KEY NOT NULL,
	"community" text NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"text" text NOT NULL,
	"post" text,
	"community" text,
	"created" bigint NOT NULL,
	"seen" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "poll_votes" (
	"post" text NOT NULL,
	"user" text NOT NULL,
	"choice" integer NOT NULL,
	PRIMARY KEY("post", "user")
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"post" text NOT NULL,
	"reporter" text NOT NULL,
	"reason" text NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved" (
	"post" text NOT NULL,
	"user" text NOT NULL,
	PRIMARY KEY("post", "user")
);
--> statement-breakpoint
ALTER TABLE "comments" ADD "parent" text;--> statement-breakpoint
ALTER TABLE "comments" ADD "edited" bigint;--> statement-breakpoint
CREATE INDEX "comments_post" ON "comments" ("post");--> statement-breakpoint
ALTER TABLE "communities" ADD "visibility" text DEFAULT 'public' NOT NULL;--> statement-breakpoint
ALTER TABLE "communities" ADD "rules" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "communities" ADD "wiki" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "communities" ADD "flairs" text DEFAULT 'Discussion,Question,Showcase' NOT NULL;--> statement-breakpoint
ALTER TABLE "communities" ADD "icon" text;--> statement-breakpoint
ALTER TABLE "communities" ADD "banner" text;--> statement-breakpoint
ALTER TABLE "posts" ADD "media" text;--> statement-breakpoint
ALTER TABLE "posts" ADD "kind" text DEFAULT 'text' NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "flair" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "pinned" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "locked" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "spoiler" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD "edited" bigint;--> statement-breakpoint
ALTER TABLE "posts" ADD "poll" text;--> statement-breakpoint
ALTER TABLE "posts" ADD "crosspost" text;--> statement-breakpoint
CREATE INDEX "posts_community_created" ON "posts" ("community","created");--> statement-breakpoint
ALTER TABLE "profiles" ADD "avatar" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD "allow_chat" integer DEFAULT 1 NOT NULL;
CREATE TABLE "platform_log" (
	"id" text PRIMARY KEY NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target" text NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_roles" (
	"user" text PRIMARY KEY NOT NULL,
	"role" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_bans" (
	"user" text PRIMARY KEY NOT NULL,
	"reason" text NOT NULL,
	"actor" text NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"qr" text,
	"note" text DEFAULT '' NOT NULL,
	"enabled" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"target" text NOT NULL,
	"reporter" text NOT NULL,
	"community" text,
	"post" text,
	"reason" text NOT NULL,
	"evidence" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created" bigint NOT NULL
);
--> statement-breakpoint
CREATE INDEX "user_reports_community" ON "user_reports" ("community","created");
CREATE TABLE "join_requests" (
	"community" text NOT NULL,
	"user" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created" bigint NOT NULL,
	PRIMARY KEY("community", "user")
);
