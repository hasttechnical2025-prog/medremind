# 03. Kỹ thuật

## Kiến trúc
```
Điện thoại (PWA, Next.js)  --JWT-->  Supabase (Postgres + Auth + RLS)
        ^                                  ^
        | "Mở app"                         | service role (chỉ server)
Điện thoại <-- Web Push (VAPID) <-- Vercel route handlers <-- Vercel Cron (mỗi phút)
Telegram   <-- Bot API (kênh phụ) <--┘
GitHub (main) --push--> Vercel (auto deploy)
```
- Client đọc dữ liệu trực tiếp từ Supabase bằng JWT của người dùng; RLS chặn theo vai trò. Ghi của user qua RPC `mr_confirm_doses`.
- Route handlers (service role) cho: quản lý tài khoản (admin), webhook Telegram, cron.
- Vercel Pro cho cron mỗi phút. Không dùng pg_cron, Edge Functions.

## Cấu trúc thư mục đề xuất
```
app/
  (auth)/login/page.tsx
  (app)/page.tsx                 Hôm nay
  (app)/history/page.tsx
  (app)/account/page.tsx
  (app)/meds/page.tsx, new/, [id]/        (admin)
  (app)/admin/accounts/page.tsx           (admin)
  api/admin/accounts/route.ts             POST tạo
  api/admin/accounts/[id]/route.ts        PATCH (khóa/mở khóa/sửa quyền xem)
  api/admin/accounts/[id]/reset-password/route.ts
  api/push/subscribe/route.ts             POST lưu thiết bị, DELETE hủy
  api/push/test/route.ts                  POST gửi thông báo thử tới thiết bị của chính mình
  api/telegram/link-code/route.ts         POST tạo mã kết nối (người đăng nhập)
  api/telegram/webhook/route.ts
  api/cron/dispatch/route.ts, generate/route.ts
lib/supabase/{browser,server,admin}.ts, lib/push.ts, lib/notify.ts, lib/telegram.ts, lib/time.ts, lib/auth.ts
middleware.ts                              làm mới phiên, chuyển hướng /login
public/sw.js, public/manifest.webmanifest, public/icons/*
supabase/migrations, supabase/tests
```

## Dữ liệu
Xem `supabase/migrations/20261209000001_mr_init.sql` (đã kiểm chạy thật: chạy lặp lại được, `supabase/tests/smoke.sql` đạt). Migration thứ hai `20261210000001_mr_push.sql` thêm `mr_push_subscriptions` và cột `notify_push`, `notify_telegram` trong `mr_profiles`. Migration thứ ba `20261210000002_mr_v1_clinical.sql` thêm `mr_prescriptions`, các cột an toàn của thuốc (`prescription_id`, `appearance`, `missed_dose_note`, `is_critical`), `critical_alert_after_minutes`, `mr_profiles.large_text`, RPC `mr_set_my_prefs`, và viết lại `mr_claim_follower_alerts` (trả thêm `r_is_critical`; thuốc quan trọng báo sớm hơn). Bảng: `mr_profiles`, `mr_people`, `mr_person_access`, `mr_medications`, `mr_schedules`, `mr_dose_events`, `mr_settings`. Trạng thái liều: `scheduled -> taken | missed` (`skipped` để dành). `missed` vẫn xác nhận bù được.
Quan hệ: 1 tài khoản `user` <-> 1 `mr_people` (qua `owner_profile_id`). `follower` xem qua `mr_person_access`. Admin xem tất cả.
Lỗi RPC trả về qua message: `not_authenticated`, `forbidden`, `taken_at_in_future`, `taken_at_too_old`. Client ánh xạ sang tiếng Việt.
Tùy chọn cá nhân (`large_text`, `notify_push`, `notify_telegram`) đổi qua RPC `mr_set_my_prefs` vì người dùng không có quyền UPDATE `mr_profiles`. Một tài khoản có thể là `owner_profile_id` của nhiều `mr_people`; nhắc của tất cả gửi về tài khoản chủ, gộp theo `(person, giờ)`, tiêu đề ghi rõ tên người nếu chủ có từ 2 người.
Xác nhận trùng: `mr_confirm_doses` chỉ cập nhật liều `scheduled` hoặc `missed`, trả về số dòng. Client so với số liều gửi lên; thiếu thì tải lại các liều đó để hiện "Đã xác nhận lúc ... bởi ...".
Giới hạn đã biết của `mr_confirm_doses`: nếu một lần gọi chứa 2 liều của CÙNG một thuốc thì tồn kho chỉ trừ một lần. Giao diện xác nhận theo khung giờ nên hiếm gặp; không cần xử lý ở v1.

