# UIDesignSpec.md — BẢN MẪU TÁI DÙNG

> Copy file này vào mỗi dự án mới, đổi tên thành `UIDesignSpec.md` ở gốc repo (cạnh CLAUDE.md),
> rồi **điền trước khi dựng màn đầu tiên**. Mỗi chỗ `👉` là chỗ cần điền.
>
> Mục đích: cho Claude Code (CC) một **nguồn chân lý về UI/UX**. Thiếu file này, CC buộc phải
> ứng biến mỗi route một kiểu → app trông chắp vá, và bạn tốn token "đánh bóng" sau mà không hiệu quả.
>
> **Luật vàng:** sự liền mạch quyết định bởi thứ dựng TRƯỚC màn đầu tiên, không phải tô sau.
> Dựng nền (shell + component + thang đo) trước, rồi mới gắn các route lên trên.

---

## 0. Cách CC phải dùng file này
- Mọi UI đi qua design system trong file này. **Dùng lại component có sẵn, không tự chế class/màu rời rạc.**
- Cần một component mới → **thêm định nghĩa vào mục 5 của file này trước**, rồi mới dùng.
- Màn mới phải khớp một **mẫu màn** ở mục 7. Không có mẫu phù hợp → hỏi người dùng, đừng tự nghĩ layout mới.
- Thêm dòng này vào CLAUDE.md: *"Mọi UI đi qua design system trong UIDesignSpec.md; dùng lại component, không tự chế class/màu; thêm component mới phải cập nhật spec trước."*

## 1. Tinh thần (1–2 câu)
> 👉 App này nên *cảm giác* như thế nào? Ví dụ: "App mobile thật, điềm tĩnh, tối giản, cho người bận rộn."
> Một câu thôi, nhưng nó là la bàn cho mọi quyết định sau.

## 2. Nền tảng — Thang đo (foundations)
Dùng **bậc cố định**, cấm số lẻ tùy hứng.

- **Màu**: 👉 liệt kê token sáng + tối (bg, surface, text, mute, line, primary + tint, success, warning, danger). Một nguồn duy nhất (file token). Tương phản đạt WCAG AA.
- **Cỡ chữ**: 👉 display / title / body / sub / caption / label / section-title (cỡ + độ đậm cố định).
- **Khoảng cách**: 👉 thang 4 · 8 · 12 · 16 · 20 · 24 (chỉ dùng các bậc này).
- **Bo góc**: 👉 card / button / chip / sheet.
- **Đổ bóng (elevation)**: 👉 mức card, mức sheet/overlay (nhẹ, một màu nhất quán).
- **Vùng chạm tối thiểu**: 👉 44–48px.
- **Thời lượng chuyển động**: 👉 nhanh ~120ms · thường ~200ms · sheet ~240ms; easing ease-out.

## 3. App Shell (khung chung mọi màn kế thừa)
> Đây là thứ chống chắp vá mạnh nhất: **một** khung, không mỗi màn một kiểu.
- **Header**: 👉 vị trí tiêu đề / nút back / nút hành động; cùng chiều cao, cùng cỡ chữ ở mọi màn.
- **Điều hướng chính**: 👉 bottom nav mấy tab / drawer; trạng thái active thể hiện ra sao.
- **Padding màn & nền**: 👉 lề trái/phải, nền tổng thể.
- **Cuộn & safe-area**: 👉 vùng an toàn tai thỏ/home-bar, header dính hay cuộn theo.

## 4. Chất "app" (vs "website")
- 👉 Dùng điều khiển kiểu app (sheet trượt, picker tùy biến) thay cho `<select>`/`<input>` thô khi có thể.
- 👉 Phản hồi khi nhấn (press state), chuyển màn có hoạt họa, không nhảy phắt.
- 👉 Toast/modal đồng bộ, **không dùng `alert()` trình duyệt**.

## 5. Danh mục component (định nghĩa MỘT lần, dùng khắp nơi)
> Mỗi mục: tên, biến thể, khi nào dùng. Màn chỉ được ráp từ danh mục này.
- **Button**: 👉 primary / secondary / danger / ghost; cao, bo, icon.
- **Card**: 👉 nền, viền, bo, bóng, padding.
- **ListRow**: 👉 avatar/icon trái · tiêu đề + phụ đề · badge/chevron phải.
- **Chip / SegmentedPills**: 👉 lọc, chọn.
- **Badge**: 👉 nhãn trạng thái (các tông màu).
- **Field**: 👉 label + input/select/textarea + hint + lỗi.
- **Sheet** (bottom sheet): 👉 cho chọn giờ/tùy chọn.
- **Header / SectionTitle**: 👉 tiêu đề mục chữ nhỏ.
- **EmptyState / Loading / Error**: 👉 icon + dòng chữ + hành động.
- **Toast / Modal confirm**: 👉 thông báo & xác nhận.
> 👉 Thêm component đặc thù app ở đây.

## 6. Icon & hình ảnh
- 👉 Bộ icon thống nhất (một thư viện hoặc một file SVG nội bộ), **không dùng emoji làm icon**.
- 👉 Nét / cỡ / màu icon theo một chuẩn.

## 7. Mẫu màn (screen archetypes)
> Màn mới chọn một mẫu, không vẽ layout mới.
- **Màn danh sách**: header + (thanh lọc) + danh sách ListRow + nút thêm.
- **Màn chi tiết**: header back + profile/card tóm tắt + các nhóm + hành động.
- **Màn form**: các Field trong card + nút Hủy/Lưu 50/50 ở dưới.
- **Trạng thái**: rỗng / đang tải (skeleton) / lỗi — dùng EmptyState.
- 👉 Mẫu đặc thù app (vd màn "hành động cần làm tiếp theo").

## 8. Định dạng hiển thị
- 👉 Ngày/giờ/số theo locale mục tiêu, qua **một module format duy nhất**, không tự ghép chuỗi.

## 9. Quy ước đặt tên & cấu trúc code UI
- 👉 Component ở đâu, token ở đâu, quy ước class/style (CSS Modules / Tailwind / styled — chọn MỘT).

## 10. Màn tham chiếu
- 👉 Link tới mockup/preview chuẩn để CC soi.

## 11. Thứ tự dời màn (khi reskin app đang có)
1. Dựng/chuẩn hóa token + shell + bộ component trước.
2. Dời **một màn trụ** (vd màn chính) lên hệ thống, duyệt.
3. Nhân ra các màn còn lại theo đúng component + mẫu.
4. Xóa dần class một-lần-dùng cũ.
