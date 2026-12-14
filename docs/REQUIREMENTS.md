# Personal Daily Activity Tracker
## Software Requirements Specification (SRS) & End-to-End Development Guide

**Project Name:** Personal Daily Activity Tracker  
**Document Version:** 1.0  
**Project Type:** Personal Productivity & Daily Activity Management  
**Architecture:** Frontend + Backend + PostgreSQL  
**Deployment:** Vercel + Render + Neon

---

# 1. Project Overview

## 1.1 Objective

Build a simple, modern, responsive web application that allows users to plan, manage, track, and analyse their daily activities throughout the day.

The application should allow users to define their regular daily activities once. These activities should automatically appear on every day.

Users should also be able to modify activities for specific dates without affecting their regular daily schedule.

The primary objective is to understand:

- What activities am I planning to do?
- What activities have I actually completed?
- How much time am I spending on each activity?
- How productive am I throughout the day?
- Which activities am I consistently missing?
- How am I spending my time over a week or month?

This application is intended for personal use initially, but the architecture should support multiple users.

## 1.2 Core Concept

The application will have two types of activities:

1. **Recurring Activities:** Activities defined as part of the regular daily schedule.
2. **Daily Activities:** Activities generated for a particular date from recurring activities. These can be independently modified.

Example:

A user creates the following regular schedule:

| Activity | Start Time | End Time |
|---|---|---|
| Wake Up | 5:30 AM | 6:00 AM |
| Exercise | 6:00 AM | 7:00 AM |
| Breakfast | 7:00 AM | 7:30 AM |
| Office Work | 9:00 AM | 6:00 PM |
| Breathing Practice | 8:00 PM | 8:30 PM |
| Reading | 9:00 PM | 9:30 PM |
| Sleep | 10:00 PM | 5:30 AM |

The system should automatically generate these activities for every day.

If the user changes Exercise from 6:00 AM to 6:30 AM on December 10, the change should apply only to December 10.

The regular schedule and other dates must remain unchanged.

---

# 2. Technology Stack

Use the following technology stack and versions.

## 2.1 Runtime and Package Manager

| Technology | Version |
|---|---|
| Node.js | 24.20.0 |
| npm | 11.19.0 |

## 2.2 Frontend

| Technology | Version |
|---|---|
| Next.js | 16.3.4 |
| React | 19.2.8 |
| React DOM | 19.2.8 |
| TypeScript | 5.9.3 |
| Tailwind CSS | 4.3.3 |

Responsibilities:
- User interface
- Authentication screens
- Daily schedule management
- Activity tracking
- Reports and dashboards
- API integration
- Responsive design

## 2.3 Backend

| Technology | Version |
|---|---|
| NestJS | 12.0.1 |
| TypeScript | 6.0.3 |
| Drizzle ORM | 0.45.2 |
| Drizzle Kit | 0.31.10 |
| Neon Serverless Driver | 1.1.0 |

Responsibilities:
- Authentication and authorization
- Activity management
- Recurring schedule management
- Daily activity generation
- Time tracking
- Reporting and analytics
- Data validation

## 2.4 Database

- PostgreSQL
- Neon PostgreSQL

Use Drizzle ORM for database operations and migrations.

## 2.5 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | Neon |

---

# 3. Application Modules

The application should contain the following modules:

1. Authentication
2. Dashboard
3. Daily Schedule
4. Recurring Activities Management
5. Daily Activity Management
6. Activity Time Tracking
7. Daily Reports
8. Weekly and Monthly Reports
9. Activity Categories
10. Settings

---

# 4. Authentication

## 4.1 Login

Users should be able to log in using their registered email address and password.

Required features:
- User registration
- Login
- Logout
- Forgot password
- Reset password
- Secure password storage
- Protected application routes

## 4.2 Multi-user Support

Although initially intended for personal use, each user's information must be isolated.

Every activity, schedule, category, and report must be associated with the authenticated user.

One user must never be able to access another user's data.

## 4.3 Security

- Hash passwords using Argon2 or bcrypt.
- Use secure authentication tokens.
- Prefer HTTP-only secure cookies for refresh-token storage.
- Implement access-token expiration and refresh.
- Protect backend endpoints using NestJS authentication guards.
- Validate all incoming API requests.
- Apply rate limiting to authentication endpoints.
- Use HTTPS in production.

---

# 5. Dashboard

The dashboard should be the application's home page after login.

It should provide an overview of the current day's activities.

## 5.1 Dashboard Components

Display the following:

### A. Today's Summary

- Total activities
- Completed activities
- Pending activities
- In-progress activities
- Skipped activities
- Total planned time
- Total actual time spent
- Daily completion percentage

### B. Daily Progress

Display a visual progress bar showing the percentage of completed activities.

Example:

Total Activities: 12  
Completed: 8  
Pending: 3  
Skipped: 1  
Completion: 66.67%

### C. Today's Schedule

Display all activities in chronological order.

Each activity should display:

- Activity name
- Start time
- End time
- Planned duration
- Actual time spent
- Category
- Status
- Action buttons

### D. Quick Actions

Provide options to:
- Add a new activity
- Start an activity
- Mark an activity as completed
- Edit an activity
- Delete an activity
- Skip an activity
- View reports

### E. Date Navigation

