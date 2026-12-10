# 02. UX/UI

Nguồn chân lý về hình ảnh: `design/ui-prototype.html` (mở trên điện thoại hoặc trình duyệt, nút "dùng thử" cho từng vai trò) và `design/tokens.css`. Tài liệu này mô tả thêm hành vi và màn hình chưa có trong mockup.

## Nguyên tắc
- Mobile-first, chiều rộng thiết kế 390px, tối đa 480px ở giữa màn hình rộng.
- Người dùng lớn tuổi: chữ >= 16px, vùng chạm >= 48px cho nút chính, một việc chính mỗi màn hình, nút chính nằm cuối thẻ, không bắt nhập chữ khi xác nhận.
- Ngôn ngữ: tiếng Việt, giọng ngắn gọn, không thuật ngữ kỹ thuật.
- Màu không phải kênh thông tin duy nhất: mọi trạng thái đều có chữ (Đã xác nhận, Đến giờ, Sắp tới, Trễ, Bỏ lỡ).
- Dark mode theo hệ thống (tokens.css đã có).

## Định dạng hiển thị
- Ngày DD/MM/YYYY (09/12/2026), ngày giờ `DD/MM/YYYY HH:mm` giờ 24h, số `#.###` (1.234 và 1.234,5). Áp dụng cho cả tin Telegram và thông báo lỗi.
- Header màn Hôm nay: `Thứ Tư, 09/12/2026`. Lịch sử nhóm theo ngày với tiêu đề `Thứ Tư, 09/12/2026`.
- Chi tiết triển khai và test: mục "Quy tắc định dạng hiển thị" trong CLAUDE.md.

## Điều hướng theo vai trò
Tab "Thuốc" của admin nhóm theo **Đơn thuốc** (xem dưới).

| Vai trò | Thanh tab dưới |
|---|---|
| user | Hôm nay · Lịch sử · Tài khoản |
| follower | Theo dõi · Lịch sử · Tài khoản |
| admin | Hôm nay · Thuốc · Tài khoản · Lịch sử |

Header: ngày hôm nay, tiêu đề màn, nhãn "Tên · Vai trò". Chip chọn người (Mẹ/Bố...) chỉ hiện khi tài khoản xem được từ 2 người trở lên (follower, admin).

## Màn hình (có trong mockup)
1. **Đăng nhập** `/login`: tên đăng nhập, mật khẩu, ô "Giữ đăng nhập trên máy này" (bật sẵn). Lỗi: "Sai tên đăng nhập hoặc mật khẩu." / "Tài khoản đã bị khóa. Liên hệ quản trị viên." Không có liên kết đăng ký hay quên mật khẩu (ghi chú: "Quên mật khẩu? Nhờ quản trị viên cấp lại.").
2. **Hôm nay** `/`: thẻ tóm tắt "x/y" + thanh tiến độ; mỗi khung giờ là một thẻ (giờ, nhãn buổi, badge trạng thái). Trong thẻ: danh sách thuốc với checkbox 26px (mặc định chọn hết thuốc chưa uống), ô "Giờ uống" (mặc định giờ hiện tại), nút "Xác nhận đã uống (n)". Thuốc đã uống hiện dấu tick và "Uống lúc HH:mm". Khung giờ đầu tiên chưa xong là "Đến giờ" (viền cam). Follower: không có checkbox/nút, hiện "Chưa uống", có dải "Chế độ chỉ xem".
3. **Lịch sử** `/history`: danh sách theo ngày, mỗi dòng giờ uống, tên thuốc, lịch, badge Đúng giờ / Trễ X phút / Sớm X phút / Bỏ lỡ. Lọc theo người bằng chip.
4. **Thuốc** (admin) `/meds`: danh sách thuốc theo người, nút Sửa, nút "+ Thêm thuốc".
5. **Tài khoản** (user, follower) `/account`: thông tin tài khoản, trạng thái kết nối Telegram, "Đăng xuất". 
6. **Tài khoản** (admin) `/admin/accounts`: danh sách tài khoản (badge vai trò hoặc "Đã khóa", username, ai/được theo dõi ai), nút "Cấp lại mật khẩu", "Khóa/Mở khóa", form "+ Tạo tài khoản" (tên hiển thị, tên đăng nhập, vai trò, chọn người). Sau khi tạo hoặc cấp lại, hiện thẻ xanh một lần: tên đăng nhập + mật khẩu tạm, nút "Đã ghi lại".
7. **Xem thông báo mẫu**: chỉ trong mockup để minh họa (thông báo đẩy và tin Telegram). Không cần làm trong app thật; app thật dùng nút "Gửi thử thông báo".

