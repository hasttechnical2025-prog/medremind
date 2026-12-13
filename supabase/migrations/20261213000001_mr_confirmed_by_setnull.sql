-- Khi xóa một tài khoản đã TỪNG xác nhận liều: giữ nguyên lịch sử uống, chỉ bỏ tham chiếu
-- người xác nhận (confirmed_by = NULL) thay vì bị DB chặn. Đổi khóa ngoại confirmed_by
-- từ NO ACTION sang ON DELETE SET NULL.
-- An toàn lâm sàng: KHÔNG xóa bản ghi liều đã uống; chỉ mất tên người bấm xác nhận.
-- Idempotent: an toàn khi chạy lại. KHÔNG sửa file migration đã chạy; thay đổi mới = file mới.
alter table mr_dose_events drop constraint if exists mr_dose_events_confirmed_by_fkey;
alter table mr_dose_events
  add constraint mr_dose_events_confirmed_by_fkey
  foreign key (confirmed_by) references mr_profiles(id) on delete set null;

insert into mr_schema_log (version, note)
values ('20261213000001', 'confirmed_by on delete set null') on conflict do nothing;
