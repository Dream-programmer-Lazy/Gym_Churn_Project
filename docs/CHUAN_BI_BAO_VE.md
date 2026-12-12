# Chuẩn bị bảo vệ KLTN: Power Gym.AI

Tài liệu ôn tập trước buổi bảo vệ. Mọi con số lấy từ code và file kết quả trong repo:

- `flask_ai/train_model.py`
- `flask_ai/model_metrics_vn.json`, `flask_ai/model_metrics_global.json`
- Hai file dữ liệu `flask_ai/gym_churn_vn_synthetic.csv` và `flask_ai/gym_churn_us.csv`

Các con số này không được ước lượng. Huấn luyện lại mô hình thì đọc lại hai file `model_metrics_*.json` và sửa số ở đây.

---

## 1. Hệ thống gồm những gì

```
Trình duyệt (React, cổng 5173)
   │  đăng nhập JWT
   ▼
Node.js / Express (cổng 3001) ── MongoDB Atlas (hội viên, tài khoản)
   │  gọi nội bộ
   ▼
Flask (cổng 5000) ── vn_model.pkl, global_model.pkl (Logistic Regression)
```

| Phần | Việc chính |
| --- | --- |
| React | Giao diện cho 2 vai trò: Admin (chủ phòng tập, quản lý) và Staff (CSKH, Sales, PT). |
| Node | Xác thực, phân quyền, lưu dữ liệu, gọi Flask để dự báo, lưu kết quả kèm lịch sử. |
| Flask | Nạp mô hình, kiểm tra 7 chỉ số đầu vào, trả khả năng rời bỏ (%), mức, lý do và lời khuyên. |

Thêm một số điểm:

- Trang công khai (`/`, `/du-bao`) chỉ gọi `/api/predict`. API này không đọc và không ghi cơ sở dữ liệu, và có giới hạn số lần gọi theo IP.
- Mục Dự báo trong app (`/app/du-bao`) dùng chung màn hình đó. Chỉ khi bấm "Lưu thành hội viên" thì mới ghi vào cơ sở dữ liệu.

## 2. Ý nghĩa của 0/1 và con số %

### Cột Churn trong dữ liệu

- **Churn = 1**: hội viên đã rời bỏ (không gia hạn, ngừng tập).
- **Churn = 0**: hội viên còn tập.

### Kết quả của mô hình

Mô hình trả về xác suất p để hội viên thuộc nhóm Churn = 1. Màn hình hiển thị:

- **Khả năng rời bỏ** = `round(p × 100)` %.
- **Quy tắc quyết định** khi huấn luyện và đánh giá: p ≥ 0,5 thì dự báo là rời bỏ. Trong `model_metrics_*.json` ghi là `"decision_rule": "p(rời bỏ) >= 0.5"`.
- **Ba mức** cho nhân viên dùng hằng ngày:

| Khả năng rời bỏ | Mức | Kết luận hiện trên màn hình |
| --- | --- | --- |
| từ 70% | Nguy cơ cao | Có thể sắp nghỉ tập |
| 50% đến dưới 70% | Cần lưu ý | Đang tập thưa dần |
| dưới 50% | Ổn định | Đang tập đều đặn |

**Vì sao chọn mốc 50% và 70%:**

- 50% trùng với quy tắc quyết định của mô hình.
- 70% tách ra nhóm cần gọi trước, để danh sách ưu tiên ngắn, làm xong trong ngày.

**Vì sao kết luận viết bằng lời** (góp ý buổi demo 1): người không học máy học đọc "81%" không biết là tốt hay xấu. Câu kết luận nói thẳng ra.

## 3. Dữ liệu và tiền xử lý

| | Việt Nam (`vn`) | Mỹ (`global`, bộ Kaggle) |
| --- | --- | --- |
| File | `gym_churn_vn_synthetic.csv` | `gym_churn_us.csv` |
| Nguồn | Dữ liệu mô phỏng phòng tập ở Việt Nam (`data_kind: synthetic`); cách thu thập: nhóm dữ liệu bổ sung, xem mục 7 | Bộ dữ liệu công khai trên Kaggle, của chuỗi phòng tập "Model Fitness" |
| Số dòng × cột | 4.000 × 14 (13 chỉ số + Churn) | 4.000 × 14 |
| Tỉ lệ rời bỏ | 27,85% | 26,53% |
| Gói tập (tháng) | 1, 3, 6, 12 | 1, 6, 12 |
| Đơn vị tiền | VND | USD |

