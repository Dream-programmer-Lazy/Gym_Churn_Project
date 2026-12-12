---
name: ui-polish
description: Làm UI/UX của Power Gym.AI tự nhiên hơn, giống app do người hiểu công việc phòng tập làm ra. Dùng khi viết hoặc sửa chữ trên giao diện (copy.js), thêm màn hình mới, hoặc sửa cách app phản hồi thao tác (lưu, toast, trạng thái chờ, chuyển động, trạng thái trống).
---

# Làm giao diện tự nhiên như người trong nghề

Người dùng là quản lý và nhân viên phòng tập, đọc app giữa hai cuộc gọi. Mỗi câu chữ và mỗi phản hồi phải giúp họ làm việc tiếp theo nhanh hơn.

Skill này bổ sung cho `CLAUDE.md`, không thay thế:
- Bảng thuật ngữ cố định vẫn giữ nguyên (Nguy cơ cao, Cần lưu ý, Ổn định, Danh sách ưu tiên chăm sóc, Khả năng rời bỏ, Dự báo, Ưu đãi giữ chân…).
- Mọi chữ vẫn nằm trong `src/lib/copy.js`, đủ cả `vi` và `en`, gọi qua `t(key, vars)`.

## 1. Giọng văn

- **Nói như đồng nghiệp**: ngắn, có động từ, nói việc cần làm.
  - Viết "Gọi trước 40 người này", không viết "Danh sách hội viên có nguy cơ cao".
  - Tiêu đề bảng, nhãn cột thì dùng danh từ ngắn. Lời dẫn, trạng thái trống, toast thì dùng câu có động từ.
- **Dùng chữ nhân viên phòng tập hay nói**: "sắp hết gói", "đã nhắn Zalo", "hẹn quay lại", "gia hạn", "ra quầy", "tập với PT".
  - Tránh chữ văn phòng như "thực hiện", "tiến hành", "đối tượng", "dữ liệu không hợp lệ".
- **Lý do luôn có con số thật và so sánh**.
  - Viết "Tháng này tập 0 buổi, trước đây 3 buổi/tuần", không viết "Tập ít buổi".
  - Viết "Hết gói trong tháng này, đang dùng gói 1 tháng", không viết "Hợp đồng ngắn".
  - Nếu không có số để so sánh thì nói rõ con số hiện có, đừng tự gán nhận xét.
- **Thông báo lỗi** trả lời hai câu: chuyện gì xảy ra, và làm gì tiếp theo.
  - Không đổ lỗi cho người dùng ("Bạn đã nhập sai…"). Viết "Số buổi tập tối đa là 7 mỗi tuần."
  - Không lộ mã lỗi, tên cột DB hay thuật ngữ máy học.
- **Tiếng Anh** cũng theo cùng giọng: câu ngắn, động từ trước ("Call these 40 first"), dùng đúng thuật ngữ trong bảng.

## 2. Phản hồi thao tác

- **Cập nhật ngay**: lưu xong thì dòng, huy hiệu, bộ đếm đổi ngay trên màn hình. Không bắt người dùng tải lại trang.
- **Hoàn tác thay cho hỏi lại**:
  - Thao tác đảo ngược được (đổi trạng thái chăm sóc, đổi bộ lọc, ẩn một dòng) thì làm luôn, rồi hiện toast có nút **Hoàn tác** trong khoảng 5 giây.
  - Chỉ dùng `ConfirmDialog` cho thao tác không đảo ngược được: Xóa hội viên, xóa tài khoản, tạo mã ưu đãi theo đợt (tốn tiền).
- **Trạng thái chờ nằm trên nút**: dùng `loading` của `Button`. Không khóa cả trang, không phủ lớp mờ. Các phần khác vẫn bấm được.
- **Toast nói kết quả cụ thể**:
  - Viết "Đã ghi: đã gọi Mai Thu Lan", không viết "Thành công" hay "Đã cập nhật".
  - Có tên người, việc vừa làm, và con số nếu có ("Đã tạo 12 mã, tổng 3.000.000 ₫").
  - Toast lỗi nói bước tiếp theo ("Chưa lưu được. Kiểm tra mạng rồi bấm lại.").

## 3. Chuyển động

- Thời lượng 150–200ms, ease-out (token `--ease` trong `src/index.css`).
- Chỉ dùng khi:
  - mở hoặc đóng dialog, drawer, popover;
  - thêm hoặc bớt một dòng trong danh sách.
- Không nảy, không lấp lánh, không glow, không xoay vòng trang trí. Skeleton thì nhấp nháy nhẹ là đủ.
- Luôn tôn trọng `prefers-reduced-motion` (đã có khối `@media` trong `src/index.css`). Hiệu ứng mới phải nằm trong phạm vi khối đó tắt được.

## 4. Mặc định thông minh

- **Mở ra là thấy việc cần làm**: danh sách ngắn, làm được trong ngày.
  - Ví dụ: Danh sách ưu tiên chăm sóc mở sẵn bộ lọc Nguy cơ cao.
  - Nếu bộ lọc mặc định ra rỗng thì tự mở rộng (Cần lưu ý, rồi Tất cả), không mở ra một trang trống.
