# CLAUDE.md - App nhắc uống thuốc (medremind)

Đọc theo thứ tự: docs/01-PRODUCT.md -> docs/02-UX-UI.md -> docs/03-TECH-SPEC.md -> docs/04-ROADMAP-ACCEPTANCE.md -> docs/05-PHIEN-BAN.md (phạm vi v1, v1.1, v2 và những thứ KHÔNG làm) -> docs/06-NHIEU-GIA-DINH.md (mô hình mỗi gia đình một bản). Quy trình dựng bản mới: SETUP.md.
Mockup tương tác: design/ui-prototype.html (mở bằng trình duyệt, dùng nút "dùng thử" để xem 3 vai trò). Design tokens: design/tokens.css.
Hệ thống thiết kế UI/UX (nguồn chân lý giao diện): UIDesignSpec.md ở gốc repo — đọc trước khi dựng/sửa bất kỳ màn nào. Bản mẫu tái dùng cho app khác: docs/UIDesignSpec.template.md.

## Bối cảnh
- Product owner (DK) không viết code, chỉ duyệt và test. Mọi triển khai do Claude Code làm. Giao diện và thông báo bằng TIẾNG VIỆT.
- Hạ tầng: GitHub (free), Supabase (free), Vercel (Pro), Web Push (VAPID, thư viện `web-push`), Telegram Bot. KHÔNG làm app native, không lên App Store/Google Play. Quy mô nhỏ: khoảng 10 người dùng.
- Dữ liệu là dữ liệu sức khỏe cá nhân. Chỉ lưu tên thuốc, liều, giờ uống. KHÔNG lưu tên bệnh, chẩn đoán.

## Quy tắc bất biến
1. Kênh nhắc CHỈ NHẮC: Web Push (kênh chính, app chạy như PWA "Thêm vào màn hình chính", không lên store) và Telegram (kênh phụ, bật/tắt theo từng người). Không có nút xác nhận trong thông báo hay Telegram (chỉ mở app). Xác nhận đã uống chỉ làm trong app.
2. Quyền ghi ở phía server. Vai trò `user` chỉ được ghi qua RPC `mr_confirm_doses`. Vai trò `follower` KHÔNG ghi được gì. Mọi thao tác admin tạo/khóa tài khoản chạy ở route handler với service role, sau khi xác minh JWT là admin.
3. `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN` chỉ nằm trong env của server. Không bao giờ đưa xuống client bundle, không log ra.
4. Migration phải idempotent (CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, DROP POLICY IF EXISTS rồi CREATE). Cấm `supabase db reset` trên môi trường đang chạy. Thêm thay đổi bằng file migration mới, không sửa file đã chạy.
5. Múi giờ: lưu UTC (timestamptz), hiển thị và tính lịch theo Asia/Ho_Chi_Minh (UTC+7). Không dùng giờ của máy chủ để suy ra ngày.
6. Không nhắc trùng: dispatch phải dùng RPC `mr_claim_due_reminders()` (nguyên tử), không tự SELECT rồi UPDATE.
7. Giữ đăng nhập (persistent session) là yêu cầu bắt buộc. Xem mục Auth trong docs/03-TECH-SPEC.md, đặc biệt rủi ro iOS PWA tách localStorage khỏi Safari.
8. Tính di động: chỉ dùng Postgres + Auth + RLS của Supabase, KHÔNG dùng Edge Functions/Realtime/Storage, để sau này chuyển về máy chủ nội bộ được.

