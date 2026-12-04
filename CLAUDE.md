# Power Gym.AI

Phần mềm B2B nội bộ cho phòng tập: dự đoán hội viên có nguy cơ rời bỏ và hỗ trợ nhân viên chăm sóc giữ chân.

## Cấu trúc

- `react_frontend/`: React 19 + Vite, react-router v7. Chạy ở cổng 5173.
- `node_backend/`: Express 5 + Mongoose, JWT. Chạy ở cổng 3001. Kết nối MongoDB Atlas qua `node_backend/.env`.
- `flask_ai/`: Flask cổng 5000. Hai mô hình Logistic Regression: `vn` (Việt Nam) và `global` (Quốc tế).

Cách chạy cả ba và các lỗi hay gặp: xem skill `run-app`.

## Sản phẩm

- Chỉ có 2 vai trò:
  - **Admin**: chủ phòng tập / quản lý vận hành.
  - **Staff**: CSKH, Sales, PT.
- Không có vai trò hội viên và không có trang công khai nào ngoài Landing (`/`) và Login (`/login`). Mọi thứ trong `/app` đều phải đăng nhập.
- Màn chỉ dành cho Admin: Tổng quan, Nhập dữ liệu, Cài đặt. Phía backend dùng `requireAdmin`.
- Điểm nguy cơ là `round(probability_percent)` và luôn hiển thị kèm `%`. Từ 70% là Nguy cơ cao, từ 50% là Cần lưu ý.
- Trong DB, `risk_level` vẫn là `'Cao' | 'Trung bình' | 'Thấp'`. Giao diện quy đổi qua `levelOf()` trong `src/lib/risk.js`.

## Quy tắc giao diện (bắt buộc)

- Không dùng emoji. Icon chỉ dùng `lucide-react`.
- Không dùng backdrop-blur, glow hay bóng đổ nặng. Viền phẳng 1px, phong cách Linear / Stripe.
- Số dùng `tabular-nums` (class `num`).
- Chỉ dùng component trong `src/ui/index.jsx` và class trong `src/styles/ui.css`. Màu chỉ lấy từ token trong `src/index.css`, không tự đặt mã màu riêng trong màn hình.
- Mọi chữ hiển thị phải nằm trong `src/lib/copy.js`, có đủ cả `vi` và `en`, gọi qua `t(key, vars)`. Số ít tiếng Anh dùng khóa `_one`.
- Không để lộ thuật ngữ máy học (model, probability, feature, churn…) hay tên cột DB (`Avg_class_frequency_…`) ra giao diện.
- Bộ lọc, trang và sắp xếp của danh sách lưu trong URL qua `useUrlState`. Khi mở hồ sơ hội viên, truyền `state: { from, fromLabel }` để nút quay lại trả về đúng chỗ.
- Thao tác nguy hiểm (Xóa) không đặt cạnh nút chính và phải qua `ConfirmDialog`.

## Thuật ngữ cố định (VI / EN)

| VI | EN |
| --- | --- |
| Đánh giá nguy cơ rời bỏ | Retention Risk |
| Nguy cơ cao (đỏ đậm) | High Risk |
| Cần lưu ý (hổ phách) | Watchlist |
| Ổn định (xanh lá) | Healthy |
| Danh sách ưu tiên chăm sóc | Priority Outreach |
| Cập nhật đánh giá | Recalculate Risk |
| Ưu đãi giữ chân | Retention Offer |

## An toàn dữ liệu

- `node_backend/.env` trỏ tới MongoDB Atlas **thật** của người dùng. Không tạo, sửa hay xóa dữ liệu trong đó (kể cả qua giao diện khi kiểm thử) khi chưa hỏi.
- Các script trong `node_backend/scripts/` (`migrate_b2b.js`, `xoa_het.js`) mặc định chỉ xem trước. Không bao giờ tự chạy với `--apply` hay `--xoa`.
- Không commit `.env`. Chỉ commit hoặc push khi người dùng yêu cầu.

## Kiểm tra trước khi báo xong

- Chạy trong `react_frontend`: `npm run lint` và `npm run build`.
- Với thay đổi giao diện, mở trên trình duyệt để xem. Dùng skill `ux-review` cho các thay đổi lớn.
