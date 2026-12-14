CREATE TABLE "auth_rate_limits" (
	"key" varchar(200) PRIMARY KEY NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_time_sessions" DROP CONSTRAINT "time_sessions_duration_ck";--> statement-breakpoint
ALTER TABLE "activity_time_sessions" ADD CONSTRAINT "time_sessions_duration_ck" CHECK ("activity_time_sessions"."source" = 'MANUAL' or "activity_time_sessions"."duration_seconds" >= 0);