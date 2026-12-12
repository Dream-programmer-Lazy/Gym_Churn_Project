# Nhận xét buổi demo 1 (buổi mới nhất, sát phản biện)

- Người nhận xét: Giảng viên hướng dẫn
- Phiên bản được demo: bản B2B trên Vercel, **trước** commit `755684e` (11/12/2026). Lúc đó khách chưa đăng nhập không dự báo được.
- Nguồn: bản ghi âm chuyển thành chữ do nhóm gửi
- Cô chốt: "về phải sửa vào" phần dự báo từng hội viên; "cái gì không giải thích được thì xóa đi"; lần sau gửi video thay vì lên gặp.

## Bảng tổng

| Mã | Tóm tắt | Loại | Hiện trạng | Ưu tiên | Độ lớn |
| --- | --- | --- | --- | --- | --- |
| B1-01 | Màn dự báo cho một khách bất kỳ (nhập vào, ra kết quả) là trọng tâm, bắt buộc có | Chức năng | Đã có từ 11/12 (`/nhap-thu-cong`), cần đưa lên làm điểm chính | P0 | Nhỏ |
| B1-02 | Huấn luyện bao nhiêu cột thì dự báo bấy nhiêu cột; file 13 cột mà nhập 7 | Mô hình | Hiểu khác: mô hình chỉ học 7 cột, nhưng chưa giải thích và chưa có minh chứng | P0 | Vừa |
| B1-03 | Chưa từng thử dự báo một dòng trong Python; kết quả Python và app phải giống nhau | Mô hình | Đúng, cần sửa (chưa có script). Đã thử tay: khớp 81% | P0 | Nhỏ |
| B1-04 | Nhãn 0 / 1 nghĩa là gì; con số 7x% từ đâu ra, có liên quan tới 4 chỉ số đánh giá không | Báo cáo | Chưa có trên giao diện và tài liệu | P0 | Nhỏ |
| B1-05 | Nút "Cập nhật đánh giá" cập nhật cái gì? Không ai cập nhật mô hình bằng một nút | Chức năng | Hiểu khác: nút chỉ chấm lại bằng mô hình cũ, gây nhầm | P0 | Nhỏ |
| B1-06 | Danh sách ưu tiên của các nhân viên giống hệt nhau, giống Admin, không có ý nghĩa | Nghiệp vụ | Đúng, cần sửa | P1 | Lớn |
| B1-07 | Ưu đãi giữ chân: ngân sách chung, nhân viên không thấy voucher, chưa rõ, là phần phụ | Nghiệp vụ | Đúng: chưa rõ ràng | P1 | Vừa |
| B1-08 | Nguyên tắc nào đưa hội viên lên danh sách ưu tiên (lúc 6, lúc 45 người) | Nghiệp vụ | Hiểu khác: có quy tắc trong code nhưng không hiện ra | P1 | Nhỏ |
| B1-09 | Các con số thống kê phải giải thích được từ đâu ra | Giao diện | Đúng, cần sửa | P1 | Nhỏ |
| B1-10 | Nhãn thị trường đặt cạnh nút chọn trông như tab; chỉ cần ghi "Việt Nam / Quốc tế" | Giao diện | Đúng, còn ở trang chủ và khung app | P2 | Nhỏ |
| B1-11 | Không biết đang đăng nhập bằng tài khoản nào | Giao diện | Đã có (góc dưới thanh bên) nhưng khó thấy | P2 | Nhỏ |
| B1-12 | Giao diện mờ nhạt, như bài tập, chưa ra web thương mại; dùng React mà vậy thì phí | Giao diện | Đúng (đánh giá chung, gộp với B3-12) | P1 | Lớn |
| B1-13 | Quay video nên chạy ở local cho nhanh, chỉ nhắc có deploy | Video | Ghi vào skill `video-demo` | P1 | Nhỏ |
| B1-14 | File huấn luyện xong không cần nữa; phải có slide kiến trúc: mấy server, mỗi server chứa gì | Báo cáo | Chưa có slide | P0 | Vừa |
| B1-15 | Khách vãng lai dự báo được không? ("cô hỏi thôi, cứ theo các em") | Nghiệp vụ | Đã có trang dự báo công khai | — | — |

## Chi tiết

### B1-01: Màn dự báo một khách bất kỳ là trọng tâm

