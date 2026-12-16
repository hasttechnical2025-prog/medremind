# Bản mô tả thống nhất — làm gọn tab Hôm nay & Lịch sử

Mục tiêu: dữ liệu nhiều lên vẫn dễ nhìn, không rối. KHÔNG đổi cách thu/mở hiện có
(mỗi lúc một thẻ người mở; buổi/ngày bấm mới bung). Chỉ đổi **nội dung bên trong**
khi đã bung, và cách phân tách.

---

## 1. Bốn nguyên tắc chung

1. **Hành động vs rà soát.** Liều *chưa uống* cần chi tiết để làm (nhận diện viên,
   thấy "Quan trọng", có nút). Liều *đã uống* và *lịch sử* chỉ cần tên + giờ + trạng thái.
   → Dồn chi tiết cho cái đầu, nén cái sau.
2. **Đảo thứ bậc dòng.** GIỜ + TRẠNG THÁI là thứ to, đứng trước; TÊN THUỐC nhỏ lại,
   một dòng cắt gọn. (Khi rà, ta quét theo giờ, không theo tên.)
3. **Đỏ chỉ dành cho "có chuyện".** Bỏ lỡ, Quan trọng mới đỏ. Không rải đỏ lên mọi dòng.
4. **Một "dòng liều" dùng chung cả hai tab**, để app liền mạch và chỉ phải học một mẫu.

---

## 2. "Dòng liều" dùng chung (lõi của cả hai tab)

Dạng GỌN (mặc định ở Lịch sử; ở Hôm nay dùng cho liều đã uống):

    [chấm]  07:03   Levetiracetam (LERACET)…        · Lịch 06:50

- **Giờ**: đậm, to vừa, đứng trước.
- **Chấm trạng thái**: xem mục cần chốt (A) — chỉ hiện ở ngoại lệ, hay giữ ✓ nhạt.
- **Tên thuốc**: cỡ nhỏ, một dòng, dài thì cắt bằng "…". Không còn là tiêu đề to.
- **Lịch HH:mm**: mờ, cuối dòng.

Dạng NỞ (chỉ ở Hôm nay, cho liều *chưa tới / đến giờ*): dòng gọn + thêm bên dưới:
mô tả viên ("1 viên · Viên nén oval màu vàng sẫm"), badge **Quan trọng**, và nút
(Xác nhận đã uống / Ghi uống sớm… / bỏ lỡ thì không nút).

---

## 3. Tab HÔM NAY

- Giữ nguyên: gom theo buổi (Sáng/Trưa/Chiều/Tối), chống bấm nhầm, một chạm +
  Hoàn tác 5 giây, liều bỏ lỡ không có nút, lời dặn "Nếu quên liều".
- Trong một buổi đã bung, phân biệt **đậm–nhạt**:
  - **Liều đã uống** → dạng GỌN, chữ **nhạt/lùi nền**, BỎ mô tả viên, BỎ badge, chỉ
    "tên nhỏ + ✓ giờ".
  - **Liều chưa tới / đến giờ** → dạng NỞ, **đậm**, đủ mô tả viên + Quan trọng + nút.
- Nhìn một cái biết ngay cái nào xong (nhạt) / cái nào còn phải làm (đậm), không cần đọc.

---

## 4. Tab LỊCH SỬ

### 4a. Dòng liều
- Dùng dạng GỌN, đảo thứ bậc: **giờ to trước, tên thuốc nhỏ sau**, "Lịch HH:mm" mờ.
  → Hết cảnh tên thuốc to lặp 3 lần một ngày.

### 4b. Nút admin — "chạm để lộ", không thường trực
- Mặc định danh sách **sạch, chỉ để xem** (không bút chì/hoàn tác trên mỗi dòng).
- **Chạm vào một dòng liều** mới mở ra thao tác **Sửa giờ / Gỡ xác nhận** ngay tại chỗ.
- Lý do: sửa giờ là việc hiếm (chỉ admin, thỉnh thoảng) → không đáng chiếm mỗi dòng,
  và bỏ được đống đỏ (hoàn tác) đang làm loạn mắt.

### 4c. Phân biệt NGÀY khi mở nhiều ngày
- **Đầu ngày = dải tiêu đề khác loại**: nền nhạt chạy ngang (hoặc chữ nhỏ hơn, mờ),
  để nó đọc ra là "mốc ngày" chứ không phải một dòng nội dung.
- **Mỗi ngày = một khối có mép**: vạch dọc mép trái cho cả cụm (như vạch màu bên thẻ
  người), hoặc thụt các liều vào trong một chút.
- **Ngăn cách ngày đậm hơn ngăn cách liều**: giữa 2 liều là hairline mảnh; giữa 2 ngày
  là khoảng trắng rộng + đường rõ.
- Nhờ nguyên tắc 2 (tên thuốc nhỏ lại), tiêu đề ngày tự thành thứ to nhất trong khối
  → ngày nổi lên gần như miễn phí.
- **(Tùy chọn, nên làm) Ghim tiêu đề ngày khi cuộn (sticky):** đang cuộn trong một ngày
  thì tên ngày dính ở đỉnh tới khi ngày kế trồi lên thế chỗ → luôn biết đang ở ngày nào.
- KHÔNG chuyển sang "mỗi lúc một ngày mở" (accordion ngày): rà lịch sử hay lướt liên
  tục nhiều ngày, đóng bớt sẽ vướng.

---

## 5. Giữ dễ đọc cho người lớn tuổi
- **Giờ** và **tiêu đề ngày** vẫn đủ to, rõ. Chỉ **tên thuốc + mô tả viên** nhỏ lại.
- Tương phản giữ chuẩn (WCAG AA), vùng chạm ≥ 44px cho mọi nút/dòng chạm được.

---

## 6. Điểm cần DK chốt trước khi dựng mockup

- **A. Chấm "đúng giờ":** vẫn hiện ✓ xanh **nhạt** ở mọi dòng, hay **bỏ hẳn** — chỉ hiện
  chấm ở trễ/sớm/bỏ lỡ (dòng đúng giờ để trơn)?
- **B. Ghim tiêu đề ngày (sticky):** làm luôn trong đợt này, hay để sau?
- **C. Nút admin "chạm để lộ":** chạm **cả dòng** để mở thao tác, hay thêm một nút nhỏ
  "⋯" / "Sửa" ở cuối dòng rồi mới mở?
- **D. Đầu ngày:** nền dải nhạt chạy ngang, hay chữ nhỏ-mờ + vạch mép trái? (hoặc cả hai)
- **E. Mô tả viên ở Hôm nay:** xác nhận — **giữ** ở liều chưa uống, **ẩn** ở liều đã uống.

(Trả lời xong 5 điểm này là đủ để dựng mockup đúng ý ngay lần đầu.)
