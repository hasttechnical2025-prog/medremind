-- Smoke test for RLS + RPC. Run on a THROWAWAY database only (it inserts rows and rolls back).
-- Requires the Supabase-like roles: anon, authenticated, service_role. Fails loudly via exceptions.
begin;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant select, insert on auth.users to authenticated, service_role;

insert into auth.users(id) values
 ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000b1'),
 ('00000000-0000-0000-0000-0000000000b2'),('00000000-0000-0000-0000-0000000000c1');
insert into mr_profiles(id,username,display_name,role) values
 ('00000000-0000-0000-0000-0000000000a1','admin','Quản trị','admin'),
 ('00000000-0000-0000-0000-0000000000b1','me','Mẹ','user'),
 ('00000000-0000-0000-0000-0000000000b2','bo','Bố','user'),
 ('00000000-0000-0000-0000-0000000000c1','theodoi','Theo dõi A','follower');
insert into mr_people(id,display_name,owner_profile_id) values
 ('10000000-0000-0000-0000-000000000001','Mẹ','00000000-0000-0000-0000-0000000000b1'),
 ('10000000-0000-0000-0000-000000000002','Bố','00000000-0000-0000-0000-0000000000b2');
insert into mr_person_access values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-0000000000c1');
insert into mr_medications(id,person_id,name,stock_qty) values
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Amlodipine 5mg',10),
 ('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','Thuốc mẫu A',10);
insert into mr_schedules(medication_id,time_of_day) values
 ('20000000-0000-0000-0000-000000000001','12:30'),('20000000-0000-0000-0000-000000000002','08:00');

-- 1. generation is idempotent
do $$ declare a int; b int; begin
  set local role service_role;
  a := mr_generate_events(14); b := mr_generate_events(14);
  reset role;
  if a < 20 then raise exception 'expected >=20 events, got %', a; end if;
  if b <> 0 then raise exception 'second generate must insert 0, got %', b; end if;
end $$;

-- make Mẹ's next event due 40 minutes ago
update mr_dose_events set scheduled_at = now() - interval '40 minutes'
 where id = (select id from mr_dose_events where person_id='10000000-0000-0000-0000-000000000001' order by scheduled_at limit 1);

-- 2. claim reminders is atomic: first call returns 1 row, immediate second call returns 0
do $$ declare a int; b int; begin
  set local role service_role;
  select count(*) into a from mr_claim_due_reminders();
  select count(*) into b from mr_claim_due_reminders();
  reset role;
  if a <> 1 or b <> 0 then raise exception 'claim reminders: a=% b=%', a, b; end if;
end $$;

-- 3. follower alert fires once
do $$ declare a int; b int; begin
  set local role service_role;
  select count(*) into a from mr_claim_follower_alerts();
  select count(*) into b from mr_claim_follower_alerts();
  reset role;
  if a <> 1 or b <> 0 then raise exception 'follower alerts: a=% b=%', a, b; end if;
end $$;

-- 4. RLS visibility
do $$ declare n int; begin
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  select count(distinct person_id) into n from mr_dose_events;
  if n <> 1 then raise exception 'user Me must see only own person, saw %', n; end if;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
  select count(distinct person_id) into n from mr_dose_events;
  if n <> 1 then raise exception 'follower must see only watched person, saw %', n; end if;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
  select count(distinct person_id) into n from mr_dose_events;
  if n <> 2 then raise exception 'admin must see all, saw %', n; end if;
  reset role;
end $$;

-- 5. follower cannot write or confirm; user cannot confirm someone else's dose; user confirms own with stock decrement
do $$ declare ev uuid; evb uuid; n int; st numeric; begin
  select id into ev from mr_dose_events where person_id='10000000-0000-0000-0000-000000000001' order by scheduled_at limit 1;
  select id into evb from mr_dose_events where person_id='10000000-0000-0000-0000-000000000002' order by scheduled_at limit 1;
  set local role authenticated;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
  begin perform mr_confirm_doses(array[ev]); raise exception 'follower confirm should fail';
  exception when others then if sqlerrm <> 'forbidden' then raise; end if; end;
  update mr_dose_events set status='taken' where id=ev;  -- RLS: 0 rows
  get diagnostics n = row_count; if n <> 0 then raise exception 'follower direct update must affect 0 rows'; end if;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  n := mr_confirm_doses(array[evb]);  if n <> 0 then raise exception 'user must not confirm others'; end if;
  begin perform mr_confirm_doses(array[ev], now() + interval '1 hour'); raise exception 'future should fail';
  exception when others then if sqlerrm <> 'taken_at_in_future' then raise; end if; end;
  n := mr_confirm_doses(array[ev], now() - interval '5 minutes'); if n <> 1 then raise exception 'own confirm failed'; end if;
  reset role;
  select stock_qty into st from mr_medications where id='20000000-0000-0000-0000-000000000001';
  if st <> 9 then raise exception 'stock must be 9, got %', st; end if;
