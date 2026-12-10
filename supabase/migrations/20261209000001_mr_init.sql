-- Medication reminder app (prefix mr_). Idempotent: safe to re-run. NEVER run `db reset` on a running env.
create extension if not exists pgcrypto;

-- ============ TABLES ============
create table if not exists mr_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  role text not null check (role in ('admin','user','follower')),
  active boolean not null default true,
  telegram_chat_id bigint,
  telegram_link_code text unique,
  telegram_link_code_at timestamptz,
  created_at timestamptz not null default now()
);

alter table mr_profiles add column if not exists telegram_link_code_at timestamptz;

create table if not exists mr_people (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  owner_profile_id uuid references mr_profiles(id) on delete set null,
  timezone text not null default 'Asia/Ho_Chi_Minh',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- followers (view-only) of a person. The owner (role user) is derived from mr_people.owner_profile_id.
create table if not exists mr_person_access (
  person_id uuid not null references mr_people(id) on delete cascade,
  profile_id uuid not null references mr_profiles(id) on delete cascade,
  primary key (person_id, profile_id)
);

create table if not exists mr_medications (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references mr_people(id) on delete cascade,
  name text not null,
  dose_text text not null default '1 viên',
  dose_qty numeric(6,2) not null default 1,
  instructions text check (instructions in ('before_meal','after_meal','with_meal','empty_stomach')),
  notes text,
  stock_qty numeric(8,2),
  low_stock_days int not null default 5,
  start_date date not null default current_date,
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists mr_schedules (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references mr_medications(id) on delete cascade,
  time_of_day time not null,
  days_of_week smallint[] not null default '{1,2,3,4,5,6,7}', -- ISO: 1=Mon .. 7=Sun
  active boolean not null default true,
  unique (medication_id, time_of_day)
);

create table if not exists mr_dose_events (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references mr_people(id) on delete cascade,
  medication_id uuid not null references mr_medications(id) on delete cascade,
  schedule_id uuid references mr_schedules(id) on delete set null,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','taken','skipped','missed')), -- 'skipped' reserved, not used in v1
  taken_at timestamptz,
  confirmed_by uuid references mr_profiles(id),
  confirmed_at timestamptz,
  reminder_count smallint not null default 0,
  last_reminded_at timestamptz,
  followers_alerted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (schedule_id, scheduled_at)
);
create index if not exists mr_dose_events_due_idx on mr_dose_events (scheduled_at) where status = 'scheduled';
create index if not exists mr_dose_events_person_idx on mr_dose_events (person_id, scheduled_at desc);

create table if not exists mr_settings (
  id boolean primary key default true check (id),
  repeat_minutes int not null default 15,
  max_repeats int not null default 2,
  alert_after_minutes int not null default 30,
  missed_after_minutes int not null default 120,
  confirm_window_hours int not null default 24,
  updated_at timestamptz not null default now()
);
insert into mr_settings (id) values (true) on conflict do nothing;

-- ============ HELPERS (used by RLS) ============
create or replace function mr_current_role() returns text
language sql stable security definer set search_path = public as $$
  select role from mr_profiles where id = auth.uid() and active
$$;

create or replace function mr_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(mr_current_role() = 'admin', false)
$$;

create or replace function mr_can_view_person(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from mr_profiles pr
    where pr.id = auth.uid() and pr.active and (
      pr.role = 'admin'
      or exists (select 1 from mr_people p where p.id = pid and p.owner_profile_id = pr.id)
      or exists (select 1 from mr_person_access a where a.person_id = pid and a.profile_id = pr.id)
    )
  )
$$;

create or replace function mr_can_confirm_person(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from mr_profiles pr
    where pr.id = auth.uid() and pr.active and (
      pr.role = 'admin'
      or (pr.role = 'user' and exists (select 1 from mr_people p where p.id = pid and p.owner_profile_id = pr.id))
    )
  )
$$;

-- ============ RLS ============
alter table mr_profiles enable row level security;
alter table mr_people enable row level security;
alter table mr_person_access enable row level security;
alter table mr_medications enable row level security;
alter table mr_schedules enable row level security;
alter table mr_dose_events enable row level security;
alter table mr_settings enable row level security;

drop policy if exists mr_profiles_select on mr_profiles;
create policy mr_profiles_select on mr_profiles for select to authenticated
  using (id = auth.uid() or mr_is_admin());
drop policy if exists mr_profiles_admin_write on mr_profiles;
create policy mr_profiles_admin_write on mr_profiles for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

drop policy if exists mr_people_select on mr_people;
create policy mr_people_select on mr_people for select to authenticated
  using (mr_can_view_person(id));
drop policy if exists mr_people_admin_write on mr_people;
create policy mr_people_admin_write on mr_people for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

drop policy if exists mr_access_select on mr_person_access;
create policy mr_access_select on mr_person_access for select to authenticated
  using (mr_is_admin() or profile_id = auth.uid());
drop policy if exists mr_access_admin_write on mr_person_access;
create policy mr_access_admin_write on mr_person_access for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

drop policy if exists mr_med_select on mr_medications;
create policy mr_med_select on mr_medications for select to authenticated
  using (mr_can_view_person(person_id));
drop policy if exists mr_med_admin_write on mr_medications;
create policy mr_med_admin_write on mr_medications for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

drop policy if exists mr_sched_select on mr_schedules;
create policy mr_sched_select on mr_schedules for select to authenticated
  using (exists (select 1 from mr_medications m where m.id = medication_id and mr_can_view_person(m.person_id)));
drop policy if exists mr_sched_admin_write on mr_schedules;
create policy mr_sched_admin_write on mr_schedules for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

-- dose events: clients may only READ. Writes happen via mr_confirm_doses() (user/admin) or service role (cron).
drop policy if exists mr_dose_select on mr_dose_events;
create policy mr_dose_select on mr_dose_events for select to authenticated
  using (mr_can_view_person(person_id));
drop policy if exists mr_dose_admin_write on mr_dose_events;
create policy mr_dose_admin_write on mr_dose_events for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

drop policy if exists mr_settings_select on mr_settings;
create policy mr_settings_select on mr_settings for select to authenticated using (true);
drop policy if exists mr_settings_admin_write on mr_settings;
create policy mr_settings_admin_write on mr_settings for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());

revoke all on mr_profiles, mr_people, mr_person_access, mr_medications, mr_schedules, mr_dose_events, mr_settings from anon;

-- ============ RPC: confirm taken (the ONLY write path for user role) ============
create or replace function mr_confirm_doses(p_event_ids uuid[], p_taken_at timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_count int;
  s mr_settings%rowtype;
begin
  v_role := mr_current_role();
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'follower' then raise exception 'forbidden'; end if;
  select * into s from mr_settings where id;
  if p_taken_at > now() + interval '5 minutes' then raise exception 'taken_at_in_future'; end if;
  if v_role <> 'admin' and p_taken_at < now() - make_interval(hours => s.confirm_window_hours) then
    raise exception 'taken_at_too_old';
  end if;

  with upd as (
    update mr_dose_events e
       set status = 'taken', taken_at = p_taken_at, confirmed_by = auth.uid(), confirmed_at = now()
     where e.id = any(p_event_ids)
       and e.status in ('scheduled','missed')
       and mr_can_confirm_person(e.person_id)
    returning e.id, e.medication_id
  ), dec as (
    update mr_medications m
       set stock_qty = greatest(0, m.stock_qty - m.dose_qty)
      from upd
     where m.id = upd.medication_id and m.stock_qty is not null
    returning m.id
  )
  select count(*) into v_count from upd;
  return v_count;
end $$;

revoke all on function mr_confirm_doses(uuid[], timestamptz) from public, anon;
grant execute on function mr_confirm_doses(uuid[], timestamptz) to authenticated;

-- ============ SERVER-ONLY FUNCTIONS (service_role, called by cron routes) ============
-- Generate dose events for the next N days (person's local timezone), and prune stale future ones.
create or replace function mr_generate_events(p_days_ahead int default 14) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from mr_dose_events e
   where e.status = 'scheduled' and e.reminder_count = 0 and e.scheduled_at > now()
     and not exists (
       select 1
         from mr_schedules s
         join mr_medications m on m.id = s.medication_id and m.active
         join mr_people p on p.id = m.person_id and p.active
        where s.id = e.schedule_id and s.active
          and (e.scheduled_at at time zone p.timezone)::time = s.time_of_day
          and extract(isodow from (e.scheduled_at at time zone p.timezone))::smallint = any(s.days_of_week)
          and (e.scheduled_at at time zone p.timezone)::date >= m.start_date
          and (m.end_date is null or (e.scheduled_at at time zone p.timezone)::date <= m.end_date)
     );

  insert into mr_dose_events (person_id, medication_id, schedule_id, scheduled_at)
  select m.person_id, m.id, s.id, ((dd.d + s.time_of_day) at time zone p.timezone)
    from mr_schedules s
    join mr_medications m on m.id = s.medication_id and m.active
    join mr_people p on p.id = m.person_id and p.active
   cross join lateral generate_series(0, p_days_ahead) as g(i)
   cross join lateral (select ((now() at time zone p.timezone)::date + g.i) as d) dd
   where s.active
     and extract(isodow from dd.d)::smallint = any(s.days_of_week)
     and dd.d >= m.start_date and (m.end_date is null or dd.d <= m.end_date)
     and ((dd.d + s.time_of_day) at time zone p.timezone) > now()
  on conflict (schedule_id, scheduled_at) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Atomically claim events that need a (re)reminder. Safe against overlapping cron runs.
create or replace function mr_claim_due_reminders()
returns table (r_event_id uuid, r_person_id uuid, r_scheduled_at timestamptz, r_reminder_no int, r_med_name text, r_dose_text text)
language plpgsql security definer set search_path = public as $$
declare s mr_settings%rowtype;
begin
  select * into s from mr_settings where id;
  return query
  with c as (
    select e.id from mr_dose_events e
     where e.status = 'scheduled'
       and e.scheduled_at <= now()
       and e.scheduled_at > now() - make_interval(mins => s.missed_after_minutes)
       and (e.reminder_count = 0
            or (e.reminder_count < 1 + s.max_repeats
                and e.last_reminded_at <= now() - make_interval(mins => s.repeat_minutes)))
     for update skip locked
  ), u as (
    update mr_dose_events e
       set reminder_count = e.reminder_count + 1, last_reminded_at = now()
      from c where e.id = c.id
    returning e.id, e.person_id, e.scheduled_at, e.reminder_count, e.medication_id
  )
  select u.id, u.person_id, u.scheduled_at, u.reminder_count::int, m.name, m.dose_text
    from u join mr_medications m on m.id = u.medication_id;
end $$;

-- Claim events that crossed the "alert followers" threshold (once per event).
drop function if exists mr_claim_follower_alerts();
create function mr_claim_follower_alerts()
returns table (r_event_id uuid, r_person_id uuid, r_scheduled_at timestamptz, r_med_name text)
language plpgsql security definer set search_path = public as $$
declare s mr_settings%rowtype;
begin
  select * into s from mr_settings where id;
  return query
  with c as (
    select e.id from mr_dose_events e
     where e.status = 'scheduled' and e.followers_alerted_at is null
       and e.scheduled_at <= now() - make_interval(mins => s.alert_after_minutes)
     for update skip locked
  ), u as (
    update mr_dose_events e set followers_alerted_at = now()
      from c where e.id = c.id
    returning e.id, e.person_id, e.scheduled_at, e.medication_id
  )
  select u.id, u.person_id, u.scheduled_at, m.name
    from u join mr_medications m on m.id = u.medication_id;
end $$;

create or replace function mr_mark_missed() returns int
language plpgsql security definer set search_path = public as $$
declare s mr_settings%rowtype; n int;
begin
  select * into s from mr_settings where id;
  update mr_dose_events
     set status = 'missed'
   where status = 'scheduled'
     and scheduled_at < now() - make_interval(mins => s.missed_after_minutes);
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function mr_generate_events(int), mr_claim_due_reminders(), mr_claim_follower_alerts(), mr_mark_missed()
  from public, anon, authenticated;
grant execute on function mr_generate_events(int), mr_claim_due_reminders(), mr_claim_follower_alerts(), mr_mark_missed()
  to service_role;

-- ============ SCHEMA LOG (which migrations this instance has applied) ============
create table if not exists mr_schema_log (
  version text primary key,
  note text,
  applied_at timestamptz not null default now()
);
alter table mr_schema_log enable row level security;
drop policy if exists mr_schema_log_admin_select on mr_schema_log;
create policy mr_schema_log_admin_select on mr_schema_log for select to authenticated using (mr_is_admin());
revoke all on mr_schema_log from anon;
insert into mr_schema_log (version, note) values ('20261209000001', 'init') on conflict do nothing;
