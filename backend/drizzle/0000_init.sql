CREATE TABLE "activity_time_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"daily_activity_id" uuid NOT NULL,
	"source" varchar(6) DEFAULT 'TIMER' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"duration_seconds" integer DEFAULT 0 NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "time_sessions_source_ck" CHECK ("activity_time_sessions"."source" in ('TIMER', 'MANUAL')),
	CONSTRAINT "time_sessions_duration_ck" CHECK ("activity_time_sessions"."duration_seconds" >= 0),
	CONSTRAINT "time_sessions_range_ck" CHECK ("activity_time_sessions"."ended_at" is null or "activity_time_sessions"."ended_at" >= "activity_time_sessions"."started_at")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(60) NOT NULL,
	"color" varchar(7) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "categories_color_ck" CHECK ("categories"."color" ~ '^#[0-9A-Fa-f]{6}$')
);
--> statement-breakpoint
CREATE TABLE "daily_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"recurring_activity_id" uuid,
	"category_id" uuid NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" text,
	"activity_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"status" varchar(12) DEFAULT 'PENDING' NOT NULL,
	"is_modified" boolean DEFAULT false NOT NULL,
	"is_deleted" boolean DEFAULT false NOT NULL,
	"deleted_at" timestamp with time zone,
	"completion_time" timestamp with time zone,
	"skip_reason" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_status_ck" CHECK ("daily_activities"."status" in ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED', 'CANCELLED')),
	CONSTRAINT "daily_times_ck" CHECK ("daily_activities"."start_time" <> "daily_activities"."end_time")
);
--> statement-breakpoint
CREATE TABLE "daily_journals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"journal_date" date NOT NULL,
	"went_well" text,
	"improvements" text,
	"reminders" text,
	"tomorrow_priorities" text,
	"daily_rating" integer,
	"energy_level" integer,
	"mood" varchar(30),
	"overall_satisfaction" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_rating_ck" CHECK ("daily_journals"."daily_rating" is null or "daily_journals"."daily_rating" between 1 and 5),
	CONSTRAINT "journal_energy_ck" CHECK ("daily_journals"."energy_level" is null or "daily_journals"."energy_level" between 1 and 5),
	CONSTRAINT "journal_satisfaction_ck" CHECK ("daily_journals"."overall_satisfaction" is null or "daily_journals"."overall_satisfaction" between 1 and 5)
);
--> statement-breakpoint
CREATE TABLE "password_reset_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recurring_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" text,
	"notes" text,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"repeat_type" varchar(10) NOT NULL,
	"repeat_days" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active_from" date NOT NULL,
	"active_until" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"generated_until" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "recurring_repeat_type_ck" CHECK ("recurring_activities"."repeat_type" in ('DAILY', 'WEEKDAYS', 'WEEKENDS', 'CUSTOM')),
	CONSTRAINT "recurring_times_ck" CHECK ("recurring_activities"."start_time" <> "recurring_activities"."end_time"),
	CONSTRAINT "recurring_active_range_ck" CHECK ("recurring_activities"."active_until" is null or "recurring_activities"."active_until" >= "recurring_activities"."active_from")
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"time_format" varchar(3) DEFAULT '12h' NOT NULL,
	"theme" varchar(10) DEFAULT 'system' NOT NULL,
	"default_dashboard_date" varchar(16) DEFAULT 'TODAY' NOT NULL,
	"notifications_enabled" boolean DEFAULT false NOT NULL,
	"reminder_minutes_before" integer DEFAULT 5 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_settings_user_uq" UNIQUE("user_id"),
	CONSTRAINT "user_settings_time_format_ck" CHECK ("user_settings"."time_format" in ('12h', '24h')),
	CONSTRAINT "user_settings_theme_ck" CHECK ("user_settings"."theme" in ('light', 'dark', 'system')),
	CONSTRAINT "user_settings_default_date_ck" CHECK ("user_settings"."default_dashboard_date" in ('TODAY', 'LAST_VIEWED')),
	CONSTRAINT "user_settings_reminder_ck" CHECK ("user_settings"."reminder_minutes_before" between 0 and 120)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"email" varchar(254) NOT NULL,
	"password_hash" varchar(255) NOT NULL,
	"timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_time_sessions" ADD CONSTRAINT "activity_time_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_time_sessions" ADD CONSTRAINT "activity_time_sessions_daily_activity_id_daily_activities_id_fk" FOREIGN KEY ("daily_activity_id") REFERENCES "public"."daily_activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "categories" ADD CONSTRAINT "categories_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_activities" ADD CONSTRAINT "daily_activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_activities" ADD CONSTRAINT "daily_activities_recurring_activity_id_recurring_activities_id_fk" FOREIGN KEY ("recurring_activity_id") REFERENCES "public"."recurring_activities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_activities" ADD CONSTRAINT "daily_activities_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_journals" ADD CONSTRAINT "daily_journals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_activities" ADD CONSTRAINT "recurring_activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_activities" ADD CONSTRAINT "recurring_activities_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "time_sessions_user_idx" ON "activity_time_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "time_sessions_activity_idx" ON "activity_time_sessions" USING btree ("daily_activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "time_sessions_one_running_per_user_uq" ON "activity_time_sessions" USING btree ("user_id") WHERE "activity_time_sessions"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "categories_user_idx" ON "categories" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "categories_user_name_uq" ON "categories" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE INDEX "daily_activities_user_date_idx" ON "daily_activities" USING btree ("user_id","activity_date");--> statement-breakpoint
CREATE INDEX "daily_activities_date_idx" ON "daily_activities" USING btree ("activity_date");--> statement-breakpoint
CREATE INDEX "daily_activities_status_idx" ON "daily_activities" USING btree ("status");--> statement-breakpoint
CREATE INDEX "daily_activities_category_idx" ON "daily_activities" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "daily_activities_recurring_idx" ON "daily_activities" USING btree ("recurring_activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_activities_occurrence_uq" ON "daily_activities" USING btree ("recurring_activity_id","activity_date");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_journals_user_date_uq" ON "daily_journals" USING btree ("user_id","journal_date");--> statement-breakpoint
CREATE UNIQUE INDEX "password_reset_tokens_hash_uq" ON "password_reset_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "password_reset_tokens_user_idx" ON "password_reset_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "recurring_activities_user_idx" ON "recurring_activities" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "recurring_activities_category_idx" ON "recurring_activities" USING btree ("category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_hash_uq" ON "refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_idx" ON "refresh_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_uq" ON "users" USING btree (lower("email"));