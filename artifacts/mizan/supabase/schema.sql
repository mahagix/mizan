-- MIZAN — planned Supabase schema (Phase 2 sync).
-- Not applied yet: Phase 1 runs in local mode on the device.
-- Mirrors lib/types.ts so local data can be migrated without reshaping.
-- Every table has Row Level Security enabled. Private data (journal, habits,
-- completions, tasks, reminders, profile) is only visible to its owner.
-- Household data is visible to adult members of the same household.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- households
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  -- null for child profiles (children have no account)
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  role text not null check (role in ('adult', 'child')),
  managed_by uuid references public.household_members(id) on delete set null,
  birth_date date,
  color text not null default '#455A49',
  created_at timestamptz not null default now(),
  constraint child_has_no_account check (role = 'adult' or user_id is null)
);
create index on public.household_members (household_id);
create unique index on public.household_members (user_id) where user_id is not null;

-- Helper: households where the current user is an adult member.
create or replace function public.my_household_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select household_id from public.household_members
  where user_id = auth.uid() and role = 'adult'
$$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  member_id uuid references public.household_members(id) on delete set null,
  name text not null,
  values text[] not null default '{}',
  ambitions text not null default '',
  work_start time, work_end time,
  work_days smallint[] not null default '{1,2,3,4,5}',
  wake_time time, sleep_time time,
  family_responsibilities text not null default '',
  fitness_goals text not null default '',
  financial_goals text not null default '',
  education_goals text not null default '',
  spiritual_goals text not null default '',
  reminder_frequency text not null default 'balanced' check (reminder_frequency in ('minimal','balanced','frequent')),
  coaching_style text not null default 'balanced' check (coaching_style in ('gentle','balanced','direct')),
  settings jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.life_plan_sections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  items text[] not null default '{}',
  position int not null default 0
);

-- ---------------------------------------------------------------- habits
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  routine text not null check (routine in ('morning','day','evening','weekend','holiday')),
  days smallint[] not null default '{}',
  reminder_time time,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.habit_completions (
  habit_id uuid not null references public.habits(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  primary key (habit_id, day)
);

create table public.day_modes (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  mode text not null check (mode in ('rest','ill','vacation')),
  primary key (user_id, day)
);

-- ---------------------------------------------------------------- calendar
create table public.event_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete cascade,
  category_id uuid references public.event_categories(id) on delete set null,
  title text not null,
  date date not null,
  all_day boolean not null default false,
  start_time time, end_time time,
  recurrence text not null default 'none' check (recurrence in ('none','daily','weekly','monthly','yearly')),
  reminder_minutes int,
  visibility text not null default 'private' check (visibility in ('private','family')),
  member_ids uuid[] not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint family_needs_household check (visibility = 'private' or household_id is not null)
);
create index on public.events (owner_id, date);
create index on public.events (household_id) where visibility = 'family';

-- ---------------------------------------------------------------- tasks, priorities, reminders
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  due_date date,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.daily_priorities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  text text not null,
  done boolean not null default false,
  position smallint not null check (position between 0 and 2)
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  time time not null,
  repeat text not null check (repeat in ('once','daily','weekdays','weekly')),
  date date not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- journal (always private)
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('entry','intention','reflection','gratitude','lesson','decision','achievement')),
  title text not null default '',
  body text not null default '',
  tags text[] not null default '{}',
  -- storage object paths in a private bucket "journal-photos/<user_id>/..."
  photo_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.journal_entries (user_id, date desc);

-- ---------------------------------------------------------------- RLS
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.profiles enable row level security;
alter table public.life_plan_sections enable row level security;
alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.day_modes enable row level security;
alter table public.event_categories enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.daily_priorities enable row level security;
alter table public.reminders enable row level security;
alter table public.journal_entries enable row level security;

-- Owner-only tables
do $$
declare t text;
begin
  foreach t in array array['life_plan_sections','habits','habit_completions','day_modes','event_categories','tasks','daily_priorities','reminders','journal_entries'] loop
    execute format('create policy "%1$s_owner_all" on public.%1$I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

create policy profiles_owner_all on public.profiles
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Households: adult members can read and rename. Creation goes through an RPC
-- (not included) that inserts the household and the creator as adult member.
create policy households_member_select on public.households
  for select using (id in (select public.my_household_ids()));
create policy households_member_update on public.households
  for update using (id in (select public.my_household_ids()));

-- Members: adults in the household can read and manage members (incl. child profiles).
create policy members_select on public.household_members
  for select using (household_id in (select public.my_household_ids()));
create policy members_write on public.household_members
  for all using (household_id in (select public.my_household_ids()))
  with check (household_id in (select public.my_household_ids()));

-- Events: owner has full access; family events are readable by adult household members.
create policy events_owner_all on public.events
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy events_family_select on public.events
  for select using (visibility = 'family' and household_id in (select public.my_household_ids()));
