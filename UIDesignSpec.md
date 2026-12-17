# UIDesignSpec.md — App nhắc uống thuốc (medremind)

> Nguồn chân lý về UI/UX cho app. Mọi màn phải đi qua hệ thống trong file này.
> Đây là tài liệu **giao diện**, không đổi chức năng/logic/bảo mật. Đọc cùng CLAUDE.md và docs/.
> Bản mẫu tái dùng cho app khác: `docs/UIDesignSpec.template.md`.

## 0. Cách dùng (cho Claude Code)
- **Dùng lại component ở mục 5, không tự chế class/màu rời rạc.** Mỗi màn chỉ được ráp từ danh mục đó.
- Cần component mới → thêm vào mục 5 **trước**, rồi mới dùng. Không có mẫu màn phù hợp (mục 7) → hỏi DK.
- Không đụng chức năng, RPC, RLS, server actions. Giữ mọi bất biến trong CLAUDE.md (an toàn lâm sàng, phân quyền, định dạng, tính di động, nhiều gia đình).
- **Luật vàng:** dựng nền (token + shell + component) trước, rồi dời từng màn lên — không vá từng mảnh.
- **Mỗi tab/màn: mockup trước, code sau (BẮT BUỘC).** Trước khi viết/sửa code cho một tab hay màn, phải có **mockup tĩnh đúng màn đó** (dùng preview/ảnh có sẵn ở §11 hoặc dựng mới) và **DK duyệt mockup**. Code xong thì **soi app thật cạnh mockup, sửa tới khi khớp** rồi mới sang màn khác. Không code thẳng một màn khi chưa có mockup được DK duyệt.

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
  - **Quy tắc BackLink: MỌI màn con (không phải tab gốc) đều PHẢI có `‹ ...` góc trên trái.** Hiện 2 màn form còn **thiếu**, cần vá khi dựng component chung: Tạo đơn (`meds/rx/new` → `RxForm`) và Thêm thuốc (`meds/new` → `MedForm`). Đã có sẵn: Chi tiết người (`meds/page.tsx`), Quản trị gia đình (`account/admin`), Theo dõi thuốc (`meds/stock`), Chi tiết đơn (`meds/rx/[id]`).
- **BottomNav** cố định đáy, **4 tab**: Hôm nay · Lịch sử · Người uống · Tài khoản. Active = màu `--acc`, icon + chữ đậm, nền pill nhạt; **không gạch ngang đậm** cạnh trên.
- **Padding màn**: ngang 16; chừa safe-area trên (tai thỏ) và dưới (home-bar + bottom nav).
- Icon trong nav & khắp app: **SVG inline qua `Icon.tsx`**, không emoji.

## 4. Chất "app" (vs "website")
- Chọn giờ / lặp lại / thời gian dùng / vai trò: dùng **Sheet** (bottom sheet trượt lên) hoặc picker tùy biến (`DatePicker`, `TimePicker`), **không** `<select>`/`<input type=date>` thô.
- Chuyển màn và gập/mở có hoạt họa ngắn; nút có press state.
- Thông báo: **Toast**; xác nhận nguy hiểm: **Modal**. Cấm `alert()`/`confirm()` trình duyệt.

## 5. Danh mục component (định nghĩa một lần)
Gom về **một bộ dùng chung** (thay cho class một-lần-dùng rải rác). Bản xem bằng mắt đầy đủ: **`design/ui-components-preview.html`** (~40 mảnh, 5 nhóm). Nhãn trong trang: *đã có* (app sẵn có) · *gom lại* (có nhưng rời rạc) · *mới* (dựng mới). Lever: gom/dựng thành component React, mỗi tên một định nghĩa; màn chỉ được ráp từ danh mục này.