Users should be able to:
- View today's schedule.
- Navigate to previous days.
- Navigate to upcoming days.
- Select a specific date using a calendar.

The dashboard should default to the current date.

---

# 6. Recurring Activities Management

This is one of the most important modules.

Users should be able to create their regular daily schedule once.

## 6.1 Add Recurring Activity

Required fields:

| Field | Description |
|---|---|
| Activity Name | Name of the activity |
| Description | Optional description |
| Category | Activity category |
| Start Time | Scheduled start time |
| End Time | Scheduled end time |
| Repeat | Daily, selected weekdays, or custom days |
| Active From | Date from which the activity starts |
| Active Until | Optional end date |
| Notes | Optional additional information |

Example:

Activity: Gym  
Category: Fitness  
Start Time: 6:00 AM  
End Time: 7:00 AM  
Repeat: Every day

## 6.2 Repeat Options

Support the following:

- Every day
- Monday to Friday
- Weekends
- Custom weekdays
- Specific date range

## 6.3 Automatically Generate Daily Activities

When a recurring activity is created, it should automatically appear in the daily schedule for applicable dates.

Important requirements:

1. Activities should be generated for the current and future applicable dates.
2. Previously completed activities must never be overwritten.
3. Existing daily modifications must not be overwritten.
4. Running the generation process multiple times must not create duplicate activities.
5. Editing a recurring activity should affect future generated activities, not previously generated daily records.
6. Deactivating a recurring activity should prevent its generation for future dates.
7. Existing historical records must remain available.

Use an idempotent generation mechanism.

Do not create unlimited daily records unnecessarily. Generate activities for a configurable rolling period, such as the next 90 days, and extend the period as needed.

The system should also generate missing activities when a user opens a date that has not yet been populated.

## 6.4 Edit Recurring Activity

When editing a recurring activity, provide the following choices:

- Apply changes to future occurrences.
- Apply changes to all eligible future occurrences, including already generated but untouched activities.

Never overwrite completed activities or manually modified daily activities without explicit user confirmation.

---

# 7. Daily Activity Management

Users must be able to independently manage activities for a particular date.

## 7.1 Edit Activity for a Specific Day

Example:

Regular schedule:

Exercise: 6:00 AM – 7:00 AM

On December 10, the user wants to change it to:

Exercise: 7:00 AM – 8:00 AM

The application should:
- Update only December 10.
- Keep the recurring activity unchanged.
- Keep all other dates unchanged.

## 7.2 Move Activity

Users should be able to move activities to different time slots.

Example:

Original:
Exercise: 6:00 AM – 7:00 AM

Updated:
Exercise: 7:30 AM – 8:30 AM

The activity should be moved without creating another activity or losing its tracking history.

## 7.3 Delete Activity

Users should be able to delete an activity from a specific day.

Deleting a daily activity must not delete the recurring activity.

## 7.4 Skip Activity

Provide a Skip option.

Example:

The user cannot go to the gym on a particular day.

They can mark the activity as Skipped and optionally provide a reason.

Skipped activities should not count as completed activities.

## 7.5 Add One-Time Activity

Users should be able to add an activity that does not belong to their recurring schedule.

Example:

- Doctor Appointment
- Shopping
- Meeting
- Personal Work

These activities should only exist on the selected date unless the user explicitly chooses to make them recurring.

## 7.6 Special Requirement: 6:00 AM – 7:00 AM Activities

Activities scheduled between 6:00 AM and 7:00 AM must be fully manageable.

Users should be able to:
- Move them to another time.
- Change their duration.
- Delete them.
- Mark them as completed.
- Skip them.

These actions must apply only to the selected date.

Do not lock this time slot or prevent users from modifying it.

---

# 8. Activity Status Management

Every daily activity should have one of the following statuses:

| Status | Description |
|---|---|
| PENDING | Activity has not started |
| IN_PROGRESS | Activity is currently running |
| COMPLETED | Activity is finished |
| SKIPPED | User intentionally skipped it |
| CANCELLED | Activity was cancelled |

## 8.1 Mark as Completed

Users should be able to mark an activity as completed manually.

When an activity is marked completed:
- Save the completion timestamp.
- Calculate actual time spent if a timer was used.
- Allow manual adjustment of actual time.
- Update the dashboard immediately.

Users should also be able to reopen a completed activity if they marked it incorrectly.

## 8.2 Activity Completion Rules

- A pending activity should not automatically become completed.
- An activity that has passed its scheduled time should remain pending until the user updates its status.
- Users should be able to complete activities earlier or later than their scheduled time.
- Completion status should be independent of the scheduled time.

---

# 9. Activity Time Tracking

This module will help users understand how much time they actually spend on activities.

## 9.1 Start Timer

Every activity should have a Start button.

When clicked:
- Start the timer.
- Change status to IN_PROGRESS.
- Save the actual start timestamp.

## 9.2 Pause Timer

Users should be able to pause an active timer.

The paused duration should not count toward actual time spent.

## 9.3 Resume Timer

Users should be able to resume a paused timer.

## 9.4 Stop Timer

When the activity is finished:
- Stop the timer.
- Calculate the total active duration.
- Allow the user to mark the activity as completed.

## 9.5 Manual Time Entry

Sometimes users may forget to start the timer.

Allow users to enter actual time manually.

Example:

Activity: Reading  
Actual Time: 35 minutes