### Nguồn bộ Kaggle

Bộ dữ liệu này được nhiều bài phân tích mô tả là dữ liệu hội viên của chuỗi phòng tập Model Fitness, khoảng 4.000 hội viên:

- https://dbolotov.github.io/projects/gym_churn_analysis.html
- https://ulfsky.github.io/gym_churn_prediction_model/gym_churn_prediction_model.html

Trước khi ghi vào quyển báo cáo, cần mở trang Kaggle gốc để ghi đúng tác giả và giấy phép. Hai thông tin này chưa được kiểm chứng.

### Tiền xử lý

Theo `train_model.py`:

1. Đọc CSV rồi bỏ dòng thiếu giá trị ở 7 cột đầu vào hoặc cột Churn (`dropna`). Cả hai file đều không có dòng thiếu và không có dòng trùng.
2. Chọn 7 cột (mục 4).
3. Chia 70% huấn luyện / 30% kiểm tra (`train_test_split`, `test_size=0.3`, `random_state=42`). Có `stratify` để tỉ lệ rời bỏ trong hai phần như nhau. Kết quả: 2.800 dòng huấn luyện, 1.200 dòng kiểm tra.
4. Chuẩn hóa (`StandardScaler`): đưa từng cột về trung bình 0, độ lệch chuẩn 1, vì các cột có thang rất khác nhau (tuổi khoảng 18–60, số buổi/tuần 0–7).
   - `StandardScaler` nằm trong cùng `Pipeline` với mô hình, nên chỉ học trung bình và độ lệch từ phần huấn luyện. Không bị rò rỉ dữ liệu kiểm tra.
5. `Group_visits` là 0/1 nên không cần mã hóa thêm. Không có cột chữ nào cần one-hot.
6. Cân bằng lớp: `class_weight='balanced'`. Chỉ khoảng 27% hội viên rời bỏ, nên mô hình không cân bằng sẽ nghiêng về đoán "ở lại".

**Khi chạy trong app:** Flask kiểm tra từng giá trị trước khi dự báo, và báo lỗi bằng câu dễ hiểu. Ví dụ: "'Tuổi' phải là số", "Tham gia lớp tập nhóm chỉ nhận 0 hoặc 1", hay "Gói 3 tháng không có ở thị trường Kaggle". Số nằm ngoài khoảng của dữ liệu huấn luyện thì có cảnh báo "Nên kiểm tra lại".

## 4. Vì sao dùng 7 cột thay vì 13

File gốc có 13 chỉ số. Sáu cột bị bỏ:

- `gender`, `Near_Location`, `Partner`, `Promo_friends`, `Phone`, `Avg_additional_charges_total`.

**Lý do 1: kết quả gần như không đổi** (cùng thuật toán Logistic Regression cân bằng, cùng cách chia dữ liệu):

| Bộ dữ liệu | AUC với 13 cột | AUC với 7 cột | Recall 13 cột | Recall 7 cột |
| --- | --- | --- | --- | --- |
| Kaggle | 0,974 | 0,972 | 0,906 | 0,896 |
| Việt Nam | 0,698 | 0,702 | 0,689 | 0,704 |

**Lý do 2: dùng được trong thực tế.**

- 7 cột còn lại đều có sẵn trong phần mềm quản lý phòng tập: gói tập, tháng còn lại, thời gian là hội viên, tuổi, số buổi tập, có tập lớp nhóm không.
- Nhân viên không phải hỏi thêm hội viên những thông tin khó lấy, như có đi cùng bạn không hay có công ty đối tác không.

Bảng đầy đủ nằm trong mục `comparison` của `model_metrics_*.json`.

## 5. Kết quả đánh giá mô hình (phần kiểm tra, 1.200 dòng)

