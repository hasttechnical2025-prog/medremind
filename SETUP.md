# SETUP: dựng một bản cho một gia đình

Làm được bằng trình duyệt trên điện thoại, trừ bước 5 (cần máy hoặc nhờ Claude Code). Ước tính 20 đến 30 phút. Mỗi gia đình làm đủ các bước dưới đây với khóa riêng. Ghi lại kết quả vào INSTANCES.md.

Chuẩn bị: một địa chỉ email của gia đình đó, tài khoản GitHub (repo đã có), tài khoản Vercel Pro, Telegram.

## 1. Supabase
1. Đăng nhập supabase.com bằng tài khoản của gia đình (hoặc tài khoản được thống nhất). Tạo project mới, chọn vùng gần Việt Nam (Singapore), đặt mật khẩu database mạnh và LƯU lại.
2. SQL Editor: dán lần lượt nội dung các file trong `supabase/migrations/` theo thứ tự tên file và chạy từng file. Mỗi file chạy xong phải báo thành công (không lỗi đỏ).
3. Authentication > Sign In / Providers: TẮT "Allow new users to sign up". Email: TẮT "Confirm email".
4. Project Settings > API: chép 3 giá trị: Project URL, `anon` key, `service_role` key. Service role là khóa bí mật, KHÔNG gửi qua chat hay đưa cho Claude Code.

## 2. Telegram bot (kênh phụ)
1. Trong Telegram chat với @BotFather: `/newbot`, đặt tên và username. Chép token.
2. Bot này chỉ dùng cho gia đình đó. Không dùng chung token giữa các nhà.

## 3. Chuỗi bí mật
Tạo 2 chuỗi ngẫu nhiên dài (ít nhất 32 ký tự) cho `TELEGRAM_WEBHOOK_SECRET` và `CRON_SECRET`. Dùng trình quản lý mật khẩu để sinh.

## 4. Khóa thông báo đẩy (VAPID)
Cần chạy một lần: `npx web-push generate-vapid-keys`. Trên điện thoại không chạy được lệnh này, nên nhờ Claude Code tạo trong một phiên và chép hai khóa (public, private) ra ngoài; hoặc làm trên một máy tính. Khóa VAPID khác nhau cho mỗi nhà.

## 5. Vercel
1. Vercel > Add New > Project > Import repo từ GitHub. Chọn đúng nhánh `main`.
2. Environment Variables: điền theo `.env.example` (Supabase 3 giá trị, token bot, hai chuỗi bí mật, VAPID, `APP_BASE_URL` = địa chỉ project, `USERNAME_EMAIL_DOMAIN`, và 4 biến tên/màu/hỗ trợ ở docs/06). `SUPABASE_SERVICE_ROLE_KEY` và `TELEGRAM_BOT_TOKEN` KHÔNG đặt tiền tố `NEXT_PUBLIC_`.
3. Deploy. Sau khi xong, vào Settings > Cron Jobs xác nhận có 2 cron (dispatch mỗi phút, generate mỗi ngày).

## 6. Đặt webhook Telegram
Mở địa chỉ sau bằng trình duyệt điện thoại (thay giá trị trong ngoặc nhọn), phải thấy `"ok":true`:
`https://api.telegram.org/bot{TOKEN}/setWebhook?url={APP_BASE_URL}/api/telegram/webhook&secret_token={TELEGRAM_WEBHOOK_SECRET}`
Địa chỉ này chứa token: không chia sẻ và xóa khỏi lịch sử trình duyệt.

## 7. Tạo admin đầu tiên (không cần chạy mã)
1. Supabase > Authentication > Users > Add user > Create new user: email `admin@{USERNAME_EMAIL_DOMAIN}`, đặt mật khẩu, bật "Auto Confirm User".
2. SQL Editor chạy (đổi email nếu khác):
```sql
insert into mr_profiles (id, username, display_name, role)
select id, 'admin', 'Quản trị', 'admin' from auth.users where email = 'admin@medremind.hasttech.app';
```
3. Mở app, đăng nhập `admin` cùng mật khẩu vừa đặt. Đổi mật khẩu ngay (admin tự đặt lại qua màn Tài khoản, hoặc tạo admin thứ hai rồi cấp lại).

## 8. Kiểm tra sau khi dựng (đánh dấu từng mục)
- [ ] Đăng nhập admin được; tab Tài khoản không có cảnh báo lệch phiên bản cơ sở dữ liệu.
- [ ] Tạo tài khoản thử vai trò người dùng thuốc, đăng nhập bằng máy khác được.
- [ ] Thêm một thuốc thử giờ 5 phút nữa; đến giờ nhận được thông báo đẩy (iPhone: đã thêm vào màn hình chính trước).
- [ ] Telegram: kết nối bằng mã, nhận được tin thử.
- [ ] Không xác nhận: sau 15 phút có nhắc lại.
- [ ] Xác nhận trong app: giờ uống ghi đúng, lịch sử hiện đúng.
- [ ] Xóa tài khoản và thuốc thử.
- [ ] Hướng dẫn cả nhà thêm app vào màn hình chính trước khi đăng nhập.

## 9. Bàn giao cho gia đình
Đưa cho họ: địa chỉ app, tên đăng nhập và mật khẩu tạm của từng người, hướng dẫn thêm vào màn hình chính, và văn bản một trang về dữ liệu (xem docs/06). Nhắc: đây là app nhắc, không thay lời dặn của bác sĩ hoặc dược sĩ.
