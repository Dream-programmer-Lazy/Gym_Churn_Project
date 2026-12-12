# Nhận xét buổi demo 3 (tuần 12, bản cũ nhánh `develop`)

- Phiên bản được demo: nhánh `develop` (25/11/2026). Form dự báo có 3 phần, chữ "Dùng thử", dòng "Mô hình: Logistic Regression, 7 chỉ số".
- Bản hiện tại (`feature/b2b-redesign`) đã làm lại hai trang công khai, nên một số ý **đã được sửa**. Các ý đó vẫn ghi lại để đối chiếu.
- Cô chốt: lỗi lớn nhất là "dữ liệu huấn luyện và dữ liệu dự báo chưa khớp"; sửa giao diện cho có dấu ấn riêng; buổi sau giải thích cơ sở dữ liệu.

## Bảng tổng

| Mã | Tóm tắt | Loại | Hiện trạng | Ưu tiên | Độ lớn |
| --- | --- | --- | --- | --- | --- |
| B3-01 | "Quốc tế" quá rộng (Việt Nam cũng là quốc tế), đặt tên theo nguồn dữ liệu Kaggle | Giao diện / Dữ liệu | Đúng, cần sửa | P1 | Nhỏ |
| B3-02 | "Nhập dữ liệu" là để lưu vào hệ thống; ở đây là nhập để dự báo nên đặt tên khác | Giao diện | Đúng: vẫn còn "Nhập dữ liệu thủ công", "Nhập liệu thủ công" | P1 | Nhỏ |
| B3-03 | Trang đầu phải cho thấy ngay đây là ứng dụng dự báo gì | Giao diện | Phần lớn đã có (tiêu đề "Biết trước hội viên nào sắp bỏ tập") | P2 | Nhỏ |
| B3-04 | Không dùng chữ "Dùng thử", không nhấn chữ "AI"; giọng tự tin | Giao diện | Đã sửa ở trang chủ; còn "Dùng thử" ở Landing (`landing.navTry`) | P2 | Nhỏ |
| B3-05 | Có nhãn cho biết đang dự báo trong trường hợp nào | Giao diện | Đã có "Thị trường Việt Nam" ở đầu form | — | — |
| B3-06 | Hai icon "rất AI", phải tự thiết kế | Giao diện | Gộp vào B3-12 | P1 | Vừa |
| B3-07 | Mục "Việt Nam gói" không liên quan, xóa | Giao diện | Bản hiện tại không còn | — | — |
| B3-08 | Không đưa tên mô hình (Logistic) ra cho người dùng | Giao diện | Đã sửa, không còn trên giao diện | — | — |
| B3-09 | Bấm một cái ô tuổi nhảy lên 25 | Giao diện | Đã sửa: ô tuổi để trống, gõ tay, kiểm tra 14–90 | — | — |
| B3-10 | Huấn luyện 13 cột mà nhập 7; 6 cột còn lại lấy đâu ra | Mô hình | Trùng B1-02 | P0 | — |
| B3-11 | Python và app phải ra cùng kết quả cho cùng một dòng | Mô hình | Trùng B1-03 | P0 | — |
| B3-12 | Toàn bộ giao diện "là phiên bản AI 100%", phải đầu tư để có dấu ấn riêng | Giao diện | Đúng (đánh giá chung) | P1 | Lớn |
| B3-13 | Chọn thị trường thì không được tự đổi ngôn ngữ; ngôn ngữ chọn riêng | Giao diện | Đúng: `lib/prefs.jsx` vẫn buộc thị trường đi cùng ngôn ngữ | P1 | Vừa |
| B3-14 | Cần nút quay lại, khớp với nút Back của trình duyệt | Giao diện | Một nửa: có "Quay lại" trong form, nhưng nút Back của trình duyệt thoát hẳn khỏi form và mất dữ liệu đã nhập | P1 | Nhỏ |
| B3-15 | Tải CSV: báo file có bao nhiêu dòng, bao nhiêu hợp lệ, dòng nào lỗi vì sao; nên có bước "Kiểm tra file" riêng trước khi dự báo | Chức năng | Một nửa: có báo lỗi từng dòng, chưa có bước kiểm tra trước và câu tóm tắt | P1 | Vừa |
| B3-16 | Tiêu đề kết quả nên nói "dự báo cho N hội viên" | Giao diện | Đúng: đang là "Kết quả đánh giá" | P2 | Nhỏ |
| B3-17 | File CSV xuất ra: tiêu đề theo ngôn ngữ đang chọn, có đơn vị %, bỏ cột kỹ thuật, lỗi đọc được | Chức năng | Một nửa: có tiêu đề tiếng Việt cho thị trường VN, còn cột "Dự đoán rời bỏ (1 = có)" và "Lỗi" | P1 | Nhỏ |
| B3-18 | Kết quả: làm nổi "khả năng rời bỏ bao nhiêu %" và lý do chính | Giao diện | Đã có; đề xuất đổi chữ "Điểm nguy cơ" thành "Khả năng rời bỏ" | P2 | Nhỏ |
| B3-19 | Vì sao ra kết quả này; tăng tần suất tập thì % có giảm không | Mô hình / Giao diện | Có 3 lý do, chưa có cách thử "nếu thay đổi" | P1 | Vừa |
| B3-20 | Người thường không cần dự báo; nên đăng nhập mới dùng được, phân quyền rõ | Nghiệp vụ | Mâu thuẫn với Buổi 1 (mới hơn, cô nói "cứ theo các em") | Cần quyết | Vừa |
| B3-21 | Gói tập VN có 4 loại, Quốc tế có 3: phải giải thích được | Báo cáo | Dữ liệu VN: 1/3/6/12 tháng; Kaggle: 1/6/12 | P1 | — |
| B3-22 | Dữ liệu Việt Nam: phải trình bày cách thu thập, không được nói "AI gen" | Dữ liệu | **Rủi ro cao**, xem chi tiết | P0 | — |
| B3-23 | Tiền xử lý: dữ liệu đã sạch chưa (thiếu, rác) | Báo cáo | Đã kiểm tra: không thiếu, không trùng | P1 | Nhỏ |
| B3-24 | Giải thích chỉ số đánh giá (recall…), nhấn vào vì sao phù hợp với bài toán | Báo cáo | Chưa có tài liệu | P1 | Nhỏ |
| B3-25 | Buổi sau giải thích cơ sở dữ liệu: bảng nào gắn với chức năng nào | Báo cáo | Chưa có tài liệu | P1 | Vừa |
| B3-26 | Tài liệu: không đổi tên thư mục ngoài của cô; báo cáo cuối đúng mẫu trường; xong giao diện sớm để chụp hình | Báo cáo | Không sửa code | — | — |

