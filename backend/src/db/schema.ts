/**
 * Database schema (Drizzle ORM, PostgreSQL).
 *
 * Key business rules encoded here:
 * - Every user-owned row carries `user_id` (FK -> users, cascade on user delete).
 * - `recurring_activities` (the template) and `daily_activities` (per-date rows)
 *   are separate. A daily activity stores a full snapshot of its template, so
 *   editing a template never rewrites history.
 * - `(recurring_activity_id, activity_date)` is unique, so generation can run
 *   any number of times with `ON CONFLICT DO NOTHING` and never duplicates.
 *   Deleted occurrences are soft-deleted (is_deleted) so they are not re-created.
 * - Time is tracked in `activity_time_sessions`. A partial unique index allows
 *   only one open (running) timer session per user.
 * - Instants are TIMESTAMPTZ (UTC). Calendar dates and local wall-clock times
 *   are stored separately as DATE and TIME, interpreted in the user's timezone.
 * - An activity whose end_time < start_time crosses midnight.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const createdAt = () =>
  timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const ACTIVITY_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'COMPLETED',
  'SKIPPED',
  'CANCELLED',
] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const REPEAT_TYPES = ['DAILY', 'WEEKDAYS', 'WEEKENDS', 'CUSTOM'] as const;
export type RepeatType = (typeof REPEAT_TYPES)[number];

export const TIME_SESSION_SOURCES = ['TIMER', 'MANUAL'] as const;
export type TimeSessionSource = (typeof TIME_SESSION_SOURCES)[number];

export const TIME_FORMATS = ['12h', '24h'] as const;
export const THEMES = ['light', 'dark', 'system'] as const;
export const DEFAULT_DASHBOARD_DATES = ['TODAY', 'LAST_VIEWED'] as const;

const inList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(', '));

// ---------------------------------------------------------------- users

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 120 }).notNull(),
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: varchar('password_hash', { length: 255 }).notNull(),
    timezone: varchar('timezone', { length: 64 })
      .notNull()
      .default('Asia/Kolkata'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('users_email_lower_uq').on(sql`lower(${t.email})`)],
);

// Hashed refresh tokens. Each login starts a family; every refresh rotates to a
// new row in the same family. rotated_at marks rows retired by rotation (eligible
// for a short reuse grace period); logout/reset kill the family (rotated_at = null).
export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    familyId: uuid('family_id').notNull(),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    rotatedAt: timestamp('rotated_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('refresh_tokens_hash_uq').on(t.tokenHash),
    index('refresh_tokens_user_idx').on(t.userId),
    index('refresh_tokens_family_idx').on(t.familyId),
  ],
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: varchar('token_hash', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('password_reset_tokens_hash_uq').on(t.tokenHash),
    index('password_reset_tokens_user_idx').on(t.userId),
  ],
);

// Fixed-window counters for auth rate limiting. Stored in Postgres so limits
// hold across serverless instances.
export const authRateLimits = pgTable('auth_rate_limits', {
  key: varchar('key', { length: 200 }).primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull(),
});

// ---------------------------------------------------------------- settings

export const userSettings = pgTable(
  'user_settings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .unique('user_settings_user_uq')
      .references(() => users.id, { onDelete: 'cascade' }),
    timezone: varchar('timezone', { length: 64 })
      .notNull()
      .default('Asia/Kolkata'),
    timeFormat: varchar('time_format', { length: 3 }).notNull().default('12h'),
    theme: varchar('theme', { length: 10 }).notNull().default('light'),
    defaultDashboardDate: varchar('default_dashboard_date', { length: 16 })
      .notNull()
      .default('TODAY'),
    notificationsEnabled: boolean('notifications_enabled')
      .notNull()
      .default(false),
    reminderMinutesBefore: integer('reminder_minutes_before')
      .notNull()
      .default(5),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check('user_settings_time_format_ck', sql`${t.timeFormat} in (${inList(TIME_FORMATS)})`),
    check('user_settings_theme_ck', sql`${t.theme} in (${inList(THEMES)})`),
    check(
      'user_settings_default_date_ck',
      sql`${t.defaultDashboardDate} in (${inList(DEFAULT_DASHBOARD_DATES)})`,
    ),
    check(
      'user_settings_reminder_ck',
      sql`${t.reminderMinutesBefore} between 0 and 120`,
    ),
  ],
);

// ---------------------------------------------------------------- categories

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 60 }).notNull(),
    color: varchar('color', { length: 7 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('categories_user_idx').on(t.userId),
    uniqueIndex('categories_user_name_uq').on(t.userId, sql`lower(${t.name})`),
    check('categories_color_ck', sql`${t.color} ~ '^#[0-9A-Fa-f]{6}$'`),
  ],
);

// ---------------------------------------------------------------- recurring

export const recurringActivities = pgTable(
  'recurring_activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description'),
    notes: text('notes'),
    /** Null for an activity without a set time ("anytime"). Start and end are both set or both null. */
    startTime: time('start_time'),
    endTime: time('end_time'),
    repeatType: varchar('repeat_type', { length: 10 }).$type<RepeatType>().notNull(),
    // ISO weekday numbers 1 (Mon) .. 7 (Sun); used when repeat_type = CUSTOM.
    repeatDays: jsonb('repeat_days').$type<number[]>().notNull().default([]),
    activeFrom: date('active_from', { mode: 'string' }).notNull(),
    activeUntil: date('active_until', { mode: 'string' }),
    isActive: boolean('is_active').notNull().default(true),
    // Last date daily rows have been generated up to (rolling window).
    generatedUntil: date('generated_until', { mode: 'string' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('recurring_activities_user_idx').on(t.userId),
    index('recurring_activities_category_idx').on(t.categoryId),
    check('recurring_repeat_type_ck', sql`${t.repeatType} in (${inList(REPEAT_TYPES)})`),
    check('recurring_times_ck', sql`${t.startTime} <> ${t.endTime}`),
    check('recurring_times_pair_ck', sql`(${t.startTime} is null) = (${t.endTime} is null)`),
    check(
      'recurring_active_range_ck',
      sql`${t.activeUntil} is null or ${t.activeUntil} >= ${t.activeFrom}`,
    ),
  ],
);