## Auth và giữ đăng nhập
- Supabase Auth email + mật khẩu. Tên đăng nhập ghép thành email `<username>@${USERNAME_EMAIL_DOMAIN}` (chuẩn hóa chữ thường, chỉ a-z 0-9 . _ -). Người dùng chỉ nhìn thấy tên đăng nhập. Tắt đăng ký công khai và xác nhận email trong cấu hình Supabase Auth. `USERNAME_EMAIL_DOMAIN` dùng tên miền thật `medremind.hasttech.app` (DK sở hữu hasttech.app); email chỉ là định danh nội bộ, không nhận thư.
- Admin đầu tiên tạo bằng SQL (SETUP.md bước 7). Các tài khoản sau do admin tạo trong app bằng `auth.admin.createUser({ email, password, email_confirm: true })`, sau đó insert `mr_profiles` (và `mr_people` nếu role user). Làm trong một route; nếu bước sau lỗi phải xóa user vừa tạo (rollback thủ công).
- Mật khẩu tạm sinh ngẫu nhiên >= 8 ký tự, bỏ ký tự dễ nhầm (0/O, 1/l). Chỉ trả về một lần trong response, không lưu, không log.
- Khóa tài khoản: `mr_profiles.active=false` và `auth.admin.updateUserById(id, { ban_duration: '876000h' })`; mở khóa: `ban_duration: 'none'`. Helper RLS đã loại tài khoản `active=false`.
- Giữ đăng nhập: dùng `@supabase/ssr` với cookie phiên + middleware làm mới token; `persistSession` và `autoRefreshToken` bật. Đặt thời hạn phiên (Auth settings) dài nhất có thể (JWT expiry 3600s là bình thường vì refresh token tự gia hạn; KHÔNG bật "time-box sessions" hay "inactivity timeout").
- RỦI RO iOS: PWA đã thêm vào màn hình chính có kho lưu trữ tách biệt với Safari, nên đăng nhập trong Safari không mang sang PWA. Quy trình: người dùng thêm app vào màn hình chính TRƯỚC, mở từ biểu tượng, rồi mới đăng nhập. Hướng dẫn này phải nằm trên màn hình đăng nhập khi chưa ở chế độ standalone (phát hiện bằng `matchMedia('(display-mode: standalone)')` và `navigator.standalone`). Nếu vẫn bất tiện, Pha 4 làm link đăng nhập một lần (token trong URL, dùng một lần, hết hạn nhanh) tương tự mẫu `/nv/<token>/` của dự án chấm công.
- Mật khẩu: không có "quên mật khẩu" tự phục vụ. Admin cấp lại (`auth.admin.updateUserById`).

## Cron
Mọi route cron kiểm tra `Authorization: Bearer ${CRON_SECRET}` bằng so sánh thời gian hằng định; sai thì 401.
- `/api/cron/dispatch` (mỗi phút):
  1. `rpc('mr_mark_missed')`.
  2. `rpc('mr_claim_due_reminders')` -> nhóm theo `(r_person_id, r_scheduled_at)` -> mỗi nhóm gửi MỘT thông báo qua `lib/notify.ts` (push và/hoặc Telegram) tới chủ tài khoản người đó. `r_reminder_no = 1` dùng mẫu nhắc lần 1, lớn hơn 1 dùng mẫu nhắc lại.
  3. `rpc('mr_claim_follower_alerts')` -> nhóm theo `(r_person_id, r_scheduled_at)` -> gửi qua `lib/notify.ts` tới từng follower được gán.
  4. Gửi lỗi (thiết bị hết hạn, chat chưa kết nối, bot bị chặn): ghi log có cấu trúc, KHÔNG để cron fail.
  Đã claim rồi mới gửi (ưu tiên không nhắc trùng hơn là không bao giờ trượt). Nếu cần bù, cho admin nút "Gửi lại nhắc" ở Pha 3.
- `/api/cron/generate` (mỗi ngày 03:00 giờ VN, tức 20:00 UTC): `rpc('mr_generate_events', { p_days_ahead: 14 })`. Cũng gọi ngay sau khi admin lưu/sửa thuốc hoặc lịch (để lịch mới có hiệu lực tức thì).