## Chi tiết các ý cần sửa

### B3-01: Đổi tên "Quốc tế"

- **Hiện trạng**: file `gym_churn_us.csv`. Bộ này trên Kaggle thường được giới thiệu là dữ liệu của một chuỗi phòng tập (Model Fitness). Nhóm dữ liệu **phải mở trang Kaggle để xác nhận nguồn** trước khi đặt tên.
- **Đề xuất**: đổi "Quốc tế" thành tên theo nguồn đã xác nhận, ví dụ "Dữ liệu Kaggle" hoặc "Chuỗi phòng tập (Kaggle)". Chữ và giá trị trong DB (`region: 'global'`) giữ nguyên để không phải chuyển dữ liệu.

### B3-02: Đổi chữ "Nhập dữ liệu" ở phần dự báo

| Chỗ | Hiện tại | Đề xuất |
| --- | --- | --- |
| Nút ở trang chủ, menu trên | Nhập dữ liệu thủ công | Dự báo một hội viên |
| Nút CSV | Nhập từ file CSV | Dự báo từ file CSV |
| Tiêu đề form | Nhập liệu thủ công | Dự báo nguy cơ rời bỏ |
| Nút cuối form | Đánh giá | Dự báo |

Trang **Nhập dữ liệu** của Admin (`ImportData.jsx`) đúng là lưu vào hệ thống nên giữ tên. Đường dẫn `/nhap-thu-cong` đổi thành `/du-bao`, đường dẫn cũ tự chuyển sang.

