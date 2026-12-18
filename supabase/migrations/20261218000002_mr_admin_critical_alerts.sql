-- M3: Admin nhận cảnh báo khi có thuốc quan trọng quá giờ chưa xác nhận.
-- Idempotent: an toàn chạy lặp lại. Cấm dùng db reset trên môi trường đang chạy.

-- 1. Tùy chọn nhận cảnh báo thuốc quan trọng cho tài khoản admin (mặc định bật)
alter table mr_profiles add column if not exists notify_critical_admin boolean not null default true;

-- 2. Cờ chống gửi trùng cảnh báo admin trên mỗi liều (tách riêng với followers_alerted_at)
alter table mr_dose_events add column if not exists admin_alerted_at timestamptz;

-- 3. Mở rộng RPC mr_set_my_prefs: giữ nguyên tương thích 3 tham số cũ, thêm p_notify_critical_admin
drop function if exists mr_set_my_prefs(boolean, boolean, boolean);
create or replace function mr_set_my_prefs(
  p_large_text boolean default null,
  p_notify_push boolean default null,
  p_notify_telegram boolean default null,
  p_notify_critical_admin boolean default null
)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_role text;
begin
  v_role := mr_current_role();
  if v_role is null then raise exception 'not_authenticated'; end if;
  update mr_profiles
     set large_text            = coalesce(p_large_text, large_text),
         notify_push           = coalesce(p_notify_push, notify_push),
         notify_telegram       = coalesce(p_notify_telegram, notify_telegram),
         notify_critical_admin = case
           when v_role = 'admin' then coalesce(p_notify_critical_admin, notify_critical_admin)
           else notify_critical_admin
         end
   where id = auth.uid();
end $$;
revoke all on function mr_set_my_prefs(boolean, boolean, boolean, boolean) from public, anon;
grant execute on function mr_set_my_prefs(boolean, boolean, boolean, boolean) to authenticated;

-- 4. RPC server-only: claim nguyên tử các liều THUỐC QUAN TRỌNG quá mốc critical_alert_after_minutes
--    chưa xác nhận để báo admin (tối đa một lần mỗi liều, không gửi trùng khi cron chạy chồng).
drop function if exists mr_claim_admin_critical_alerts();
create function mr_claim_admin_critical_alerts()
returns table (
  r_event_id uuid,
  r_person_id uuid,
  r_scheduled_at timestamptz,
  r_med_name text
)
language plpgsql security definer set search_path = public as $$
declare s mr_settings%rowtype;
begin
  select * into s from mr_settings where id;
  return query
  with c as (
    select e.id from mr_dose_events e
      join mr_medications m on m.id = e.medication_id
     where e.status = 'scheduled'
       and e.admin_alerted_at is null
       and m.active
       and m.is_critical
       and e.scheduled_at <= now() - make_interval(
             mins => least(s.alert_after_minutes, s.critical_alert_after_minutes)
           )
     for update of e skip locked
  ), u as (
    update mr_dose_events e set admin_alerted_at = now()
      from c where e.id = c.id
    returning e.id, e.person_id, e.scheduled_at, e.medication_id
  )
  select u.id, u.person_id, u.scheduled_at, m.name
    from u join mr_medications m on m.id = u.medication_id;
end $$;

revoke all on function mr_claim_admin_critical_alerts() from public, anon, authenticated;
grant execute on function mr_claim_admin_critical_alerts() to service_role;

insert into mr_schema_log (version, note)
  values ('20261218000002', 'admin critical-med alerts (M3)') on conflict do nothing;
