-- RLS checks: run after migrations. Any failure raises an exception.
\set ON_ERROR_STOP on
insert into auth.users values ('11111111-1111-1111-1111-111111111111','a@x.com'),('22222222-2222-2222-2222-222222222222','b@x.com');

do $$ begin
  assert (select count(*) from public.goal_profiles) = 4, 'new-user trigger should create 2 goal rows per user';
  assert (select count(*) from public.profiles) = 2, 'profiles created';
  assert (select count(*) from public.foods where user_id is null) > 250, 'seed foods loaded';
end $$;

-- ===== user A =====
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', false);
insert into public.foods (name, calories, protein, carbs, fat) values ('A secret shake', 300, 40, 20, 5);
insert into public.log_entries (log_date, meal, name, calories, protein, carbs, fat, servings)
  values ('2026-12-23','breakfast','A secret shake',300,40,20,5,2);
insert into public.day_logs (log_date, day_type, creatine) values ('2026-12-23','lifting',true);
insert into public.meal_presets (name) values ('A preset');

do $$ begin
  assert (select count(*) from public.foods where user_id is not null) = 1, 'A sees own custom food';
  assert (select calories from public.daily_totals where log_date='2026-12-23') = 600, 'daily totals = 300*2';
end $$;

-- A cannot edit a shared starter food
update public.foods set calories = 1 where user_id is null;
do $$ begin
  assert (select count(*) from public.foods where user_id is null and calories = 1) = 0, 'shared foods are read-only';
end $$;

-- ===== user B =====
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.foods where user_id is not null) = 0, 'B cannot see A foods';
  assert (select count(*) from public.log_entries) = 0, 'B cannot see A log';
  assert (select count(*) from public.daily_totals) = 0, 'B cannot see A totals (security_invoker view)';
  assert (select count(*) from public.day_logs) = 0, 'B cannot see A day logs';
  assert (select count(*) from public.goal_profiles) = 2, 'B sees only own goals';
end $$;

update public.log_entries set servings = 99;      -- affects 0 rows
delete from public.log_entries;                    -- affects 0 rows

-- B cannot insert rows owned by A
do $$ begin
  begin
    insert into public.log_entries (user_id, log_date, meal, name) values ('11111111-1111-1111-1111-111111111111','2026-12-23','lunch','spoof');
    raise exception 'spoofed insert should have failed';
  exception when insufficient_privilege then null; end;
end $$;

-- B cannot attach an item to A's preset
do $$ declare pid uuid; fid uuid; begin
  reset role;
  select id into pid from public.meal_presets limit 1;
  select id into fid from public.foods where user_id is null limit 1;
  set role authenticated;
  perform set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', false);
  begin
    insert into public.meal_preset_items (preset_id, food_id) values (pid, fid);
    raise exception 'cross-user preset item should have failed';
  exception when insufficient_privilege then null; end;
end $$;

-- ===== anon =====
reset role;
set role anon;
do $$ begin
  begin
    perform count(*) from public.foods;
    raise exception 'anon should have no access';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
do $$ begin
  assert (select servings from public.log_entries limit 1) = 2, 'A entry untouched by B';
end $$;
select 'ALL RLS TESTS PASSED' as result;
