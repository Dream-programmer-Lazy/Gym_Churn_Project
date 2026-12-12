# Đề xuất sửa sau 3 buổi demo (chờ duyệt)

Ngày lập: 12/12/2026. Đối chiếu trên bản local `feature/b2b-redesign` (commit `755684e`).

Chưa sửa gì trong code. Mỗi việc dưới đây ghi bốn điều: **cô nói gì**, **hiện giờ thế nào**, **sẽ làm gì**, **sau khi sửa bạn thấy gì**. Duyệt theo mã, ví dụ: "duyệt đợt 1; B1-06 cách 1".

Vì sao chia đợt:

- **Đợt 1** là chỗ cô phê nặng nhất, có thể không cho ra bảo vệ. Làm trước.
- **Đợt 2** là sửa chữ và luồng thao tác, mỗi việc nhỏ, ít rủi ro.
- **Đợt 3** là đổi cách app vận hành, cần bạn chọn hướng.
- **Đợt 4** là làm lại diện mạo. Làm sau cùng để khỏi vẽ lại những màn hình còn đang đổi.

---

## Đợt 1: Trọng tâm dự báo và dữ liệu (làm trước)

### B1-03: Script dự báo thử trong Python

- **Cô nói**: nhóm huấn luyện xong mà chưa từng tự dự báo thử một dòng. Cùng một dòng dữ liệu, chạy riêng trong Python và nhập trên app phải ra cùng kết quả.
- **Hiện giờ**: không có cách nào để mở ra cho cô xem. Tôi đã thử bằng tay: Python ra 81,18%, app ra 81%, tức là khớp. Nhưng nhóm chưa có gì để trình bày.
- **Sẽ làm**: thêm file `flask_ai/du_doan_thu.py`. Chạy một lệnh như sau:

  ```
  python du_doan_thu.py vn 1 0 25 1 2 2.0 0.5
  ```

  Màn hình in ra:

  ```
  Thị trường: Việt Nam
  Đầu vào (7 cột): gói 1 tháng, không tập nhóm, 25 tuổi, còn 1 tháng, ...
  Nhãn dự báo: 1 (rời bỏ)
  Xác suất rời bỏ: 81,18%  ->  Nguy cơ cao
  ```

  Script còn đọc được một dòng bất kỳ từ file CSV.
- **Dùng để**: quay video cảnh đặt cửa sổ Python cạnh app, nhập cùng số liệu và cả hai ra 81%. Đây chính là phép thử cô yêu cầu.

### B1-02: Giải thích vì sao 13 cột mà chỉ dùng 7

- **Cô nói**: file dữ liệu có 13 cột mà khi dự báo chỉ nhập 7. Vậy 6 cột kia lấy ở đâu ra?
- **Hiện giờ**: mô hình **chỉ học 7 cột**, nên nhập 7 là đúng. Code đã so sánh hai cách và kết quả gần như bằng nhau:

  | Thị trường | Dùng 13 cột (AUC) | Dùng 7 cột (AUC) |
  | --- | --- | --- |
  | Quốc tế | 0,974 | 0,972 |
  | Việt Nam | 0,698 | 0,702 |

  Chỉ là nhóm chưa giải thích được, và cũng chưa có gì để mở ra cho cô xem.
- **Sẽ làm**:
  - Khi chạy `train_model.py`, in rõ bảng so sánh trên và lý do bỏ 6 cột: giới tính, ở gần, công ty đối tác, bạn giới thiệu, số điện thoại, chi tiêu thêm. Đây là những thứ phòng tập ít khi có sẵn hoặc gần như không đổi theo thời gian.
  - Ghi thêm file `du_lieu_huan_luyen_7_cot_vn.csv` và `..._global.csv` (7 cột + cột Churn). Mở ra là thấy đúng 7 cột mô hình đã học.
  - Giữ nguyên file gốc 13 cột làm nguồn.
- **Không làm**: huấn luyện lại bằng 13 cột. Làm vậy thì phải bịa giá trị mặc định cho 6 cột mà độ chính xác không tăng.

