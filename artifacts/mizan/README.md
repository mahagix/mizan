# MIZAN — Personal and Family Life Operating System

**Tro · Disciplin · Balance**

A calm, Islam-based app for planning your day, building habits, keeping a journal and coordinating family life. Native iPhone app (Expo / React Native), entirely in Danish.

## Status: Phase 1 (local mode)

All data is stored on the device (AsyncStorage, photos in the app's document folder). Use *Indstillinger → Gem sikkerhedskopi* to keep a copy, and to move data from Expo Go to a standalone build. There is no server, login or sync yet — the app says so clearly under *Mit liv → Indstillinger*. See `PROJECT_PLAN.md` for what comes next.

## Running

```bash
pnpm install
# The Replit workflow "artifacts/mizan: expo" starts the Metro dev server.
pnpm --filter @workspace/mizan run typecheck
pnpm --filter @workspace/mizan run test
```

### Testing on iPhone

1. Install **Expo Go** from the App Store.
2. In Replit, open the preview URL menu and scan the QR code with the iPhone camera.
3. The app opens in Expo Go. Notifications, Face ID and photo picking only work on the phone, not in the web preview.

## Setup for cloud (later)

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Copy `.env.example` and fill in `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
3. The AI mentor key belongs on the API server as a secret, never in the app.

## Documents

- `PROJECT_PLAN.md` — phases and scope
- `ARCHITECTURE.md` — structure, data model, notifications, privacy
- `CHANGELOG.md` — changes
- `supabase/schema.sql` — planned database schema with Row Level Security