Manual time adjustments should be recorded.

## 9.6 Multiple Time Sessions

An activity may contain multiple sessions.

Example:

Exercise:
- 6:00 AM – 6:20 AM
- 6:30 AM – 6:50 AM

Total actual time: 40 minutes.

Store individual time sessions and calculate the total duration.

## 9.7 Timer Restrictions

- A user should not accidentally run multiple active timers simultaneously.
- Only one active timer per user should be allowed.
- Refreshing the browser must not reset the timer.
- Timer calculations must use server-side timestamps.
- Paused time must not be included in actual duration.
- Users should be able to correct time entries when necessary.

---

# 10. Daily Schedule UI

The daily schedule should be the primary interface of the application.

## 10.1 Timeline View

Display the entire day in chronological order.

Example:

| Time | Activity | Status |
|---|---|---|
| 5:30 – 6:00 AM | Wake Up | Completed |
| 6:00 – 7:00 AM | Exercise | Completed |
| 7:00 – 7:30 AM | Breakfast | Completed |
| 9:00 – 10:00 AM | Office Work | In Progress |
| 10:00 – 11:00 AM | Development | Pending |
| 8:00 – 8:30 PM | Breathing Practice | Pending |
| 9:00 – 9:30 PM | Reading | Pending |

The actual interface should be a visually appealing timeline rather than a plain table.

## 10.2 UI Requirements

- Display activities in chronological order.
- Show different colours for different statuses.
- Display planned duration and actual duration.
- Provide quick actions.
- Support mobile and desktop layouts.
- Make the current activity visually identifiable.
- Allow users to add activities directly from the timeline.

## 10.3 Overlapping Activities

Prevent accidental overlapping activities by default.

If a user tries to create overlapping activities, show a warning.

Allow the user to confirm the overlap if intentional.

---

# 11. Categories

Users should be able to organise activities into categories.

Provide default categories:

1. Personal
2. Office Work
3. Exercise & Fitness
4. Health & Wellness
5. Meditation & Breathing
6. Learning
7. Reading
8. Family
9. Social
10. Travel
11. Other

Users should be able to:
- Create categories.
- Edit categories.
- Change category colours.
- Deactivate unused categories.

Each activity should belong to one category.

Category-based reports should be available.

---

# 12. Reports & Analytics

This is another important module.

The purpose is to understand how the user spends their time.

## 12.1 Daily Report

Display the following information:

| Metric | Example |
|---|---|
| Total Activities | 15 |
| Completed | 10 |
| Pending | 3 |
| Skipped | 2 |
| Completion Percentage | 66.67% |
| Planned Time | 8 hours |
| Actual Time Spent | 6 hours 30 minutes |

Include:
- Completion percentage.
- Total actual time.
- Planned vs actual time.
- Category-wise time distribution.
- Activities not completed.
- Activities completed outside their scheduled time.

## 12.2 Weekly Report

Allow users to select a week.

Display:

- Total activities.
- Total completed activities.
- Average daily completion percentage.
- Total time spent.
- Average time spent per day.
- Best-performing day.
- Least-performing day.
- Category-wise time distribution.

Include a chart showing daily completion percentages.

## 12.3 Monthly Report

Allow users to select a month.

Display:
- Total activities completed.
- Total hours spent.
- Average daily activity completion.
- Most productive day.
- Least productive day.
- Most frequently skipped activities.
- Most time-consuming activities.
- Category-wise time distribution.

## 12.4 Activity-wise Report

Users should be able to select an activity and view:

- Number of times it was scheduled.
- Number of times completed.
- Number of times skipped.
- Total actual time spent.
- Average actual duration.
- Completion percentage.
- Historical activity records.

## 12.5 Category-wise Report

Example:

| Category | Total Time |
|---|---|
| Office Work | 42 hours |
| Fitness | 5 hours |
| Reading | 3 hours |
| Breathing Practice | 3.5 hours |
| Personal | 8 hours |

Display a pie or doughnut chart.

## 12.6 Report Filters

Provide filters for:
- Today
- Yesterday
- This Week
- Last Week
- This Month
- Last Month
- Custom Date Range

## 12.7 Reporting Rules

- Completed activities count toward completed activities.
- Skipped and cancelled activities must be reported separately.
- Pending activities must not count as completed.
- Actual time must be calculated using time-tracking sessions or manual time entries.
- Planned time must be calculated using scheduled start and end times.
- Deleted activities should not appear in normal daily completion calculations.
- All calculations must use the user's timezone.

---

# 13. Additional Basic Features

Implement the following features to improve the application's usefulness.

## 13.1 Notes for Activities

Allow users to add notes to any activity.

Example:

Activity: Office Work

Notes:
- Completed API integration.
- Fixed production issue.
- Reviewed pull requests.

Notes should be editable after completion.

## 13.2 Daily Journal

Provide a small daily journal section.

Fields:
- What went well today?
- What could I improve?
- Important things to remember.
- Tomorrow's priorities.

Users should be able to save one journal entry per day and edit it later.

## 13.3 Daily Rating

Allow users to rate their day on a scale of 1 to 5.

Optional fields:
- Energy level
- Mood
- Overall satisfaction

These should be optional and should not block normal activity tracking.

## 13.4 Search and Filters

Allow users to search activities by:
- Activity name.
- Category.
- Date.
- Status.