end $$;

-- 6. anon sees nothing
do $$ begin
  set local role anon;
  begin perform 1 from mr_dose_events limit 1; raise exception 'anon must be denied';
  exception when insufficient_privilege then null; end;
  reset role;
end $$;
-- 7. push subscriptions: own only
do $$ declare n int; begin
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  insert into mr_push_subscriptions(profile_id,endpoint,p256dh,auth) values ('00000000-0000-0000-0000-0000000000b1','https://push.example/me','k','a');
  begin insert into mr_push_subscriptions(profile_id,endpoint,p256dh,auth) values ('00000000-0000-0000-0000-0000000000b2','https://push.example/bo','k','a');
    raise exception 'must not insert for another profile';
  exception when insufficient_privilege then null; end;
  reset role;
  insert into mr_push_subscriptions(profile_id,endpoint,p256dh,auth) values ('00000000-0000-0000-0000-0000000000b2','https://push.example/bo2','k','a');
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  select count(*) into n from mr_push_subscriptions;
  if n <> 1 then raise exception 'user must see only own subscriptions, saw %', n; end if;
  reset role;
end $$;
-- 8. v1 clinical: prescriptions RLS, prefs RPC, critical alert earlier, one account owning 2 people
do $$ declare n int; begin
  insert into mr_people(id,display_name,owner_profile_id) values ('10000000-0000-0000-0000-000000000003','Bé mẫu','00000000-0000-0000-0000-0000000000b1');
  insert into mr_prescriptions(id,person_id,title) values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Đơn ngày 10/12/2026');
  update mr_medications set prescription_id='30000000-0000-0000-0000-000000000001', is_critical=true where id='20000000-0000-0000-0000-000000000001';
  -- user owning 2 people sees both persons
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  select count(*) into n from mr_people; if n <> 2 then raise exception 'user must see 2 owned people, saw %', n; end if;
  -- prefs RPC works for user, direct update does not
  perform mr_set_my_prefs(true, false, null);
  update mr_profiles set role='admin' where id='00000000-0000-0000-0000-0000000000b1';
  get diagnostics n = row_count; if n <> 0 then raise exception 'user must not self-promote'; end if;
  reset role;
  if (select large_text from mr_profiles where id='00000000-0000-0000-0000-0000000000b1') is not true then raise exception 'large_text not set'; end if;
  if (select notify_push from mr_profiles where id='00000000-0000-0000-0000-0000000000b1') is not false then raise exception 'notify_push not set'; end if;
  -- follower reads prescription but cannot write
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
  select count(*) into n from mr_prescriptions; if n <> 1 then raise exception 'follower must read watched prescription'; end if;
  update mr_prescriptions set title='x'; get diagnostics n = row_count; if n <> 0 then raise exception 'follower must not edit rx'; end if;
  reset role;
  -- critical medication alerts at 15 min, non-critical does not
  update mr_dose_events set status='taken', taken_at=now() where person_id='10000000-0000-0000-0000-000000000001';
  update mr_dose_events set status='scheduled', taken_at=null, scheduled_at=now()-interval '20 minutes', followers_alerted_at=null
   where id=(select id from mr_dose_events where medication_id='20000000-0000-0000-0000-000000000001' order by scheduled_at limit 1);
  update mr_dose_events set status='scheduled', taken_at=null, scheduled_at=now()-interval '20 minutes', followers_alerted_at=null
   where id=(select id from mr_dose_events where medication_id='20000000-0000-0000-0000-000000000002' order by scheduled_at limit 1);
  set local role service_role;
  select count(*) into n from mr_claim_follower_alerts();
  reset role;
  if n <> 1 then raise exception 'only the critical med should alert at 20 min, got %', n; end if;
end $$;
-- 9. schema log: admin reads, others do not
do $$ declare n int; begin
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
  select count(*) into n from mr_schema_log; if n < 3 then raise exception 'admin must see >=3 schema log rows, saw %', n; end if;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  select count(*) into n from mr_schema_log; if n <> 0 then raise exception 'user must not see schema log'; end if;
  reset role;