### B1-04: Kết quả nói rõ "rời bỏ" hay "ở lại"

- **Cô nói**: số 0 là gì, số 1 là gì? Con số 81% từ đâu ra?
- **Hiện giờ**: kết quả chỉ hiện "81%" và nhãn "Nguy cơ cao". Không có chỗ nào nói đây là xác suất rời bỏ, và từ 50% trở lên thì được xếp là rời bỏ.
- **Sẽ làm**: dưới con số thêm một dòng kết luận:

  > **Dự báo: Có khả năng rời bỏ.** Hội viên được xếp vào nhóm rời bỏ khi khả năng từ 50% trở lên.

  Dưới 50% thì ghi "**Dự báo: Khả năng ở lại**".
- **Khi bảo vệ**: 1 = rời bỏ, 0 = ở lại. Con số phần trăm là xác suất mô hình tính ra cho từng người. Các chỉ số Accuracy, Recall… chỉ đo độ tin cậy của mô hình, không ảnh hưởng tới con số này.

### B1-01: Thêm mục "Dự báo" trong app sau khi đăng nhập

- **Cô nói**: màn dự báo cho một khách bất kỳ (nhập vào, ra kết quả) là trọng tâm. Thiếu nó thì xem như chưa có chương trình dự báo.
- **Hiện giờ**: màn này chỉ có ở trang công khai (`/nhap-thu-cong`). Sau khi đăng nhập, Admin và nhân viên chỉ thấy danh sách thống kê, không có chỗ để dự báo một người.
- **Sẽ làm**:
  - Thêm mục **Dự báo** lên đầu menu bên trái, cho cả Admin và nhân viên.
  - Bấm vào mở form nhập 7 thông tin, giống trang công khai, và ra kết quả ngay.
  - Có thêm nút "Lưu thành hội viên". Nút này chỉ lưu khi người dùng bấm. Không bấm thì không ghi gì vào database.
- **Bạn sẽ thấy**: đăng nhập xong là có "Dự báo" ngay mục đầu menu, đúng trọng tâm của đề tài.

### B1-05: Bỏ nút "Cập nhật đánh giá"

- **Cô nói**: nút này cập nhật cái gì? Không ai cập nhật mô hình bằng cách bấm một nút trên giao diện. Mô hình mới phải làm riêng rồi nâng cấp lên, như ra phiên bản mới.
- **Hiện giờ**: nút lấy 7 số đang lưu của mọi hội viên, chấm lại bằng **đúng mô hình cũ**. Mà mỗi hội viên đã được chấm ngay lúc thêm, sửa hoặc nhập CSV rồi, nên bấm nút thì **gần như không số nào đổi**. Đó là lý do cả nhóm không trả lời được cô.
- **Sẽ làm**:
  - Bỏ nút khỏi giao diện.
  - Khi nhóm dữ liệu huấn luyện lại và thay file mô hình, hệ thống tự nhận ra phiên bản mới (dựa vào ngày huấn luyện) và tự chấm lại tất cả hội viên một lần.
  - Trong Cài đặt hiện một dòng chỉ để xem: "Phiên bản đánh giá: huấn luyện ngày 09/12/2026".
- **Khi bảo vệ**: "App không huấn luyện lại mô hình. Muốn cải thiện thì nhóm dữ liệu huấn luyện riêng rồi thay file. App tự áp dụng phiên bản mới cho toàn bộ hội viên."

---

## Đợt 2: Sửa chữ và luồng dự báo

### B3-02: Đổi chữ "Nhập dữ liệu" thành "Dự báo"