- **Lời cô**: "cô muốn dự báo một cái khách hàng nào đó cụ thể thì làm sao dự báo? ... Cái đó là bắt buộc, về phải sửa vào"; "dự báo thì lúc nào cũng input vào dữ liệu, output ra kết quả dự báo".
- **Hiện trạng code**: `react_frontend/src/pages/TryForm.jsx` (4 bước) và `Start.jsx` (tải CSV), gọi `POST /api/predict` và `/api/predict/csv`. Thêm vào commit `755684e`, sau buổi demo.
- **Hiện trạng giao diện**: chạy được. Đã thử hội viên mẫu, ra 81%, Nguy cơ cao, có 3 lý do (`anh/buoi_1/ket_qua_nhap_tay_81.jpg`). Nhưng trong `/app` (sau khi đăng nhập) **không có** lối vào màn này. Admin và Staff chỉ thấy danh sách thống kê.
- **Đề xuất**:
  - Cách 1 (khuyến nghị): thêm mục **"Dự báo"** lên đầu menu trong `/app` cho cả Admin và Staff. Mục này dùng lại form của `TryForm`, có thêm nút "Lưu thành hội viên" (chỉ khi người dùng bấm). Ở trang chủ, đổi chữ trên nút cho rõ đây là dự báo (xem B3-02).
  - Cách 2: chỉ giữ ở trang công khai, trong app đặt một liên kết sang.
- **Khi bảo vệ**: "Trang Dự báo nhận 7 thông tin của bất kỳ ai, kể cả người chưa là hội viên, gửi qua Node sang Flask. Flask đưa 7 số vào mô hình đã huấn luyện và trả về xác suất rời bỏ."

### B1-02: 13 cột trong dữ liệu, 7 cột khi dự báo

- **Lời cô**: "huấn luyện trên bao nhiêu cột thì phải dự báo trên bấy nhiêu cột"; "13 dữ liệu mà em dùng 7 thì file CSV em 7 thôi, mắc mớ gì em để 13?"
- **Hiện trạng code**: `flask_ai/train_model.py` đọc file 13 cột nhưng **chỉ huấn luyện trên 7 cột** (`FEATURES`). Mô hình đã lưu cũng chỉ nhận 7 cột (`vn_model.pkl`, `global_model.pkl`). Vậy app nhập 7 cột là **đúng** với mô hình. Code còn có sẵn bảng so sánh 13 cột với 7 cột (`build_comparison`):

  | Thị trường | 13 cột (AUC) | 7 cột (AUC) |
  | --- | --- | --- |
  | Quốc tế | 0,974 | 0,972 |
  | Việt Nam | 0,698 | 0,702 |

  Bỏ 6 cột (giới tính, ở gần, công ty đối tác, giới thiệu bạn, số điện thoại, chi tiêu thêm) gần như không làm mô hình kém đi.
- **Vấn đề thật**: cả nhóm chưa nói được điều này, và trong repo không có gì cho thấy bước chọn cột.
- **Đề xuất**:
  - Cách 1 (khuyến nghị): giữ 7 cột.
    - Thêm vào `train_model.py` đoạn in ra lý do chọn 7 cột: bảng trên, cùng lý do nghiệp vụ là 6 cột kia phòng tập ít khi có hoặc không đổi theo thời gian.
    - Ghi thêm file `flask_ai/du_lieu_huan_luyen_7_cot_<thị trường>.csv` (7 cột + Churn) để khi mở file thì thấy đúng số cột mô hình học.
    - File gốc 13 cột giữ nguyên làm nguồn.
  - Cách 2: huấn luyện lại 13 cột. Form cho nhập đủ 13 ô, 7 ô bắt buộc, 6 ô có giá trị mặc định. Không khuyến nghị vì phải giải thích thêm 6 giá trị mặc định, mà độ chính xác gần như không tăng.
- **Khi bảo vệ**: "Bộ gốc có 13 đặc trưng. Nhóm thử cả 13 và 7, AUC gần như bằng nhau, nên chọn 7 cột phòng tập nào cũng có sẵn. Mô hình học 7 thì dự báo cũng nhận đúng 7."

### B1-03: Thử dự báo trong Python, so với app

- **Lời cô**: "em huấn luyện mô hình mà em chưa bao giờ test"; "kết quả em chạy rời trên Python ... hai kết quả nó phải giống nhau".
- **Hiện trạng**: không có script dự báo một dòng. Có test tự động (`flask_ai/tests/test_app.py`) nhưng không phải thứ để trình bày.
- **Đã thử ngày 12/12**: cùng một hội viên (gói 1 tháng, 25 tuổi, còn 1 tháng, mới 2 tháng, không tập nhóm, 2 buổi/tuần, tháng này 0,5 buổi/tuần):
  - Python (`predict_proba` trực tiếp từ `vn_model.pkl`) ra **81,18%**, nhãn **1**.
  - App ra **81%**.

  Hai kết quả khớp.