## 13.5 Notifications

Keep notifications simple initially.

Provide optional browser reminders for upcoming activities.

Users should be able to enable or disable reminders.

Do not make notifications mandatory.

## 13.6 Export Reports

Allow users to export:
- Daily report as CSV.
- Weekly report as CSV.
- Monthly report as CSV.

PDF export can be implemented in a later phase.

## 13.7 Dark Mode

Support:
- Light mode.
- Dark mode.
- System preference.

## 13.8 Settings

Provide settings for:
- User profile.
- Timezone.
- Preferred time format (12-hour or 24-hour).
- Default dashboard date.
- Notification preferences.
- Theme preference.

Default timezone: Asia/Kolkata.

Default time format: 12-hour.

---

# 14. Database Design

Use PostgreSQL with Drizzle ORM.

All database tables should use UUID primary keys.

Every user-owned record must have a user_id foreign key.

Suggested database tables:

## 14.1 users

| Column | Type |
|---|---|
| id | UUID |
| name | VARCHAR |
| email | VARCHAR UNIQUE |
| password_hash | VARCHAR |
| timezone | VARCHAR |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 14.2 categories

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| name | VARCHAR |
| color | VARCHAR |
| is_active | BOOLEAN |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 14.3 recurring_activities

Stores the user's regular activity definitions.

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| category_id | UUID |
| title | VARCHAR |
| description | TEXT |
| start_time | TIME |
| end_time | TIME |
| repeat_type | VARCHAR |
| repeat_days | JSONB |
| active_from | DATE |
| active_until | DATE NULL |
| is_active | BOOLEAN |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 14.4 daily_activities

Stores generated daily activities and one-time activities.

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| recurring_activity_id | UUID NULL |
| category_id | UUID |
| title | VARCHAR |
| description | TEXT |
| activity_date | DATE |
| start_time | TIME |
| end_time | TIME |
| status | VARCHAR |
| is_modified | BOOLEAN |
| is_deleted | BOOLEAN |
| completion_time | TIMESTAMP NULL |
| notes | TEXT |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

Important:

The daily activity must contain a snapshot of its recurring activity details.

Changes to recurring activities must not automatically modify historical daily records.

Use a unique constraint to prevent duplicate generated occurrences for the same recurring activity and date.

## 14.5 activity_time_sessions

Stores individual time-tracking sessions.

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| daily_activity_id | UUID |
| started_at | TIMESTAMP |
| ended_at | TIMESTAMP NULL |
| duration_seconds | INTEGER |
| created_at | TIMESTAMP |

## 14.6 daily_journals

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID |
| journal_date | DATE |
| went_well | TEXT |
| improvements | TEXT |
| reminders | TEXT |
| tomorrow_priorities | TEXT |
| daily_rating | INTEGER |
| energy_level | INTEGER NULL |
| mood | VARCHAR NULL |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 14.7 user_settings

| Column | Type |
|---|---|
| id | UUID |
| user_id | UUID UNIQUE |
| timezone | VARCHAR |
| time_format | VARCHAR |
| theme | VARCHAR |
| notifications_enabled | BOOLEAN |
| created_at | TIMESTAMP |
| updated_at | TIMESTAMP |

## 14.8 Database Design Requirements

- Use appropriate foreign keys.
- Add indexes on user_id, activity_date, status and category_id.
- Use database transactions for multi-step operations.
- Add created_at and updated_at timestamps.
- Use soft deletion where historical tracking matters.
- Store timestamps in UTC using PostgreSQL TIMESTAMPTZ.
- Store activity dates and local scheduled times separately.
- Use migrations through Drizzle Kit.
- Never expose database credentials to the frontend.

The final schema may be adjusted during implementation, but the business rules must remain unchanged.

---

# 15. Backend API Requirements

Use NestJS with a modular architecture.

Suggested modules:

- AuthModule
- UsersModule
- CategoriesModule
- RecurringActivitiesModule
- DailyActivitiesModule
- TimeTrackingModule
- ReportsModule
- JournalModule
- SettingsModule

## 15.1 Authentication APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/register | Register |
| POST | /auth/login | Login |
| POST | /auth/logout | Logout |
| POST | /auth/refresh | Refresh token |
| POST | /auth/forgot-password | Forgot password |
| POST | /auth/reset-password | Reset password |
| GET | /auth/me | Current user |

## 15.2 Recurring Activity APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | /recurring-activities | List recurring activities |
| POST | /recurring-activities | Create recurring activity |
| GET | /recurring-activities/:id | Get details |
| PATCH | /recurring-activities/:id | Update recurring activity |
| DELETE | /recurring-activities/:id | Deactivate recurring activity |

## 15.3 Daily Activity APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | /daily-activities?date=YYYY-MM-DD | Get daily schedule |
| POST | /daily-activities | Add one-time activity |
| PATCH | /daily-activities/:id | Update activity |
| DELETE | /daily-activities/:id | Delete activity |
| PATCH | /daily-activities/:id/complete | Complete activity |
| PATCH | /daily-activities/:id/skip | Skip activity |
| PATCH | /daily-activities/:id/reopen | Reopen activity |

## 15.4 Time Tracking APIs