- **Cô nói**: "nhập dữ liệu" nghĩa là nhập vào để lưu lại hệ thống. Ở đây người dùng nhập để xem dự báo, nên gọi vậy là sai.
- **Sẽ làm**:

  | Chỗ | Hiện tại | Sau khi sửa |
  | --- | --- | --- |
  | Nút lớn ở trang chủ | Nhập dữ liệu thủ công | Dự báo một hội viên |
  | Nút CSV | Nhập từ file CSV | Dự báo từ file CSV |
  | Tiêu đề form | Nhập liệu thủ công | Dự báo nguy cơ rời bỏ |
  | Nút cuối form | Đánh giá | Dự báo |
  | Đường dẫn | `/nhap-thu-cong` | `/du-bao` (đường cũ tự chuyển sang) |

- **Giữ nguyên**: trang "Nhập dữ liệu" của Admin, vì trang đó lưu hội viên vào hệ thống thật.

### B1-10: Bỏ nhãn chữ cạnh nút chọn thị trường

- **Cô nói**: đặt dòng chữ giải thích cạnh nút chọn làm người dùng tưởng đó cũng là một tab bấm được. Chỉ cần ghi "Việt Nam | Quốc tế".
- **Sẽ làm**: bỏ dòng "Dữ liệu thuộc thị trường" ở trang chủ và chữ tương tự trên thanh đầu app. Chỉ giữ nút chọn.

### B3-01: Đổi tên "Quốc tế"

- **Cô nói**: "Quốc tế" quá rộng, vì Việt Nam cũng thuộc quốc tế. Hãy đặt tên theo nguồn của bộ dữ liệu Kaggle.
- **Sẽ làm**: nhóm dữ liệu mở trang Kaggle xác nhận nguồn trước. Sau đó đổi chữ hiển thị, ví dụ thành "Dữ liệu Kaggle". Trong database vẫn để `global`, nên không đụng dữ liệu cũ.

### B3-18: "Điểm nguy cơ" thành "Khả năng rời bỏ"

- **Cô nói**: kết quả nên đọc thành "khả năng rời bỏ bao nhiêu phần trăm".
- **Sẽ làm**: đổi chữ ở mọi màn hình, ví dụ "Khả năng rời bỏ 81%". Đồng thời sửa bảng thuật ngữ trong CLAUDE.md.

### B3-14: Nút Back của trình duyệt trong form

- **Cô nói**: phải có nút quay lại, và nút đó phải khớp với nút Back của trình duyệt.
- **Hiện giờ**: trong form đang ở bước 3 mà bấm Back của trình duyệt thì thoát hẳn về trang chủ và mất hết số đã nhập.
- **Sẽ làm**: ghi số bước lên địa chỉ trang (`/du-bao?buoc=3`). Bấm Back của trình duyệt sẽ lùi về bước 2, giống nút "Quay lại" trong form. Số đã nhập vẫn còn.

### B3-15, B3-16: Bước "Kiểm tra file" trước khi dự báo CSV

- **Cô nói**: tải file lên thì phải báo file có bao nhiêu dòng, bao nhiêu dòng hợp lệ, dòng nào lỗi và vì sao. Cô thích có một bước kiểm tra file riêng để người dùng chủ động, trước khi bấm dự báo.
- **Hiện giờ**: tôi đã thử một file 4 dòng, 3 dòng lỗi. App chạy luôn rồi chỉ báo "Đã đánh giá 4 dòng". Lý do lỗi nằm lẫn trong bảng kết quả.
- **Sẽ làm**: chọn file xong thì chưa dự báo ngay mà hiện khung kiểm tra:

  > **File hoi_vien_thang12.csv có 500 dòng**: 497 dòng hợp lệ, 3 dòng lỗi.
  > - Dòng 12: Tuổi phải là số (đang ghi "abc")
  > - Dòng 87: Thiếu số tháng còn lại của gói tập
  > - Dòng 301: Tham gia lớp nhóm chỉ nhận 0 hoặc 1
  >
  > [Dự báo 497 dòng hợp lệ]  [Chọn file khác]

  Bảng kết quả sau đó có tiêu đề "**Kết quả dự báo cho 497 hội viên**".

### B3-17: File CSV xuất ra dễ đọc

