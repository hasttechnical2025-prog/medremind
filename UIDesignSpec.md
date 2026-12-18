# UIDesignSpec.md — App nhắc uống thuốc (medremind)

> Nguồn chân lý về UI/UX cho app. Mọi màn phải đi qua hệ thống trong file này.
> Đây là tài liệu **giao diện**, không đổi chức năng/logic/bảo mật. Đọc cùng CLAUDE.md và docs/.
> Bản mẫu tái dùng cho app khác: `docs/UIDesignSpec.template.md`.
> Prototype tương tác chuẩn app native (nguồn hình + cảm giác chạm đã duyệt 18/12/2026): **`design/app-native-prototype.html`**.

## 0. Cách dùng (cho Claude Code)
- **Dùng lại component ở mục 5 (`app/(app)/ui/`), không tự chế class/màu rời rạc.** Mỗi màn chỉ được ráp từ danh mục đó.
- Cần component mới → thêm vào mục 5 **trước**, rồi mới dùng. Không có mẫu màn phù hợp (mục 6) → hỏi DK.
- Không đụng chức năng, RPC, RLS, server actions. Giữ mọi bất biến trong CLAUDE.md (an toàn lâm sàng, phân quyền, định dạng, tính di động, nhiều gia đình).
- **Logo thật của app:** Luôn dùng `/icons/icon-512.png`, `/icons/icon-192.png`, `/icons/apple-touch-icon.png` — **tuyệt đối không vẽ/chế logo khác**.
- **Luật vàng:** dựng nền (token + shell + component + tối ưu chuyển tab) trước, rồi dời từng màn lên — không vá từng mảnh.
- **Mỗi tab/màn: mockup trước, code sau (BẮT BUỘC).** Soi app thật cạnh prototype đã duyệt rồi mới sang bước tiếp theo.

## 1. Tinh thần
App mobile thật (chuẩn native iOS/Android), **điềm tĩnh và rõ ràng cho người lớn tuổi**: mỗi màn chỉ nêu bật *việc cần làm tiếp theo*, chữ to dễ đọc, ít màu, không hù dọa, bề mặt gọn theo **Grouped Inset List** (tránh hộp lồng hộp và tránh accordion nhiều tầng).

## 2. Nền tảng — Thang đo

### Màu & Bề mặt
Nguồn duy nhất: **`design/tokens.css`** (bảng sáng + tối). KHÔNG viết màu hex rời trong component; luôn dùng biến `var(--...)`.
- Nền `--bg` (`#F6F7F4` sáng / `#0F1613` tối) · thẻ `--card` · chữ `--ink` · phụ `--mute` · viền mảnh `--line` / `--line-strong`
- Kính mờ thanh điều hướng: `--bg-glass` (header dính đỉnh) · `--card-glass` (BottomNav / thanh đáy form)
- Phản hồi chạm list row: `--press` (tối nền nhẹ thay vì làm mờ cả thẻ)
- Primary `--acc` (`#0F766E` / `#4FC3B4`) + nền nhạt `--accbg` · chữ trên nền `--onacc`
- Cảnh báo/đến giờ `--warn` / `--warnbg` / `--due-border` · lỗi/xóa `--bad` / `--badbg`
- Màu theo buổi: `--buoi-sang/-trua/-chieu/-toi` (+ `-bg`)
> Dự án cố ý chọn tông warn/bad **đậm** để đạt **WCAG AA** cho người lớn tuổi. Không thay bằng tông sáng hơn.
> **Dark mode bắt buộc** — mọi màu lấy từ token; `themeColor` của viewport phải tiệp màu `--bg` theo cả sáng lẫn tối.

### Cỡ chữ
| vai trò | cỡ | đậm |
|---|---|---|
| Large Title (tab gốc) | 1.55–1.65rem | 780–800 |
| Tiêu đề màn con (Top Nav) | 0.96–1.15rem | 720–750 |
| Thân (body) | .95rem | 400–650 |
| Phụ (sub) | .80–.85rem | 400–550 |
| Nhãn field | .80rem | 650 |
| Tiêu đề mục (section) | .72rem IN HOA, giãn chữ | 750, màu `--mute` |

### Khoảng cách, Bo góc & Bóng
- Thang khoảng cách: **4 · 8 · 12 · 16 · 20 · 24**. Padding màn ngang 16px (`1rem`).
- Card / InsetGroup: `16–18px` (`--radius-card`) · Button chuẩn `14px` (`--radius-btn`) · Chip bo tròn (`--radius-chip`) · Ô nhập `10–12px` (`--radius-field`) · Sheet `20–24px` (`--radius-sheet`).
- Bóng lấy từ token: `--shadow-card` (siêu nhẹ), `--shadow-pop` (sheet/overlay), `--shadow-float` (toast nổi).

