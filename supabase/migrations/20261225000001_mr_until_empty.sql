-- Thêm chế độ "Đến khi hết" (until_empty) cho thuốc: uống đến khi hết hộp/đơn, không nhắc mua thêm.
-- Idempotent: an toàn chạy lại. KHÔNG dùng db reset.
-- Cập nhật RPC mr_claim_low_stock():
--   1. Bỏ qua thuốc until_empty = true và thuốc as_needed = true.
--   2. Với thuốc có end_date (đợt ngắn ngày): bỏ qua nếu đợt đã kết thúc hoặc tồn kho hiện tại đã đủ
--      dùng đến hết end_date (không báo mua thêm khi đã đủ thuốc cho đợt).

alter table mr_medications add column if not exists until_empty boolean not null default false;

create or replace function mr_claim_low_stock()
returns table (
  r_med_id uuid,
  r_person_id uuid,
  r_person_name text,
  r_med_name text,
  r_unit text,
  r_stock_qty numeric,
  r_days_left int
)
language plpgsql security definer set search_path = public as $$
begin
  -- Reset cờ cho thuốc KHÔNG còn ở mức cần nhắc mua (ngừng / hết kho / nạp thêm / bỏ lịch /
  -- chuyển sang "đến khi hết" / dùng khi cần / đã đủ thuốc cho đợt có end_date).
  update mr_medications m
     set low_stock_notified_at = null
    from mr_people p
   where p.id = m.person_id
     and m.low_stock_notified_at is not null
     and (
       not m.active
       or m.as_needed
       or m.until_empty
       or m.stock_qty is null
       or (m.end_date is not null and m.end_date < (now() at time zone p.timezone)::date)
       or coalesce((
            select sum(coalesce(array_length(s.days_of_week, 1), 0))::numeric
              from mr_schedules s where s.medication_id = m.id and s.active
          ), 0) = 0
       or floor(
            m.stock_qty / nullif(
              m.dose_qty * (
                select sum(coalesce(array_length(s.days_of_week, 1), 0))::numeric
                  from mr_schedules s where s.medication_id = m.id and s.active
              ) / 7.0, 0)
          ) > m.low_stock_days
       or (
         m.end_date is not null
         and ((now() at time zone p.timezone)::date + floor(
            m.stock_qty / nullif(
              m.dose_qty * (
                select sum(coalesce(array_length(s.days_of_week, 1), 0))::numeric
                  from mr_schedules s where s.medication_id = m.id and s.active
              ) / 7.0, 0)
         )::int) >= m.end_date
       )
     );

  return query
  with cand as (
    select
      m.id, m.person_id, p.display_name as person_name,
      m.name, m.unit, m.stock_qty, m.low_stock_days, m.end_date,
      (now() at time zone p.timezone)::date as local_today,
      m.dose_qty * (
        select sum(coalesce(array_length(s.days_of_week, 1), 0))::numeric
          from mr_schedules s where s.medication_id = m.id and s.active
      ) / 7.0 as per_day
    from mr_medications m
    join mr_people p on p.id = m.person_id
    where m.active
      and not m.as_needed
      and not m.until_empty
      and m.stock_qty is not null
      and m.low_stock_notified_at is null
      and (m.end_date is null or m.end_date >= (now() at time zone p.timezone)::date)
  ), low as (
    select c.*, floor(c.stock_qty / c.per_day)::int as days_left
      from cand c
     where c.per_day > 0
       and floor(c.stock_qty / c.per_day) <= c.low_stock_days
       and (c.end_date is null or (c.local_today + floor(c.stock_qty / c.per_day)::int) < c.end_date)
  ), claimed as (
    update mr_medications m
       set low_stock_notified_at = now()
      from low where m.id = low.id
    returning m.id
  )
  select low.id, low.person_id, low.person_name, low.name, low.unit, low.stock_qty, low.days_left
    from low;
end $$;

revoke all on function mr_claim_low_stock() from public, anon, authenticated;
grant execute on function mr_claim_low_stock() to service_role;

insert into mr_schema_log (version, note)
  values ('20261225000001', 'med until_empty + skip low-stock alert for until_empty/sufficient end_date')
  on conflict do nothing;