| Method | Endpoint | Description |
|---|---|---|
| POST | /daily-activities/:id/timer/start | Start timer |
| POST | /daily-activities/:id/timer/pause | Pause timer |
| POST | /daily-activities/:id/timer/resume | Resume timer |
| POST | /daily-activities/:id/timer/stop | Stop timer |
| POST | /daily-activities/:id/time-entry | Add manual time |
| GET | /daily-activities/:id/time-sessions | Get time sessions |

## 15.5 Reports APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | /reports/daily?date=YYYY-MM-DD | Daily report |
| GET | /reports/weekly?startDate=&endDate= | Weekly report |
| GET | /reports/monthly?month=&year= | Monthly report |
| GET | /reports/activity/:id | Activity report |
| GET | /reports/category | Category report |
| GET | /reports/export?type=csv | Export report |

## 15.6 Journal APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | /journals/:date | Get journal |
| POST | /journals | Create journal |
| PATCH | /journals/:date | Update journal |

## 15.7 Settings APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | /settings | Get settings |
| PATCH | /settings | Update settings |

All endpoints must:
- Validate request payloads.
- Verify user authentication.
- Verify record ownership.
- Return consistent response structures.
- Handle errors appropriately.
- Use appropriate HTTP status codes.

---

# 16. Frontend Pages

Implement the following pages.

| Page | Route | Purpose |
|---|---|---|
| Login | /login | User login |
| Register | /register | Registration |
| Dashboard | /dashboard | Daily overview |
| Daily Schedule | /schedule | Timeline view |
| Recurring Activities | /activities/recurring | Manage regular activities |
| Activity History | /activities/history | Historical activities |
| Reports | /reports | Analytics |
| Daily Journal | /journal | Daily reflection |
| Categories | /categories | Category management |
| Settings | /settings | Application settings |

Use reusable components.

Suggested components:
- Sidebar
- Header
- DateSelector
- DailyProgressCard
- ActivityTimeline
- ActivityCard
- ActivityForm
- ActivityStatusBadge
- TimerControls
- ReportCharts
- CategorySelector
- ConfirmationDialog

---

# 17. UI/UX Design Requirements

The application should be simple and visually appealing.

Design inspiration:
- Modern productivity applications.
- Clean dashboard layouts.
- Minimal visual clutter.
- Easy-to-read typography.
- Clear activity status indicators.

## Desktop Layout

Use:
- Left sidebar for navigation.
- Top header with date and profile.
- Main content area for daily schedule.
- Summary cards at the top.

## Mobile Layout

- Responsive design.
- Collapsible navigation.
- Easy-to-use activity cards.
- Large buttons for timer actions.
- Scrollable timeline.

Avoid unnecessary animations and complicated navigation.

The application should prioritise ease of use.

---

# 18. Important Business Rules

These rules must be followed throughout development.

1. Recurring activities and daily activities must be separate entities.
2. Daily modifications must never change the recurring schedule.
3. Deleting a daily activity must not delete its recurring definition.
4. Completing an activity must save its completion timestamp.
5. Actual time must be calculated from time sessions or manual entries.
6. Only one active timer per user is allowed.
7. Paused time must not count toward actual time.
8. Activities must be displayed in chronological order.
9. Overlapping activities should generate a warning.
10. Historical activities must never be overwritten by recurring schedule updates.
11. All data must be scoped to the authenticated user.
12. The application must use the user's configured timezone.
13. The user must be able to manage activities between 6:00 AM and 7:00 AM without restrictions.
14. Skipped activities must not count as completed.
15. Pending activities must not automatically become completed.
16. Daily reports must use actual recorded time, not planned duration.
17. All time calculations must be consistent across the frontend, backend and database.

---

# 19. Error Handling and Edge Cases

Handle the following scenarios:

- User refreshes the page while a timer is running.
- User closes the browser while a timer is running.
- User forgets to complete an activity.
- User moves an activity to another time.
- User deletes a recurring activity.
- User changes a recurring schedule.
- User creates overlapping activities.
- User attempts to start multiple timers.
- User modifies a previously completed activity.
- User opens a date with no activities.
- User travels to another timezone.
- User creates an activity crossing midnight.
- User tries to access another user's activity.
- Daily activity generation runs more than once.

Provide clear error messages and prevent data inconsistencies.

---

# 20. Testing Requirements

Use automated tests.

## 20.1 Backend Testing

Test:
- Registration and login.
- Authentication and authorization.
- Recurring activity creation.
- Daily activity generation.
- Duplicate prevention.
- Date-specific modifications.
- Activity deletion.
- Completion and skipping.
- Timer start, pause, resume and stop.
- Manual time entries.
- Report calculations.
- User data isolation.

## 20.2 Frontend Testing

Test:
- Login and registration.
- Dashboard rendering.
- Date navigation.
- Activity creation and editing.
- Timer functionality.
- Activity completion.
- Report filters.
- Mobile responsiveness.

## 20.3 End-to-End Testing

Important scenarios:

**Scenario 1: Recurring Activities**

1. Create an activity for 6:00 AM – 7:00 AM.
2. Navigate to tomorrow.
3. Verify that the activity exists.
4. Navigate to next week.
5. Verify that the activity exists there too.

**Scenario 2: Date-Specific Modification**

1. Create a recurring activity for 6:00 AM – 7:00 AM.
2. Open December 10.
3. Move it to 7:00 AM – 8:00 AM.
4. Open December 11.
5. Verify that it remains at 6:00 AM – 7:00 AM.