### Vùng chạm, Vật lý PWA & Chuyển động
- Vùng chạm **tối thiểu 44px** (`--tap`), nút chính nhắm **48px**.
- **Vật lý PWA bắt buộc:**
  - `user-select: none` cho toàn bộ nút, thanh điều hướng, tiêu đề (tránh iOS bôi đen chữ khi người lớn tuổi bấm giữ tay); vẫn cho chọn chữ ở `input`, `textarea` và vùng mã cần sao chép (`[data-selectable="true"]`).
  - **Không** dùng `opacity: 0.6` toàn cục trên `a:active / button:active` (gây chớp mờ thẻ khi cuộn). List row đổi nền `--press`; nút bấm nhún `scale(0.97)`.
  - `overscroll-behavior-y: none` trên `body`; khóa cuộn `body` khi mở `Sheet`.
- Thời lượng & easing: `--dur-fast` 120ms · `--dur` 200–260ms · `--dur-slow` 280ms · `--ease` và `--ease-ios` (`cubic-bezier(.32,.72,0,1)`).
- Phân biệt hướng chuyển cảnh: chuyển 4 tab đáy = tức thì / fade nhẹ; vào màn chi tiết = trượt ngang (push); mở bảng chọn = Bottom Sheet trượt từ dưới lên.

## 3. App Shell (khung chung — MỌI màn kế thừa)
- **Tab gốc (`/`, `/history`, `/meds` hub, `/account`):**
  - **Large Title** bên trái (ngày/phụ đề nhỏ + tên màn lớn) + **Avatar tròn** góc phải (bấm nhảy nhanh sang `/account`).
  - Khi cuộn quá 28px, **thanh tiêu đề kính mờ dính đỉnh** (`sticky` + `backdrop-filter: blur`) hiện tiêu đề gọn.
- **Màn con & Form (`/meds?p=...`, `/meds/stock`, `/meds/new`, `/meds/[id]`, `/meds/rx/new`, `/meds/rx/[id]`, `/account/admin`, cùng `SlideView` ở Hôm nay & Lịch sử):**
  - **Top Nav Bar 1 tầng duy nhất** (`SubNavBar`: `‹ Quay lại` góc trên trái + tiêu đề ở giữa + hành động góc phải nếu có). **Không chồng 2 tầng header**, không lặp lại nút quay lại trong thân trang.
  - **BottomNav tự ẩn ở TẤT CẢ màn con** (Phương án B, chốt 18/12/2026) — chỉ hiện ở đúng 4 tab gốc; các màn Form có thanh nút `Hủy / Lưu` ghim cố định sát đáy (`StickyFooter`).
- **BottomNav:** `position: fixed` sát đáy, nền kính mờ `--card-glass`, **4 tab** cho admin (`Hôm nay · Lịch sử · Người uống · Tài khoản`) hoặc **3 tab** cho user/follower, có viên pill trượt theo tab active, **không** thanh progress kiểu web trên đỉnh.
- Icon khắp app: **SVG inline qua `app/(app)/Icon.tsx`**, không emoji.

## 4. Chất "app" & Hiệu năng mạng (Tokyo ↔ Hà Nội)
- **Ghim Vercel Function Region `hnd1` (Tokyo)** trong `vercel.json` để server Next.js nằm cùng vùng Supabase Tokyo.
- **Chuyển tab mượt (SWR + Idle Prefetch):**
  - Next.js Router Cache (`staleTimes.dynamic`) + `TabPrefetcher` prefetch ngầm các tab gốc lúc rảnh + lớp `lib/clientCache.ts` (SWR cache theo khóa trong RAM phía client, `invalidateCache` ngay sau khi xác nhận/lưu).
  - Bấm người ở **Hôm nay** trượt ngang sang chi tiết chạy **0ms** trên dữ liệu đã tải sẵn.
  - Mọi truy cập dữ liệu vẫn đi qua `lib/data/*` + JWT/RLS; không dùng Edge Functions/Realtime/Storage.
- **Điều hướng đồng nhất 3 tab (`Hôm nay`, `Lịch sử`, `Người uống`):**
  - **Nhiều người:** Danh sách người phẳng dạng thẻ (`InsetGroup`) → **bấm người trượt ngang (push) sang màn chi tiết**. Không accordion nhiều tầng; không chip lọc người gây tràn ngang ở Lịch sử.
  - **1 người (`user` quản 1 người):** Vào thẳng màn chi tiết của người đó ở *Hôm nay* và *Lịch sử*.
