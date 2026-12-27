# MIZAN — Project plan

## Phase 1 — Foundation (this version)

- [x] Expo app, Danish UI, design system (palette, Lora + Inter), five tabs
- [x] Onboarding (10 steps) that builds profile, household, habits and an editable life plan from the user's own answers
- [x] Local profile + optional Face ID lock (no cloud account yet — local mode)
- [x] "I dag" dashboard: verse/hadith with source, 3 priorities, today's events, routines, prayer times, reminders, journal prompt, tasks, family; sections can be hidden
- [x] Habits: routines (morning/day/evening/weekend/holiday), weekdays, rest/ill/vacation days that never count as missed, 30-day stats without streaks
- [x] Calendar: day, week, month, year; categories (incl. custom), recurrence, reminders, private/family visibility
- [x] Journal: 7 entry types, tags, photos, search, type/tag/month filters, past dates
- [x] Tasks with due dates
- [x] Local notifications: morning, habits, calendar, evening, weekly review, custom; quiet hours; daily caps; list of what is actually scheduled
- [x] Family household model: adults + child profiles without accounts
- [x] Settings: dashboard sections, prayer location/method/Asr, biometric lock, backup and restore, delete all data
- [x] Unit tests for recurrence, habits, prayer times, notification plan, journal filters
- [x] Planned Supabase schema with RLS

## Phase 2 — Cloud and modules

- Supabase auth (email, Sign in with Apple), sync, migrate local data
- Invite adults to the household; shared family calendar
- Islam module: prayer reminders, Quran log, verified hadith library, dhikr, Hijri, Ramadan
- Training, nutrition, finance, education, personal manifesto

## Phase 3 — Mentor and insights

- AI mentor via server (explicit consent, data scopes, memory the user can see and delete)
- Weekly/monthly/yearly reports from actual data only

## Phase 4 — Life archive

- Timeline, yearly summaries, PDF export

## Principles

- No fabricated numbers, no punitive streaks, no "faith score"
- Every Quran verse and hadith shows its source
- Notifications shown in the app are exactly what is scheduled on the device
- Unfinished modules are labelled "Kommer senere"
