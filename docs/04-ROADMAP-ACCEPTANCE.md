# 04. Lộ trình và nghiệm thu

Làm tuần tự. Hết mỗi pha: tự chạy checklist, báo kết quả, DK test rồi mới sang pha sau.

## Pha 0 - Nền tảng
- Repo Next.js + TypeScript, cấu hình Vercel, biến môi trường, tokens.css, font Inter, manifest PWA và biểu tượng.
- Áp dụng migration lên Supabase. Chạy `supabase/tests/smoke.sql` trên DB thử.
- Tạo admin đầu tiên bằng SQL theo SETUP.md bước 7 (không cần chạy mã với service role). Script `scripts/create-admin.ts` là tùy chọn.
- Cấu hình theo env (tên app, màu, hỗ trợ); `app/manifest.ts` sinh động; không có chuỗi riêng của một nhà trong mã.
- `lib/format.ts` + unit test (ngày DD/MM/YYYY, số #.###).
Nghiệm thu: deploy thành công; smoke test báo "SMOKE TEST PASSED"; tạo được admin đầu tiên theo SETUP.md; đổi `NEXT_PUBLIC_APP_NAME` và màu thì tên và màu đổi theo, kể cả manifest; tìm trong mã không còn tên riêng nào (grep).

## Pha 1 - Đăng nhập, Hôm nay, xác nhận
Gồm các mục v1 (docs/05): A3 mô tả viên thuốc, A4 nếu quên liều, A5 chống xác nhận hai lần, A6 hiển thị badge Quan trọng, A7 chip nhiều người, A8 chữ lớn, A9 tuyên bố giới hạn và màn giới thiệu.
- /login (giữ đăng nhập, hướng dẫn iOS PWA), middleware phiên, đăng xuất.
- Hôm nay cho user/follower/admin đúng như mockup; xác nhận qua `mr_confirm_doses` kèm giờ; Lịch sử.
- Tạm thời admin nhập dữ liệu thuốc bằng SQL (Pha 2 làm giao diện).
Nghiệm thu:
0. Bấm "Xác nhận" hai lần liên tiếp hoặc từ hai máy: chỉ một bản ghi, máy thứ hai thấy "Đã xác nhận lúc ... bởi ...". Một tài khoản chủ của 2 người thấy cả 2 và không thấy người khác. Bật "Chữ lớn" trên màn 360px: không vỡ bố cục. Thuốc có ghi chú "Nếu quên liều" hiển thị nguyên văn; không có ghi chú thì hiện "Hỏi bác sĩ hoặc dược sĩ".
1. Đăng nhập admin, user Mẹ, follower: mỗi vai trò thấy đúng tab.
2. User Mẹ không thấy dữ liệu của Bố (kể cả khi sửa URL hoặc gọi API trực tiếp).
3. Follower không có nút xác nhận; gọi RPC trực tiếp bị `forbidden`.
4. Xác nhận với giờ mặc định và giờ sửa tay; giờ tương lai bị từ chối; lịch sử hiện đúng badge Đúng giờ / Trễ / Sớm.
5. Đóng hẳn app, mở lại sau 1 giờ: vẫn đăng nhập. Kiểm tra trên iPhone ở chế độ PWA và trên Android.
6. Mất mạng khi xác nhận: không báo thành công giả.

## Pha 2 - Quản trị
Gồm A1 đơn thuốc, A2 nhập "uống trong n ngày", các trường an toàn (mô tả viên, nếu quên liều, thuốc quan trọng), thêm người dùng thuốc vào tài khoản có sẵn (A7).
- Tab Tài khoản admin: tạo, cấp lại mật khẩu, khóa/mở khóa, gán người xem. API route với service role.
- Tab Thuốc: thêm/sửa/ngừng thuốc và lịch; gọi `mr_generate_events` sau khi lưu.
- Cài đặt nhắc (có ô báo sớm cho thuốc quan trọng).
- Cảnh báo lệch phiên bản cơ sở dữ liệu (`EXPECTED_SCHEMA_VERSION` so với `mr_schema_log`) ở tab Tài khoản của admin, kèm dòng "Phiên bản app" đọc từ file VERSION.
Nghiệm thu:
0. Tạo đơn gồm 3 thuốc, 7 ngày: cả 3 có ngày kết thúc 16/12/2026 nếu bắt đầu 10/12/2026; danh sách nhóm theo đơn và hiện "còn n ngày". Thuốc có cờ quan trọng được báo người theo dõi sau 15 phút, thuốc thường sau 30 phút. Người dùng thường gọi trực tiếp tạo hoặc sửa đơn, thuốc: bị từ chối.
1. Tạo tài khoản mới, đăng nhập được ngay bằng mật khẩu tạm; mật khẩu chỉ hiện một lần.
2. Khóa tài khoản: đang đăng nhập cũng bị đẩy ra trong vòng vài phút và không đăng nhập lại được.
3. Non-admin gọi trực tiếp API admin: 403.
4. Chọn "7 ngày" bắt đầu 10/12/2026: ngày kết thúc tự thành 16/12/2026, dòng xem trước đúng số lần; sang ngày 17/12/2026 không còn nhắc. Bắt đầu hôm nay sau giờ uống đầu tiên: xem trước cảnh báo đúng số lần còn lại.
5. Thêm thuốc lúc 15:00 cho ngày hôm nay: sinh liều của hôm nay cho các giờ chưa qua; sửa giờ: liều cũ chưa nhắc bị xóa, liều mới được tạo.

## Pha 3 - Thông báo đẩy, Telegram và nhắc
- Web Push: service worker, manifest, đăng ký thiết bị, thẻ "Thông báo" trong Tài khoản, nút "Gửi thử thông báo"; `lib/notify.ts`.
- Telegram (kênh phụ): kết nối bằng mã, webhook.
- Cron dispatch và generate; báo người theo dõi; đánh dấu bỏ lỡ.
- Admin: sửa giờ/hủy xác nhận trong Lịch sử (hủy hoàn tồn kho); nút "Gửi lại nhắc".
Nghiệm thu:
1. iPhone (PWA màn hình chính) và Android: bật thông báo, "Gửi thử" nhận được; bấm vào mở đúng app. Tắt quyền thì app hiện trạng thái Bị chặn kèm hướng dẫn.
2. Telegram: kết nối đúng, mã sai/hết hạn bị từ chối, webhook sai secret bị 401.
3. Đến giờ: đúng một thông báo cho mỗi khung giờ (thuốc cùng giờ gộp một), nhắc lại thay thế thông báo cũ chứ không chồng; kênh nào tắt thì không nhận.
4. Thiết bị hết hạn (410): được đánh dấu không hoạt động, không gửi lại.
5. Không xác nhận: nhắc lại sau 15 phút, tối đa 2 lần; sau 30 phút follower nhận cảnh báo đúng một lần; sau 120 phút thành "Bỏ lỡ".
6. Chạy cron hai lần cùng lúc: không gửi trùng.
7. Người dùng chưa bật kênh nào: cron không lỗi, admin thấy cảnh báo "Chưa bật thông báo".
8. Xác nhận trong app giữa chừng: các nhắc lại sau đó không gửi nữa.

## Pha 4 - Hoàn thiện (v1.1, xem docs/05 mục B)
- Tần suất "cách ngày", sao lưu định kỳ, link đăng nhập một lần cho thiết bị mới (nếu cần), admin nhận cảnh báo thuốc quan trọng.
- Các mục v2 (báo cáo tuân thủ, hạn dùng và nhắc mua, thuốc dùng khi cần, ghi tác dụng phụ, giờ ăn mặc định, ảnh đơn thuốc, dị ứng) KHÔNG làm ở đây. Xem docs/05 mục C.
- Dọn dẹp, tài liệu vận hành ngắn cho DK (cách tạo tài khoản, cấp lại mật khẩu, kiểm tra cron).

## Kiểm thử bắt buộc ở mọi pha
- Mọi ngày hiển thị đúng DD/MM/YYYY và mọi số đúng #.### (kể cả Telegram); không ghép chuỗi ngày/số ngoài `lib/format.ts`.
- `supabase/tests/smoke.sql` luôn đạt.
- Không có khóa bí mật trong bundle client (tìm chuỗi `service_role` trong output build).
- Lighthouse mobile: Accessibility >= 90.
