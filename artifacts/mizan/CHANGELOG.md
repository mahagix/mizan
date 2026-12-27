# Changelog

## 0.6.0 — Interactive controls

- Calendar and time pickers with quick choices instead of typed dates and times
- Animated checkmarks and progress, short confirmations, haptics
- Tappable dashboard cards, larger touch targets and VoiceOver labels

## 0.5.0 — Recovery and iOS build settings

- Crash screen in Danish with "save a copy of my data" (authenticated when the lock is on)
- Habits created just after midnight count from the correct day
- iOS: unused location, motion, camera and microphone permissions removed; app language declared as Danish
- Removed the unused expo-location package

## 0.4.0 — Reliable reminders

- Scheduled list shows correct times in order
- Scheduling no longer overlaps or duplicates; failures are shown and retried
- Daily, weekly and recurring reminders use native repeats and no longer stop after 7 days
- New option to hide notification content on the lock screen
- Clear guidance when permission is missing

## 0.3.0 — Lock and privacy

- The lock covers all screens, pop-ups and open editors; nothing private is mounted before the first unlock
- Privacy cover in the app switcher
- Turning the lock off requires authentication; no more double prompts

## 0.2.0 — Data safety

### Added
- Backup file with photos, restore (also from onboarding) and undo of the latest restore
- Recovery screen for data that cannot be opened
- Confirmation before discarding unsaved changes in editors

### Fixed
- Failed saves are reported and retried; changes are saved when the app goes to the background
- Stored data is validated, and originals are kept before repair
- Journal photos are kept in permanent storage instead of the temporary cache

## 0.1.0 — 2026-12-15 — Phase 1

### Added
- Danish Expo app with five tabs: I dag, Kalender, Mentor, Dagbog, Mit liv
- 10-step onboarding generating profile, household, habits and an editable life plan
- Dashboard with daily verse/hadith (with source), priorities, agenda, routines, prayer times, reminders, tasks, family
- Habit tracker with routines, weekdays, rest/ill/vacation days and 30-day stats (no streaks)
- Calendar with day, week, month and year views, categories, recurrence, reminders and family visibility
- Journal with entry types, tags, photos, search and filters
- Tasks, custom reminders, local notifications with quiet hours and a scheduled list
- Family household with adults and child profiles
- Settings: dashboard sections, prayer settings, Face ID lock, export, delete all data
- Unit tests (Vitest) for core logic
- Planned Supabase schema with Row Level Security
