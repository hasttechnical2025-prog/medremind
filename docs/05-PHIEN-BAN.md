# 05. Phiên bản và đề xuất lâm sàng

Nguyên tắc nền cho MỌI phiên bản: **app chỉ nhắc và ghi lại. App không tư vấn liều dùng, không kiểm tra tương tác thuốc, không chẩn đoán, không tự tính liều theo cân nặng, không có chức năng "uống bù gấp đôi".** Mọi lời dặn y khoa hiển thị trong app là chữ do admin nhập theo bác sĩ hoặc dược sĩ, hiển thị nguyên văn.

## Tổng quan

| Phiên bản | Nội dung | Pha làm |
|---|---|---|
| **v1** | Lõi nhắc và xác nhận + bộ an toàn lâm sàng (mục A) | Pha 0 đến 3 (docs/04) |
| **v1.1** | Hoàn thiện vận hành (mục B) | Pha 4 |
| **v2** | Theo dõi nâng cao (mục C) | Chưa lên lịch, làm sau khi v1 chạy ổn định vài tuần |
| Không làm | Mục D | |

Ràng buộc thiết kế để v2 không phải đập đi làm lại: `mr_dose_events` là sổ ghi chung (liều dùng khi cần cũng ghi vào đây với `schedule_id = null`); mọi bảng mới có RLS và test; mọi cột mới thêm bằng migration mới, không sửa migration đã chạy.

## A. v1 (bộ an toàn lâm sàng, đã có migration `20261210000002_mr_v1_clinical.sql`)

| # | Tính năng | Hành vi | Dữ liệu |
|---|---|---|---|
| A1 | **Đơn thuốc / đợt điều trị** | Admin tạo một "đơn" gồm nhiều thuốc cùng ngày bắt đầu và số ngày; có thể sửa từng thuốc sau. Danh sách thuốc nhóm theo đơn, mỗi đơn hiện "còn n ngày" hoặc "Dùng lâu dài". Thuốc không thuộc đơn nào nằm nhóm "Không thuộc đơn". Tiêu đề đơn là chữ tự do, KHÔNG ghi tên bệnh (có nhắc nhỏ trên ô nhập). | `mr_prescriptions`, `mr_medications.prescription_id` |
| A2 | **Nhập "uống trong n ngày"** | Chip 3/5/7/10/14/số khác; tự tính ngày kết thúc; dòng xem trước số lần uống; cảnh báo nếu hôm nay đã qua giờ uống. Xem docs/02. | dùng `start_date`, `end_date` |
| A3 | **Mô tả viên thuốc** | Ô chữ tùy chọn ("viên tròn trắng, vỉ xanh"); hiển thị dưới tên thuốc trong thẻ Hôm nay và trong danh sách thuốc. Mục đích: chống nhầm thuốc giống nhau. | `mr_medications.appearance` |
| A4 | **Ghi chú "Nếu quên liều"** | Admin nhập theo lời dặn; hiển thị khi người dùng bấm "Nếu quên liều" ở thuốc đó; nếu trống thì hiện "Hỏi bác sĩ hoặc dược sĩ". Tuyệt đối không có nút uống bù hay gấp đôi. | `mr_medications.missed_dose_note` |
| A5 | **Chống xác nhận hai lần** | Liều đã `taken` thì không thể xác nhận lại (RPC đã bảo đảm, trả về số dòng cập nhật). Nếu số dòng < số liều gửi lên: tải lại và hiện "Đã xác nhận lúc HH:mm bởi {tên}" cho các liều đó, không báo lỗi chung chung. Bấm đúp nút "Xác nhận" không được tạo hai lần ghi. Nút bị khóa trong lúc đang gửi. | RPC `mr_confirm_doses` |
| A6 | **Cờ "Thuốc quan trọng"** | Công tắc trên thuốc ("Quên liều này có thể nguy hiểm"). Thuốc có cờ báo người theo dõi sau `critical_alert_after_minutes` (mặc định 15) thay vì 30 phút; tin báo có ghi "thuốc quan trọng". Thẻ hiện badge "Quan trọng". Chỉ là cờ, không ghi lý do hay tên bệnh. | `mr_medications.is_critical`, `mr_settings.critical_alert_after_minutes`, hàm `mr_claim_follower_alerts` (trả thêm `r_is_critical`) |
| A7 | **Một tài khoản quản nhiều người** | Một tài khoản `user` có thể là chủ của nhiều người dùng thuốc (cha mẹ giữ tài khoản cho con nhỏ; con cái quản cho ông bà không dùng điện thoại). Màn Hôm nay/Lịch sử hiện chip chọn người khi có từ 2 người; nhắc của mọi người đó gửi về tài khoản chủ. Admin thêm "người dùng thuốc" vào một tài khoản có sẵn. | `mr_people.owner_profile_id` (nhiều người cùng một chủ) |
| A8 | **Chữ lớn** | Công tắc "Chữ lớn" trong Tài khoản, lưu theo tài khoản, áp dụng cho mọi máy: tăng cỡ chữ khoảng 25%, nút chính cao 56px, bố cục không vỡ ở 360px. | `mr_profiles.large_text`, RPC `mr_set_my_prefs` |
| A9 | **Tuyên bố giới hạn** | Dòng cố định cuối màn Hôm nay và trong Tài khoản: "App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ." Màn giới thiệu một lần sau đăng nhập đầu tiên, có nút "Tôi đã hiểu". | không cần cột |

