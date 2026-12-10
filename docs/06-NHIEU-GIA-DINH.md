# 06. Nhiều gia đình (tối đa 5)

## Quyết định
Mỗi gia đình là **một bản triển khai riêng** (database Supabase riêng, project Vercel riêng, bot Telegram riêng, khóa thông báo riêng), cùng chạy MỘT mã nguồn. Không làm multi-tenant trong một database. Giả định tối đa 5 gia đình, bản đầu tiên là của DK.

Lý do: dữ liệu sức khỏe là dữ liệu nhạy cảm; tách hẳn từng bản thì lộ một nhà không kéo theo nhà khác, mỗi nhà là chủ dữ liệu của chính mình, và không phải thêm một lớp "nhóm" vào mọi bảng và mọi chính sách phân quyền. Nếu sau này vượt xa 5 nhà thì xem xét bản multi-tenant như một phiên bản lớn riêng (v3), kèm rà soát pháp lý.

## Quy tắc mã nguồn (bắt buộc)
1. **Không viết cứng gì của riêng một nhà** (tên người, tên app, màu, địa chỉ, tên bot). Mọi thứ khác nhau giữa các bản đi qua biến môi trường.
2. Tên app, màu nhấn, nội dung liên hệ hỗ trợ lấy từ env (bảng dưới). Manifest PWA sinh động từ env (`app/manifest.ts`), không để file tĩnh.
3. Không có dữ liệu mẫu hay tài khoản mặc định trong migration. Dữ liệu mẫu chỉ ở `design/` và test.
4. Mọi migration kết thúc bằng dòng ghi vào `mr_schema_log` (đã có). Mỗi bản triển khai biết chính xác nó đã áp migration nào.
5. Mã nguồn kiểm tra khi khởi động ở trang admin: `EXPECTED_SCHEMA_VERSION` (hằng số trong code, bằng tên file migration mới nhất) so với bản ghi mới nhất trong `mr_schema_log`. Lệch thì hiện cảnh báo vàng ở tab Tài khoản của admin: "Cơ sở dữ liệu chưa cập nhật. Cần áp dụng migration {tên}."
6. Không bản nào gọi sang database hay bot của bản khác. Không có "bảng điều khiển chung" đọc dữ liệu nhiều nhà.

## Cấu hình theo từng bản (env)
| Biến | Ý nghĩa | Ví dụ |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | Tên đầy đủ hiện trên đăng nhập, tiêu đề, manifest | Nhắc uống thuốc nhà Hoa |
| `NEXT_PUBLIC_APP_SHORT_NAME` | Tên ngắn dưới biểu tượng màn hình chính (tối đa 12 ký tự) | Nhắc thuốc |
| `NEXT_PUBLIC_ACCENT_COLOR` | Màu nhấn (`--acc` của tokens.css), hex, phải đạt tương phản AA với chữ trắng | #0F766E |
| `NEXT_PUBLIC_SUPPORT_TEXT` | Dòng liên hệ khi quên mật khẩu | Quên mật khẩu? Nhờ chị Hoa cấp lại. |
Các biến khác (Supabase, Telegram, VAPID, CRON_SECRET...) theo `.env.example`, MỖI BẢN CÓ GIÁ TRỊ RIÊNG, không dùng lại khóa giữa các nhà.

## Sổ các bản triển khai
Giữ file `INSTANCES.md` (mẫu ở thư mục gốc) ngoài repo công khai hoặc trong repo private. KHÔNG ghi khóa bí mật vào đây, chỉ ghi định danh.

## Cập nhật
1. Claude Code đẩy thay đổi lên `main`; Vercel deploy cho từng project (mỗi nhà một project cùng nối vào repo này, hoặc một repo riêng cho mỗi nhà nếu cần cố định phiên bản).
2. Nếu có migration mới: áp theo thứ tự tên file cho từng bản (SQL Editor), rồi kiểm tra tab Tài khoản của admin hết cảnh báo lệch phiên bản.
3. Thứ tự an toàn: áp migration TRƯỚC khi deploy mã cần nó, trừ khi migration chỉ thêm cột mới có giá trị mặc định.
4. Ghi ngày cập nhật vào `INSTANCES.md`.

## Quyền sở hữu và quyền riêng tư
- Ai đứng tên tài khoản Supabase của một nhà thì người đó nắm dữ liệu. Khuyến nghị: tài khoản Supabase của mỗi nhà do người nhà đó đăng ký; DK được mời làm thành viên hoặc ngồi cùng khi thao tác.
- Vì cron mỗi phút cần gói Vercel Pro, các project có thể nằm trong tài khoản Vercel của DK. Khi đó khóa service role của từng nhà nằm trong biến môi trường của project đó trên Vercel của DK, nghĩa là về mặt kỹ thuật DK có thể truy cập được dữ liệu. PHẢI nói rõ điều này với từng gia đình trước khi dùng, và họ phải đồng ý.
- Mỗi nhà tự quyết định có cho DK vai trò admin trong app của họ hay không.
- Không dùng dữ liệu của nhà này để thử nghiệm hay demo cho nhà khác.
- Nên có một văn bản ngắn (một trang) cho mỗi nhà: dữ liệu nào được lưu, ai xem được, cách xóa toàn bộ. DK cân nhắc tư vấn pháp lý về quy định bảo vệ dữ liệu cá nhân trước khi nhận nhà thứ hai trở đi.

## Giới hạn dung lượng và chi phí cần theo dõi
- Supabase free: tối đa 2 project đang hoạt động trong một tổ chức và project không hoạt động lâu có thể bị tạm dừng. Mỗi nhà đứng tên tài khoản Supabase riêng thì không vướng giới hạn này; nếu gom nhiều nhà dưới một tài khoản thì kiểm tra giới hạn hiện hành của Supabase trước khi nhận nhà thứ ba. Cron mỗi phút giúp project luôn có hoạt động.
- Kiểm tra giới hạn số lần gọi hàm và cron của gói Vercel Pro khi chạy 5 project, mỗi project 1 cron mỗi phút (khoảng 43.000 lần mỗi tháng mỗi project).
