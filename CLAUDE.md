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
- Bộ lọc, trang và sắp xếp của danh sách lưu trong URL qua `useUrlState`. Khi mở hồ sơ hội viên, truyền `state: { from, fromKey }` để nút quay lại trả về đúng chỗ (`fromKey` là khóa chữ như `'nav.outreach'`, không phải chữ đã dịch).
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

Không báo xong việc nào khi chưa qua bước 2 (Tự kiểm tra) và bước 3 (Tự review) trong mục Quy trình làm việc ngay dưới đây.

## Quy trình làm việc

Mỗi việc được giao đi theo 5 bước:

1. **Làm**:
   - Làm hết phần việc được giao.
   - Không dừng giữa chừng để hỏi những chuyện tự quyết được bằng code, quy tắc trong file này hoặc lựa chọn hợp lý. Chỉ hỏi khi thật sự cần người dùng quyết.
2. **Tự kiểm tra**:
   - Trong `react_frontend` chạy `npm run lint` và `npm run build`.
   - Dùng skill `run-app` mở app và tự bấm thử phần vừa làm. Chỉ xem, không ghi vào dữ liệu Atlas thật (xem mục An toàn dữ liệu).
3. **Tự review**:
   - Chạy `/code-review` để tìm lỗi logic.
   - Nếu có đổi giao diện: dùng skill `ux-review`, và soát chữ theo skill `ui-polish`.
   - Đọc lại toàn bộ diff với góc nhìn của người không viết ra nó.
4. **Báo cáo rồi dừng, chưa sửa.** Báo cáo gồm:
   - Đã làm gì, ngắn gọn, theo từng file hoặc màn hình.
   - Đã kiểm tra được gì và chưa kiểm tra được gì.
   - Các lỗi tự tìm ra, xếp theo P0 (chặn việc hoặc sai), P1 (làm chậm hoặc gây nhầm), P2 (thẩm mỹ). Mỗi lỗi ghi vị trí và cách tái hiện.
   - Đề xuất sửa cho từng lỗi.

   Sau đó chờ người dùng duyệt lỗi nào thì mới sửa lỗi đó.
5. **Ngoại lệ**: lỗi lint, lỗi build và lỗi gõ nhầm rõ ràng thì tự sửa luôn, nhưng vẫn ghi trong báo cáo.
