-- v1 clinical-safety additions: prescriptions, medication safety fields, critical-medication alerts,
-- self-service preferences RPC. Idempotent.

-- ===== prescriptions (đơn thuốc / đợt điều trị) =====
create table if not exists mr_prescriptions (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references mr_people(id) on delete cascade,
  title text not null,                 -- ví dụ: "Đơn ngày 10/12/2026". KHÔNG ghi tên bệnh.
  issued_on date not null default current_date,
  issuer text,                         -- nơi cấp / bác sĩ (tùy chọn)
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists mr_prescriptions_person_idx on mr_prescriptions (person_id, issued_on desc);

alter table mr_prescriptions enable row level security;
drop policy if exists mr_rx_select on mr_prescriptions;
create policy mr_rx_select on mr_prescriptions for select to authenticated
  using (mr_can_view_person(person_id));
drop policy if exists mr_rx_admin_write on mr_prescriptions;
create policy mr_rx_admin_write on mr_prescriptions for all to authenticated
  using (mr_is_admin()) with check (mr_is_admin());
revoke all on mr_prescriptions from anon;

-- ===== medication safety fields =====
alter table mr_medications add column if not exists prescription_id uuid references mr_prescriptions(id) on delete set null;
alter table mr_medications add column if not exists appearance text;        -- "viên tròn trắng, vỉ xanh" (chống nhầm thuốc giống nhau)
alter table mr_medications add column if not exists missed_dose_note text;  -- admin nhập theo lời dặn bác sĩ/dược sĩ; app chỉ hiển thị nguyên văn
alter table mr_medications add column if not exists is_critical boolean not null default false; -- quên là nguy hiểm: báo người theo dõi sớm hơn
create index if not exists mr_medications_rx_idx on mr_medications (prescription_id);

alter table mr_settings add column if not exists critical_alert_after_minutes int not null default 15;

-- ===== display preference =====
alter table mr_profiles add column if not exists large_text boolean not null default false;

-- ===== self-service preferences (users cannot UPDATE mr_profiles directly) =====
create or replace function mr_set_my_prefs(p_large_text boolean default null, p_notify_push boolean default null, p_notify_telegram boolean default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if mr_current_role() is null then raise exception 'not_authenticated'; end if;
  update mr_profiles
     set large_text      = coalesce(p_large_text, large_text),
         notify_push     = coalesce(p_notify_push, notify_push),
         notify_telegram = coalesce(p_notify_telegram, notify_telegram)
   where id = auth.uid();
end $$;
revoke all on function mr_set_my_prefs(boolean, boolean, boolean) from public, anon;
grant execute on function mr_set_my_prefs(boolean, boolean, boolean) to authenticated;

-- ===== follower alerts: critical medications alert earlier =====
drop function if exists mr_claim_follower_alerts();
create function mr_claim_follower_alerts()
returns table (r_event_id uuid, r_person_id uuid, r_scheduled_at timestamptz, r_med_name text, r_is_critical boolean)
language plpgsql security definer set search_path = public as $$
declare s mr_settings%rowtype;
begin
  select * into s from mr_settings where id;
  return query
  with c as (
    select e.id from mr_dose_events e
      join mr_medications m on m.id = e.medication_id
     where e.status = 'scheduled' and e.followers_alerted_at is null
       and e.scheduled_at <= now() - make_interval(mins =>
             case when m.is_critical then least(s.alert_after_minutes, s.critical_alert_after_minutes)
                  else s.alert_after_minutes end)
     for update of e skip locked
  ), u as (
    update mr_dose_events e set followers_alerted_at = now()
      from c where e.id = c.id
    returning e.id, e.person_id, e.scheduled_at, e.medication_id
  )
  select u.id, u.person_id, u.scheduled_at, m.name, m.is_critical
    from u join mr_medications m on m.id = u.medication_id;
end $$;
revoke all on function mr_claim_follower_alerts() from public, anon, authenticated;
grant execute on function mr_claim_follower_alerts() to service_role;

insert into mr_schema_log (version, note) values ('20261210000002', 'v1 clinical safety') on conflict do nothing;