9. An toàn lâm sàng: app CHỈ nhắc và ghi lại. KHÔNG tư vấn liều, KHÔNG kiểm tra tương tác thuốc, KHÔNG tự tính liều, KHÔNG có chức năng uống bù gấp đôi, KHÔNG lưu tên bệnh hay chẩn đoán. Nội dung "Nếu quên liều" là chữ admin nhập, hiển thị nguyên văn. Khi gặp tình huống phải đoán nghĩa y khoa, hỏi DK, không tự quyết.
10. Chỉ làm đúng phạm vi phiên bản đang giao (v1 trước). Việc ở v1.1/v2 chỉ được chuẩn bị chỗ cho nó (xem "Ràng buộc thiết kế" trong docs/05), không làm sớm.
11. Người dùng không ghi trực tiếp vào `mr_profiles`; đổi tùy chọn cá nhân qua RPC `mr_set_my_prefs`.

12. Nhiều gia đình: mỗi gia đình một bản triển khai riêng cùng mã nguồn (docs/06, tối đa 5). KHÔNG viết cứng tên, màu, địa chỉ, tên bot của riêng ai; mọi khác biệt đi qua env. KHÔNG làm multi-tenant. Mọi migration phải ghi vào `mr_schema_log`.

## Quy tắc định dạng hiển thị (áp dụng MỌI nơi: app, tin Telegram, thông báo lỗi, xuất file)
- Ngày: **DD/MM/YYYY**, ví dụ 09/12/2026. Luôn đủ 4 chữ số năm. Không dùng MM/DD, không dùng dạng "Dec 9".
- Ngày giờ: `DD/MM/YYYY HH:mm`, giờ 24h, ví dụ 09/12/2026 12:30.
- Số: dấu chấm ngăn cách hàng nghìn, dấu phẩy cho phần thập phân, định dạng `#.###` (ví dụ 1.234 và 1.234,5). Áp dụng cho tồn kho, số lượng, số phút trong cài đặt.
- Chỉ định dạng khi HIỂN THỊ. Lưu trữ và API giữ chuẩn máy: ngày `YYYY-MM-DD`, thời điểm ISO 8601 UTC, số dùng dấu chấm thập phân.
- Mọi định dạng đi qua một module duy nhất `lib/format.ts` (`formatDate`, `formatDateTime`, `formatTime`, `formatNumber`), dùng `Intl` với locale `vi-VN` và múi giờ `Asia/Ho_Chi_Minh`. Cấm tự ghép chuỗi ngày/số ở nơi khác.
- Ô nhập ngày: người dùng nhìn thấy DD/MM/YYYY (nếu dùng `<input type="date">` thì kiểm tra hiển thị đúng trên iOS và Android; không đúng thì dùng ô chữ có mặt nạ DD/MM/YYYY). Ô nhập số chấp nhận cả `1.234,5`, chuyển về số chuẩn trước khi gửi lên server.
- Có unit test cho `lib/format.ts` (ví dụ 2026-12-09 -> "09/12/2026"; 1234.5 -> "1.234,5"; 0 giờ ranh giới ngày theo UTC+7).

## Quy ước code
- Next.js (App Router) + TypeScript + Tailwind hoặc CSS modules dùng tokens.css. `@supabase/ssr` + `@supabase/supabase-js`.
- Mobile-first, vùng chạm >= 44px, tương phản đạt WCAG AA, hỗ trợ dark mode (xem tokens.css).
- Không dùng emoji làm icon. Dùng SVG inline.
- Mọi UI đi qua design system trong UIDesignSpec.md: dùng lại component có sẵn, KHÔNG tự chế class/màu rời rạc, mỗi màn theo một "mẫu màn" trong spec. Thêm component mới phải cập nhật UIDesignSpec.md trước. Dựng nền (token + shell + component) trước, rồi dời từng màn lên — không vá từng mảnh.
- Test: chạy `supabase/tests/smoke.sql` trên DB thử sau mỗi thay đổi migration. Có sẵn kết quả mong đợi: "SMOKE TEST PASSED".

## Làm việc theo pha
Làm đúng thứ tự trong docs/04-ROADMAP-ACCEPTANCE.md. Xong mỗi pha thì tự chạy checklist nghiệm thu của pha đó, báo kết quả ngắn gọn, rồi dừng chờ DK test trước khi sang pha sau.
