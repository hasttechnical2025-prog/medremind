# Bộ hồ sơ giao Claude Code: App nhắc uống thuốc

| File | Nội dung |
|---|---|
| CLAUDE.md | Quy tắc bất biến và cách làm việc. Claude Code tự đọc file này. |
| docs/01-PRODUCT.md | Mục tiêu, vai trò, luồng nghiệp vụ, phạm vi v1 |
| docs/02-UX-UI.md | Màn hình, nội dung chữ, trạng thái, tokens, trợ năng |
| docs/03-TECH-SPEC.md | Kiến trúc, dữ liệu, API, cron, Telegram, Auth |
| docs/04-ROADMAP-ACCEPTANCE.md | Các pha làm và checklist nghiệm thu |
| docs/06-NHIEU-GIA-DINH.md | Mô hình mỗi gia đình một bản riêng (tối đa 5), cấu hình, cập nhật, quyền riêng tư |
| SETUP.md | Dựng một bản cho một gia đình, làm được trên điện thoại |
| INSTANCES.md, VERSION | Sổ các bản triển khai và số phiên bản mã |
| docs/05-PHIEN-BAN.md | Phạm vi v1, v1.1, v2 và những gì không làm (đề xuất lâm sàng) |
| design/ui-prototype.html | Mockup tương tác (mở bằng trình duyệt) |
| design/tokens.css | Màu, bo góc, font |
| supabase/migrations/*.sql | Schema, RLS, RPC, bảng thiết bị Web Push (đã chạy thử, chạy lặp được) |
| supabase/tests/smoke.sql | Test phân quyền và RPC |
| vercel.json, .env.example | Cron mỗi phút và biến môi trường |

## Prompt gợi ý để giao việc
> Đây là repo mới cho app nhắc uống thuốc. Đọc CLAUDE.md và các file trong docs/. Bắt đầu Pha 0 và Pha 1 trong docs/04-ROADMAP-ACCEPTANCE.md. Làm xong thì chạy checklist nghiệm thu của pha, báo kết quả rồi dừng để mình test.
