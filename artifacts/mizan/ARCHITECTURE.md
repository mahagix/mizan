# MIZAN — Architecture (Phase 1)

## Overview

Expo Router app (SDK 58). No backend in Phase 1; all state lives in one React context persisted to AsyncStorage.

```
app/
  _layout.tsx            fonts, providers, stack (modals + pushed pages)
  onboarding.tsx         10-step onboarding
  (tabs)/                I dag · Kalender · Mentor · Dagbog · Mit liv
  event|habit|journal|reminder|member/[id].tsx   editors (id = "new" to create)
  habits, family, life-plan, profile, notifications, settings, tasks, module/[key]
components/
  ui.tsx                 design system primitives
  Screen.tsx             TabScreen (large title) and FormScreen (keyboard aware)
  AppGate.tsx            loading, load error, biometric lock overlay
  confirm.ts             cross-platform destructive confirm
  pickers.tsx            DateField / TimeField (native picker; text field on web)
  ToastHost.tsx          short "Gemt" confirmations (lib/toast.ts), hidden when the app is covered
context/AppStore.tsx     state, actions, persistence, notification resync
lib/                     pure logic (tested in lib/__tests__)
  types.ts               data model (mirrors supabase/schema.sql)
  date.ts                Danish formatting, parsing, recurrence
  habits.ts              due rules, progress, stats
  prayer.ts              prayer-time calculation (PrayTimes method)
  notificationPlan.ts    pure planner: which notifications should exist
  notifications.ts       applies the plan with expo-notifications
  journal.ts, content.ts, defaults.ts, modules.ts
```

## State and persistence

- Main key `mizan.state.v1` in AsyncStorage. Writes are debounced (300 ms), serialised, flushed when the app leaves the foreground, and retried with a visible warning if they fail (`lib/persist.ts`).
- `lib/migrate.ts` validates and migrates on load. Damaged or repaired data is copied to `mizan.state.damaged.*` before anything is saved; data from a newer version is left untouched. Add a `migrations` step when `schemaVersion` changes.
- `mizan.state.lastgood` holds the data from the last successful start; `mizan.state.prerestore` the data from before the latest restore.
- Journal photos are copied to `<documents>/journal-photos/` and referenced by relative path.
- Backups (`lib/backup.ts`) are one unencrypted JSON file with all data and photos. Restore validates, confirms, copies current data first and keeps this phone's lock setting.
- Content is never logged.

## Notifications

- `lib/notificationPlan.ts` (pure) lists what should be pending. Daily and weekly reminders, and recurring events that iOS can express, use native repeating triggers, so they keep firing without the app being opened and follow the phone's clock across daylight saving.
- `lib/notificationSync.ts` compares that with what the phone has, by stable id and signature. Only differences are cancelled or scheduled, one run at a time. Failures are reported and retried at the next run.
- `lib/notifications.ts` stores the trigger with each notification, because iOS does not return fire dates.
- Runs after data changes, and when the app leaves or returns to the foreground.

### Limits
- iOS keeps 64 pending notifications; MIZAN uses at most 60, soonest first.
- Rules iOS cannot repeat get the next 4 dates, renewed when the app is opened: monthly events on day 29-31, reminders that cross a month start, yearly events on 29 February, series starting later than their next repeat time, and holiday habits (marked days only).
- Completing or pausing a habit replaces today's repeat with one for the following week.
- One-off notifications are fixed instants. After a time zone change they are corrected when the app is next opened.
- The daily maximum applies to habits, morning, evening and weekly review. Reminders you create and calendar reminders are not capped.
- Tasks have no reminders. There are no prayer reminders; prayer times are display only.

## Prayer times

Computed on-device with the PrayTimes algorithm; MWL default, Copenhagen default location. When the sun never reaches the Fajr/Isha angle (or the time falls outside the night portion), the angle-based high-latitude rule is used. The UI states that times are calculated and the local mosque calendar takes precedence.

## Privacy

- Journal is always private. Only events marked "Familie" are family-visible.
- Child profiles have no account and are managed by an adult.
- Optional Face ID / passcode lock on open and after 1 minute in the background. Rules in `lib/appLock.ts`; one prompt at a time (`lib/authenticate.ts`).
- Navigation is not mounted until the first unlock. Later, screens stay mounted (unsaved text is kept) under two covers: an iOS window overlay, plus a cover inside every screen (`ScreenCover` via `screenLayout`) for pop-ups presented afterwards.
- A privacy cover is shown whenever the app is not active, with or without the lock.
- Turning the lock off and deleting all data (with the lock on) require authentication. Restore and undo keep this phone's lock setting. Recovery actions require authentication if the phone can provide it.
- Backup, restore and delete-all are in Settings; restore is also offered at onboarding.

## Authentication

Phase 1 uses a local profile plus optional biometric lock. Phase 2 adds Supabase Auth; `supabase/schema.sql` describes tables and RLS policies.