- **Cô nói**: file xuất ra là để người dùng đọc. Đang chọn tiếng Việt thì tiêu đề phải là tiếng Việt, có đơn vị %, bỏ cột kỹ thuật, và cột lỗi phải đọc hiểu được.
- **Sẽ làm**:

  | Hiện tại | Sau khi sửa |
  | --- | --- |
  | Tiêu đề đổi theo thị trường | Tiêu đề đổi theo ngôn ngữ đang chọn |
  | Điểm nguy cơ (%) | Khả năng rời bỏ (%) |
  | Dự đoán rời bỏ (1 = có) | Kết luận: "Có khả năng rời bỏ" / "Khả năng ở lại" |
  | Lỗi | Ghi chú (chỉ có chữ ở dòng bị lỗi) |

### B1-08: Ghi quy tắc của Danh sách ưu tiên chăm sóc

- **Cô nói**: dựa vào nguyên tắc nào mà lúc thì 6 người, lúc thì 45 người được đưa lên?
- **Hiện giờ**: quy tắc có trong code nhưng không hiện ra cho người dùng thấy.
- **Sẽ làm**: ngay dưới tiêu đề trang ghi: "Hội viên có khả năng rời bỏ từ 50% trở lên. Người cao nhất ở trên; cùng mức thì ai sắp hết hợp đồng trước được ưu tiên." Số người thay đổi vì phụ thuộc vào dữ liệu.

### B1-09: Chú thích cho từng con số ở Tổng quan

- **Cô nói**: thống kê thì phải giải thích được các con số từ đâu mà có.
- **Sẽ làm**: dưới mỗi ô số thêm một dòng nhỏ. Ví dụ dưới ô "Nguy cơ cao: 45" ghi "Hội viên đang tập có khả năng rời bỏ từ 70%, theo lần dự báo gần nhất".

### B1-11: Hiện rõ ai đang đăng nhập

- **Cô nói**: không biết đang đứng ở tài khoản nào.
- **Hiện giờ**: tên người dùng nằm ở góc dưới thanh bên, cô không thấy.
- **Sẽ làm**: thêm tên và vai trò ở góc trên bên phải, ví dụ "Sâm Bến Tre · Nhân viên".

### B3-04: Bỏ chữ "Dùng thử" còn sót

- **Cô nói**: chữ "dùng thử" làm người dùng thiếu tin tưởng.
- **Sẽ làm**: trang Giới thiệu còn một chữ "Dùng thử" trên menu, đổi thành "Dự báo".

---

## Đợt 3: Nghiệp vụ, bạn chọn hướng

| Mã | Cô nói | Cách 1 (khuyến nghị) | Cách 2 |
| --- | --- | --- | --- |
| B1-06 | Danh sách ưu tiên của nhân viên nào cũng giống nhau, giống luôn Admin nên vô nghĩa. Phải như giáo viên cố vấn: ai lo nhóm sinh viên của người đó | Thêm "Nhân viên phụ trách" cho mỗi hội viên. Admin gán người. Nhân viên chỉ thấy hội viên mình phụ trách, Admin thấy tất cả và lọc theo nhân viên. **Phải thêm một trường vào database thật**, tôi hỏi lại trước khi chạy | Bỏ vai Nhân viên, chỉ còn Admin |
| B1-07 | Ưu đãi giữ chân chưa rõ: ngân sách cài chung, nhân viên không thấy voucher, lại là phần phụ. "Không giải thích được thì xóa" | Ẩn trang Ưu đãi và phần ngân sách (không xóa code). Trong hồ sơ chỉ giữ "Gợi ý giữ chân" dựa theo lý do, ví dụ tập ít đi thì mời buổi PT | Giữ, nhưng làm rõ: mã ưu đãi luôn gắn với một hội viên và hiện trong hồ sơ |
| B3-13 | Chọn thị trường Quốc tế thì cả trang nhảy sang tiếng Anh là kỳ. Ngôn ngữ phải chọn riêng | Tách ra: nút VI / EN chỉ đổi ngôn ngữ, nút thị trường chỉ đổi mô hình và đơn vị tiền. Sửa quy tắc trong CLAUDE.md | Giữ như cũ |
| B3-20 | Buổi 3: nên có tài khoản mới được dự báo. Buổi 1 (mới hơn): "cô hỏi thôi, cứ theo các em" | Giữ trang dự báo công khai như hiện tại (không lưu gì, có giới hạn số lần gọi), cộng thêm mục Dự báo trong app | Trang chủ chỉ giới thiệu; bấm Dự báo thì bắt đăng nhập |
| B3-19 | Vì sao ra kết quả này? Tăng tần suất tập lên thì % có giảm không? | Dưới kết quả thêm khung "**Nếu hội viên tập đều hơn**": ví dụ "Nếu tháng này tập 2 buổi/tuần như trước, khả năng rời bỏ còn khoảng 35%" | Không làm, chỉ chuẩn bị câu trả lời |

