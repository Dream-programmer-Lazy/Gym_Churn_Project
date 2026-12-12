---
name: run-app
description: Khởi động Power Gym.AI ở máy local (Flask 5000, Node 3001, Vite 5173) để xem hoặc kiểm tra thay đổi trên trình duyệt. Dùng khi cần chạy app, mở preview, hoặc khi trang trắng / API lỗi kết nối.
---

# Chạy Power Gym.AI ở local

Có ba tiến trình. Chạy mỗi cái ở chế độ nền (Bash `run_in_background`), mỗi lệnh đứng ở đúng thư mục của nó.

| Phần | Thư mục | Lệnh | Cổng |
| --- | --- | --- | --- |
| Flask AI | `flask_ai` | `python app.py` | 5000 |
| Node API | `node_backend` | `node server.js` | 3001 |
| Frontend | `react_frontend` | `npm run dev` | 5173 |

## Thứ tự và kiểm tra

1. Kiểm tra cổng nào đang bận trước khi chạy, vì có thể còn tiến trình từ phiên trước:
   `netstat -ano | findstr ":5000 :3001 :5173"`.
   Nếu cổng đang được dùng và trả lời bình thường thì dùng lại, không chạy thêm bản thứ hai.
2. Chạy Flask trước. Không có Flask thì app vẫn mở được, nhưng dự báo, nhập CSV và thêm hội viên sẽ báo lỗi không kết nối được AI.
3. Chạy Node. Thấy dòng "Server Node.js đang chạy tại http://localhost:3001" và kết nối MongoDB thành công là được.
4. Chạy Vite, rồi mở trình duyệt có sẵn bằng `preview_start` với `url: "http://localhost:5173"`. Không dùng `launch.json`.

## Lỗi hay gặp

- **Trang trắng, console báo `does not provide an export named ...`**: Vite đang giữ cache module cũ.
  - `TaskStop` chỉ dừng tiến trình npm bên ngoài, không dừng Vite. Tìm PID đang nghe cổng 5173 rồi chạy `taskkill /PID <pid> /F`.
  - Sau đó chạy lại bằng `npx vite --force`.
- **Node thoát ngay (exit code khác 0)**: thường do cổng 3001 đã có tiến trình khác chiếm, hoặc thiếu `node_backend/.env`. Xem output của task để biết lỗi nào.
- **401 liên tục**: token cũ không khớp `JWT_SECRET`. Đăng xuất rồi đăng nhập lại. Tên đăng nhập và mật khẩu thì hỏi người dùng, không tự đoán.
- **Lỗi in ra cp1258 / UnicodeEncodeError khi chạy Python**: đặt `PYTHONIOENCODING=utf-8`.

## Lưu ý dữ liệu

Backend nối vào MongoDB Atlas thật. Khi kiểm tra trên giao diện, chỉ xem và lọc. Không bấm lưu, tạo mã ưu đãi, xóa, nhập CSV hay giao nhân viên phụ trách khi người dùng chưa đồng ý. Không đặt `AUTO_RESCORE=on` khi kiểm tra (mặc định đã tắt): bật lên sẽ chấm lại và ghi vào dữ liệu thật.

Kiểm tra xong thì đặt lại kích thước cửa sổ trình duyệt về desktop nếu đã đổi.