| Chỉ số | Kaggle | Việt Nam |
| --- | --- | --- |
| Accuracy | 0,908 | 0,622 |
| Precision | 0,785 | 0,398 |
| **Recall** | **0,896** | **0,704** |
| F1 | 0,837 | 0,509 |
| AUC | 0,972 | 0,702 |
| Accuracy khi luôn đoán "ở lại" | 0,735 | 0,722 |
| Ma trận nhầm lẫn (TN / FP / FN / TP) | 804 / 78 / 33 / 285 | 511 / 355 / 99 / 235 |

### Vì sao ưu tiên Recall

Recall là tỉ lệ người thật sự rời bỏ mà mô hình bắt được.

- **Bỏ sót một người sắp nghỉ (FN):** phòng tập mất trọn một gói tập.
- **Báo nhầm một người vẫn ở lại (FP):** chỉ tốn một cuộc gọi hỏi thăm.

Hai kiểu sai có chi phí rất khác nhau, nên chọn mô hình cân bằng lớp để Recall cao, chấp nhận Precision thấp hơn.

So sánh trên bộ Kaggle với cùng 7 cột:

- Mô hình không cân bằng: Recall 0,814.
- Mô hình cân bằng: Recall 0,896.

### Vì sao bộ Việt Nam có Accuracy (0,62) thấp hơn cả cách đoán "ai cũng ở lại" (0,72)

- Đoán "ai cũng ở lại" thì Recall bằng 0: không tìm ra ai sắp nghỉ, vô dụng cho việc giữ chân.
- Mô hình bắt được 70% người sắp nghỉ, đổi lại báo nhầm nhiều hơn.
- AUC 0,70 cho thấy mô hình có phân biệt được, nhưng còn yếu.
- Bộ Việt Nam là dữ liệu mô phỏng, các quan hệ giữa chỉ số và việc rời bỏ không rõ như ở bộ Kaggle. Đây là hạn chế cần nêu thẳng (mục 8).

### Đọc hệ số

Hệ số lấy theo các cột đã chuẩn hóa, bộ Kaggle. Hai chỉ số ảnh hưởng mạnh nhất:

- **Số buổi tập mỗi tuần trong tháng này:** hệ số −3,92. Tập ít đi thì nguy cơ tăng mạnh.
- **Số tháng là hội viên:** hệ số −3,55. Hội viên mới dễ rời hơn.

Có một điểm dễ bị hỏi: số buổi tập trung bình kể từ khi đăng ký có hệ số +2,82. Khi đã biết số buổi tháng này, trung bình lâu dài càng cao nghĩa là tháng này giảm càng nhiều so với thói quen cũ. Đó là dấu hiệu sắp nghỉ.

Phần "Vì sao" trên màn hình được viết từ chính các đóng góp này (`explain` trong file `.pkl`).

## 6. Các bảng trong cơ sở dữ liệu và liên hệ với 7 cột

| Collection | Nội dung chính | Liên hệ với mô hình |
| --- | --- | --- |
| `customers` | Họ tên, số điện thoại, thị trường (`region`), trạng thái, **7 cột đầu vào**, `prediction`, `predictionHistory`, `outreach` và `outreachLog`, `assignedTo` | Lấy đúng 7 cột gửi sang Flask. Lưu lại kết quả (`probability_percent`, `risk_level`, lý do, `model_version`). |
| `users` | Tài khoản, mật khẩu đã băm (bcrypt), vai trò Admin / Staff | `assignedTo` của hội viên trỏ tới tài khoản Staff. |
| `offers`, `settings` | Dữ liệu cũ của chức năng mã ưu đãi và hạn mức, đã bỏ theo góp ý buổi demo 1 (B1-07). Giữ trong DB, ứng dụng không đọc nữa. | Không dùng cho mô hình. |

### Ánh xạ 7 cột