- **Nhớ lựa chọn lần trước**:
  - Bộ lọc, trang, sắp xếp lưu trong URL qua `useUrlState`.
  - Bộ dữ liệu (thị trường), ngôn ngữ, giao diện lưu trong `localStorage` (`pg.market`, `pg.lang`, `pg.theme`).
  - Tab đang mở cũng nên vào URL.
- **Trạng thái trống luôn chỉ bước tiếp theo**, kèm nút làm luôn (`EmptyState` có `action`).
  - Tách hai trường hợp: "chưa có gì" và "bộ lọc không khớp ai". Trường hợp sau có nút **Xóa bộ lọc**.
- **Thời gian tương đối, kèm người làm**:
  - Viết "Gọi lần cuối 3 ngày trước, bởi Lan".
  - Giờ chính xác để trong `title` khi rê chuột (`fmtRelative` hiển thị, `fmtDateTime` trong `title`).

## 5. Mẫu trước / sau (lấy từ copy.js hiện tại)

| Khóa | Đang viết | Nên viết (vi) | Nên viết (en) |
| --- | --- | --- | --- |
| `outreachPage.lead` | Hội viên Nguy cơ cao và Cần lưu ý, xếp theo thứ tự nên liên hệ trước. | Gọi từ trên xuống: người ở đầu danh sách cần liên hệ gấp nhất. | Work top-down: the people at the top need a call first. |
| `outreachPage.statusSaved` | Đã cập nhật trạng thái cho {name}. | Đã ghi: {status} {name}. *(kèm nút Hoàn tác)* | Logged: {status} for {name}. *(with Undo)* |
| `outreachPage.emptyTitle` + `emptyText` | Không có hội viên nào cần ưu tiên / Mọi hội viên đang ở mức Ổn định, hoặc bộ lọc chưa khớp ai. | Tách hai trường hợp. **Trống thật:** "Hôm nay không còn ai cần gọi gấp", nút "Xem nhóm Cần lưu ý". **Do bộ lọc:** "Không ai khớp bộ lọc này", nút "Xóa bộ lọc". | Nothing urgent today / *See Watchlist*. No one matches these filters / *Clear filters*. |
| `overview.topEmpty` | Không có hội viên Nguy cơ cao nào chưa được liên hệ. | Đã gọi hết nhóm Nguy cơ cao. Chuyển sang nhóm Cần lưu ý? *(kèm nút)* | All High Risk members have been called. Move on to Watchlist? |
| `common.loadError` | Không tải được dữ liệu. | Chưa tải được danh sách. Kiểm tra mạng rồi bấm Thử lại. | Couldn't load the list. Check your connection and retry. |
| `member.careLogEmpty` | Chưa có lần liên hệ nào. | Chưa ai gọi cho {name}. Gọi xong thì ghi lại ở đây để cả đội cùng biết. | No one has called {name} yet. Log the call here so the team knows. |
| `outreachPage.contractEnds` | Hết hạn tháng này | Sắp hết gói, trong tháng này | Plan ends this month |
| `offers.staffCannot` | Chỉ tạo ưu đãi cho hội viên Nguy cơ cao hoặc Cần lưu ý. | {name} đang Ổn định nên chưa cần ưu đãi giữ chân. | {name} is Healthy, so no Retention Offer is needed yet. |

Ngoài copy.js, lý do cũ lưu trong DB như "Tập ít buổi" cũng thuộc diện cần thay. Câu đúng giọng đã có sẵn trong `factor.*`, ví dụ "Tần suất tập giảm còn {c} buổi/tuần, trước đây trung bình {t} buổi". Lý do được viết lại khi hệ thống tự chấm lại theo phiên bản đánh giá mới (`node_backend/utils/rescore.js`, cần hỏi người dùng trước khi để nó chạy trên dữ liệu thật), không sửa chữ.

## Tự soát trước khi báo xong một màn hình

- [ ] Mở màn hình ra là thấy ngay việc cần làm, không phải cuộn hay lọc trước.
- [ ] Lời dẫn, trạng thái trống, toast đều có động từ và nói việc tiếp theo.
- [ ] Lý do và số liệu có con số thật kèm so sánh, không có nhận xét chung chung.
- [ ] Toast có tên người và việc vừa làm. Thao tác đảo ngược được có Hoàn tác, thao tác không đảo ngược được mới hỏi lại.
- [ ] Nút đang xử lý hiện trạng thái chờ trên chính nút, phần còn lại vẫn dùng được.
- [ ] Trạng thái trống có nút làm luôn. Bộ lọc ra rỗng có nút Xóa bộ lọc.
- [ ] Chuyển động 150–200ms, chỉ ở dialog, drawer, popover hoặc thêm/bớt dòng, và tắt được khi bật giảm chuyển động.
- [ ] Bộ lọc và tab nằm trong URL, tải lại trang không mất.
- [ ] Chữ mới có đủ `vi` và `en`, đúng bảng thuật ngữ, không có emoji, không lộ thuật ngữ máy học hay tên cột DB.
- [ ] Đã chạy `npm run lint` và `npm run build`, và xem màn hình trên trình duyệt.