### Nhóm 1 — Khung & điều hướng
- **Header** (`AppHeader`): tiêu đề lớn + ngày + avatar/hành động (màn gốc tab) — xem §3.
- **BackLink** (`backBtn`): "‹ Tên nơi quay lại", góc trên trái. **Bắt buộc mọi màn con** (quy tắc §3).
- **ChevronForward** (`chev` ›): gợi ý "bấm xem chi tiết" cuối dòng/thẻ.
- **BottomNav**: 4 tab cố định đáy (§3), viên pill trượt theo tab active.
- **PageHeader**: tiêu đề màn con + phụ đề (đi kèm BackLink).
- **SectionTitle**: tiêu đề mục in hoa nhỏ, màu `--mute`.
- **ClinicalNote**: dòng an toàn "App chỉ nhắc và ghi lại…" chân màn Hôm nay (chữ cố định).
- **Logo**: logo app thật `/icons/icon-512.png` (màn đăng nhập) — **giữ nguyên, không vẽ lại**.

### Nhóm 2 — Nút & nhãn
- **Button**: `primary` (teal), `secondary` (`--sec-bg`+viền), `danger` (viền/nền `--bad`), `ghost`, `softdng`. Bo **14px**, nút nhỏ **12px**; icon trái tùy chọn, **mọi nút có press (scale .975)** + disabled. (Hiện là class chung `go`/`sec`/`dngBtn`/`ghostBtn`/`pillBtn`/`saveBtn`/`doneBtn`… đã đồng nhất; gom thành `<Button>`.)
- **Badge**: **một kiểu chung** (bo **8px**, .72rem/700) — `warn` (Quan trọng/Sắp hết), `acc` (Đã uống/Đủ dùng/Đã kết nối/Đã đặt), `mute` (Sắp tới/vai trò phụ), `bad` (Bỏ lỡ), `due` (Đến giờ, viền `--due-border`). Chip vai trò (`chipUser`/`chipFollower`) là nhãn **định danh**, giữ pill riêng.
- **Chip / SegmentedPills**: lọc (Tất cả/tên người) bo tròn `--radius-chip` cao 44; chọn thứ/vai trò bo 12. `on` = nền `--acc`, đổi màu mượt. (Class cũ `.chip/.chipOn` đã **xóa**.)
- **Toggle**: công tắc bật/tắt (`--acc` khi bật).
- **ProgressBar**: thanh tiến độ uống trong ngày.
- **Avatar**: chữ cái tên, 3 cỡ (38/40/46), nền `--accbg` (hoặc `--sec-bg` khi phụ).
- **NumBox**: ô số cài đặt nhắc (64×40, bo 11).

### Nhóm 3 — Form (xem §4 "chất app")
- **Field**: nhãn (.8rem/600) + input/textarea + hint (.74rem `--mute`) + dòng lỗi; bố cục 1/2/3 cột (`field2`/`field3`). Ô cao 44, bo **10px** `--radius-field`, **focus = vòng teal 2px** `--acc`.
- **Select**: ô xổ (mở Sheet), mũi tên xuống.
- **Picker**: ô tóm tắt (giờ/lặp) + `›`, mở Sheet.
- **Preview**: câu tóm tắt lịch uống (nền `--accbg`).
- **ToggleRow**: công tắc + nhãn + mô tả (ví dụ "Thuốc quan trọng").
- **Details**: khối gập "Thông tin an toàn & nâng cao".

### Nhóm 4 — Thẻ & dòng danh sách
- **Card**: nền `--card`, viền `--line`, bo 16, bóng nhẹ, padding 14. Biến thể `lcard` có **dải màu trái** 5px theo trạng thái.
- **StatusRow / PersonCard**: dải màu trái + avatar + (tiêu đề + phụ đề + progress) + ✓/chevron. Màn Hôm nay dạng **phẳng** (không accordion), danh sách người, lịch sử.
- **AccountRow**: avatar + tên + phụ đề + (badge/toggle/chip). "Ai lo thuốc", tài khoản gia đình, thông báo & kết nối.
- **SettingRow**: nhãn + NumBox (cài đặt nhắc).
- **DayGroup**: dòng gập theo ngày (Lịch sử); ngày hôm nay nền `--accbg` nổi.
- **HistoryRow**: dấu ✓ + giờ + tên thuốc (đã uống).
- **RxCard + MedRow**: thẻ đơn thuốc gập + thuốc trong đơn (tên + badge + liều + giờ + tồn).
- **NavRow**: ô nổi "Theo dõi thuốc" (nền `--accbg`, viền `--acc`).
- **Alert**: dải cảnh báo "x thuốc sắp hết" (nền `--warnbg`).
- **StockRow**: dải màu trái + tên + badge + số còn + hạn dùng (tồn kho).

