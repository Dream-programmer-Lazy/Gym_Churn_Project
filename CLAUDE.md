# Power Gym.AI

Phần mềm B2B nội bộ cho phòng tập: dự đoán hội viên có nguy cơ rời bỏ và hỗ trợ nhân viên chăm sóc giữ chân.

## Cấu trúc

- `react_frontend/`: React 19 + Vite, react-router v7. Chạy ở cổng 5173.
- `node_backend/`: Express 5 + Mongoose, JWT. Chạy ở cổng 3001. Kết nối MongoDB Atlas qua `node_backend/.env`.
- `flask_ai/`: Flask cổng 5000. Hai mô hình Logistic Regression: `vn` (Việt Nam) và `global` (Quốc tế).
- 7 cột của mô hình (từ 12/2026): `Contract_period`, `Group_visits` (0/1), `Age`, `Month_to_end_contract`, `Lifetime`, `Avg_class_frequency_total`, `Avg_class_frequency_current_month`. `Avg_additional_charges_total` không còn dùng (chỉ giữ dữ liệu cũ). Hồ sơ cũ thiếu `Group_visits`: xem `node_backend/scripts/them_group_visits.js` (chỉ xem trước, không tự chạy `--apply`).

Cách chạy cả ba và các lỗi hay gặp: xem skill `run-app`.

## Sản phẩm

- Chỉ có 2 vai trò:
  - **Admin**: chủ phòng tập / quản lý vận hành.
  - **Staff**: CSKH, Sales, PT.
- Không có vai trò hội viên. Trang công khai chỉ có: Bắt đầu (`/`, `src/pages/Start.jsx`), Nhập liệu thủ công (`/nhap-thu-cong`, `src/pages/TryForm.jsx`), Giới thiệu (`/gioi-thieu`, `Landing.jsx`) và Login (`/login`). Mọi thứ trong `/app` đều phải đăng nhập.
- Màn Bắt đầu cho người chưa đăng nhập nhập tay một hội viên hoặc tải CSV để chấm điểm, rồi xuất kết quả ra CSV. Chỉ gọi `/api/predict` (API công khai duy nhất, không đọc / ghi MongoDB, giới hạn tần suất theo IP trong `middleware/publicLimit.js`). Không mở thêm API ghi dữ liệu nào cho người chưa đăng nhập.
- Màn chỉ dành cho Admin: Tổng quan, Nhập dữ liệu, Cài đặt. Phía backend dùng `requireAdmin`.
- Điểm nguy cơ là `round(probability_percent)` và luôn hiển thị kèm `%`. Từ 70% là Nguy cơ cao, từ 50% là Cần lưu ý.
- Thị trường và ngôn ngữ luôn đi cùng nhau ở mọi màn hình: Việt Nam = tiếng Việt, Quốc tế = tiếng Anh. Đổi một bên thì bên kia đổi theo (`src/lib/prefs.jsx`).
- Trong DB, `risk_level` vẫn là `'Cao' | 'Trung bình' | 'Thấp'`. Giao diện quy đổi qua `levelOf()` trong `src/lib/risk.js`.

## Quy tắc giao diện (bắt buộc)

- Không dùng emoji. Icon chỉ dùng `lucide-react`.
- Không dùng backdrop-blur, glow hay bóng đổ nặng. Viền phẳng 1px, phong cách Linear / Stripe.
- Số dùng `tabular-nums` (class `tabular`).
- Giao diện viết bằng Tailwind CSS v4 (class trong JSX) theo kiểu shadcn/ui. Không thêm file CSS theo màn hình; `src/main.css` chỉ nối token sang tên màu Tailwind (`bg-surface`, `text-muted`, `border-border`, `bg-primary`, `text-high-text`…).
- Dùng component dựng sẵn: `src/ui` (Button, Card, KpiRow/KpiTile, Table/SortHead/NameCell, Dialog/Drawer/ConfirmDialog, Segmented…) và component gốc trong `src/components/ui` (button, card, dialog, dropdown-menu, input, table). Ghép class bằng `cn()` (`src/lib/utils.js`). Màu theo mức nguy cơ lấy từ `src/lib/levelStyle.js`. Màu chỉ lấy từ token trong `src/index.css`, không tự đặt mã màu riêng trong màn hình, không ghép tên class động kiểu `bg-${x}` (Tailwind không nhận ra).
- Chuyển động dùng `motion/react` với component `m.` (đã bọc `LazyMotion` trong `App.jsx`), ngắn (dưới 0,6 giây), không nảy mạnh; `MotionConfig reducedMotion="user"` tôn trọng cài đặt giảm chuyển động.
- Mỗi trang tải riêng (`React.lazy` trong `App.jsx`), lỗi giao diện được `ErrorBoundary` bắt.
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
