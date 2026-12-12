---
name: nhan-xet-demo
description: Xử lý nhận xét của giảng viên hướng dẫn sau mỗi buổi demo KLTN Power Gym.AI. Đối chiếu từng ý với code và giao diện đang chạy, viết bản đề xuất sửa để người dùng duyệt, rồi chỉ sửa những mục được duyệt. Dùng khi người dùng dán hoặc gửi nhận xét của cô / thầy, biên bản buổi demo, hoặc hỏi "cô góp ý thế này thì sửa sao".
---

# Xử lý nhận xét buổi demo

Đây là khóa luận tốt nghiệp (KLTN). Có 3 buổi demo, sau mỗi buổi cô hướng dẫn gửi nhận xét. Mục tiêu là sửa **đúng ý cô** và **giải thích được khi bảo vệ**, không phải sửa cho nhiều.

Mọi quy tắc trong `CLAUDE.md` (giao diện, thuật ngữ, an toàn dữ liệu, quy trình 5 bước) vẫn áp dụng đầy đủ. Skill này chỉ thêm phần dành riêng cho nhận xét demo.

## Nguyên tắc

1. **Chưa duyệt thì chưa sửa.** Giai đoạn A và B dưới đây chỉ đọc code, chạy app để xem, và viết đề xuất. Không sửa file nào trong `react_frontend/`, `node_backend/`, `flask_ai/` trước khi người dùng duyệt (trừ khi người dùng nói rõ "sửa luôn").
2. **Đối chiếu tận gốc.** Mỗi ý nhận xét phải được kiểm tra trên cả code (file, hàm) và giao diện đang chạy (màn hình, ảnh chụp). Không đoán từ tên file.
3. **Giữ nguyên lời cô.** Chép nguyên văn từng ý vào hồ sơ, không tóm tắt làm mất ý. Ý nào mơ hồ thì ghi các cách hiểu có thể, đề xuất cách hiểu hợp lý nhất, và đánh dấu "cần hỏi lại cô" nếu hai cách hiểu dẫn tới hai hướng sửa khác nhau.
4. **Không phá phần đã sửa ở buổi trước.** Trước khi đề xuất, đọc hồ sơ các buổi trước trong `docs/nhan_xet/`. Nếu ý mới mâu thuẫn ý cũ, nêu rõ mâu thuẫn để người dùng quyết.
5. **Không đụng dữ liệu Atlas thật.** Muốn thử luồng ghi (lưu, xóa, tạo ưu đãi) thì hỏi trước.

## Giai đoạn A: Ghi nhận

1. Xác định buổi demo số mấy (1, 2 hoặc 3) và ngày. Hỏi nếu không rõ.
2. Tạo `docs/nhan_xet/buoi_<n>.md` theo mẫu `docs/nhan_xet/MAU_BUOI_DEMO.md`.
3. Tách nhận xét thành từng ý nhỏ, đánh mã `B<n>-01`, `B<n>-02`… Mỗi ý chỉ chứa một yêu cầu. Chép nguyên văn vào cột "Nhận xét của cô".
4. Phân loại từng ý:
   - **Giao diện / trải nghiệm** (UI, chữ, bố cục, luồng thao tác)
   - **Chức năng / nghiệp vụ** (thiếu tính năng, sai logic, phân quyền)
   - **Mô hình / dữ liệu** (độ chính xác, cột đầu vào, giải thích kết quả)
   - **Báo cáo / thuyết trình** (không phải sửa code, chỉ cần chuẩn bị lời giải thích hoặc sửa tài liệu)

## Giai đoạn B: Đối chiếu và đề xuất

Với từng ý:

1. **Tìm trong code**: dùng Grep / Read để tìm đúng file, component, route, khóa chữ trong `src/lib/copy.js`, API trong `node_backend/routes/`. Ghi đường dẫn dạng `react_frontend/src/pages/Outreach.jsx:120`.
2. **Xem trên giao diện**: chạy app bằng skill `run-app`, mở đúng màn hình, chụp ảnh hiện trạng, lưu vào `docs/nhan_xet/anh/buoi_<n>/B<n>-xx_truoc.png`. Kiểm tra cả tiếng Việt và tiếng Anh, sáng và tối nếu ý liên quan đến hiển thị.
3. **Kết luận hiện trạng**: một trong
   - `Đúng, cần sửa`: cô chỉ ra lỗi có thật.
   - `Đã có, chưa thấy`: tính năng có rồi nhưng cô không thấy. Thường là do khó tìm, nên vẫn đề xuất cải thiện cách hiển thị hoặc cách demo.
   - `Hiểu khác`: cách làm hiện tại có lý do. Ghi lý do và câu trả lời gợi ý khi bảo vệ.
   - `Ngoài phạm vi`: ghi lý do và mức công nếu vẫn muốn làm.
4. **Đề xuất sửa**: viết cụ thể sẽ đổi gì, ở file nào, trông ra sao sau khi sửa. Nếu có hai cách hợp lý, nêu cả hai và khuyến nghị một.
5. **Ước lượng**: mức ưu tiên (P0 / P1 / P2 theo `CLAUDE.md`), độ lớn (Nhỏ < 30 phút, Vừa < 2 giờ, Lớn), và rủi ro ảnh hưởng màn hình khác.

Thứ tự ưu tiên khi xếp đề xuất: ý cô nhấn mạnh hoặc nhắc lại từ buổi trước → P0 → phần sẽ được trình bày trong video demo và buổi bảo vệ → P1 → P2.

## Giai đoạn C: Trình bày để duyệt

Báo cáo trong chat, ngắn gọn, gồm:

- Bảng tổng: mã ý, tóm tắt 1 dòng, kết luận hiện trạng, ưu tiên, độ lớn.
- Chi tiết từng ý (như trong file hồ sơ).
- Các ý cần hỏi lại cô.
- Đường dẫn file hồ sơ `docs/nhan_xet/buoi_<n>.md`.

Kết thúc bằng câu hỏi duyệt: người dùng chọn mã ý nào được sửa (ví dụ "duyệt B1-01, B1-03, B1-05; B1-02 làm cách 2"). Ghi quyết định vào cột "Duyệt" của hồ sơ.

## Giai đoạn D: Sửa những mục đã duyệt

1. Chỉ sửa các mã được duyệt, theo đúng cách đã chọn. Phát hiện cần làm thêm ngoài phạm vi thì dừng lại hỏi.
2. Làm theo quy trình 5 bước trong `CLAUDE.md`: lint và build, bấm thử bằng `run-app`, `/code-review`, `ux-review` và `ui-polish` nếu có đổi giao diện.
3. Chụp ảnh sau khi sửa vào `docs/nhan_xet/anh/buoi_<n>/B<n>-xx_sau.png`.
4. Cập nhật hồ sơ: cột "Trạng thái" thành `Đã sửa`, ghi file đã đổi, và "Câu trả lời khi bảo vệ" (2–3 câu người dùng có thể nói khi cô hỏi lại).
5. Báo cáo rồi dừng theo bước 4 của `CLAUDE.md`. Chỉ commit khi người dùng yêu cầu. Message commit dạng `Buổi demo <n>: <tóm tắt> (B<n>-01, B<n>-03)`.

## Sau cả 3 buổi

Khi người dùng yêu cầu, tổng hợp `docs/nhan_xet/TONG_HOP.md`: bảng tất cả ý qua 3 buổi, trạng thái, ảnh trước / sau. Bảng này dùng cho chương "Kết quả và hướng phát triển" của báo cáo KLTN và làm kịch bản cho video demo (skill `video-demo`).