### Nhóm 5 — Màn Hôm nay (cốt lõi)
- **DueHero**: thẻ "Cần uống tiếp theo — HH:mm" (nền `--warnbg`, viền `--due-border`) — **thông báo nóng, BẤM CẢ THẺ để mở đúng người + buổi**, không có nút xác nhận riêng (tránh "double one action"; xác nhận chỉ ở chi tiết buổi). Hiện liều kế tiếp kể cả khi còn "sắp tới".
- **SummaryBar**: "x/y" + progress (khi mở một người).
- **BuoiGroup**: dải+icon buổi + tên/giờ + badge trạng thái + slot thuốc; nền theo `--buoi-*`.
- **MedLine / MedMissed**: thuốc trong buổi (chấm + tên + liều + badge); bỏ lỡ = chấm "!" đỏ.
- **FgNote**: "Nếu quên liều: …" (chữ admin nhập, nguyên văn) — chỉ khi bỏ lỡ.
- **UndoBar**: "Đã ghi uống · HH:mm" + Hoàn tác (5s).
- **TakenRow**: dòng đã uống nhỏ (✓ + tên + giờ).

> **Trạng thái chung** (mọi danh sách): EmptyState / Loading (skeleton) / Error — icon + dòng chữ + (hành động). Toast cho thông báo; ConfirmModal/`DangerAction` cho xác nhận nguy hiểm. Picker/Select/giờ/lặp/vai trò mở **Sheet** (bottom sheet), không `<select>`/`<input type=date>` thô.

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

## 11. Màn tham chiếu & mốc nghiệm thu
- `design/ui-components-preview.html` — **thư viện component** (~40 mảnh, 5 nhóm) — nguồn hình cho §5.
- `design/ui-redesign-preview.html` — 6 màn: Hôm nay, Lịch sử, Chi tiết người, Tạo đơn, Quản trị gia đình, Tài khoản.
- `design/ui-redesign-preview-2.html` — 6 màn: Đăng nhập, Người uống (danh sách), Theo dõi thuốc, Thêm/sửa thuốc, Hôm nay (mở một người: đến giờ/sớm-muộn/bỏ lỡ), Tạo tài khoản.
- `design/tokens.css` — nguồn màu.

**Mốc nghiệm thu UI final (DK chốt 17/12/2026):** app final phải **khớp 6 màn ảnh mockup về THIẾT KẾ** (bố cục · thành phần · màu · khoảng cách). Cách làm: dựng từng màn → **soi cạnh ảnh, sửa tới khi DK duyệt** từng màn. Hai ngoại lệ DK đã đồng ý:
1. **Số liệu/nội dung theo DATA THẬT**, không phải chữ mẫu trong ảnh (tên người, số thuốc, đã uống/chưa…); chỗ không có dữ liệu thì ẩn.
2. **Bỏ biểu đồ "Thống kê 30 ngày"** ở màn Lịch sử (nên #2 khác ảnh đúng ở chỗ đó) — không làm.

## 12. Thứ tự dời màn (reskin) — trạng thái 17/12/2026
1. ✅ Chuẩn hóa `tokens.css` (thang space/radius/shadow/motion) + xử lý shell (AppHeader/BottomNav: bóng mềm, bỏ gạch nav, press).
2. ✅ Dời **màn Hôm nay** lên hệ thống trước (màn trụ), DK duyệt máy thật.
3. ✅ Đồng nhất các màn còn lại: bề mặt/bóng, badge, nút, chip, ô nhập — cùng một ngôn ngữ (6 bước).
4. ✅ Xóa class một-lần-dùng cũ (đã xóa `.chip/.chipOn`).
5. ◻ **Vòng hiện tại — dựng bộ UI + component chung** (DK chốt 17/12/2026): (1) ghi danh mục §5 + quy tắc BackLink + mốc nghiệm thu vào spec [xong]; (2) dựng component chung (React + class) theo §5; (3) **dựng lại từng màn khớp 6 màn mockup**, soi cạnh ảnh (§11), vá luôn BackLink 2 màn form. Giữ mọi guardrail lâm sàng & phân quyền.
