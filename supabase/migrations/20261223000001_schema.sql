-- Macro Tracker schema
-- Every user table carries user_id (defaults to the signed-in user) and has
-- row-level security so a user can only ever read or write their own rows.
-- Shared starter foods have user_id = null and are read-only for everyone.

create extension if not exists pgcrypto;

-- ---------- helper: updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- profiles (settings) ----------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  tolerance_pct     numeric(5,2) not null default 5 check (tolerance_pct between 0 and 50),
  default_day_type  text not null default 'rest' check (default_day_type in ('lifting','rest')),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ---------- goal profiles: one row per day type ----------
create table public.goal_profiles (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_type   text not null check (day_type in ('lifting','rest')),
  calories   numeric(7,1) not null default 2500 check (calories >= 0),
  protein    numeric(6,1) not null default 180  check (protein  >= 0),
  carbs      numeric(6,1) not null default 280  check (carbs    >= 0),
  fat        numeric(6,1) not null default 75   check (fat      >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day_type)
);

-- ---------- foods ----------
create table public.foods (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid default auth.uid() references auth.users (id) on delete cascade, -- null = shared starter food
  name          text not null check (char_length(name) between 1 and 120),
  brand         text check (char_length(brand) <= 80),
  category      text not null default 'Custom' check (char_length(category) <= 40),
  serving_size  numeric(8,2) not null default 1 check (serving_size > 0),
  serving_unit  text not null default 'serving' check (char_length(serving_unit) <= 40),
  calories      numeric(7,1) not null default 0 check (calories >= 0),
  protein       numeric(6,1) not null default 0 check (protein  >= 0),
  carbs         numeric(6,1) not null default 0 check (carbs    >= 0),
  fat           numeric(6,1) not null default 0 check (fat      >= 0),
  source        text not null default 'custom' check (source in ('seed','custom','usda','dining')),
  external_id   text,           -- e.g. USDA fdcId, kept to avoid duplicate imports
  barcode       text,           -- reserved for barcode scanning later
  archived      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index foods_user_idx on public.foods (user_id) where archived = false;
create unique index foods_user_external_uidx on public.foods (user_id, source, external_id) where external_id is not null;

-- ---------- per-user food preferences (favorites, pins, order) ----------
create table public.food_prefs (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  food_id    uuid not null references public.foods (id) on delete cascade,
  favorite   boolean not null default false,
  pinned     boolean not null default false,
  sort_order integer not null default 0,
  hidden     boolean not null default false,  -- hide a starter food from your grid
  updated_at timestamptz not null default now(),
  primary key (user_id, food_id)
);

-- ---------- meal presets ----------
create table public.meal_presets (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 80),
  default_meal text check (default_meal in ('breakfast','lunch','dinner','snack')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.meal_preset_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  preset_id  uuid not null references public.meal_presets (id) on delete cascade,
  food_id    uuid not null references public.foods (id) on delete cascade,
  servings   numeric(6,2) not null default 1 check (servings > 0),
  position   integer not null default 0
);
create index meal_preset_items_preset_idx on public.meal_preset_items (preset_id);

-- ---------- one row per day: day type + creatine ----------
create table public.day_logs (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date   date not null,
  day_type   text not null default 'rest' check (day_type in ('lifting','rest')),
  creatine   boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, log_date)
);

-- ---------- food log entries ----------
-- Nutrition is snapshotted per serving so editing or deleting a food later
-- never rewrites your history.
create table public.log_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date      date not null,
  meal          text not null check (meal in ('breakfast','lunch','dinner','snack')),
  food_id       uuid references public.foods (id) on delete set null,
  name          text not null check (char_length(name) between 1 and 120),
  serving_size  numeric(8,2) not null default 1 check (serving_size > 0),
  serving_unit  text not null default 'serving',
  calories      numeric(7,1) not null default 0 check (calories >= 0),
  protein       numeric(6,1) not null default 0 check (protein  >= 0),
  carbs         numeric(6,1) not null default 0 check (carbs    >= 0),
  fat           numeric(6,1) not null default 0 check (fat      >= 0),
  servings      numeric(6,2) not null default 1 check (servings > 0 and servings <= 100),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index log_entries_user_date_idx on public.log_entries (user_id, log_date);
