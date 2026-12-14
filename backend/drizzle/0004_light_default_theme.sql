ALTER TABLE "user_settings" ALTER COLUMN "theme" SET DEFAULT 'light';--> statement-breakpoint
-- Light is the default design; no real users yet, so move "system" to "light".
UPDATE "user_settings" SET "theme" = 'light' WHERE "theme" = 'system';
