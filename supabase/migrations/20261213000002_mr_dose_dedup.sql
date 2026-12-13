-- Chống liều trùng cho cùng (người + thuốc + mốc giờ), và dọn "liều ma" cũ.
-- Bối cảnh: trước đây sửa thuốc XÓA SẠCH lịch rồi tạo lại (schedule_id mới). Liều đã uống
-- bị mồ côi (schedule_id -> null, vẫn giữ trong lịch sử), và sinh-lại-liều đẻ một liều MỚI
-- cùng mốc giờ nhưng "chưa uống" -> cron nhắc + báo người theo dõi dù thực tế đã uống.
-- Phần code (saveMed) đã chuyển sang đối chiếu lịch theo giờ (không xóa sạch). Migration này
-- thêm hai lớp bảo vệ ở tầng DB và dọn dữ liệu đã lỗi. Idempotent.

-- ===== P2: sinh liều KHÔNG tạo trùng mốc giờ (bất kể schedule_id) =====
-- Luật bất biến: mỗi (người, thuốc, mốc giờ) chỉ có đúng MỘT liều. Guard "not exists" chặn
-- tạo liều thứ hai ngay cả khi lịch đổi id, và không "hồi sinh" liều đã uống/đã bỏ lỡ.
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

-- ===== P3: dọn liều ma đã tồn tại =====
-- Xóa liều CHƯA uống (scheduled/missed) khi tồn tại một liều ĐÃ UỐNG của cùng người + cùng
-- thuốc + cùng mốc giờ. Giữ nguyên liều đã uống (lịch sử uống không bao giờ bị xóa).
delete from mr_dose_events e
 using mr_dose_events t
 where e.id <> t.id
   and e.person_id = t.person_id
   and e.medication_id = t.medication_id
   and e.scheduled_at = t.scheduled_at
   and e.status <> 'taken'
   and t.status = 'taken';

insert into mr_schema_log (version, note)
values ('20261213000002', 'chong lieu trung + don lieu ma')
on conflict do nothing;