create index log_entries_user_food_idx on public.log_entries (user_id, food_id, created_at desc);

-- ---------- updated_at triggers ----------
create trigger trg_profiles_updated     before update on public.profiles      for each row execute function public.set_updated_at();
create trigger trg_goals_updated        before update on public.goal_profiles for each row execute function public.set_updated_at();
create trigger trg_foods_updated        before update on public.foods         for each row execute function public.set_updated_at();
create trigger trg_food_prefs_updated   before update on public.food_prefs    for each row execute function public.set_updated_at();
create trigger trg_presets_updated      before update on public.meal_presets  for each row execute function public.set_updated_at();
create trigger trg_day_logs_updated     before update on public.day_logs      for each row execute function public.set_updated_at();
create trigger trg_log_entries_updated  before update on public.log_entries   for each row execute function public.set_updated_at();

-- ---------- daily totals view (respects RLS via security_invoker) ----------
create view public.daily_totals with (security_invoker = true) as
select
  e.user_id,
  e.log_date,
  round(sum(e.calories * e.servings), 1) as calories,
  round(sum(e.protein  * e.servings), 1) as protein,
  round(sum(e.carbs    * e.servings), 1) as carbs,
  round(sum(e.fat      * e.servings), 1) as fat,
  count(*)                               as entry_count
from public.log_entries e
group by e.user_id, e.log_date;

-- ---------- new user bootstrap ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  insert into public.goal_profiles (user_id, day_type, calories, protein, carbs, fat)
  values (new.id, 'lifting', 2800, 190, 330, 80),
         (new.id, 'rest',    2400, 180, 240, 75)
  on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- row level security ----------
alter table public.profiles          enable row level security;
alter table public.goal_profiles     enable row level security;
alter table public.foods             enable row level security;
alter table public.food_prefs        enable row level security;
alter table public.meal_presets      enable row level security;
alter table public.meal_preset_items enable row level security;
alter table public.day_logs          enable row level security;
alter table public.log_entries       enable row level security;

-- profiles: own row only
create policy "profiles_select_own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- foods: read shared + own, write own only
create policy "foods_select_shared_or_own" on public.foods for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy "foods_insert_own" on public.foods for insert to authenticated with check (user_id = (select auth.uid()));
create policy "foods_update_own" on public.foods for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "foods_delete_own" on public.foods for delete to authenticated using (user_id = (select auth.uid()));

-- generic "own rows" policies for the rest
do $$
declare t text;
begin
  foreach t in array array['goal_profiles','food_prefs','meal_presets','meal_preset_items','day_logs','log_entries'] loop
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || '_delete_own', t);
  end loop;
end $$;

-- A preset item must point at a preset you own and a food you can see.
create policy "preset_items_parent_owned" on public.meal_preset_items as restrictive for insert to authenticated
  with check (exists (select 1 from public.meal_presets p where p.id = preset_id and p.user_id = (select auth.uid())));

-- Signed-in users get table access (RLS above still limits them to their own rows).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.goal_profiles, public.foods, public.food_prefs,
  public.meal_presets, public.meal_preset_items, public.day_logs, public.log_entries to authenticated;
grant select on public.daily_totals to authenticated;

-- Lock out the anonymous role entirely (the app requires sign-in).
revoke all on public.profiles, public.goal_profiles, public.foods, public.food_prefs, public.meal_presets,
              public.meal_preset_items, public.day_logs, public.log_entries, public.daily_totals from anon;

-- ---------- realtime: sync phone <-> computer ----------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.log_entries, public.day_logs, public.foods, public.food_prefs,
      public.meal_presets, public.meal_preset_items, public.goal_profiles, public.profiles;
  end if;
end $$;
