# 01. Sản phẩm

## Mục tiêu
Nhắc người trong gia đình uống đúng thuốc, đúng giờ, và ghi lại giờ uống thực tế. Thông báo đẩy (Web Push) trên điện thoại nhắc, Telegram là kênh phụ, người dùng mở app để xác nhận. App là PWA, cài bằng "Thêm vào màn hình chính", mở toàn màn hình, không đưa lên store. Admin quản lý toàn bộ. Người thân theo dõi được tình trạng.

## Vai trò
| Vai trò | Ai | Được làm | Không được làm |
|---|---|---|---|
| admin | Người quản trị (1-2 người) | Tạo, khóa, mở khóa tài khoản; cấp lại mật khẩu; thêm/sửa/xóa người dùng thuốc, thuốc, lịch; gán người theo dõi; xem toàn bộ lịch sử; xác nhận hộ; chỉnh thông số nhắc | Không có |
| user (người dùng thuốc) | Mẹ, Bố... mỗi người có tài khoản riêng. Một tài khoản có thể là chủ của nhiều người dùng thuốc (con nhỏ, ông bà) | Xem thuốc và lịch sử của MÌNH và những người mình là chủ; xác nhận đã uống kèm giờ | Sửa thuốc/lịch; xem người khác |
| follower (người theo dõi) | Con cháu | Xem hôm nay và lịch sử của người được gán; nhận cảnh báo Telegram | Mọi thao tác ghi, kể cả xác nhận |

Không có đăng ký công khai. Tài khoản do admin cấp (tên đăng nhập + mật khẩu). Đăng nhập được giữ lâu dài trên máy.

## Luồng chính
1. Admin tạo tài khoản cho người dùng thuốc (hệ thống tự tạo "người dùng thuốc" tương ứng), thêm thuốc và giờ uống.
2. Người dùng thêm app vào màn hình chính, đăng nhập, bấm "Bật thông báo" trên máy đó. Tùy chọn: kết nối Telegram (app cấp mã, gửi `/start <mã>` cho bot).
3. Đến giờ, điện thoại hiện thông báo (và Telegram nếu bật). Thuốc cùng giờ gộp thành MỘT thông báo. Bấm vào thông báo là mở app.
4. Người dùng mở app (đã đăng nhập sẵn), tick loại đã uống, xem hoặc sửa giờ uống, bấm "Xác nhận đã uống". Hệ thống ghi giờ uống, trừ tồn kho.
5. Chưa xác nhận: nhắc lại sau 15 phút (tối đa 2 lần nhắc lại). Sau 30 phút báo người theo dõi. Sau 120 phút đánh dấu "bỏ lỡ" (vẫn có thể xác nhận bù trong 24 giờ, được ghi là trễ).

## Giới hạn của thông báo trên PWA (cần nói rõ cho người dùng)
- Là thông báo, không phải báo thức: tiếng là âm thanh thông báo mặc định, không reo liên tục, không vượt qua chế độ im lặng hay không làm phiền.
- iPhone: phải thêm app vào màn hình chính và cho phép thông báo thì mới nhận được. Android: tương tự, Chrome.
- Vì vậy nhắc lại (15 phút, tối đa 2 lần) và báo người theo dõi là lớp bảo đảm chính. Cần reo thật thì dùng báo thức của máy song song.

## Quy tắc nghiệp vụ
- Đúng giờ: giờ uống lệch không quá 30 phút so với lịch. Ngoài ra hiển thị "Trễ X phút" hoặc "Sớm X phút".
- Giờ uống mặc định là giờ hiện tại, sửa được. Không cho giờ ở tương lai (quá 5 phút). Người dùng thường chỉ sửa trong 24 giờ gần nhất; admin không bị giới hạn.
- Thông số nhắc (15 phút, 2 lần, 30 phút, 120 phút, 24 giờ) lưu ở bảng `mr_settings`, admin chỉnh được. Áp dụng chung toàn hệ thống.
- Thuốc có cờ "quan trọng" báo người theo dõi sau 15 phút (thông số `critical_alert_after_minutes`).
- Tồn kho: mỗi lần xác nhận trừ `dose_qty`. Khi còn ít hơn `low_stock_days` ngày thì nhắc mua (Pha 3).

## Định dạng
Ngày DD/MM/YYYY, số #.### (xem CLAUDE.md).

## Phạm vi
- Chi tiết từng phiên bản: docs/05-PHIEN-BAN.md. v1 gồm cả bộ an toàn lâm sàng (đơn thuốc, mô tả viên thuốc, ghi chú quên liều, chống xác nhận hai lần, thuốc quan trọng, một tài khoản quản nhiều người, chữ lớn, tuyên bố giới hạn).
- v1 có: đăng nhập và phân quyền; Hôm nay + xác nhận; lịch sử; quản lý thuốc và lịch (hằng ngày hoặc chọn thứ); quản lý tài khoản; nhắc Telegram; báo người theo dõi; cài đặt nhắc.
- Sau v1: tần suất "cách ngày" và "khi cần"; nhắc mua thuốc; báo cáo tuân thủ theo tuần; cho admin nhận cảnh báo; link đăng nhập một lần cho thiết bị mới.
- Không làm: đặt hàng thuốc, chẩn đoán, lưu tên bệnh, kiểm tra tương tác thuốc.
