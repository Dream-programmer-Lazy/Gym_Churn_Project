---
name: ux-review
description: Kiểm tra UX/UI của Power Gym.AI theo góc nhìn người dùng thật (chủ phòng tập, quản lý, nhân viên CSKH), trên desktop và điện thoại, hai ngôn ngữ và hai giao diện sáng/tối. Dùng sau khi thêm hoặc sửa một màn hình, hoặc khi người dùng nhờ đánh giá giao diện.
---

# Kiểm tra UX/UI Power Gym.AI

Mục tiêu là tìm chỗ người dùng thật bị vướng, không phải khen giao diện. Chạy app bằng skill `run-app`, rồi đi qua từng phần dưới đây trên trình duyệt. Chỉ xem và lọc; không lưu, tạo hay xóa dữ liệu thật khi chưa hỏi.

## 1. Đi theo từng vai

| Vai | Câu hỏi phải trả lời được |
| --- | --- |
| Chủ phòng tập lần đầu vào Landing | Phần mềm làm gì? Thử ở đâu? Liên hệ / đăng ký ở đâu? |
| Quản lý (Admin) | Tình hình hôm nay thế nào trong 10 giây? Việc chăm sóc có hiệu quả không? Có bị chặn ở thao tác nào không? |
| Nhân viên (Staff) | Sáng nay gọi ai trước? Gọi xong ghi lại thế nào? Ai đã được người khác gọi rồi? |

Với Staff, kiểm tra thêm rằng không thấy và không vào được Tổng quan, Nhập dữ liệu, Cài đặt (gõ thẳng URL cũng phải bị chặn).

## 2. Danh sách kiểm tra từng màn

- **Điều hướng**:
  - Mở hồ sơ từ một danh sách rồi bấm quay lại: phải về đúng danh sách đó, giữ bộ lọc, trang và ô tìm kiếm.
  - Tải lại trang (F5) cũng không mất bộ lọc.
- **Mặc định hợp lý**: danh sách mở ra ngắn, làm được ngay. Không mở ra trang trống hay hàng trăm dòng.
- **Ba trạng thái**: đang tải (skeleton), trống (có hướng dẫn bước tiếp theo), lỗi (có nút Thử lại). Ngắt Flask hoặc Node để thử lỗi.
- **Thao tác nguy hiểm**: Xóa không nằm cạnh nút chính, luôn hỏi lại. Thao tác lưu nhanh phải có cách sửa khi chọn nhầm.
- **Quyền**: thông báo bị chặn phải nói đúng người đang xem (không nói với quản lý như nói với nhân viên) và chỉ đường gỡ chặn.
- **Chữ**:
  - Không có emoji, không lộ thuật ngữ máy học hay tên cột DB, không còn lỗi mã hóa tiếng Việt.
  - Đúng bảng thuật ngữ trong `CLAUDE.md`. Điểm nguy cơ luôn có `%`.
- **Số**: canh phải trong bảng, dùng `num`. Tiền không xuống dòng. Số ít/nhiều tiếng Anh đúng ("1 month").

## 3. Các biến thể hiển thị

- Desktop 1440×900 và điện thoại (`resize_window` preset `mobile`). Trên điện thoại, nhân viên vẫn phải đổi được trạng thái chăm sóc và thấy lý do.
- Tiếng Việt và tiếng Anh (menu người dùng góc dưới thanh bên).
- Giao diện tối và sáng.
- Cả hai thị trường Việt Nam và Mỹ (tiền VND / USD), mỗi thị trường thử với cả tiếng Việt và tiếng Anh.

Xong thì đặt lại cửa sổ về preset `desktop`.

## 4. Cách báo kết quả

- Chấm điểm /10 cho từng vai, kèm điều thích và điều khó chịu, viết bằng lời của người dùng.
- Gom lỗi theo ưu tiên:
  - **P0**: chặn công việc hoặc sai.
  - **P1**: làm chậm hoặc gây nhầm.
  - **P2**: thẩm mỹ.
- Mỗi lỗi ghi màn hình nào và tái hiện thế nào.
- Nói rõ phần nào chưa kiểm tra được (ví dụ: chưa đăng nhập vai Staff, chưa thử thao tác ghi, Flask không chạy).