- **Đề xuất**: thêm `flask_ai/du_doan_thu.py`:
  - Chạy `python du_doan_thu.py vn 1 0 25 1 2 2.0 0.5`.
  - In ra từng cột đầu vào, nhãn dự báo (0 / 1 và nghĩa), xác suất, mức nguy cơ.
  - Có thêm chế độ đọc một dòng từ file CSV.
  - Dùng chính script này để quay đoạn "Python và app ra cùng kết quả" trong video.

### B1-04: Nghĩa của 0 / 1 và của con số phần trăm

- **Lời cô**: "số 0 là gì, số 1 là gì"; "phần trăm đó là vì sao tính ra được ... có phụ thuộc vào 4 chỉ số đánh giá không?"
- **Sự thật trong code**:
  - Cột `Churn`: 1 = rời bỏ, 0 = ở lại.
  - Logistic Regression trả về xác suất thuộc lớp 1 (`predict_proba`). Từ 50% trở lên thì nhãn là 1 (`decision_rule` trong `train_model.py`).
  - App hiển thị xác suất đó làm tròn. Từ 70% là Nguy cơ cao.
  - Con số phần trăm **không** phụ thuộc Accuracy / Precision / Recall / F1. Đó là các chỉ số đo trên 30% dữ liệu để kiểm tra, cho biết mô hình đáng tin tới đâu.
- **Đề xuất**:
  - Trên kết quả dự báo, thêm một dòng kết luận: "Dự báo: **Có khả năng rời bỏ**" (ứng với nhãn 1) hoặc "**Khả năng ở lại**" (nhãn 0), kèm chú thích "từ 50% trở lên được xếp là rời bỏ".
  - Viết phần giải thích này vào tài liệu chuẩn bị bảo vệ (B1-14).

### B1-05: "Cập nhật đánh giá" cập nhật cái gì

- **Hiện trạng code**: `POST /api/customers/rescore` (`node_backend/routes/customer.js`) đem 7 số **đang lưu** của mọi hội viên đi chấm lại bằng **cùng mô hình**. Mỗi hội viên lại đã được chấm ngay khi thêm, sửa hoặc nhập CSV. Vì vậy bấm nút thì gần như **không số nào đổi**. Nút chỉ có ích sau khi thay file mô hình mới.
- **Đề xuất**:
  - Cách 1 (khuyến nghị):
    - **Bỏ nút** khỏi giao diện.
    - Khi Flask nạp một mô hình có ngày huấn luyện khác, Node tự chấm lại một lần.
    - Trong Cài đặt, hiện dòng chỉ đọc "Phiên bản đánh giá: huấn luyện ngày …".
    - Cập nhật mô hình đi theo đúng ý cô: nhóm dữ liệu chạy `train_model.py` riêng rồi thay file `.pkl`, giống nâng cấp phiên bản.
  - Cách 2: giữ nút nhưng đổi tên và ghi rõ "Chấm lại tất cả hội viên bằng phiên bản đánh giá mới nhất", chỉ bấm được khi có phiên bản mới.
- **Khi bảo vệ**: "Mô hình không được huấn luyện lại trong app. Muốn cải thiện thì nhóm dữ liệu huấn luyện lại riêng và thay file mô hình. App tự chấm lại toàn bộ hội viên theo phiên bản mới."

### B1-06: Danh sách ưu tiên của nhân viên nào cũng giống nhau

- **Lời cô**: "danh sách sinh viên chăm sóc của giáo viên này sẽ khác với giáo viên kia".
- **Hiện trạng**: `GET /api/customers/care` lọc theo thị trường và mức nguy cơ, không lọc theo nhân viên. Mô hình `Customer` không có trường nhân viên phụ trách.
- **Đề xuất**:
  - Cách 1 (khuyến nghị):
    - Thêm trường "Nhân viên phụ trách" cho hội viên. Admin gán từ danh sách hội viên, chọn nhiều người một lần, hoặc nhập qua cột trong CSV.
    - Staff mặc định chỉ thấy hội viên mình phụ trách. Admin thấy tất cả và lọc được theo nhân viên.
    - Phải thêm một trường mới vào DB Atlas, có hỏi trước khi chạy.
  - Cách 2: bỏ vai Staff, chỉ còn Admin. Đơn giản nhưng mất phần phân quyền.