- **Thông báo & chọn dữ liệu:** Dùng `FloatingToast` (nổi trên BottomNav, không đẩy nhảy bố cục) và `Sheet` (kéo xuống để đóng); cấm `alert()`/`confirm()` và `<select>`/`<input type="date">` thô ở các control chính.

## 5. Danh mục component chung (`app/(app)/ui/`)
Mọi component nền đặt tại `app/(app)/ui/` (dùng `ui-kit.module.css` tách biệt khỏi class cũ), export qua `app/(app)/ui/index.ts`.

### Nhóm 1 — Khung & điều hướng
- **AppShell** (`AppShell.tsx`): Large Title + thanh kính mờ dính đỉnh (tab gốc) / `SubNavBar` 1 tầng (màn con) + `BottomNav` cố định kính mờ (ẩn ở màn form) + `ToastProvider` + `TabPrefetcher`.
- **SubNavBar** (`ui/SubNavBar.tsx`): Thanh đỉnh 1 tầng `‹ Quay lại` + tiêu đề giữa + nút phải tùy chọn.
- **SlideView** (`ui/SlideView.tsx`): Lớp đẩy màn ngang chuẩn native (push từ phải sang trái + hỗ trợ vuốt từ mép trái để quay lại), dùng cho chi tiết người ở *Hôm nay* và *Lịch sử*.
- **Logo**: Ảnh logo thật `/icons/icon-512.png` — giữ nguyên, không vẽ lại.

### Nhóm 2 — Nút, nhãn & điều khiển
- **Button** (`ui/Button.tsx`): `primary`, `secondary`, `danger`, `ghost`.
- **Badge** (`ui/Badge.tsx`): `mute`, `ok`, `due`, `late`, `crit`.
- **Avatar** (`ui/Avatar.tsx`): Chữ cái đầu, hỗ trợ tông `acc` / `mute` / `warn` / `bad`.
- **ProgressBar** (`ui/ProgressBar.tsx`): Thanh tiến độ mượt, hỗ trợ màu trạng thái.
- **Switch** (`ui/Switch.tsx`): Công tắc kiểu iOS (`role="switch"`, vùng chạm ≥ 44px).
- **FloatingToast / ToastProvider** (`ui/ToastProvider.tsx`): Toast nổi trên BottomNav + tùy chọn nút **Hoàn tác** đếm ngược (5s).

### Nhóm 3 — Bề mặt & Danh sách (Grouped Inset List)
- **InsetGroup** (`ui/InsetGroup.tsx`): Khối thẻ bo tròn chuẩn, chứa các `InsetRow` ngăn bằng đường kẻ mảnh thụt lề sau icon.
- **InsetRow** (`ui/InsetRow.tsx`): Dòng chuẩn có icon box / avatar trái + tiêu đề/phụ đề giữa + badge/switch/chevron phải + hiệu ứng chạm `--press`.
- **Sheet** (`Sheet.tsx`): Bottom Sheet trượt lên, kéo xuống để đóng, tự khóa cuộn nền `body`.
- **MultiTimeSheet** (`ui/MultiTimeSheet.tsx`): Bottom Sheet chọn **nhiều khung giờ trong ngày** (chip giờ đã chọn + gợi ý nhanh 1/2/3 cữ + lưới bật/tắt nhiều mốc giờ + thêm giờ lẻ 24h `HH:mm`).

### Nhóm 4 — Màn Hôm nay & Lịch sử
- **DueHero**: Thẻ thông báo nóng "Đến giờ / Cần uống tiếp theo" — **bấm cả thẻ** để trượt ngang mở đúng người + buổi, không đặt nút xác nhận trùng lặp trên hero.
- **BuoiCard**: Thẻ buổi Sáng/Trưa/Chiều/Tối tối đa 3 khối ngang ở header (icon + tên/giờ + badge/mũi tên, bỏ icon khóa thừa) để không vỡ ở chế độ Chữ lớn.
- **StickyDateHeader**: Tiêu đề ngày dính nhẹ khi cuộn trong chi tiết lịch sử của một người.

