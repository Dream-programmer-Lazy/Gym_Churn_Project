# Kịch bản video demo Power Gym.AI (4 phút)

Bạn tự thao tác và tự nói, không có phụ đề. Tổng **4 phút**.

Mỗi cảnh có:
- **Làm**: thao tác trên màn hình, theo đúng thứ tự.
- **Nói**: lời thoại gợi ý, đọc tự nhiên.

Chỗ ghi `[...]` là thông tin bạn tự điền.

---

## Chuẩn bị trước khi quay

- [ ] Chạy đủ Flask (5000), Node (3001), Vite (5173). Mở `http://localhost:5173` thấy trang Bắt đầu.
- [ ] Trình duyệt: giao diện sáng, tiếng Việt, thị trường **Việt Nam**, zoom 100–110%, toàn màn hình. Đóng tab khác, tắt thông báo Windows. Đăng xuất sẵn.
- [ ] File CSV demo `docs/video_demo/csv_demo_vn.csv` (4 dòng hợp lệ, 1 dòng lỗi). Tải thử một lần trước khi quay.
- [ ] Giao trước 10–20 hội viên Nguy cơ cao cho **Nhanvien1**, nếu không cảnh 7 sẽ trống.
- [ ] Chọn sẵn một hội viên Nguy cơ cao có số điện thoại cho cảnh 5: `[tên hội viên]`.
- [ ] Mở Excel sẵn một lần để lần mở trong video không chậm.

**Cảnh có ghi vào dữ liệu thật (Atlas):**

| Cảnh | Ghi gì | Cách tránh |
| --- | --- | --- |
| 5. Ghi kết quả gọi | Trạng thái chăm sóc của 1 hội viên | Sau khi quay, đổi lại "Chưa liên hệ" |
| 6. Giao nhân viên | Nhân viên phụ trách của vài hội viên | Bấm "Bỏ giao" ngay sau đó |

---

## Cảnh 1. Mở đầu và bài toán (0:25)

**Màn hình:** trang Bắt đầu, rê chuột qua thẻ "Ví dụ kết quả dự báo".

**Nói:**
> Kính chào quý thầy cô. Em là [họ tên], đề tài Power Gym.AI, giảng viên hướng dẫn [cô / thầy ...].
> Hội viên phòng tập thường đến thưa dần rồi nghỉ mà không báo trước. Phần mềm dùng 7 thông tin có sẵn để dự báo khả năng rời bỏ của từng hội viên, kèm lý do và gợi ý giữ chân.

## Cảnh 2. Dự báo một hội viên (0:45)

**Làm:**
1. Bấm **Dự báo một hội viên** (thị trường Việt Nam).
2. Bước 1: Tuổi `25`, lớp tập nhóm **Không** → **Tiếp tục**.
3. Bước 2: gói **1 tháng**, còn lại `1`, là hội viên `2` tháng → **Tiếp tục**.
4. Bước 3: từ khi đăng ký `2`, tháng này `0,5` → **Tiếp tục** → **Dự báo**.
5. Dừng ở **81%**, rê qua 3 lý do.

**Nói:**
> Không cần đăng nhập vẫn dùng thử được. Em nhập một hội viên gói 1 tháng sắp hết hạn, trước tập 2 buổi mỗi tuần, tháng này còn nửa buổi.
> Khả năng rời bỏ 81%, Nguy cơ cao, kết luận "Có thể sắp nghỉ tập", kèm ba lý do: tập giảm mạnh, hợp đồng sắp hết, hội viên còn mới.

## Cảnh 3. Tập nhiều hơn thì nguy cơ giảm (0:20)

**Làm:** bấm **Quay lại** đến bước 3, đổi tháng này thành `3` → **Tiếp tục** → **Dự báo**. Dừng ở **49%**.

**Nói:**
> Chỉ tăng số buổi tập tháng này lên 3, khả năng rời bỏ giảm còn 49%, chuyển sang Ổn định.

## Cảnh 4. Dự báo từ file CSV, xuất Excel (0:30)

