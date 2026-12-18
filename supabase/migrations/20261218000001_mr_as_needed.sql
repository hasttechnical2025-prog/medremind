-- M2: Thuốc dùng khi cần (as_needed) + chặn quá liều (max_per_day, min_interval_minutes) + C8.
-- Idempotent: an toàn chạy lặp lại. Cấm dùng db reset trên môi trường đang chạy.

-- 1. Cột mới trên mr_medications
alter table mr_medications add column if not exists as_needed boolean not null default false;
alter table mr_medications add column if not exists max_per_day int;
alter table mr_medications add column if not exists min_interval_minutes int;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'mr_medications_max_per_day_check'
  ) then
    alter table mr_medications
      add constraint mr_medications_max_per_day_check
      check (max_per_day is null or max_per_day >= 1);
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'mr_medications_min_interval_check'
  ) then
    alter table mr_medications
      add constraint mr_medications_min_interval_check
      check (min_interval_minutes is null or min_interval_minutes >= 1);
  end if;
end $$;

-- 2. Cột ghi nhận lý do ghi đè của admin trên mr_dose_events (null với mọi liều thường)
alter table mr_dose_events add column if not exists override_reason text;

-- 3. Cập nhật mr_generate_events: thuốc as_needed = true KHÔNG sinh lịch nhắc
create or replace function mr_generate_events(p_days_ahead int default 14) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from mr_dose_events e
   where e.status = 'scheduled' and e.reminder_count = 0 and e.scheduled_at > now()
     and not exists (
       select 1
         from mr_schedules s
         join mr_medications m on m.id = s.medication_id and m.active and not m.as_needed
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
    join mr_medications m on m.id = s.medication_id and m.active and not m.as_needed
    join mr_people p on p.id = m.person_id and p.active
   cross join lateral generate_series(0, p_days_ahead) as g(i)
   cross join lateral (select ((now() at time zone p.timezone)::date + g.i) as d) dd
   where s.active
     and extract(isodow from dd.d)::smallint = any(s.days_of_week)
     and dd.d >= m.start_date and (m.end_date is null or dd.d <= m.end_date)
     and ((dd.d + s.time_of_day) at time zone p.timezone) > now()
     and not exists (
       select 1 from mr_dose_events e2
        where e2.person_id = m.person_id
          and e2.medication_id = m.id
          and e2.scheduled_at = ((dd.d + s.time_of_day) at time zone p.timezone)
     )
  on conflict (schedule_id, scheduled_at) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- 4. RPC: ghi nhận một liều thuốc DÙNG KHI CẦN (as_needed = true), kiểm tra quá liều phía server.
-- - Vai trò follower: bị chặn ('forbidden').
-- - Vai trò user: chỉ ghi được cho người mình làm chủ; vượt max_per_day ('over_max_per_day')
--   hoặc chưa đủ min_interval_minutes ('too_soon_interval') bị chặn cứng.
-- - Vai trò admin: được ghi đè khi vượt ngưỡng NẾU có nhập p_override_reason không rỗng.
-- - Tự trừ stock_qty (nếu thuốc đang theo dõi tồn kho).
create or replace function mr_log_as_needed(
  p_medication_id uuid,
  p_taken_at timestamptz default now(),
  p_override_reason text default null
)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  s mr_settings%rowtype;
  m mr_medications%rowtype;
  v_tz text;
  v_count_day int;
  v_too_soon boolean := false;
  v_over_max boolean := false;
  v_reason text;
  v_event_id uuid;
begin
  v_role := mr_current_role();
  if v_role is null then raise exception 'not_authenticated'; end if;
  if v_role = 'follower' then raise exception 'forbidden'; end if;

  select * into s from mr_settings where id;
  if p_taken_at > now() + interval '5 minutes' then raise exception 'taken_at_in_future'; end if;
  if v_role <> 'admin' and p_taken_at < now() - make_interval(hours => s.confirm_window_hours) then
    raise exception 'taken_at_too_old';
  end if;

  select * into m from mr_medications where id = p_medication_id and active;
  if m.id is null then raise exception 'med_not_found'; end if;
  if not m.as_needed then raise exception 'med_not_as_needed'; end if;
  if not mr_can_confirm_person(m.person_id) then raise exception 'forbidden'; end if;

  select timezone into v_tz from mr_people where id = m.person_id and active;
  if v_tz is null then raise exception 'forbidden'; end if;

  -- Kiểm tra số lần tối đa trong ngày theo múi giờ địa phương của người uống (UTC+7).
  if m.max_per_day is not null then
    select count(*) into v_count_day
      from mr_dose_events e
     where e.medication_id = m.id
       and e.status = 'taken'
       and (coalesce(e.taken_at, e.scheduled_at) at time zone v_tz)::date
           = (p_taken_at at time zone v_tz)::date;
    if v_count_day >= m.max_per_day then
      v_over_max := true;
    end if;
  end if;

  -- Kiểm tra khoảng cách tối thiểu giữa hai lần uống.
  if m.min_interval_minutes is not null then
    select exists (
      select 1
        from mr_dose_events e
       where e.medication_id = m.id
         and e.status = 'taken'
         and abs(extract(epoch from (p_taken_at - coalesce(e.taken_at, e.scheduled_at)))) / 60.0
             < m.min_interval_minutes
    ) into v_too_soon;
  end if;

  v_reason := nullif(trim(coalesce(p_override_reason, '')), '');

  if v_over_max or v_too_soon then
    if v_role <> 'admin' then
      if v_over_max then raise exception 'over_max_per_day'; end if;
      raise exception 'too_soon_interval';
    end if;
    if v_reason is null then
      raise exception 'override_reason_required';
    end if;
  else
    v_reason := null;
  end if;

  insert into mr_dose_events (
    person_id, medication_id, schedule_id, scheduled_at,
    status, taken_at, confirmed_by, confirmed_at, override_reason
  ) values (
    m.person_id, m.id, null, p_taken_at,
    'taken', p_taken_at, auth.uid(), now(), v_reason
  ) returning id into v_event_id;

  if m.stock_qty is not null then
    update mr_medications
       set stock_qty = greatest(0, stock_qty - dose_qty)
     where id = m.id;
  end if;

  return v_event_id;
end $$;

revoke all on function mr_log_as_needed(uuid, timestamptz, text) from public, anon;
grant execute on function mr_log_as_needed(uuid, timestamptz, text) to authenticated;

insert into mr_schema_log (version, note)
  values ('20261218000001', 'as-needed meds + overdose guard (M2)') on conflict do nothing;