### B3-12 (gộp B1-12, B3-06): Giao diện có dấu ấn riêng

- **Hiện trạng**: giao diện sạch nhưng theo khuôn mẫu chung: thẻ bo góc, nhãn tròn ở đầu trang, icon lucide quen mắt (Activity, Lightbulb, Gauge). Cô gọi đó là "phiên bản AI".
- **Đề xuất** (làm sau cùng, khi chức năng đã chốt):
  - Logo và bộ 5–6 icon riêng cho các khái niệm chính (dự báo, lý do, khả năng rời bỏ, gói tập, tần suất tập), vẽ bằng SVG trong `src/ui/icons`. Việc này **trái quy tắc "icon chỉ dùng lucide-react" trong CLAUDE.md**, cần bạn đồng ý để sửa quy tắc.
  - Trang chủ lấy màn dự báo làm trung tâm: form ngắn nằm ngay trên trang đầu, không phải bấm qua trang khác.
  - Màu nhận diện riêng cho kết quả dự báo; ảnh chụp phòng tập thật thay cho thẻ mẫu.
  - Dùng skill `impeccable` / `design-taste-frontend` để đề xuất 2 phương án, bạn chọn trước khi làm.

### B3-13: Tách ngôn ngữ khỏi thị trường

- **Hiện trạng**: `lib/prefs.jsx` buộc Việt Nam = tiếng Việt, Quốc tế = tiếng Anh. Chọn Quốc tế thì cả trang nhảy sang tiếng Anh. Điều này **ghi trong CLAUDE.md** nên đây là đổi quy tắc.
- **Đề xuất**: ngôn ngữ chọn riêng bằng nút VI / EN (đã có trên thanh đầu trang); thị trường chỉ đổi mô hình và đơn vị tiền. Lần đầu vào mặc định tiếng Việt. Sửa CLAUDE.md tương ứng.

### B3-14: Nút Back của trình duyệt trong form dự báo

- **Đề xuất**: ghi bước hiện tại lên URL (`/du-bao?buoc=2`). Nút Back của trình duyệt khi đó lùi đúng một bước, trùng với nút "Quay lại". Dữ liệu đã nhập giữ trong phiên.

### B3-15, B3-16: Kiểm tra file CSV trước khi dự báo

- **Đã thử ngày 12/12**: một file 4 dòng, trong đó 3 dòng lỗi.
  - App báo lỗi từng dòng bằng chữ dễ hiểu ("'Tuổi' phải là số (nhận được: 'abc')", "Thiếu 'Số tháng còn lại của hợp đồng'").
  - Nhưng thông báo chỉ ghi "Đã đánh giá 4 dòng" và không có bước kiểm tra trước.
- **Đề xuất** (theo cách cô thích):
  - Sau khi chọn file, hiện bảng **Kiểm tra file**: "File có 500 dòng: 497 dòng hợp lệ, 3 dòng lỗi", kèm danh sách dòng lỗi và lý do.
  - Hai nút: "Dự báo 497 dòng hợp lệ" và "Chọn file khác".
  - Kiểm tra chạy ở máy người dùng, cùng quy tắc với backend; backend vẫn kiểm tra lại.
  - Tiêu đề kết quả đổi thành "Kết quả dự báo cho 497 hội viên".

### B3-17: File CSV xuất ra