### B1-07: Ưu đãi giữ chân chưa rõ

- **Lời cô**: ngân sách cài chung, không gắn với từng hội viên; nhân viên không thấy voucher; "cô thấy chưa rõ ràng cho nên mình bỏ qua"; "cái gì không giải thích được thì xóa".
- **Hiện trạng**: có trang `Offers.jsx` (gửi theo đợt, ngân sách), `OfferDialog.jsx` (tạo mã lẻ trong hồ sơ) và hạn mức trong `Settings.jsx`.
- **Đề xuất**:
  - Cách 1 (khuyến nghị):
    - **Ẩn trang Ưu đãi và phần ngân sách trong Cài đặt**, không xóa code.
    - Trong hồ sơ hội viên chỉ giữ "Gợi ý giữ chân", đi theo lý do nguy cơ (ví dụ: tần suất giảm thì mời buổi PT, sắp hết hạn thì nhắc gia hạn).
    - Nhờ vậy app tập trung vào dự báo.
  - Cách 2: giữ, nhưng làm rõ trên giao diện: ưu đãi luôn gắn với một hội viên cụ thể, nhân viên thấy mã đã cấp trong hồ sơ, và có giải thích ngân sách.

### B1-08: Nguyên tắc lên danh sách ưu tiên

- **Hiện trạng code**:
  - Danh sách lấy hội viên đang hoạt động ở mức Nguy cơ cao hoặc Cần lưu ý (từ 50%).
  - Sắp theo mức, rồi theo phần trăm giảm dần, rồi theo số tháng còn lại tăng dần.
  - Số người thay đổi theo dữ liệu, không cố định 10 hay 20. Quy tắc này không hiện trên giao diện.
- **Đề xuất**: ghi quy tắc ngay dưới tiêu đề trang, ví dụ: "Hội viên có khả năng rời bỏ từ 50%, người cao nhất ở trên, cùng mức thì ai sắp hết hợp đồng trước được ưu tiên." Kèm câu trả lời khi bảo vệ.

### B1-09: Giải thích các con số thống kê

- **Đề xuất**: dưới mỗi ô số ở Tổng quan thêm một dòng chú thích nguồn, ví dụ: "Hội viên đang hoạt động có khả năng rời bỏ từ 70%, theo lần đánh giá gần nhất". Viết thêm bảng "mỗi con số lấy từ trường nào trong DB" vào tài liệu bảo vệ.

### B1-10: Nhãn thị trường trông như tab

- **Hiện trạng**: trang chủ có nhãn "Dữ liệu thuộc thị trường" đứng trước nút chọn (`start.marketLabel`); khung app cũng có `market.label`.
- **Đề xuất**: bỏ nhãn chữ, chỉ để nút chọn "Việt Nam | Quốc tế" (tên "Quốc tế" có thể đổi theo B3-01).

### B1-11: Không thấy đang đăng nhập bằng ai

- **Hiện trạng**: tên và vai trò nằm ở góc dưới thanh bên (`layout/AppLayout.jsx`).
- **Đề xuất**: thêm tên và vai trò (Quản lý / Nhân viên) ở góc trên bên phải khung app, cạnh menu tài khoản.

### B1-12: Giao diện mờ nhạt

Gộp với B3-12 (giao diện "giống AI làm") vì cùng một hướng sửa. Xem `buoi_3.md`.

### B1-13: Quay video ở local

Đã ghi vào skill `video-demo`: quay trên local; cảnh cuối chỉ nhắc có bản deploy trên Vercel.

### B1-14: Slide kiến trúc và giải thích dữ liệu

- **Đề xuất**: viết `docs/CHUAN_BI_BAO_VE.md` gồm:
  - Sơ đồ 4 phần: React (Vercel), Node (Vercel), Flask (Vercel) và MongoDB Atlas. Ghi rõ mỗi phần chứa gì và file mô hình `.pkl` nằm ở Flask.
  - Đường đi của một lần dự báo.
  - File huấn luyện chỉ dùng lúc huấn luyện; app không đọc file đó.
  - Nghĩa của 0 / 1 và của con số phần trăm.
  - Các câu cô đã hỏi kèm câu trả lời.

  Phần này không sửa code, làm cùng `docs/HIEU_DU_AN.md` đã có.
