ALTER TABLE "daily_activities" ALTER COLUMN "start_time" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_activities" ALTER COLUMN "end_time" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recurring_activities" ALTER COLUMN "start_time" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "recurring_activities" ALTER COLUMN "end_time" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "daily_activities" ADD CONSTRAINT "daily_times_pair_ck" CHECK (("daily_activities"."start_time" is null) = ("daily_activities"."end_time" is null));--> statement-breakpoint
ALTER TABLE "recurring_activities" ADD CONSTRAINT "recurring_times_pair_ck" CHECK (("recurring_activities"."start_time" is null) = ("recurring_activities"."end_time" is null));