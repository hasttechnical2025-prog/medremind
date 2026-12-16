-- M1 (theo dõi tồn kho + nhắc mua). Idempotent: an toàn chạy lại. KHÔNG dùng db reset.
-- Thêm: cột đơn vị (viên/ống/ml/gói) cho thuốc; cờ đã-nhắc-mua để không nhắc trùng;
--       RPC server-only mr_claim_low_stock() tìm thuốc vừa chạm "sắp hết" và chốt (claim) để nhắc.

alter table mr_medications add column if not exists unit text not null default 'viên';
alter table mr_medications add column if not exists low_stock_notified_at timestamptz;

-- ============ RPC: claim thuốc sắp hết (service_role, gọi ở cron generate) ============
-- "Sắp hết" = còn đủ dùng <= low_stock_days, ước lượng từ stock_qty và mức tiêu thụ/ngày.
-- Mức tiêu thụ/ngày = dose_qty * (tổng số ngày trong tuần của các lịch đang bật) / 7.
-- Chỉ xét thuốc có stock_qty (đã nhập kho) và có lịch (per_day > 0). Dùng cờ
-- low_stock_notified_at để mỗi lần tụt xuống mức sắp hết chỉ nhắc MỘT lần; khi kho được
-- nạp lại trên ngưỡng thì xóa cờ để lần sau còn nhắc. KHÔNG tư vấn liều — chỉ con số.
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
  -- Reset cờ cho thuốc KHÔNG còn ở mức sắp hết (ngừng/hết kho/nạp thêm/bỏ lịch).
  update mr_medications m
     set low_stock_notified_at = null
   where m.low_stock_notified_at is not null
     and (
       not m.active
       or m.stock_qty is null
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
     );

  return query
  with cand as (
    select
      m.id, m.person_id, m.name, m.unit, m.stock_qty, m.low_stock_days,
      m.dose_qty * (
        select sum(coalesce(array_length(s.days_of_week, 1), 0))::numeric
          from mr_schedules s where s.medication_id = m.id and s.active
      ) / 7.0 as per_day
    from mr_medications m
    where m.active and m.stock_qty is not null and m.low_stock_notified_at is null
  ), low as (
    select c.*, floor(c.stock_qty / c.per_day)::int as days_left
      from cand c
     where c.per_day > 0
       and floor(c.stock_qty / c.per_day) <= c.low_stock_days
  ), claimed as (
    update mr_medications m
       set low_stock_notified_at = now()
      from low where m.id = low.id
    returning m.id
  )
  select low.id, low.person_id, p.display_name, low.name, low.unit, low.stock_qty, low.days_left
    from low
    join mr_people p on p.id = low.person_id;
end $$;

revoke all on function mr_claim_low_stock() from public, anon, authenticated;
grant execute on function mr_claim_low_stock() to service_role;

insert into mr_schema_log (version, note)
  values ('20261216000001', 'med unit + low-stock claim (M1)') on conflict do nothing;