Ghi chú triển khai:
- Người dùng KHÔNG ghi trực tiếp vào `mr_profiles`. Mọi tùy chọn cá nhân (`large_text`, `notify_push`, `notify_telegram`) đổi qua RPC `mr_set_my_prefs(p_large_text, p_notify_push, p_notify_telegram)` (tham số `null` = giữ nguyên). Đã có test chặn tự nâng quyền.
- Quy ước "quan trọng" áp dụng theo thuốc, không theo người.

## B. v1.1 (Pha 4)
- Tần suất "cách ngày".
- Link đăng nhập một lần cho thiết bị mới (iPhone PWA).
- Sao lưu định kỳ.
- Admin nhận cảnh báo (tùy chọn) khi có thuốc quan trọng chưa xác nhận.
- Nút "Gửi lại nhắc" và sửa/hủy xác nhận trong Lịch sử (đã có ở Pha 3).

## C. v2 (làm sau; thiết kế sơ bộ để v1 không cản đường)
| # | Tính năng | Ý tưởng dữ liệu và hành vi |
|---|---|---|
| C1 | **Báo cáo tuân thủ** theo tuần và tháng, xuất PDF mang đi khám | Truy vấn trên `mr_dose_events`: tỉ lệ đúng giờ, trễ, bỏ lỡ theo thuốc và theo ngày; biểu đồ đơn giản; bản PDF ghi rõ "Dữ liệu tự ghi nhận, không phải chẩn đoán". Admin và người theo dõi xem được. |
| C2 | **Hạn dùng của thuốc và nhắc mua** | `mr_medications.expires_on date`; tính "đủ dùng đến ngày ..." từ `stock_qty` và lịch; nhắc khi dưới `low_stock_days` hoặc sắp hết hạn (gửi admin, dùng chung hạ tầng thông báo). |
| C3 | **Thuốc dùng khi cần** (hạ sốt...) | `mr_medications.as_needed boolean`, `max_per_day int`, `min_interval_minutes int`. Không có lịch; nút "Ghi đã uống" tạo bản ghi với `schedule_id = null`. Chặn hoặc cảnh báo đỏ khi vượt số lần tối đa trong ngày hoặc chưa đủ khoảng cách; vẫn cho admin ghi đè kèm lý do. |
| C4 | **Ghi nhanh tác dụng phụ** | Bảng `mr_symptom_notes (person_id, medication_id null, noted_at, text, created_by)`; chip gợi ý "Chóng mặt", "Buồn nôn", "Phát ban", "Khác"; xuất hiện trong báo cáo C1. Có dòng cố định: "Nếu nặng hoặc đột ngột, gọi cấp cứu hoặc đến cơ sở y tế." App không phân tích triệu chứng. |
| C5 | **Giờ ăn mặc định** | `mr_people.meal_times jsonb` (sáng, trưa, tối, trước ngủ); khi thêm thuốc chọn "sau ăn sáng" thì tự điền giờ; đổi giờ ăn thì hỏi có cập nhật các lịch liên quan không. |
| C6 | **Ảnh đơn thuốc** | Lưu ảnh tham chiếu cho mỗi đơn. Cần chỗ lưu file: chọn phương án không khóa vào Supabase Storage (xem mục di động hóa ở docs/03). Chỉ chủ, người theo dõi, admin xem được. |
| C7 | **Dị ứng thuốc** (tùy chọn) | `mr_people.allergies text` nhập tay, hiển thị ở màn thông tin người dùng thuốc. Dữ liệu nhạy cảm: mặc định để trống, admin chủ động nhập, không xuất hiện trong tin Telegram hay thông báo đẩy. |
| C8 | **Cảnh báo khoảng cách tối thiểu** cho thuốc có lịch | Dùng `min_interval_minutes` của C3 cho mọi thuốc: cảnh báo khi xác nhận liều quá gần liều trước. |

## D. Không làm (có chủ đích)
- Kiểm tra tương tác thuốc, gợi ý thuốc thay thế, tự tính liều theo cân nặng hoặc tuổi của trẻ: cần nguồn dữ liệu y khoa chính thức và có trách nhiệm pháp lý. Hướng dẫn người dùng hỏi dược sĩ.
- Lưu tên bệnh, chẩn đoán, kết quả xét nghiệm.
- Chức năng "uống bù gấp đôi" hoặc gợi ý xử lý quên liều do app tự nghĩ ra.
- App native và đưa lên cửa hàng ứng dụng.