**Làm:**
1. Về trang Bắt đầu, bấm **Dự báo từ file CSV**, chọn `csv_demo_vn.csv`.
2. Hộp **Kiểm tra file**: chỉ dòng lỗi → **Dự báo 4 dòng hợp lệ**.
3. Bấm xuất Excel, mở file vài giây.

**Nói:**
> Với nhiều hội viên, tải lên file CSV. Hệ thống kiểm tra trước và chỉ rõ dòng lỗi, các dòng hợp lệ vẫn được dự báo, rồi xuất ra Excel chia cột rõ ràng.

## Cảnh 5. Quản lý: Tổng quan, Danh sách ưu tiên, hồ sơ (1:05)

**Làm:**
1. Đăng nhập tài khoản quản lý. Ở **Tổng quan**, chỉ 4 ô số.
2. Mở **Danh sách ưu tiên chăm sóc**, lọc **Nguy cơ cao**.
3. Mở hồ sơ `[tên hội viên]`: chỉ **Vì sao cần gọi**, **Số buổi đến phòng**, **Gợi ý giữ chân**.
4. Ghi kết quả cuộc gọi "Hẹn quay lại" → **Lưu kết quả**.
5. Bấm **Quay lại**: bộ lọc vẫn giữ.

**Nói:**
> Phần chính cần đăng nhập, có hai vai trò quản lý và nhân viên. Tổng quan cho biết số hội viên ở từng mức nguy cơ.
> Danh sách ưu tiên chăm sóc xếp hội viên theo thứ tự nên gọi trước. Mở hồ sơ, nhân viên thấy lý do cần gọi, số buổi đến phòng giảm thế nào, và gợi ý giữ chân phù hợp.
> Gọi xong thì ghi lại kết quả. Quay lại vẫn giữ nguyên bộ lọc.

## Cảnh 6. Giao nhân viên phụ trách (0:20)

**Làm:** mở **Hội viên**, tích 3 hội viên → **Giao cho…** → Nhanvien1. Chỉ cột **Phụ trách**.

**Nói:**
> Quản lý giao hội viên cho từng nhân viên phụ trách, chọn nhiều người một lần.

## Cảnh 7. Vai trò nhân viên, ngôn ngữ và thị trường (0:25)

**Làm:**
1. Đăng xuất, đăng nhập **Nhanvien1**. Chỉ menu trái và danh sách hội viên được giao.
2. Bấm **EN**, rồi **Mỹ**, rồi về lại **VI** và **Việt Nam**.

**Nói:**
> Nhân viên chỉ thấy hội viên được giao cho mình, không vào được màn quản trị. Ngôn ngữ và thị trường độc lập: VI, EN đổi chữ, thị trường đổi cách đánh giá và đơn vị tiền.

## Cảnh 8. Kết (0:10)

**Nói:**
> Hướng phát triển là kết nối phần mềm quản lý phòng tập và huấn luyện lại trên dữ liệu thật. Em xin cảm ơn quý thầy cô.

---

## Bảng thời lượng

| Cảnh | Nội dung | Thời lượng |
| --- | --- | --- |
| 1 | Mở đầu và bài toán | 0:25 |
| 2 | Dự báo một hội viên | 0:45 |
| 3 | Tập nhiều hơn thì nguy cơ giảm | 0:20 |
| 4 | CSV và xuất Excel | 0:30 |
| 5 | Tổng quan, Danh sách ưu tiên, hồ sơ | 1:05 |
| 6 | Giao nhân viên | 0:20 |
| 7 | Nhân viên, ngôn ngữ và thị trường | 0:25 |
| 8 | Kết | 0:10 |
| | **Tổng** | **4:00** |

Nếu quay xong bị lố: bỏ bước mở Excel ở cảnh 4, và bỏ phần đổi ngôn ngữ, thị trường ở cảnh 7.

## Mẹo khi quay

- Quay từng cảnh thành file riêng, hỏng cảnh nào quay lại cảnh đó, rồi ghép bằng Clipchamp (có sẵn trên Windows 11).
- Ở cảnh 2 và 3, gõ số nhanh tay vì lời thoại ngắn hơn thao tác. Có thể quay hình trước, thu tiếng sau.