**Scenario 3: Time Tracking**

1. Start an activity.
2. Pause after 10 minutes.
3. Resume after 5 minutes.
4. Stop after another 20 minutes.
5. Verify that actual time is 30 minutes.

**Scenario 4: Daily Report**

1. Create five activities.
2. Complete three.
3. Skip one.
4. Leave one pending.
5. Verify the report shows:
   - Total: 5
   - Completed: 3
   - Skipped: 1
   - Pending: 1
   - Completion: 60%

**Scenario 5: Recurring Schedule Changes**

1. Create a recurring activity.
2. Generate daily activities.
3. Modify the recurring activity.
4. Verify that historical records remain unchanged.
5. Verify that eligible future records receive the new schedule.

---

# 21. Deployment Requirements

## 21.1 Neon Database

- Create a Neon PostgreSQL project.
- Create the production database.
- Configure database connection strings.
- Use pooled connections where appropriate.
- Configure Drizzle migrations.
- Never commit database credentials.

## 21.2 Backend Deployment – Render

Deploy the NestJS application on Render.

Requirements:
- Configure Node.js 24.20.0.
- Install dependencies using npm.
- Build the application.
- Run database migrations using a controlled deployment process.
- Start the production server.
- Configure environment variables.
- Enable HTTPS.
- Configure CORS for the frontend domain.
- Add a health-check endpoint.

Example health endpoint:

GET /health

## 21.3 Frontend Deployment – Vercel

Deploy the Next.js application on Vercel.

Requirements:
- Configure Node.js 24.20.0.
- Configure the backend API URL.
- Configure production environment variables.
- Build and deploy.
- Verify frontend-backend communication.
- Configure authentication cookies correctly.

## 21.4 Environment Variables

Backend:

- DATABASE_URL
- JWT_ACCESS_SECRET
- JWT_REFRESH_SECRET
- FRONTEND_URL
- NODE_ENV
- PORT

Frontend:

- NEXT_PUBLIC_API_URL

Add any additional variables required for the chosen authentication and email implementation.

Never expose backend secrets through NEXT_PUBLIC variables.

---

# 22. Development Standards

Claude AI must follow these standards:

1. Use TypeScript throughout the application.
2. Follow clean code principles.
3. Maintain modular architecture.
4. Avoid unnecessary dependencies.
5. Use Drizzle ORM for database access.
6. Use DTOs and validation in NestJS.
7. Use reusable React components.
8. Avoid putting business logic inside React components.
9. Keep API communication in a separate frontend service layer.
10. Handle loading, success and error states.
11. Use database migrations instead of manual schema changes.
12. Add proper indexes and constraints.
13. Do not hardcode user-specific data.
14. Maintain consistent API response formats.
15. Add meaningful logs for backend errors.
16. Ensure production builds work successfully.
17. Document important business logic.
18. Use a monorepo or clearly separated frontend and backend repositories.

Recommended project structure:

```text
daily-activity-tracker/
│
├── frontend/
│   ├── app/
│   ├── components/
│   ├── services/
│   ├── hooks/
│   ├── types/
│   └── utils/
│
├── backend/
│   ├── src/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── categories/
│   │   ├── recurring-activities/
│   │   ├── daily-activities/
│   │   ├── time-tracking/
│   │   ├── reports/
│   │   ├── journals/
│   │   ├── settings/
│   │   └── common/
│   ├── drizzle/
│   └── test/
│
├── docs/
│   ├── REQUIREMENTS.md
│   ├── DATABASE_DESIGN.md
│   └── DEPLOYMENT.md
│
└── README.md
```

---

# 23. Implementation Phases

Claude AI should implement the application in the following order.

## Phase 1 – Project Setup

- Create frontend and backend projects.
- Install the specified package versions.
- Configure TypeScript.
- Configure Tailwind CSS.
- Configure Drizzle ORM.
- Connect Neon PostgreSQL.
- Create the initial database schema.

Deliverable: Running frontend and backend applications.

## Phase 2 – Authentication

- Registration.
- Login.
- Logout.
- Protected routes.
- User profile.

Deliverable: Secure authentication.

## Phase 3 – Recurring Activities

- Create recurring activities.
- Edit recurring activities.
- Configure repeat schedules.
- Generate daily activities.
- Prevent duplicate generation.

Deliverable: Automatic daily schedule generation.

## Phase 4 – Daily Schedule

- Timeline interface.
- Date navigation.
- Add one-time activities.
- Edit daily activities.
- Move activities.
- Delete activities.
- Skip activities.
- Complete activities.

Deliverable: Fully functional daily activity management.

## Phase 5 – Time Tracking

- Start timer.
- Pause timer.
- Resume timer.
- Stop timer.
- Manual time entries.
- Multiple sessions.
- Active timer persistence.

Deliverable: Accurate time tracking.

## Phase 6 – Reports

- Daily report.
- Weekly report.
- Monthly report.
- Activity-wise report.
- Category-wise report.
- Charts and analytics.

Deliverable: Complete reporting module.

## Phase 7 – Additional Features

- Daily journal.
- Daily rating.
- Search and filters.
- Notifications.
- CSV exports.
- Dark mode.

Deliverable: Enhanced productivity application.

## Phase 8 – Testing and Deployment