| Tên cột | Ý nghĩa trên màn hình |
| --- | --- |
| `Contract_period` | Thời hạn gói tập đã đăng ký (tháng) |
| `Group_visits` | Tham gia lớp tập nhóm (1 = có, 0 = không) |
| `Age` | Tuổi |
| `Month_to_end_contract` | Số tháng còn lại của gói tập |
| `Lifetime` | Số tháng kể từ lần đăng ký đầu tiên |
| `Avg_class_frequency_total` | Số buổi tập trung bình mỗi tuần từ khi đăng ký |
| `Avg_class_frequency_current_month` | Số buổi tập trung bình mỗi tuần trong tháng này |

## 7. Câu hỏi có thể gặp và cách trả lời

**Hỏi: Hệ thống này khác gì một file Excel tính điểm?**

Đáp:
- Mô hình học từ 4.000 hội viên để ra trọng số cho từng chỉ số, không phải công thức tự đặt.
- Hệ thống còn ghép kết quả vào quy trình làm việc: danh sách gọi trong ngày, ghi kết quả cuộc gọi, gợi ý giữ chân theo lý do, và phân công nhân viên phụ trách.

**Hỏi: Kết quả được cập nhật thế nào? Bấm lại có ra số khác không?**

Đáp:
- Cùng số liệu và cùng mô hình thì luôn ra cùng kết quả.
- Kết quả đổi khi số liệu hội viên đổi (sửa thông tin, nhập file mới). Lúc đó hệ thống chấm lại ngay khi lưu.
- Kết quả cũng đổi khi có phiên bản mô hình mới. Nhóm dữ liệu huấn luyện lại bằng `train_model.py`, thay file mô hình. Khi quản trị viên bật `AUTO_RESCORE=on`, Node phát hiện ngày huấn luyện mới và chấm lại toàn bộ hội viên đang hoạt động ở chế độ chạy nền.
- Vì vậy không còn nút "Cập nhật đánh giá" (góp ý buổi demo 1). Mục Cài đặt có hiện ngày huấn luyện của phiên bản đang dùng. Nút "Cập nhật danh sách hội viên" chỉ tải lại danh sách mới nhất.

**Hỏi: Kiểm chứng kết quả trong app có đúng với mô hình không?**

Đáp:
- Đã chạy trực tiếp `predict_proba` của `vn_model.pkl` bằng Python với hội viên: gói 1 tháng, không tập nhóm, 25 tuổi, còn 1 tháng, là hội viên 2 tháng, 2,0 buổi/tuần từ trước, 0,5 buổi/tuần tháng này.
- Python ra 81,18%. App ra 81%, Nguy cơ cao. Hai kết quả khớp.

**Hỏi: Nhân viên có thấy hết hội viên không?**

Đáp:
- Không. Mỗi hội viên có nhân viên phụ trách. Nhân viên chỉ xem, gọi và ghi kết quả cho hội viên được giao. Backend chặn cả khi gọi API trực tiếp (trả lỗi 403).
- Quản lý thấy tất cả, lọc được theo nhân viên và giao lại.

**Hỏi: Người chưa đăng nhập dùng trang dự báo có làm lộ dữ liệu không?**

Đáp: Không. Trang công khai chỉ gửi 7 chỉ số đi để dự báo:
- API đó không đọc và không ghi cơ sở dữ liệu.
- Có giới hạn số lần gọi theo IP.
- Kết quả chỉ nằm trên trình duyệt, tải lại trang là mất.

**Hỏi: Vì sao chọn Logistic Regression mà không dùng Random Forest?**

Đáp:
- AUC gần như bằng nhau. Random Forest dùng đủ 13 cột, Logistic Regression cân bằng chỉ dùng 7 cột: Kaggle 0,968 so với 0,972; Việt Nam 0,705 so với 0,702.
- Recall của Random Forest thấp hơn nhiều: Kaggle 0,80, Việt Nam 0,34.
- Logistic Regression giải thích được từng lý do bằng hệ số, nên nhân viên biết vì sao nên gọi.

**Hỏi: Dữ liệu Việt Nam lấy ở đâu?**

