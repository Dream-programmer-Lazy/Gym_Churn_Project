# Power Gym.AI

Phần mềm B2B nội bộ cho phòng tập: dự đoán hội viên có nguy cơ rời bỏ và hỗ trợ nhân viên chăm sóc giữ chân.

## Cấu trúc

- `react_frontend/`: React 19 + Vite, react-router v7. Chạy ở cổng 5173.
- `node_backend/`: Express 5 + Mongoose, JWT. Chạy ở cổng 3001. Kết nối MongoDB Atlas qua `node_backend/.env`.
- `flask_ai/`: Flask cổng 5000. Hai mô hình Logistic Regression: `vn` (Việt Nam) và `global` (Mỹ / US: bộ dữ liệu Kaggle của chuỗi phòng tập Model Fitness; giá trị `global` trong DB giữ nguyên).
- 7 cột của mô hình (từ 12/2026): `Contract_period`, `Group_visits` (0/1), `Age`, `Month_to_end_contract`, `Lifetime`, `Avg_class_frequency_total`, `Avg_class_frequency_current_month`. `Avg_additional_charges_total` không còn dùng (chỉ giữ dữ liệu cũ). Hồ sơ cũ thiếu `Group_visits`: xem `node_backend/scripts/them_group_visits.js` (chỉ xem trước, không tự chạy `--apply`).

Cách chạy cả ba và các lỗi hay gặp: xem skill `run-app`.

Đây là khóa luận tốt nghiệp. Nhận xét của giảng viên sau mỗi buổi demo xử lý theo skill `nhan-xet-demo` (hồ sơ trong `docs/nhan_xet/`). Video demo làm theo skill `video-demo`.

## Sản phẩm

- Chỉ có 2 vai trò:
  - **Admin**: chủ phòng tập / quản lý vận hành.
  - **Staff**: CSKH, Sales, PT.
- Không có vai trò hội viên. Trang công khai chỉ có: Bắt đầu (`/`, `src/pages/Start.jsx`), Dự báo một hội viên (`/du-bao`, `src/pages/TryForm.jsx`; đường cũ `/nhap-thu-cong` tự chuyển sang), Giới thiệu (`/gioi-thieu`, `Landing.jsx`) và Login (`/login`). Mọi thứ trong `/app` đều phải đăng nhập.
- Màn Bắt đầu cho người chưa đăng nhập dự báo một hội viên hoặc dự báo từ file CSV (có bước Kiểm tra file), rồi xuất kết quả ra file Excel. Chỉ gọi `/api/predict` (API công khai duy nhất, không đọc / ghi MongoDB, giới hạn tần suất theo IP trong `middleware/publicLimit.js`). Không mở thêm API ghi dữ liệu nào cho người chưa đăng nhập.
- Trong app có mục Dự báo (`/app/du-bao`, cùng `TryForm.jsx` với `inApp`) cho cả Admin và Staff: không lưu gì cho tới khi bấm "Lưu thành hội viên".
- Màn chỉ dành cho Admin: Tổng quan, Nhập dữ liệu, Cài đặt. Phía backend dùng `requireAdmin`.
- Nhân viên phụ trách: `Customer.assignedTo` (id tài khoản Staff hoặc null). Staff chỉ xem và chăm sóc hội viên được giao (backend lọc trong `routes/customer.js`, `ownerFilter` / `assertAccess`); Admin thấy tất cả, lọc theo nhân viên và giao qua `PATCH /api/customers/assign`.
- Khả năng rời bỏ là `round(probability_percent)` và luôn hiển thị kèm `%`. Từ 70% là Nguy cơ cao, từ 50% là Cần lưu ý. Kết quả luôn kèm kết luận bằng lời (bảng thuật ngữ bên dưới).
- Không tạo mã ưu đãi, không có hạn mức (B1-07 cách 1): hồ sơ hội viên chỉ có "Gợi ý giữ chân". Route `/api/offers` và hạn mức đã gỡ (collection `offers`, `settings` cũ trong DB giữ nguyên); `/app/offers` chuyển về Danh sách ưu tiên.
- Tổng quan, Danh sách ưu tiên và Hội viên có nút "Cập nhật danh sách hội viên": chỉ tải lại danh sách từ máy chủ, không chấm lại, không ghi gì.
- Không có nút "Cập nhật đánh giá". Khi có phiên bản đánh giá mới (thay file mô hình, `trained_at_utc` đổi), Node có thể tự chấm lại hội viên còn mang phiên bản cũ (`utils/rescore.js`), chạy nền. **Mặc định tắt** vì ghi vào DB thật; chỉ chạy khi đặt `AUTO_RESCORE=on` (hỏi người dùng trước). Cài đặt chỉ hiện ngày huấn luyện (`GET /api/settings/model-versions`, chỉ Admin).
- Ngôn ngữ và thị trường độc lập (`src/lib/prefs.jsx`): nút VI / EN chỉ đổi chữ trên giao diện; nút thị trường chỉ đổi bộ đánh giá, gói tập và đơn vị tiền.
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
| Khả năng rời bỏ (con số %) | Chance of leaving |
| Nguy cơ cao (đỏ đậm), kết luận: Có thể sắp nghỉ tập | High Risk, kết luận: May stop coming soon |
| Cần lưu ý (hổ phách), kết luận: Đang tập thưa dần | Watchlist, kết luận: Visiting less often |
| Ổn định (xanh lá), kết luận: Đang tập đều đặn | Healthy, kết luận: On track |
| Danh sách ưu tiên chăm sóc | Priority Outreach |
| Dự báo | Forecast |
| Nhân viên phụ trách | Assigned staff |
| Gợi ý giữ chân | Retention tips |
| Cập nhật danh sách hội viên (chỉ tải lại danh sách) | Refresh member list |
| Thị trường: Việt Nam / Mỹ | Market: Vietnam / US |

## An toàn dữ liệu

- `node_backend/.env` trỏ tới MongoDB Atlas **thật** của người dùng. Không tạo, sửa hay xóa dữ liệu trong đó (kể cả qua giao diện khi kiểm thử) khi chưa hỏi.
- Các script trong `node_backend/scripts/` (`migrate_b2b.js`, `xoa_het.js`) mặc định chỉ xem trước. Không bao giờ tự chạy với `--apply` hay `--xoa`.
- Không tự đặt `AUTO_RESCORE=on` khi chạy Node để kiểm tra: việc đó chấm lại và ghi vào dữ liệu Atlas.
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