end $$;
-- 10. onboarding: tài khoản tự đánh dấu đã xem màn giới thiệu, đọc được của chính mình
do $$ begin
  set local role authenticated; set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b1';
  perform mr_mark_onboarded();
  if (select onboarded_at from mr_profiles where id='00000000-0000-0000-0000-0000000000b1') is null
    then raise exception 'onboarded_at must be set after mr_mark_onboarded'; end if;
  reset role;
end $$;
-- 11. xóa tài khoản đã từng xác nhận: liều ĐƯỢC GIỮ, confirmed_by -> null (không bị chặn)
do $$ declare ev uuid; cb uuid; begin
  select id, confirmed_by into ev, cb from mr_dose_events where confirmed_by is not null limit 1;
  if ev is null then raise exception 'test 11 cần một liều đã xác nhận'; end if;
  set local role service_role;
  delete from mr_profiles where id = cb;  -- trước đây bị chặn (NO ACTION); nay SET NULL
  reset role;
  if not exists (select 1 from mr_dose_events where id = ev)
    then raise exception 'liều phải được giữ sau khi xóa người xác nhận'; end if;
  if (select confirmed_by from mr_dose_events where id = ev) is not null
    then raise exception 'confirmed_by phải thành null sau khi xóa người xác nhận'; end if;
end $$;
-- 12. nhắc mua (M1): cột đơn vị mặc định 'viên'; thuốc sắp hết được claim đúng một lần
do $$ declare a int; b int; begin
  if (select unit from mr_medications where id='20000000-0000-0000-0000-000000000001') <> 'viên'
    then raise exception 'unit mặc định phải là viên'; end if;
  -- Amlodipine: 1 viên/lần, lịch mỗi ngày -> 1/ngày; còn 3 viên <= low_stock_days(5) = sắp hết
  update mr_medications set stock_qty=3, low_stock_notified_at=null
   where id='20000000-0000-0000-0000-000000000001';
  set local role service_role;
  select count(*) into a from mr_claim_low_stock();
  select count(*) into b from mr_claim_low_stock();
  reset role;
  if a <> 1 then raise exception 'low-stock claim phải trả đúng 1 thuốc, got %', a; end if;
  if b <> 0 then raise exception 'low-stock claim lần 2 phải 0 (chống nhắc trùng), got %', b; end if;
end $$;
-- 13. thuốc dùng khi cần + chặn quá liều (M2) — độc lập với giờ chạy test
do $$ declare ev uuid; st numeric; gen int; begin
  insert into mr_medications(id,person_id,name,dose_text,dose_qty,stock_qty,as_needed,max_per_day,min_interval_minutes)
  values ('20000000-0000-0000-0000-000000000009','10000000-0000-0000-0000-000000000002','Paracetamol 500mg','1 viên',1,10,true,5,240);
  -- thuốc as_needed không bao giờ được sinh lịch
  insert into mr_schedules(medication_id,time_of_day) values ('20000000-0000-0000-0000-000000000009','09:00');
  set local role service_role;
  gen := mr_generate_events(7);
  reset role;
  if exists (select 1 from mr_dose_events where medication_id='20000000-0000-0000-0000-000000000009')
    then raise exception 'thuốc as_needed không được sinh lịch'; end if;

  -- follower không được ghi
  set local role authenticated;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
  begin perform mr_log_as_needed('20000000-0000-0000-0000-000000000009', now()); raise exception 'follower must fail';
  exception when others then if sqlerrm <> 'forbidden' then raise; end if; end;

  -- user (Bố) ghi lần 1 hợp lệ (cách đây 30 phút) -> thành công
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
  ev := mr_log_as_needed('20000000-0000-0000-0000-000000000009', now() - interval '30 minutes');
  if ev is null then raise exception 'user ghi lần 1 phải thành công'; end if;

  -- user ghi lần 2 quá gần (cách 30 phút < 240 phút) -> bị chặn too_soon_interval
  begin perform mr_log_as_needed('20000000-0000-0000-0000-000000000009', now()); raise exception 'too soon must fail';
  exception when others then if sqlerrm <> 'too_soon_interval' then raise; end if; end;
  reset role;

  -- hạ max_per_day = 1 và bỏ min_interval để kiểm tra riêng over_max_per_day (bất kể giờ chạy)
  update mr_medications set max_per_day = 1, min_interval_minutes = null
   where id = '20000000-0000-0000-0000-000000000009';
  update mr_dose_events set taken_at = now(), scheduled_at = now()
   where id = ev;

  set local role authenticated;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000b2';
  begin perform mr_log_as_needed('20000000-0000-0000-0000-000000000009', now()); raise exception 'over max must fail';
  exception when others then if sqlerrm <> 'over_max_per_day' then raise; end if; end;

  -- admin không ghi lý do -> bị chặn override_reason_required
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
  begin perform mr_log_as_needed('20000000-0000-0000-0000-000000000009', now(), ''); raise exception 'admin without reason must fail';
  exception when others then if sqlerrm <> 'override_reason_required' then raise; end if; end;

  -- admin có lý do -> ghi đè thành công & lưu override_reason
  ev := mr_log_as_needed('20000000-0000-0000-0000-000000000009', now(), 'Bác sĩ chỉ định thêm');
  reset role;
  if (select override_reason from mr_dose_events where id = ev) <> 'Bác sĩ chỉ định thêm'
    then raise exception 'override_reason phải được lưu nguyên văn'; end if;
  select stock_qty into st from mr_medications where id='20000000-0000-0000-0000-000000000009';
  if st <> 8 then raise exception 'tồn kho sau 2 lần uống phải là 8, got %', st; end if;