> **Nhóm dữ liệu phải điền phần này trước buổi bảo vệ** (góp ý buổi demo 3, B3-22).
> - Cô yêu cầu trình bày cách thu thập và không được trả lời "AI gen".
> - Trong repo không có script hay tài liệu nào ghi cách tạo file `gym_churn_vn_synthetic.csv`; file chỉ được đánh dấu `data_kind: synthetic`.
> - Cần ghi rõ: dựa trên nguồn nào (khảo sát, bảng giá phòng tập Việt Nam, phân bố của bộ Kaggle…), sinh theo quy tắc nào, và đã kiểm tra những gì.

Hạn chế: kết quả trên bộ Việt Nam còn yếu (AUC 0,70). Hướng phát triển là thu dữ liệu thật từ một phòng tập đối tác.

**Hỏi: Thị trường "Mỹ" nghĩa là gì?**

Đáp:
- Là bộ dữ liệu công khai trên Kaggle (file `gym_churn_us.csv`, chuỗi Model Fitness), dùng để kiểm chứng phương pháp trên dữ liệu thật. Tiền tính bằng USD.
- Trước đây gọi là "Quốc tế" (cô góp ý quá rộng, buổi demo 3), sau đó là "Kaggle", nay là "Mỹ" theo tên file và đơn vị tiền.
- Cần xác nhận trên trang Kaggle gốc rằng dữ liệu đúng là của phòng tập ở Mỹ trước khi bảo vệ (xem mục Nguồn bộ Kaggle).
- Ngôn ngữ giao diện và thị trường độc lập: dùng tiếng Việt vẫn xem được thị trường Mỹ.

### Câu trả lời cho B3-19

Cô hỏi ở buổi demo 3: "Vì sao ra kết quả này? Tăng tần suất tập thì % có giảm không?" Nhóm quyết định không làm thêm chức năng thử "nếu thay đổi", chỉ trả lời bằng số liệu thật.

**Vì sao ra kết quả này:**
- Mỗi kết quả đều kèm 3 lý do chính ở mục "Vì sao".
- Các lý do này tính từ hệ số của mô hình nhân với độ lệch của hội viên so với mức trung bình. Không phải câu viết sẵn.

**Tăng tần suất tập thì có giảm không:** có. Chạy trực tiếp `vn_model.pkl` với hội viên ví dụ ở mục 7, chỉ đổi số buổi tập tháng này:

| Số buổi / tuần tháng này | Khả năng rời bỏ | Mức |
| --- | --- | --- |
| 0,5 | 81,2% | Nguy cơ cao |
| 1,0 | 76,2% | Nguy cơ cao |
| 1,5 | 70,3% | Nguy cơ cao |
| 2,0 (bằng mức trung bình của chính hội viên này) | 63,7% | Cần lưu ý |
| 3,0 | 49,1% | Ổn định |

Thêm một số điểm:
- Nếu giữ 0,5 buổi/tuần nhưng hội viên chuyển sang gói 12 tháng (còn 12 tháng), khả năng rời bỏ còn 56,9%. Đây là cơ sở cho lời khuyên "mời gia hạn gói dài" trong Gợi ý giữ chân.
- Có test tự động khẳng định chiều này: `test_ai_05_risk_moves_with_behaviour` trong `flask_ai/tests`.
- Trên giao diện có thể minh họa ngay: mở Dự báo, nhập hội viên trên, rồi bấm "Dự báo hội viên khác" và đổi số buổi tháng này.

**Hướng phát triển nếu làm tiếp:** thêm khung "Nếu hội viên tập đều hơn" ngay dưới kết quả, tự tính lại với số buổi bằng mức trung bình của hội viên.

## 8. Hạn chế nên tự nêu trước

1. Dữ liệu Việt Nam là dữ liệu mô phỏng nên kết quả còn yếu (AUC 0,70). Cần dữ liệu thật để đánh giá đúng.
2. Mô hình chỉ nhìn 7 chỉ số tại một thời điểm. Chưa dùng lịch sử điểm danh theo ngày.
3. Mốc 50% và 70% đặt theo quy tắc chung, chưa tối ưu theo chi phí thực của từng phòng tập.
4. Huấn luyện lại vẫn làm tay (chạy script), chưa có lịch tự động.