## Màn hình cần làm theo mẫu của mockup (chưa vẽ)
- **Thêm/Sửa thuốc** `/meds/new`, `/meds/[id]` (admin). Trường: Tên thuốc (bắt buộc); Liều mỗi lần (chữ, mặc định "1 viên"); Số lượng trừ mỗi lần (số, mặc định 1); Cách dùng (chip: Trước ăn / Sau ăn / Cùng bữa / Lúc đói); Giờ nhắc (một hoặc nhiều chip giờ, nút "+ Thêm giờ"); Lặp lại (chip: Mỗi ngày / Chọn thứ, nếu chọn thứ hiện 7 chip T2..CN); Bắt đầu (mặc định hôm nay) và **Thời gian dùng**: chip `Dùng lâu dài` (mặc định) / `3 ngày` / `5 ngày` / `7 ngày` / `10 ngày` / `14 ngày` / `Số ngày khác` (ô số) / `Chọn ngày kết thúc`. Chọn "n ngày" thì tự tính ngày kết thúc = ngày bắt đầu + n - 1 (ví dụ bắt đầu 10/12/2026, 7 ngày, kết thúc 16/12/2026; ngày kết thúc vẫn được nhắc). Dưới ô hiện dòng xem trước, ví dụ: `Uống 2 lần mỗi ngày, từ 10/12/2026 đến 16/12/2026, tổng 14 lần.` Nếu bắt đầu hôm nay mà một số giờ đã qua, xem trước phải nói rõ: `Hôm nay chỉ còn 1 lần (các giờ đã qua không tính). Tổng 13 lần.` kèm lựa chọn `Bắt đầu từ ngày mai`. Trong database chỉ lưu `start_date` và `end_date`; Số viên còn lại (không bắt buộc); Ghi chú (không bắt buộc, cảnh báo nhỏ: "Không ghi tên bệnh"). Nút "Lưu và bật nhắc". Nút phụ "Ngừng thuốc này" (đặt active=false, không xóa lịch sử).
- **Đơn thuốc** (admin) `/meds/rx/new`, `/meds/rx/[id]`: tiêu đề (mặc định "Đơn ngày {DD/MM/YYYY}", nhắc không ghi tên bệnh), ngày cấp, nơi cấp/bác sĩ (tùy chọn), ghi chú, **Bắt đầu và Thời gian dùng** (chip như ở form thuốc, áp dụng làm mặc định cho các thuốc trong đơn), rồi danh sách thuốc trong đơn với nút "+ Thêm thuốc vào đơn". Mỗi thuốc vẫn sửa được ngày riêng. Màn danh sách thuốc nhóm theo đơn, tiêu đề nhóm: `Đơn ngày 10/12/2026 · còn 5 ngày` hoặc `... · Dùng lâu dài`; thuốc lẻ nằm nhóm "Không thuộc đơn".
- **Trường an toàn trong form Thêm/Sửa thuốc** (thêm vào danh sách trường ở trên): `Mô tả viên thuốc` (tùy chọn, gợi ý "viên tròn trắng, vỉ xanh"); `Nếu quên liều` (tùy chọn, nhãn phụ "Chép theo lời dặn của bác sĩ hoặc dược sĩ"); công tắc `Thuốc quan trọng` (nhãn phụ "Quên liều này có thể nguy hiểm. Người theo dõi sẽ được báo sớm hơn."); chọn `Thuộc đơn nào`.
- **Hôm nay (thẻ thuốc)**: dưới tên thuốc hiện liều và mô tả viên thuốc; thuốc quan trọng có badge "Quan trọng"; nút chữ "Nếu quên liều" mở khung thu gọn hiện ghi chú (trống thì "Hỏi bác sĩ hoặc dược sĩ"). Cuối màn có dòng cố định: "App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ."
- **Xác nhận trùng**: nếu liều đã được xác nhận (trên máy khác hay bởi admin) thì sau khi bấm, thẻ hiện "Đã xác nhận lúc HH:mm bởi {tên}" thay vì lỗi. Nút "Xác nhận" khóa trong lúc đang gửi.
- **Một tài khoản nhiều người**: chip chọn người hiện cho cả vai trò user khi tài khoản là chủ của từ 2 người. Admin thêm người vào tài khoản từ dòng tài khoản: "+ Thêm người dùng thuốc".
- **Chữ lớn** (Tài khoản): công tắc "Chữ lớn", áp dụng ngay, lưu theo tài khoản. Chữ nội dung khoảng +25%, nút chính cao 56px; kiểm tra ở 360px không vỡ bố cục.
- **Giới thiệu lần đầu**: sau đăng nhập đầu tiên hiện một màn: "App này nhắc bạn uống thuốc và ghi lại giờ uống. App không thay lời dặn của bác sĩ hoặc dược sĩ." Nút "Tôi đã hiểu". Lưu trạng thái đã xem theo tài khoản.
- **Cài đặt nhắc** (admin, trong tab Tài khoản, cuối trang): 5 ô số: nhắc lại sau (phút), số lần nhắc lại tối đa, báo người theo dõi sau (phút), báo sớm cho thuốc quan trọng sau (phút), đánh dấu bỏ lỡ sau (phút). Nút "Lưu".
- **Sửa quyền xem** (admin): từ dòng tài khoản follower, sửa danh sách người được xem.
- **Thông báo** (trong Tài khoản, cả user, follower, admin): thẻ "Thông báo trên máy này" với trạng thái Chưa bật / Đã bật / Bị chặn. Chưa bật: nút "Bật thông báo" (bắt buộc bấm tay vì iPhone yêu cầu thao tác của người dùng). Bị chặn: hướng dẫn mở cài đặt của máy để cho phép. Có nút "Gửi thử thông báo" (gửi ngay một thông báo mẫu tới máy này). Hai công tắc kênh: "Thông báo đẩy" và "Telegram". Chỉ hiện nút bật khi app đang chạy ở chế độ màn hình chính; nếu mở trong trình duyệt thì hiện hướng dẫn "Thêm vào màn hình chính" trước.
- **Kết nối Telegram** (trong Tài khoản, kênh phụ): trạng thái "Đã kết nối" / "Chưa kết nối". Nếu chưa: nút "Tạo mã kết nối" hiện mã 8 ký tự và hướng dẫn "Mở Telegram, tìm @<tên bot>, gửi: /start <mã>". Mã dùng một lần, hết hạn sau 15 phút.
- **Cài app vào màn hình chính**: banner nhỏ một lần sau đăng nhập đầu tiên, hướng dẫn "Thêm vào màn hình chính" cho iPhone và Android (xem rủi ro iOS ở docs/03).

