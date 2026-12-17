# UIDesignSpec.md — App nhắc uống thuốc (medremind)

> Nguồn chân lý về UI/UX cho app. Mọi màn phải đi qua hệ thống trong file này.
> Đây là tài liệu **giao diện**, không đổi chức năng/logic/bảo mật. Đọc cùng CLAUDE.md và docs/.
> Bản mẫu tái dùng cho app khác: `docs/UIDesignSpec.template.md`.

## 0. Cách dùng (cho Claude Code)
- **Dùng lại component ở mục 5, không tự chế class/màu rời rạc.** Mỗi màn chỉ được ráp từ danh mục đó.
- Cần component mới → thêm vào mục 5 **trước**, rồi mới dùng. Không có mẫu màn phù hợp (mục 7) → hỏi DK.
- Không đụng chức năng, RPC, RLS, server actions. Giữ mọi bất biến trong CLAUDE.md (an toàn lâm sàng, phân quyền, định dạng, tính di động, nhiều gia đình).
- **Luật vàng:** dựng nền (token + shell + component) trước, rồi dời từng màn lên — không vá từng mảnh.

## 1. Tinh thần
App mobile thật, **điềm tĩnh và rõ ràng cho người lớn tuổi**: mỗi màn chỉ nêu bật *việc cần làm tiếp theo*, chữ to dễ đọc, ít màu, không hù dọa. Không được có cảm giác "web nhiều trang ghép lại".

## 2. Nền tảng — Thang đo