end $$;
-- 14. cảnh báo admin thuốc quan trọng (M3): chỉ claim thuốc is_critical=true, không nhắc trùng
do $$ declare a int; b int; begin
  -- Đặt lại một liều thuốc quan trọng (2000...0001) và một liều thường (2000...0002) quá 20 phút
  update mr_dose_events set status='scheduled', taken_at=null, scheduled_at=now()-interval '20 minutes', admin_alerted_at=null
   where id=(select id from mr_dose_events where medication_id='20000000-0000-0000-0000-000000000001' order by scheduled_at limit 1);
  update mr_dose_events set status='scheduled', taken_at=null, scheduled_at=now()-interval '20 minutes', admin_alerted_at=null
   where id=(select id from mr_dose_events where medication_id='20000000-0000-0000-0000-000000000002' order by scheduled_at limit 1);
  set local role service_role;
  select count(*) into a from mr_claim_admin_critical_alerts();
  select count(*) into b from mr_claim_admin_critical_alerts();
  reset role;
  if a <> 1 then raise exception 'admin critical alert phải claim đúng 1 liều quan trọng, got %', a; end if;
  if b <> 0 then raise exception 'admin critical alert lần 2 phải 0 (chống nhắc trùng), got %', b; end if;
  -- admin tự bật/tắt tùy chọn qua mr_set_my_prefs
  set local role authenticated;
  set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
  perform mr_set_my_prefs(null, null, null, false);
  reset role;
  if (select notify_critical_admin from mr_profiles where id='00000000-0000-0000-0000-0000000000a1') is not false
    then raise exception 'notify_critical_admin phải tắt được qua mr_set_my_prefs'; end if;
end $$;
-- 15. chế độ "Đến khi hết" (until_empty) và thuốc ngắn ngày đủ kho không bị nhắc mua thêm
do $$ declare a int; b int; c int; today_vn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; begin
  -- until_empty = true với kho thấp (2 viên) -> không claim, đồng thời xóa cờ đã nhắc nếu có
  update mr_medications set stock_qty=2, until_empty=true, end_date=null, low_stock_notified_at=now()
   where id='20000000-0000-0000-0000-000000000001';
  set local role service_role;
  select count(*) into a from mr_claim_low_stock();
  reset role;
  if a <> 0 then raise exception 'thuốc until_empty=true không được claim nhắc mua, got %', a; end if;
  if (select low_stock_notified_at from mr_medications where id='20000000-0000-0000-0000-000000000001') is not null
    then raise exception 'low_stock_notified_at phải được reset khi bật until_empty'; end if;

  -- thuốc ngắn ngày (còn 2 ngày nữa hết đợt) có 3 viên (đủ uống đến hết đợt) -> không claim
  update mr_medications set stock_qty=3, until_empty=false, end_date=today_vn + 2, low_stock_notified_at=null
   where id='20000000-0000-0000-0000-000000000001';
  set local role service_role;
  select count(*) into b from mr_claim_low_stock();
  reset role;
  if b <> 0 then raise exception 'thuốc ngắn ngày đủ kho đến end_date không được claim, got %', b; end if;

  -- thuốc ngắn ngày (còn 10 ngày nữa hết đợt) nhưng chỉ còn 2 viên -> PHẢI claim
  update mr_medications set stock_qty=2, until_empty=false, end_date=today_vn + 10, low_stock_notified_at=null
   where id='20000000-0000-0000-0000-000000000001';
  set local role service_role;
  select count(*) into c from mr_claim_low_stock();
  reset role;
  if c <> 1 then raise exception 'thuốc ngắn ngày thiếu kho so với end_date phải claim 1, got %', c; end if;
end $$;
rollback;
select 'SMOKE TEST PASSED' as result;