## 6. Mẫu màn (archetypes)
- **Màn tab gốc (nhiều người):** Large Title + (DueHero / banner nổi) + `InsetGroup` danh sách người → bấm trượt ngang sang chi tiết.
- **Màn chi tiết người (Hôm nay / Lịch sử / Người uống):** `SubNavBar` 1 tầng + thẻ tóm tắt + nhóm buổi / danh sách ngày dính đỉnh / đơn thuốc.
- **Màn Form (Thêm/sửa thuốc, Tạo đơn, Tạo tài khoản):** `SubNavBar` 1 tầng + ẩn BottomNav + các trường nhập trong card + thanh `Hủy / Lưu` cố định đáy (`stickyFooter`).
- **Màn Đăng nhập:** Giữ nguyên bố cục gọn giữa + logo thật `/icons/icon-512.png`, đồng bộ token màu/focus.

## 7. Giữ nguyên hành vi an toàn & quyền
- **Xác nhận uống chốt theo giờ:** *đến giờ* = 1 chạm + **Floating Undo Toast 5s**; *sớm/muộn* = xác nhận qua `Sheet`; **bỏ lỡ = KHÔNG có nút uống bù**, hiện nguyên văn lời dặn "Nếu quên liều" (mặc định "Hỏi bác sĩ hoặc dược sĩ.").
- **Không** hiển thị tư vấn liều / tương tác thuốc / tên bệnh.
- Thao tác admin chạy ở server; `follower` chỉ xem (ẩn mọi nút ghi); tùy chọn cá nhân đổi qua `mr_set_my_prefs`.

## 8. Định dạng hiển thị
Mọi ngày/giờ/số qua **`lib/format.ts`** (`formatDate` DD/MM/YYYY, `formatTime` 24h, `formatNumber` #.###). Cấm tự ghép chuỗi ngày/số trong component.

## 9. Icon
Dùng/mở rộng **`app/(app)/Icon.tsx`** (SVG nét mảnh, stroke 1.8–2.2). Không thêm thư viện icon mới, không emoji.

## 10. Nhiều gia đình
Không viết cứng tên người / màu riêng / tên bot trong UI; khác biệt đi qua env.

## 11. Màn tham chiếu & mốc nghiệm thu
- **`design/app-native-prototype.html`** — **prototype tương tác chuẩn app native** (DK duyệt 18/12/2026) — nguồn tham chiếu chính về luồng trượt ngang, header 1 tầng, Grouped Inset List, Floating Undo Toast và Multi-time Sheet.
- `design/ui-redesign-preview.html` & `design/ui-redesign-preview-2.html` — tham chiếu bổ sung các màn phụ.
- `design/tokens.css` — nguồn màu.
- Hai nguyên tắc nghiệm thu giữ nguyên: (1) số liệu theo DATA THẬT, chỗ không có dữ liệu thì ẩn; (2) bỏ biểu đồ "Thống kê 30 ngày" ở Lịch sử.

## 12. Lộ trình tái thiết kế chuẩn App Native (chốt 18/12/2026)
- **Bước 0:** ✅ Cập nhật `UIDesignSpec.md` khớp bản chốt final.
- **Bước 1:** ✅ Dựng nền PWA (`tokens.css`, `globals.css`, `app/layout.tsx`, `Sheet.tsx`), `AppShell` mới (Large Title + `SubNavBar` 1 tầng + `BottomNav` kính mờ tự ẩn ở form), bộ component chung `app/(app)/ui/` (`InsetGroup`, `InsetRow`, `Switch`, `FloatingToast`, `SubNavBar`, `SlideView`, `MultiTimeSheet`), tối ưu chuyển tab (`vercel.json` `hnd1` + `TabPrefetcher` + `lib/clientCache.ts`).
- **Bước 2:** ✅ Dời tab **Hôm nay** (bấm người trượt ngang 0ms qua `SlideView`, 1 người vào thẳng, Floating Undo Toast 5s, Sheet uống sớm/muộn).
- **Bước 3:** ✅ Dời tab **Lịch sử** (danh sách người dạng thẻ → trượt ngang sang chi tiết lịch sử với sticky date header + Inset List + Bottom Sheet sửa/hủy xác nhận).
- **Bước 4:** ✅ Dời tab **Người uống**, **Theo dõi thuốc** & các màn **Form** (Thêm/sửa thuốc dùng `MultiTimeSheet` nhiều khung giờ, Tạo đơn — thanh Hủy/Lưu cố định đáy).
- **Bước 5:** ✅ Dời tab **Tài khoản**, **Quản trị gia đình**, đồng bộ **Phương án B** (ẩn menu đáy ở mọi màn con), rà soát **Đăng nhập** & dọn file thừa.