---

## Đợt 4: Giao diện có dấu ấn riêng (B1-12, B3-06, B3-12)

- **Cô nói**: giao diện mờ nhạt, "là phiên bản AI 100%", nhìn như bài tập. Icon "rất AI", phải tự thiết kế.
- **Sẽ làm**, theo thứ tự:
  1. Đưa 2 phương án thiết kế (ảnh mẫu) để bạn chọn, chưa đụng code.
  2. Làm logo và bộ 5–6 icon riêng cho các khái niệm chính: dự báo, lý do, khả năng rời bỏ, gói tập, tần suất tập. Việc này phải bỏ quy tắc "chỉ dùng icon lucide-react".
  3. Trang đầu đặt form dự báo ngắn ngay trên màn hình đầu tiên, không phải bấm sang trang khác.
  4. Màu riêng cho kết quả dự báo, dùng ảnh phòng tập thật thay cho thẻ mẫu.
- **Hạn**: cô cần giao diện xong trước cuối tuần 14 để chụp hình đưa vào báo cáo.

---

## Tài liệu chuẩn bị bảo vệ (không sửa app)

Viết `docs/CHUAN_BI_BAO_VE.md` để cả nhóm học và trả lời câu hỏi của cô:

- Sơ đồ kiến trúc: 3 server trên Vercel cộng MongoDB Atlas. Mỗi server chứa gì, file mô hình nằm ở đâu, một lần dự báo đi qua những đâu.
- Nghĩa của 0 / 1, nghĩa của con số phần trăm, lý do chọn 7 cột.
- Tiền xử lý. Đã kiểm tra: cả hai file đều 4.000 dòng, không ô trống, không dòng trùng.
- Ý nghĩa của Accuracy, Precision, Recall, F1, AUC, và vì sao bài này coi trọng Recall.
- Cơ sở dữ liệu: bảng nào phục vụ chức năng nào (cô hẹn hỏi ở buổi sau).
- Danh sách các câu cô đã hỏi, kèm câu trả lời.

**Việc riêng của nhóm dữ liệu (B3-22)**: dữ liệu Việt Nam là dữ liệu tự tạo, và trong repo không có script tạo ra nó. Mô hình Việt Nam chỉ đúng 62%, thấp hơn cả cách đoán "không ai rời bỏ" (72%). Cô đã nói không chấp nhận "gen bằng AI". Nhóm cần một trong hai cách:

- Viết lại cách tạo dữ liệu có căn cứ (khảo sát giá, gói tập thật), lưu thành script trong repo.
- Tìm dữ liệu thật đã ẩn danh của một phòng tập.

---

## Đã sửa trong bản hiện tại (chỉ cần quay video minh chứng)

- Khách chưa đăng nhập vẫn dự báo được (B1-15).
- Đã bỏ mục "Việt Nam gói" (B3-07).
- Không còn tên mô hình trên giao diện (B3-08).
- Ô tuổi không còn tự nhảy lên 25 (B3-09).
- Form có nhãn thị trường đang dùng (B3-05).
- Trang đầu đã nói rõ app làm gì (B3-03).