## Web Push (kênh chính)
- Thư viện `web-push`. Tạo khóa VAPID một lần: `npx web-push generate-vapid-keys`. Env: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (dạng `mailto:...`).
- `public/sw.js`: xử lý `push` (hiện thông báo từ payload JSON `{title, body, tag, url}`) và `notificationclick` (focus cửa sổ app đang mở hoặc mở `url`). KHÔNG cache dữ liệu có đăng nhập; service worker chỉ phục vụ thông báo (và có thể cache vỏ tĩnh nếu cần mở nhanh).
- Đăng ký thiết bị: khi người dùng bấm "Bật thông báo" (thao tác tay), gọi `Notification.requestPermission()`, rồi `registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`, gửi `endpoint`, `keys.p256dh`, `keys.auth` lên `POST /api/push/subscribe` (route kiểm tra JWT, upsert theo `endpoint`, gắn `profile_id` = người gọi).
- Gửi: `lib/notify.ts` nhận (profile, nội dung) và gửi qua các kênh người đó đang bật (`notify_push`, `notify_telegram`). Với push: gửi tới mọi thiết bị `active` của profile, `TTL` 1 giờ, `urgency: "high"`. Lỗi 404/410 từ dịch vụ push: đặt `active=false` cho thiết bị đó. Lỗi khác: ghi log, không làm cron fail. Thành công: cập nhật `last_ok_at`.
- Người nhận: nhắc uống thuốc gửi tới chủ tài khoản của người đó; báo người theo dõi gửi tới từng follower được gán. Chưa có kênh nào hoạt động thì bỏ qua lặng lẽ (và hiện cảnh báo cho admin trong danh sách tài khoản: "Chưa bật thông báo").
- iPhone: chỉ hoạt động khi app chạy ở chế độ màn hình chính (iOS 16.4 trở lên) và quyền được xin sau thao tác bấm. Phát hiện `matchMedia('(display-mode: standalone)')` hoặc `navigator.standalone`, nếu chưa standalone thì chỉ hiện hướng dẫn cài.
- Kiểm thử bắt buộc trên máy thật: iPhone (PWA màn hình chính), Android Chrome (PWA). Trình mô phỏng không đủ.

## Telegram (kênh phụ)
- Một bot. `setWebhook` tới `${APP_BASE_URL}/api/telegram/webhook` với `secret_token = TELEGRAM_WEBHOOK_SECRET`. Webhook kiểm tra header `X-Telegram-Bot-Api-Secret-Token`, sai thì 401.
- Chỉ xử lý `/start <mã>`: tìm `mr_profiles.telegram_link_code`, kiểm tra còn hạn 15 phút (so với `telegram_link_code_at`, đặt cùng lúc tạo mã), gán `telegram_chat_id`, xóa mã, trả lời "Đã kết nối...". Mã sai/hết hạn: "Mã không đúng hoặc đã hết hạn."
- Mã dùng một lần, 8 ký tự ngẫu nhiên, bỏ ký tự dễ nhầm.
- Mọi tin gửi đi dùng `parse_mode` HTML với escape nội dung; nút là `inline_keyboard` loại `url` tới `${APP_BASE_URL}/`.
- Không xử lý lệnh nào khác ở v1.

## Bảo mật
- RLS bật mọi bảng, đã có test. Thêm bảng mới phải kèm RLS và test.
- Các hàm `mr_generate_events`, `mr_claim_*`, `mr_mark_missed` chỉ `service_role` gọi được.
- Content-Security-Policy chặt, cookie `Secure; HttpOnly; SameSite=Lax`, không log mật khẩu hay token.
- Giới hạn tốc độ đăng nhập sai: dựa vào rate limit mặc định của Supabase Auth; hiển thị thông báo chung, không nói rõ sai tên hay sai mật khẩu.
- Sao lưu: Supabase free không có sao lưu tự động đáng tin cậy. Thêm script `pg_dump` hoặc xuất CSV định kỳ (Pha 4) và nhắc DK.
- Chữ lớn: thực hiện bằng một biến CSS gốc (`--scale`) đặt trên `<html>` theo `large_text`; mọi cỡ chữ và chiều cao nút dùng `rem` hoặc `calc` theo biến này, không viết cứng px.
- Di động hóa: giữ truy cập dữ liệu qua một lớp mỏng (`lib/data/*`) để sau này đổi nguồn dữ liệu khi chuyển về máy chủ nội bộ.

## Triển khai
- GitHub repo riêng (private). Vercel nối repo, biến môi trường theo `.env.example`. Mỗi push vào `main` tự deploy.
- Migration áp dụng thủ công qua Supabase CLI hoặc SQL editor, theo thứ tự tên file; không `db reset`.
- Admin đầu tiên: xem SETUP.md bước 7 (SQL). Mỗi gia đình có một bản triển khai riêng theo docs/06; quy trình dựng bản mới ở SETUP.md.