// ---------------------------------------------------------------- daily

export const dailyActivities = pgTable(
  'daily_activities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recurringActivityId: uuid('recurring_activity_id').references(
      () => recurringActivities.id,
      { onDelete: 'set null' },
    ),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    title: varchar('title', { length: 120 }).notNull(),
    description: text('description'),
    activityDate: date('activity_date', { mode: 'string' }).notNull(),
    /** Null for an activity without a set time ("anytime"). Start and end are both set or both null. */
    startTime: time('start_time'),
    endTime: time('end_time'),
    status: varchar('status', { length: 12 }).$type<ActivityStatus>().notNull().default('PENDING'),
    // True once the user edits this occurrence; protects it from template updates.
    isModified: boolean('is_modified').notNull().default(false),
    isDeleted: boolean('is_deleted').notNull().default(false),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    completionTime: timestamp('completion_time', { withTimezone: true }),
    skipReason: text('skip_reason'),
    notes: text('notes'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('daily_activities_user_date_idx').on(t.userId, t.activityDate),
    index('daily_activities_date_idx').on(t.activityDate),
    index('daily_activities_status_idx').on(t.status),
    index('daily_activities_category_idx').on(t.categoryId),
    index('daily_activities_recurring_idx').on(t.recurringActivityId),
    // NULLs are distinct, so one-time activities are unaffected.
    uniqueIndex('daily_activities_occurrence_uq').on(
      t.recurringActivityId,
      t.activityDate,
    ),
    check('daily_status_ck', sql`${t.status} in (${inList(ACTIVITY_STATUSES)})`),
    check('daily_times_ck', sql`${t.startTime} <> ${t.endTime}`),
    check('daily_times_pair_ck', sql`(${t.startTime} is null) = (${t.endTime} is null)`),
  ],
);

// ---------------------------------------------------------------- time tracking

export const activityTimeSessions = pgTable(
  'activity_time_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dailyActivityId: uuid('daily_activity_id')
      .notNull()
      .references(() => dailyActivities.id, { onDelete: 'cascade' }),
    source: varchar('source', { length: 6 }).$type<TimeSessionSource>().notNull().default('TIMER'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    // NULL while the timer is running.
    endedAt: timestamp('ended_at', { withTimezone: true }),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    note: text('note'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('time_sessions_user_idx').on(t.userId),
    index('time_sessions_activity_idx').on(t.dailyActivityId),
    uniqueIndex('time_sessions_one_running_per_user_uq')
      .on(t.userId)
      .where(sql`${t.endedAt} is null`),
    check('time_sessions_source_ck', sql`${t.source} in (${inList(TIME_SESSION_SOURCES)})`),
    // Manual adjustments may be negative (e.g. correcting an over-counted timer).
    check(
      'time_sessions_duration_ck',
      sql`${t.source} = 'MANUAL' or ${t.durationSeconds} >= 0`,
    ),
    check(
      'time_sessions_range_ck',
      sql`${t.endedAt} is null or ${t.endedAt} >= ${t.startedAt}`,
    ),
  ],
);

// ---------------------------------------------------------------- journal

export const dailyJournals = pgTable(
  'daily_journals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    journalDate: date('journal_date', { mode: 'string' }).notNull(),
    wentWell: text('went_well'),
    improvements: text('improvements'),
    reminders: text('reminders'),
    tomorrowPriorities: text('tomorrow_priorities'),
    dailyRating: integer('daily_rating'),
    energyLevel: integer('energy_level'),
    mood: varchar('mood', { length: 30 }),
    overallSatisfaction: integer('overall_satisfaction'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('daily_journals_user_date_uq').on(t.userId, t.journalDate),
    check(
      'journal_rating_ck',
      sql`${t.dailyRating} is null or ${t.dailyRating} between 1 and 5`,
    ),
    check(
      'journal_energy_ck',
      sql`${t.energyLevel} is null or ${t.energyLevel} between 1 and 5`,
    ),
    check(
      'journal_satisfaction_ck',
      sql`${t.overallSatisfaction} is null or ${t.overallSatisfaction} between 1 and 5`,
    ),
  ],
);

export type User = typeof users.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type RecurringActivity = typeof recurringActivities.$inferSelect;
export type DailyActivity = typeof dailyActivities.$inferSelect;
export type ActivityTimeSession = typeof activityTimeSessions.$inferSelect;
export type DailyJournal = typeof dailyJournals.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