## Trạng thái cần xử lý
- Rỗng: "Hôm nay không có lịch uống thuốc." / "Chưa có lần uống nào." / "Chưa có thuốc. Admin thêm giúp bạn."
- Đang tải: skeleton thẻ, không spinner toàn trang.
- Lỗi mạng khi xác nhận: giữ nguyên lựa chọn, báo "Chưa lưu được. Kiểm tra mạng và thử lại." Không bao giờ hiện thành công giả.
- Xác nhận thành công: thẻ chuyển trạng thái ngay. v1 không có nút "Hoàn tác" cho user; nhập nhầm thì nhờ admin. Admin sửa giờ hoặc hủy xác nhận trong tab Lịch sử (Pha 3); hủy thì hoàn lại tồn kho.
- Phiên hết hạn: về /login kèm thông báo "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại."

## Nội dung thông báo đẩy (cố định)
- Tiêu đề: `{HH:mm} · Đến giờ uống thuốc`. Nội dung: mỗi thuốc một dòng `{tên thuốc}, {liều}` (tối đa 4 dòng rồi "và n loại khác"). Bấm vào: mở `/` (Hôm nay). `tag` theo khung giờ để nhắc lại THAY thế thông báo cũ thay vì chồng lên (`renotify: true`).
- Nhắc lại: tiêu đề `Nhắc lại ({n}/{tổng}) · {HH:mm}`, chỉ liệt kê thuốc chưa xác nhận.
- Báo người theo dõi: `Cần để ý · {Tên} chưa xác nhận {k} loại thuốc lúc {HH:mm}`.
- Android: `requireInteraction: true` và rung `[300,150,300,150,600]`. iPhone bỏ qua các tùy chọn này, không sao.
- Thông báo thử: `Thông báo hoạt động bình thường.`

## Nội dung tin Telegram (kênh phụ, cố định)
- Nhắc lần 1: `{HH:mm} · Đến giờ uống thuốc` (ngày không cần, vì nhắc trong ngày) + mỗi dòng `• {tên thuốc}, {liều}` + `Mở app để xác nhận khi bạn đã uống.` + nút URL "Mở app".
- Nhắc lại: `Nhắc lại ({n}/{tổng}) · {HH:mm}` + danh sách thuốc CHƯA xác nhận của khung giờ đó.
- Báo người theo dõi: `Cần để ý · {Tên} chưa xác nhận {k} loại thuốc lúc {HH:mm} (đã quá {m} phút).` + danh sách; thuốc quan trọng ghi thêm "(quan trọng)" sau tên và dòng báo ghi "thuốc quan trọng".
- Kết nối thành công: `Đã kết nối. Bạn sẽ nhận nhắc uống thuốc tại đây.`
Không có nút xác nhận, không có lệnh sửa dữ liệu.

## PWA
`manifest.webmanifest`: `display: "standalone"` (toàn màn hình, không thanh địa chỉ; iPhone chỉ hỗ trợ standalone), `start_url: "/"`, `theme_color` và `background_color` theo tokens, biểu tượng 192 và 512 (kèm maskable), `apple-touch-icon`, `<meta name="apple-mobile-web-app-capable">`. Khóa hướng dọc.
