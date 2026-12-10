-- Onboarding: ghi nhận một tài khoản đã xem màn giới thiệu lần đầu (A9). Lưu THEO TÀI KHOẢN.
-- Idempotent: an toàn khi chạy lại. KHÔNG sửa file migration đã chạy; thay đổi mới = file mới.
alter table mr_profiles add column if not exists onboarded_at timestamptz;

-- Người dùng không được UPDATE mr_profiles trực tiếp; đánh dấu đã-xem qua RPC này.
create or replace function mr_mark_onboarded() returns void
language plpgsql security definer set search_path = public as $$
begin
  if mr_current_role() is null then raise exception 'not_authenticated'; end if;
  update mr_profiles set onboarded_at = coalesce(onboarded_at, now()) where id = auth.uid();
end $$;
revoke all on function mr_mark_onboarded() from public, anon;
grant execute on function mr_mark_onboarded() to authenticated;

insert into mr_schema_log (version, note) values ('20261210000003', 'onboarding seen') on conflict do nothing;