### Màu
Nguồn duy nhất: **`design/tokens.css`** (có sẵn bảng sáng + tối). KHÔNG viết màu hex rời trong component; luôn dùng biến `var(--...)`. Chính:
- Nền `--bg` · thẻ `--card` · chữ `--ink` · phụ `--mute` · viền `--line`
- Primary `--acc` (#0F766E) + nền nhạt `--accbg` · chữ trên nền `--onacc`
- Cảnh báo/đến giờ `--warn` / `--warnbg` / `--due-border` · lỗi/xóa `--bad` / `--badbg`
- Màu theo buổi: `--buoi-sang/-trua/-chieu/-toi` (+ `-bg`)
> Dự án cố ý chọn tông warn/bad **đậm** để đạt **WCAG AA** cho người lớn tuổi. Không thay bằng tông sáng hơn.
> **Dark mode bắt buộc** — mọi màu phải lấy từ token để tự đổi theo chế độ máy.

### Cỡ chữ
| vai trò | cỡ | đậm |
|---|---|---|
| Tiêu đề màn (display) | 1.35rem | 750 |
| Tiêu đề phụ (title) | 1.15rem | 720 |
| Thân (body) | .95rem | 400–600 |
| Phụ (sub) | .82–.85rem | 400 |
| Nhãn field | .8rem | 600 |
| Tiêu đề mục (section) | .72rem IN HOA, giãn chữ | 700, màu `--mute` |

### Khoảng cách
Thang **4 · 8 · 12 · 16 · 20 · 24**. Padding màn ngang 16. Giữa các card 10–12. Chỉ dùng các bậc này.

### Bo góc & bóng
- Card 16px (`--radius-card`) · Button chuẩn 14px (`--radius-btn`), nút nhỏ 12px · Chip bo tròn (`--radius-chip`) · Ô nhập 10px (`--radius-field`) · Sheet 20px (`--radius-sheet`) · pill (`--radius-pill`).
- Bóng lấy từ token, KHÔNG viết hex rời: card `--shadow-card` (teal rất nhạt, 2 lớp), sheet/overlay `--shadow-pop` (rõ hơn). Dark mode có bản bóng riêng.

### Vùng chạm & chuyển động
- Vùng chạm **tối thiểu 44px** (`--tap`, chuẩn bắt buộc theo CLAUDE.md); nút chính/control quan trọng nhắm 48px.
- Thời lượng từ token: `--dur-fast` 120ms · `--dur` 200ms · `--dur-slow` 240ms (sheet trượt). Easing `--ease` (cubic-bezier .2 .7 .2 1). Press state: scale .975 + hơi tối (mọi nút); control chọn (chip/thứ) đổi màu mượt theo `--dur-fast`.

## 3. App Shell (khung chung — MỌI màn kế thừa)
Một component `AppHeader` + một `BottomNav` + một lớp padding chuẩn. Không màn nào tự dựng header riêng.
- **AppHeader**: hai kiểu — (a) *tiêu đề lớn* cho màn gốc của tab (ngày nhỏ + tiêu đề đậm + avatar/hành động góc phải); (b) *màn con* có nút back `‹ Tên nơi quay lại` + tiêu đề + phụ đề. Cùng chiều cao, cùng cỡ chữ.
- **BottomNav** cố định đáy, **4 tab**: Hôm nay · Lịch sử · Người uống · Tài khoản. Active = màu `--acc`, icon + chữ đậm, nền pill nhạt; **không gạch ngang đậm** cạnh trên.
- **Padding màn**: ngang 16; chừa safe-area trên (tai thỏ) và dưới (home-bar + bottom nav).
- Icon trong nav & khắp app: **SVG inline qua `Icon.tsx`**, không emoji.

## 4. Chất "app" (vs "website")
- Chọn giờ / lặp lại / thời gian dùng / vai trò: dùng **Sheet** (bottom sheet trượt lên) hoặc picker tùy biến (`DatePicker`, `TimePicker`), **không** `<select>`/`<input type=date>` thô.
- Chuyển màn và gập/mở có hoạt họa ngắn; nút có press state.
- Thông báo: **Toast**; xác nhận nguy hiểm: **Modal**. Cấm `alert()`/`confirm()` trình duyệt.

## 5. Danh mục component (định nghĩa một lần)
Gom về một bộ dùng chung (thay cho các class một-lần-dùng như `navRow`, `stkChip`, `medStock`… đang rải rác).
- **Button**: `primary` (nền teal), `secondary` (nền `--sec-bg` + viền), `danger` (viền/nền `--bad`), `ghost`. Nút chuẩn bo **14px** (`--radius-btn`), nút nhỏ **12px**; icon trái tùy chọn, **mọi nút có press (scale .975)** + disabled. (Hiện là các class chung trong `ui.module.css` — `go`/`sec`/`dngBtn`/`dngGo`/`ghostBtn`/`pillBtn`/`saveBtn`/`doneBtn`… — đã đồng nhất bo góc + press; lever sau gom thành component React `<Button>`.)
- **Card**: nền `--card`, viền `--line`, bo 16, bóng nhẹ, padding 14. Biến thể `lcard` có **dải màu trái** 5px theo trạng thái.
- **ListRow**: avatar/icon trái · (tiêu đề + phụ đề) · badge/chevron phải. Dùng cho người uống, tài khoản, lịch sử, tồn kho.
- **Chip / SegmentedPills**: lọc (Tất cả / tên người) = `stkChip` (viên bo tròn `--radius-chip`, viền `--sec-bd`, cao 44); chọn thứ trong tuần = `sheetDay` (nút chữ nhật bo 12, viền `--sec-bd`). `on` = nền `--acc`, đổi màu mượt. (Class cũ `.chip/.chipOn` đã **xóa** — không dùng.)
- **Badge**: nhãn trạng thái, **một kiểu chung** (bo **8px**, .72rem/700) — `warn` (Quan trọng / Sắp hết / Đến giờ), `acc` (Đủ dùng / Đã kết nối / Đã đặt), `mute` (vai trò phụ), `bad` (Bỏ lỡ). Chip vai trò (`accRl`+`chipUser`/`chipFollower`) là nhãn **định danh**, giữ dạng pill riêng.
- **Field**: nhãn (.8rem/600) + input/select/textarea (cao 44, bo **10px** `--radius-field`, viền `--line`, **focus = vòng teal 2px** `--acc`) + hint (.74rem `--mute`) + dòng lỗi. Bố cục 1 / 2 / 3 cột (`field2`, `field3`).
- **Picker** (mở Sheet): ô tóm tắt + mũi tên `›`.
- **Sheet**: bottom sheet cho giờ nhắc, lặp lại, thời gian dùng.
- **SectionTitle**: tiêu đề mục chữ nhỏ in hoa.
- **EmptyState / Loading / Error**: icon + dòng chữ + (hành động). Thay cho các dòng `note` rời.
- **Toast / ConfirmModal**: dùng `DangerAction` cho xác nhận xóa/ngừng.
- **DueHero**: thẻ "Cần uống tiếp theo" (nền `--warnbg`, viền `--due-border`) — mẫu nổi bật việc kế tiếp.

## 6. Mẫu màn (archetypes)
- **Màn gốc của tab**: AppHeader (tiêu đề lớn) + nội dung + BottomNav.
- **Màn danh sách**: header + (Chips lọc) + danh sách ListRow/Card + Button thêm. → Người uống, Theo dõi thuốc, Tài khoản gia đình.
- **Màn chi tiết**: back + card tóm tắt (profile/đơn) + các nhóm + hành động nguy hiểm cuối. → Chi tiết người uống, Chi tiết đơn.
- **Màn form**: các Field trong card + Button Hủy/Lưu 50/50 cuối; tùy chọn nâng cao gập trong một khối. → Thêm/sửa thuốc, Tạo đơn, Tạo tài khoản.
- **Trạng thái**: rỗng / đang tải (skeleton) / lỗi mạng → EmptyState; khóa/không quyền → màn khóa.

## 7. Giữ nguyên hành vi an toàn & quyền (UI chỉ phản ánh, không gỡ)
- **Xác nhận uống chốt theo giờ**: *đến giờ* = một chạm + thanh **Hoàn tác 5s**; chưa tới = bước **Ghi sớm/muộn** riêng; **bỏ lỡ = KHÔNG có nút uống bù**, hiện dòng "Nếu quên liều" (chữ admin nhập, nguyên văn).
- **Không** hiển thị tư vấn liều / tương tác thuốc / tên bệnh.
- Thao tác admin (tạo/khóa/xóa tài khoản, cấp lại mật khẩu, thêm follower) **chạy server**; vai trò `follower` chỉ xem — UI ẩn mọi nút ghi với follower.
- Đổi tùy chọn cá nhân qua RPC (`mr_set_my_prefs`), không ghi thẳng.

## 8. Định dạng hiển thị
Mọi ngày/giờ/số qua **`lib/format.ts`** (`formatDate` DD/MM/YYYY, `formatTime` 24h, `formatNumber` #.###). Cấm tự ghép chuỗi ngày/số trong component.

## 9. Icon
Dùng/ mở rộng **`app/(app)/Icon.tsx`** (SVG nét mảnh, stroke 1.8–2.2). Không thêm thư viện icon mới, không emoji.

## 10. Nhiều gia đình
Không viết cứng tên người / màu riêng / tên bot trong UI; khác biệt mỗi gia đình đi qua env. Mẫu dữ liệu trong preview chỉ là ví dụ.

## 11. Màn tham chiếu
- `design/ui-redesign-preview.html` — 6 màn: Hôm nay, Lịch sử, Chi tiết người, Tạo đơn, Quản trị gia đình, Tài khoản.
- `design/ui-redesign-preview-2.html` — 6 màn: Đăng nhập, Người uống (danh sách), Theo dõi thuốc, Thêm/sửa thuốc, Hôm nay (mở một người: đến giờ/sớm-muộn/bỏ lỡ), Tạo tài khoản.
- `design/tokens.css` — nguồn màu. (Biểu đồ "Thống kê 30 ngày" trong mockup gốc: **đã bỏ**, không làm.)

## 12. Thứ tự dời màn (reskin) — trạng thái 17/12/2026
1. ✅ Chuẩn hóa `tokens.css` (thang space/radius/shadow/motion) + xử lý shell (AppHeader/BottomNav: bóng mềm, bỏ gạch nav, press).
2. ✅ Dời **màn Hôm nay** lên hệ thống trước (màn trụ), DK duyệt máy thật.
3. ✅ Đồng nhất các màn còn lại: bề mặt/bóng, badge, nút, chip, ô nhập — cùng một ngôn ngữ (6 bước).
4. ◻ Đang dần: xóa class một-lần-dùng cũ (đã xóa `.chip/.chipOn`). **Lever sâu kế tiếp:** tách component React dùng chung (`<Button>`/`<Badge>`/`<Card>`) thay các class rời rạc — cần plan riêng khi DK muốn.