- Backend tests.
- Frontend tests.
- End-to-end tests.
- Production build verification.
- Neon deployment configuration.
- Render deployment.
- Vercel deployment.
- Production smoke testing.

Deliverable: Fully deployed application.

---

# 24. Definition of Done

The application will be considered complete when the following conditions are satisfied.

- [ ] Users can register and log in.
- [ ] Users can create recurring activities.
- [ ] Recurring activities automatically appear on applicable days.
- [ ] Users can modify an activity for a specific day.
- [ ] Modifications do not affect other days.
- [ ] Users can add one-time activities.
- [ ] Users can move and delete activities.
- [ ] Activities between 6:00 AM and 7:00 AM can be moved or deleted.
- [ ] Users can mark activities as completed.
- [ ] Users can skip activities.
- [ ] Users can track actual time using a timer.
- [ ] Users can enter time manually.
- [ ] Only one timer runs at a time per user.
- [ ] Users can view daily reports.
- [ ] Users can view weekly and monthly reports.
- [ ] Users can analyse category-wise time spent.
- [ ] Users can maintain daily journal entries.
- [ ] Users can export reports.
- [ ] Application works on desktop and mobile.
- [ ] User data is secure and isolated.
- [ ] Application is successfully deployed on Vercel, Render and Neon.

---



# 25. Instructions for Claude AI – Execution Guidelines

You are responsible for building this complete application based on the requirements in this document.

Do not treat this document as a conceptual design. Implement the actual working application.

Follow these instructions:

### A. Understand Before Implementing

1. Read the complete requirements.
2. Understand the recurring activity and daily activity distinction.
3. Review the database design and business rules.
4. Identify any technical conflicts before implementation.
5. Prepare a development plan.

### B. Implementation

1. Build the backend and frontend.
2. Implement the database schema and migrations.
3. Implement all required APIs.
4. Build the user interface.
5. Integrate frontend and backend.
6. Implement authentication and authorization.
7. Implement automated tests.
8. Fix all build errors and runtime errors.

### C. Quality Requirements

- Do not implement dummy buttons.
- Do not leave important features as placeholders.
- Do not hardcode dashboard statistics.
- All reports must use real database data.
- All time calculations must be accurate.
- Ensure recurring activities work correctly.
- Ensure date-specific modifications do not affect other dates.
- Ensure timers survive browser refreshes.
- Ensure users cannot access another user's data.
- Do not compromise security for implementation convenience.

### D. Development Workflow

Work phase by phase.

After completing each phase:

1. Run the application.
2. Execute relevant tests.
3. Fix identified issues.
4. Verify the implementation.
5. Update the project documentation.
6. Move to the next phase.

Do not proceed with an implementation that has unresolved critical errors.

### E. Deployment

After successful local testing:

1. Prepare the Neon database.
2. Deploy the backend to Render.
3. Deploy the frontend to Vercel.
4. Configure production environment variables.
5. Run production database migrations.
6. Verify login, recurring activities, timers and reports in production.
7. Provide the final deployed URLs.

### F. Final Deliverables

Provide:

1. Complete frontend source code.
2. Complete backend source code.
3. Database schema and migration files.
4. API documentation.
5. Environment variable documentation.
6. Local setup instructions.
7. Deployment instructions.
8. Test cases and test execution results.
9. Production frontend URL.
10. Production backend URL.

**Important:** Prioritise a reliable and fully working application over unnecessary complexity. If a requirement is technically ambiguous, document the assumption and choose the simplest implementation that preserves the intended business behaviour. Do not silently omit requirements.

The application should be easy to maintain and extend in the future.

# 26. UI/UX Principles, Code Quality & Reliability Standards

These requirements are mandatory and apply to the entire application.

## 26.1 UI/UX – Simplicity First

The application must have a clean, minimal, intuitive and user-friendly interface.

The objective is to make daily activity tracking effortless.

### Design Principles

1. Every feature should be easy to understand without technical knowledge.
2. Avoid unnecessary buttons, menus, popups and complicated navigation.
3. Use simple English for all labels, messages and actions.
4. Display only relevant information on each screen.
5. Use consistent colours, spacing, typography and components.
6. Avoid excessive animations and visual effects.
7. Make frequently used actions accessible within one or two clicks.
8. Ensure the interface works smoothly on desktop, tablet and mobile.
9. Provide clear success, warning and error messages.
10. Use confirmation dialogs only for destructive or important actions.

### Navigation

Keep the primary navigation limited to:

- Dashboard
- Daily Schedule
- Reports
- Settings

Recurring activities, categories and journal management can be accessible through relevant sections without adding unnecessary primary navigation items.

### Dashboard

The dashboard should immediately answer:

- What do I need to do today?
- What am I currently doing?
- What have I completed?
- How much time have I spent?

Prioritise the daily timeline over unnecessary dashboard statistics.

### Activity Management

Every activity card should have clearly identifiable actions:

- Start
- Complete
- Edit
- Move
- Skip
- Delete

Do not display all actions prominently at the same time. Use contextual menus where appropriate.

Activity creation and editing should use simple forms with sensible defaults.

### Visual Design

Use:
- Clean typography.
- Consistent spacing.
- Subtle borders and shadows.
- Rounded cards.
- Accessible colour contrast.
- Clear status indicators.
- Consistent icons.

