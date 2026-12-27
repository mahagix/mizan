# MIZAN

Islam-based personal and family life app in Danish ("Tro · Disciplin · Balance"): daily dashboard, habits, calendar, journal, notifications and family household. Phase 1 runs fully on-device (local mode).

## Run & Operate

- Workflow `artifacts/mizan: expo` — Expo dev server (scan QR in Expo Go on iPhone)
- `pnpm --filter @workspace/mizan run typecheck`
- `pnpm --filter @workspace/mizan run test` — Vitest unit tests for `lib/` (runs with TZ=Europe/Copenhagen)
- `pnpm run typecheck` — full typecheck across all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo SDK 58, expo-router, AsyncStorage, expo-notifications, expo-local-authentication, expo-image-picker
- API server scaffold exists (`artifacts/api-server`) but MIZAN does not use it yet

## Where things live

- `artifacts/mizan/` — the app; see its `README.md`, `ARCHITECTURE.md`, `PROJECT_PLAN.md`, `CHANGELOG.md`
- Data model: `artifacts/mizan/lib/types.ts`; planned cloud schema with RLS: `artifacts/mizan/supabase/schema.sql`
- Theme: `artifacts/mizan/constants/colors.ts`; UI primitives: `artifacts/mizan/components/ui.tsx`

## Architecture decisions

- Phase 1 is local-only (AsyncStorage, key `mizan.state.v1`); "auth" = local profile + optional Face ID. Supabase/AI are documented future work, no credentials invented.
- Notifications are derived by a pure planner (`lib/notificationPlan.ts`) and fully re-applied on every change/foreground, so the in-app list always equals what the OS has scheduled.
- Quiet hours apply to all categories except explicit calendar reminders.
- Dates and times use the native picker (`components/pickers.tsx`); values stay DD.MM.ÅÅÅÅ / TT:MM strings so validation and saving are unchanged. Web preview falls back to text fields.

## Product

- All UI in Danish. No fabricated stats, no streaks, no faith score. Every Quran verse/hadith shows a source; Danish wordings are labelled renderings of meaning.
- Unbuilt modules are shown as "Kommer senere".

## User preferences

- Palette: bg #F4F1E8, cards #FFF, primary #455A49, secondary #728B70, accent #B7A58A, text #252B27/#657064. No emojis.

## Gotchas

- Notifications, Face ID and photo picking do nothing in the web preview; test on a phone via Expo Go.