- **Đề xuất**:
  - Tiêu đề cột theo **ngôn ngữ đang chọn**, không theo thị trường.
  - "Khả năng rời bỏ (%)".
  - "Kết luận" ghi bằng chữ (Có khả năng rời bỏ / Khả năng ở lại) thay cho "1 = có".
  - Mức nguy cơ bằng chữ.
  - Cột lỗi đổi tên "Ghi chú" và chỉ có chữ ở dòng lỗi.

### B3-19: Vì sao ra kết quả, và nếu thay đổi thì sao

- **Hiện trạng**: Flask đã tính 3 lý do từ hệ số của mô hình (`explain` trong `flask_ai/app.py`). Test `test_ai_05_risk_moves_with_behaviour` đã kiểm tra rằng tập nhiều hơn thì % giảm.
- **Đề xuất**: dưới kết quả thêm khung "Nếu hội viên tập đều hơn". Thử tăng số buổi tháng này lên bằng mức trung bình rồi hiện "khả năng rời bỏ còn khoảng X%", bằng một lần gọi dự báo nữa. Đây là minh chứng tốt khi cô hỏi "tăng cái này lên thì cái kia có giảm không".

### B3-20: Có cần đăng nhập mới được dự báo không

- **Mâu thuẫn**:
  - Buổi 3 cô nói nên có tài khoản mới vào dự báo.
  - Buổi 1 (mới hơn) cô hỏi khách có dự báo được không rồi nói "cô hỏi thôi … cứ theo các em".
- **Đề xuất**:
  - Cách 1 (khuyến nghị): giữ trang dự báo công khai như hiện tại, vì vẫn giới hạn tần suất và không lưu gì. Trong app có thêm mục Dự báo cho nhân viên (B1-01).
  - Cách 2: theo ý Buổi 3. Trang chủ chỉ giới thiệu, bấm Dự báo thì phải đăng nhập.

### B3-22: Nguồn gốc dữ liệu Việt Nam (rủi ro cao)

- **Sự thật**:
  - `gym_churn_vn_synthetic.csv` là dữ liệu **tự tạo**. Tên file và `docs/HIEU_DU_AN.md` ghi rõ.
  - Repo **không có script tạo dữ liệu**.
  - Các gói tập chia đều gần như tuyệt đối (1024 / 1020 / 972 / 984), dấu hiệu của sinh ngẫu nhiên.
  - Mô hình VN yếu: AUC 0,70, Accuracy 0,62. Con số này **thấp hơn** cách đoán "không ai rời bỏ" (0,72).
- **Vì sao nguy hiểm**: cô đã nói rõ không chấp nhận "tự gen bằng AI". Hội đồng nhìn Accuracy 0,62 sẽ hỏi ngay.
- **Đề xuất** (nhóm dữ liệu quyết, không sửa app):
  - Cách 1: viết lại quy trình tạo dữ liệu có căn cứ, thành một script lưu trong repo. Lấy phân phối từ bộ Kaggle, đổi gói tập và giá theo khảo sát vài phòng tập Việt Nam (ghi nguồn khảo sát), rồi đặt quy luật rời bỏ có lý do. Chạy lại và báo cáo đúng con số.
  - Cách 2: nếu có thể, thu dữ liệu thật (ẩn danh) từ một phòng tập quen.
  - Khi trình bày, nhấn vào Recall 0,70: bắt được 70% người sẽ rời bỏ, là điều phòng tập cần. Nói thẳng hạn chế của dữ liệu tự tạo thay vì giấu.

### B3-23: Tiền xử lý

- **Đã kiểm tra ngày 12/12**: cả hai file đều 4.000 dòng, 14 cột, **không có ô trống, không có dòng trùng**. Tỷ lệ rời bỏ 26,5% (Kaggle) và 27,8% (VN).
- Bước xử lý thật trong code: bỏ dòng thiếu (`dropna`), chuẩn hóa thang đo (`StandardScaler`), cân bằng lớp (`class_weight='balanced'`), chia 70/30 có phân tầng.
- **Đề xuất**: đưa các con số này vào tài liệu bảo vệ.