Do not use too many colours.

Suggested status colours:
- Completed: Green
- In Progress: Blue
- Pending: Neutral
- Skipped: Orange
- Cancelled: Grey

Do not communicate status through colour alone. Always include a readable status label.

### Accessibility

- Support keyboard navigation.
- Provide visible focus indicators.
- Use accessible form labels.
- Ensure sufficient text contrast.
- Provide meaningful tooltips for unfamiliar icons.
- Use appropriate ARIA attributes.
- Make buttons sufficiently large for mobile interaction.

## 26.2 Coding Standards – Production Quality

The application must follow professional software engineering practices.

Do not prioritise development speed over code quality.

### Architecture

- Maintain clear separation between frontend and backend.
- Follow modular architecture in NestJS.
- Follow reusable component architecture in Next.js.
- Keep business logic separate from UI components.
- Use dedicated service layers for API communication.
- Avoid unnecessarily large components and service classes.
- Avoid duplicate business logic.
- Follow SOLID principles where applicable.
- Use appropriate design patterns without overengineering.

### TypeScript

- Enable strict TypeScript checking.
- Avoid `any` wherever possible.
- Define proper interfaces, types and DTOs.
- Avoid unnecessary type assertions.
- Handle nullable values explicitly.
- Maintain consistent naming conventions.

### Database

- Use Drizzle ORM consistently.
- Use proper foreign keys and database constraints.
- Add appropriate indexes.
- Use transactions for operations involving multiple tables.
- Prevent duplicate daily activity generation.
- Ensure data consistency.
- Never expose database credentials.
- Use migrations for all schema changes.

### Backend

- Use NestJS modules, controllers, services and DTOs appropriately.
- Implement authentication guards.
- Implement authorization checks for every user-owned resource.
- Validate incoming requests.
- Handle exceptions centrally.
- Return consistent API responses.
- Implement pagination where required.
- Avoid exposing internal error details to users.
- Add structured logging.

### Frontend

- Use reusable components.
- Implement proper loading, empty, success and error states.
- Avoid unnecessary API calls.
- Prevent duplicate form submissions.
- Handle network failures gracefully.
- Maintain predictable state management.
- Ensure timers remain accurate after refreshes.
- Avoid unnecessary client-side rendering.
- Follow Next.js 16 best practices.

## 26.3 Bug Prevention and Testing

A bug-free application cannot be guaranteed, but preventing defects must be a core development objective.

Claude AI must not consider a feature complete merely because the code compiles.

Every feature must be tested.

### Required Quality Checks

Before completing each development phase:

1. Run TypeScript type checking.
2. Run ESLint.
3. Run frontend production build.
4. Run backend production build.
5. Execute relevant unit tests.
6. Execute integration tests.
7. Verify database operations.
8. Test important edge cases.
9. Check browser console errors.
10. Verify responsive layouts.

### Automated Testing

Use appropriate testing tools:

- Jest for backend unit and integration tests.
- Supertest for backend API tests.
- React Testing Library for frontend component tests.
- Playwright for end-to-end browser tests.

### Critical Business Logic Tests

Give special attention to:

- Recurring activity generation.
- Date-specific activity modifications.
- Moving and deleting activities.
- Timer accuracy.
- Multiple time sessions.
- Daily and weekly reports.
- Timezone handling.
- Concurrent requests.
- Duplicate prevention.
- User data isolation.

### Regression Testing

Whenever existing functionality is modified, run relevant regression tests.

A change in one module must not break another module.

## 26.4 Error Handling

The application must never fail silently.

Examples:

- If an activity cannot be saved, explain why.
- If the internet connection fails, show a useful error message.
- If a timer is already running, prevent another timer from starting.
- If a report cannot be generated, explain the failure.
- If an activity overlaps with another, show a clear warning.

Avoid generic technical messages such as "Internal Server Error" in the user interface.

## 26.5 Performance

- Optimise database queries.
- Avoid unnecessary API requests.
- Use pagination for large historical records.
- Lazy-load non-critical components.
- Avoid unnecessary React re-renders.
- Keep frontend bundles reasonable.
- Ensure the dashboard loads quickly.
- Avoid inefficient database queries in reporting APIs.

## 26.6 Code Review Requirements

Before finalising implementation:

- Review the entire codebase.
- Identify duplicate code.
- Identify unused dependencies.
- Identify security vulnerabilities.
- Identify inefficient database queries.
- Check for missing error handling.
- Check for missing validation.
- Check for potential race conditions.
- Check for incorrect timezone calculations.
- Check for accessibility issues.
- Check for missing test coverage.

Fix all critical and high-priority findings before deployment.

## 26.7 Definition of Production Readiness

The application can be considered production-ready only when:

- All core features work end to end.
- All critical business scenarios pass.
- No TypeScript errors remain.
- No ESLint errors remain.
- Production builds succeed.
- Automated tests pass.
- Authentication and authorization are verified.
- No known critical or high-severity security vulnerabilities remain.
- Database migrations work correctly.
- Application works on mobile and desktop.
- No unresolved critical or high-priority bugs remain.
- Production deployment has been smoke-tested.

Do not claim that the application is bug-free without evidence from testing.

**Final instruction:** Build a simple application with professional engineering standards. The user interface should feel effortless, while the underlying implementation should be secure, maintainable, reliable and scalable.