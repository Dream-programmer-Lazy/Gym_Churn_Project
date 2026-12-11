# Hiểu dự án Power Gym.AI

Tài liệu này để **bạn hiểu dự án của mình**: mỗi phần làm gì, mỗi chức năng đi qua những file nào, vì sao làm như vậy, và chuẩn bị trả lời khi bảo vệ đồ án.

Cách đọc gợi ý:

1. Đọc mục 1 và 2 để có bức tranh chung.
2. Đọc kỹ mục 3, mở từng file trong bảng ra xem cùng lúc.
3. Đọc mục 4 (phần AI) rồi tự trả lời mục 7.

Tên file và tên hàm trong tài liệu là đường dẫn thật trong repo. Số dòng thay đổi theo thời gian nên tài liệu không ghi số dòng. Mở file rồi tìm theo tên (Ctrl+F) là thấy.

---

## 1. Dự án giải quyết vấn đề gì

Phòng tập mất tiền nhiều nhất khi hội viên **lặng lẽ bỏ tập rồi không gia hạn**. Thường nhân viên chỉ biết khi đã quá muộn.

Power Gym.AI làm 3 việc:

1. **Chấm điểm nguy cơ rời bỏ** cho từng hội viên (0–100%) dựa trên thói quen tập và hợp đồng.
2. **Xếp danh sách cần gọi**: ai nguy cơ cao gọi trước, kèm lý do cụ thể ("tháng này tập 0,6 buổi/tuần, trước đây 1,8 buổi").
3. **Hỗ trợ giữ chân**: ghi lại kết quả mỗi cuộc gọi, cấp mã ưu đãi gia hạn trong ngân sách cho phép.

Ngoài ra, **trang chủ cho dùng thử không cần đăng nhập**: ai cũng nhập được 7 thông tin của một hội viên (hoặc tải file CSV) để xem điểm nguy cơ, rồi xuất kết quả ra CSV. Trang này không lưu gì (mục 3.9).

Người dùng chính là **nội bộ phòng tập**, không phải hội viên:

| Vai trò | Là ai | Được làm gì |
| --- | --- | --- |
| **Admin** | Chủ phòng tập, quản lý | Mọi thứ, cộng thêm: Tổng quan, Nhập dữ liệu, Cài đặt, xóa hội viên, cập nhật đánh giá cả bộ dữ liệu, tạo ưu đãi theo đợt |
| **Staff** | CSKH, Sales, PT | Danh sách ưu tiên chăm sóc, hội viên, ghi kết quả gọi, tạo mã ưu đãi lẻ trong hạn mức tháng |

---

## 2. Kiến trúc: 4 phần và vai trò của từng phần

```
 Trình duyệt                     Máy chủ                            Dữ liệu
┌──────────────┐  HTTP + token  ┌────────────────┐   Mongoose    ┌──────────────────┐
│ React (Vite) │ ─────────────▶ │ Node (Express) │ ────────────▶ │ MongoDB Atlas    │
│ react_frontend│ ◀───────────── │ node_backend   │ ◀──────────── │ hội viên, tài    │
└──────────────┘     JSON       └───────┬────────┘               │ khoản, ưu đãi... │
                                        │ HTTP + khóa AI_API_KEY └──────────────────┘
                                        ▼
                                ┌────────────────┐
                                │ Flask (Python) │  vn_model.pkl
                                │ flask_ai       │  global_model.pkl
                                └────────────────┘
```

| Phần | Thư mục | Việc của nó | Việc KHÔNG làm |
| --- | --- | --- | --- |
| **Giao diện** | `react_frontend/` | Hiển thị, nhận thao tác, đổi ngôn ngữ / giao diện sáng tối | Không tự tính điểm, không nối thẳng database |
| **API** | `node_backend/` | Đăng nhập, phân quyền, đọc/ghi database, gọi Flask, tính tiền ưu đãi | Không chứa mô hình AI |
| **AI** | `flask_ai/` | Nhận 7 con số của một hội viên, trả xác suất rời bỏ và lý do | Không biết hội viên là ai, không lưu gì |
| **Database** | MongoDB Atlas | Lưu trữ lâu dài | — |

**Vì sao React không gọi thẳng Flask?** (kể cả trang chủ dùng thử cũng đi qua Node)
- **Bảo mật:** Flask yêu cầu khóa `AI_API_KEY`. Nếu khóa nằm ở React, ai mở trình duyệt cũng đọc được.
- **Phân quyền:** chỉ Node biết người gọi là Admin hay Staff.
- **Lưu kết quả:** điểm phải được ghi vào database cùng lúc với việc tính, mà việc này do Node làm.

**Vì sao tách Flask riêng mà không viết AI bằng Node?** Thư viện máy học (scikit-learn, pandas) có sẵn và chuẩn trong Python. Tách riêng thì sau này thay mô hình không phải đụng tới phần còn lại.

**Đang chạy ở đâu:**
- Cả 3 phần chạy trên Vercel, mỗi phần là một project riêng.
- Ở máy cá nhân thì chạy ở 3 cổng: 5173 (giao diện), 3001 (Node), 5000 (Flask).
- Xem `DEPLOY.md` và skill `run-app`.

---

## 3. Từng chức năng đi qua những đâu

### 3.0. Khuôn chung của mọi chức năng

Hầu hết chức năng đi theo cùng một đường. Hiểu một lần là đọc được tất cả.

1. **Trang** trong `react_frontend/src/pages/` gọi `api.get/post/...`.
2. `react_frontend/src/lib/api.js` gắn `Authorization: Bearer <token>` vào yêu cầu.
   - Nếu nhận lỗi 401, phiên đã hết hạn: tự đăng xuất.
   - Nếu nhận lỗi 403, người dùng không có quyền.
3. `node_backend/server.js` chuyển yêu cầu tới đúng file route, ví dụ `/api/customers` tới `routes/customer.js`.
4. `node_backend/middleware/auth.js`:
   - `verifyToken` kiểm tra token;
   - `requireAdmin` hoặc `requireStaff` kiểm tra vai trò.
5. **Route** xử lý: đọc/ghi MongoDB qua model trong `node_backend/models/`. Nếu cần chấm điểm thì gọi `node_backend/utils/ai.js` để chuyển sang Flask.
6. Trả JSON về, trang cập nhật giao diện.

Địa chỉ API do `react_frontend/src/config.js` quyết định:
- ở máy: `http://localhost:3001`;
- trên Vercel: lấy từ biến `VITE_API_BASE`.

### 3.1. Đăng nhập

| Bước | File | Chi tiết |
| --- | --- | --- |
| 1 | `src/pages/Login.jsx` | Form tên đăng nhập + mật khẩu |
| 2 | `src/lib/auth.jsx` (hàm `login`) | `POST /api/auth/login`, lưu token và thông tin người dùng vào `localStorage` (`pg.token`, `pg.user`) |
| 3 | `node_backend/routes/auth.js` (`/login`) | Tìm user, so mật khẩu bằng `bcrypt.compare` (mật khẩu chỉ lưu dạng băm, không ai đọc được), giới hạn số lần đăng nhập sai |
| 4 | `middleware/auth.js` (`signToken`) | Tạo token JWT chứa `id, role, fullName`, hạn 1 ngày |
| 5 | `src/App.jsx` | `RequireAuth` chặn trang `/app` khi chưa đăng nhập; `RequireAdmin` chặn Staff khỏi Tổng quan / Nhập dữ liệu / Cài đặt |

**Lưu ý:** việc chặn ở React chỉ để giao diện gọn gàng. **Chặn thật là ở Node** (`requireAdmin`). Kể cả khi ai đó sửa code React để thấy nút, Node vẫn trả lỗi 403.

Tài khoản chỉ do Admin tạo, ở **Cài đặt** (`POST /api/auth/register`). Không có trang tự đăng ký.

### 3.2. Cập nhật đánh giá một hội viên

| Bước | File | Chi tiết |
| --- | --- | --- |
| 1 | `src/pages/MemberDetail.jsx` | Bấm "Cập nhật đánh giá", gửi `POST /api/customers/:id/rescore` |
| 2 | `routes/customer.js` (`/:id/rescore`) | Lấy hội viên, chọn đúng 7 cột (`pickFeatures`) |
| 3 | `utils/ai.js` (`predictOne` rồi `callFlask`) | Gửi sang Flask `POST /predict` kèm header `X-AI-Key`; Flask chưa phản hồi thì tự thử lại 1 lần |
| 4 | `flask_ai/app.py` | `validate`, rồi `predict_probs` (mô hình), rồi `risk_label` (mức), `explain` (lý do), `build_advice` (gợi ý) |
| 5 | `utils/ai.js` (`toPredictionDoc`) | Chuẩn hóa kết quả để lưu |
| 6 | `routes/customer.js` | Ghi `prediction` và thêm 1 dòng vào `predictionHistory` trong MongoDB |
| 7 | `MemberDetail.jsx` | Hiện điểm %, nhãn mức, lý do, việc nên làm |

**Thử ngay:** bấm F12, mở tab **Network**, rồi bấm nút. Bạn sẽ thấy yêu cầu `rescore` và JSON trả về.

**Cập nhật cả bộ dữ liệu** (nút ở Danh sách ưu tiên chăm sóc, chỉ Admin):
- `src/pages/RecalcMarketButton.jsx` gọi `POST /api/customers/rescore`, gửi kèm `region`.
- Node gửi cả lô sang Flask `POST /predict-batch` một lần. Cách này nhanh hơn nhiều so với gọi từng người.

### 3.3. Danh sách ưu tiên chăm sóc (màn dùng nhiều nhất)

| Bước | File | Chi tiết |
| --- | --- | --- |
| 1 | `src/pages/Outreach.jsx` | `GET /api/customers/care?region=vn&levels=Cao,Trung bình` |
| 2 | `routes/customer.js` (`/care`) | Lọc hội viên đang hoạt động có mức Cao / Trung bình, sắp theo điểm, kèm lý do chính (`topFactor`), trạng thái chăm sóc, cờ "mới vào Nguy cơ cao" |
| 3 | `Outreach.jsx` | Lọc theo mức, trạng thái, tìm kiếm. Bộ lọc lưu trên URL (`src/lib/useUrlState.js`) để quay lại không mất chỗ |
| 4 | Đổi trạng thái gọi | `PATCH /api/customers/:id/outreach` ghi `outreach` (trạng thái hiện tại) và thêm 1 dòng vào `outreachLog` (nhật ký: ai, lúc nào, ghi chú) |

Các trạng thái chăm sóc: `none` (chưa liên hệ), `contacted`, `scheduled`, `renewed`, `no_response`. Danh sách nằm ở `OUTREACH_STATUSES` trong `node_backend/models/Customer.js`.

### 3.4. Ưu đãi giữ chân (mã giảm giá gia hạn)

Có 2 cách tạo mã:

| Cách | Ai | File | Quy tắc |
| --- | --- | --- | --- |
| **Theo đợt** | Admin | `src/pages/Offers.jsx`, `routes/offers.js` (`/proposals`, `/send`) | Hệ thống đề xuất hội viên Nguy cơ cao; Admin chọn, đặt % giảm và ngân sách; tổng tiền giảm không vượt ngân sách |
| **Từng người** | Admin và Staff | `src/pages/OfferDialog.jsx`, `routes/offers.js` (`/single`) | Chỉ cho hội viên Nguy cơ cao / Cần lưu ý. Staff bị giới hạn bởi **hạn mức tháng** do Admin đặt ở Cài đặt; Admin không bị giới hạn |

Các quy tắc chung nằm ở đầu `routes/offers.js`:
- Mức giảm chỉ được chọn 5, 10 hoặc 15%.
- Hạn dùng chỉ được chọn 7, 14 hoặc 30 ngày.
- Mỗi hội viên chỉ nhận 1 mã trong 30 ngày (`COOLDOWN_DAYS`).
- Tiền giảm = giá gói × % giảm. Giá gói nằm ở `PLAN_PRICES`.

Mỗi mã sinh kèm một tin nhắn soạn sẵn, để nhân viên chép gửi qua Zalo hoặc SMS. **App không tự gửi tin nhắn.**

Hạn mức tháng của Staff:
- được lưu ở `node_backend/models/Setting.js` (`staffMonthlyBudget`);
- được tính "đã dùng / còn lại" trong hàm `allowanceOf`.

### 3.5. Nhập dữ liệu từ file CSV (Admin)

| Bước | File | Chi tiết |
| --- | --- | --- |
| 1 | `src/pages/ImportData.jsx` | Chọn file, gửi `POST /api/customers/upload-csv`. Có nút tải file mẫu (`src/lib/member.js`) |
| 2 | `utils/ai.js` (`parseCsv`, `HEADER_ALIASES`) | Đọc CSV (dấu `,` hoặc `;`, số thập phân `2,5` hoặc `2.5`), chỉ bắt buộc 7 cột. Nhận nhiều kiểu tiêu đề: tên gốc (`Contract_period`…), tiêu đề tiếng Việt của file phòng tập ("Thời hạn gói tập đã đăng ký (tháng)"…), tiêu đề file mẫu và tiêu đề của nút Xuất CSV ở trang Hội viên. Cột lớp nhóm nhận `0/1` hoặc chữ "Có/Không" |
| 3 | `utils/ai.js` (`predictBatch`) | Chấm điểm cả file một lần qua Flask `/predict-batch` |
| 4 | `routes/customer.js` | Lưu hội viên kèm điểm vào MongoDB |

File tối đa 4 MB, vì Vercel chỉ nhận tối đa 4,5 MB mỗi yêu cầu.

### 3.6. Tổng quan (Admin)

- `src/pages/Overview.jsx` gọi `GET /api/customers/summary` và `/care`.
- `/summary` đếm số hội viên theo mức, tiến độ chăm sóc, số gia hạn sau chăm sóc trong 30 ngày, số mã và tiền ưu đãi đã cấp.

### 3.7. Song ngữ và giao diện sáng/tối

- **Mọi chữ** trên giao diện nằm trong `src/lib/copy.js`, có 2 nhánh `vi` và `en`. Trang gọi `t('khóa')` (hàm trong `src/lib/prefs.jsx`).
- Ngôn ngữ, giao diện sáng/tối và bộ dữ liệu đang chọn được lưu trong `localStorage` (`pg.lang`, `pg.ui-theme`, `pg.market`).
- **Thị trường và ngôn ngữ luôn đi cùng nhau** ở mọi màn hình: Việt Nam = tiếng Việt, Quốc tế = tiếng Anh. Đổi một bên thì bên kia đổi theo (`src/lib/prefs.jsx`).
- Trong database, mức nguy cơ lưu bằng chữ cố định `'Cao' | 'Trung bình' | 'Thấp'`. Giao diện đổi sang `high / watch / healthy` qua `levelOf()` trong `src/lib/risk.js`, rồi dịch theo ngôn ngữ đang chọn.
- Màu và khoảng cách lấy từ "token" trong `src/index.css`. Các thành phần dùng chung (nút, thẻ, bảng, hộp thoại) nằm ở `src/ui/index.jsx`.

### 3.8. "Thị trường" Việt Nam / Quốc tế là gì

Đây là **2 bộ dữ liệu, mỗi bộ có một mô hình riêng**:

| | Việt Nam (`vn`) | Quốc tế (`global`) |
| --- | --- | --- |
| Dữ liệu huấn luyện | `gym_churn_vn_synthetic.csv` (dữ liệu **tự tạo**) | `gym_churn_us.csv` (dữ liệu công khai) |
| Mô hình | `vn_model.pkl` | `global_model.pkl` |
| File CSV của trang chủ | Tiêu đề tiếng Việt, số thập phân dấu phẩy | Tên cột gốc, số thập phân dấu chấm |
| Đơn vị tiền (chỉ dùng cho ưu đãi) | VNĐ | USD |

Mỗi hội viên có trường `region`. Node dựa vào trường này để chọn mô hình khi gọi Flask.

### 3.9. Trang chủ dùng thử (không cần đăng nhập)

| Bước | File | Chi tiết |
| --- | --- | --- |
| 1 | `src/pages/Start.jsx` (trang `/`) | Chọn thị trường, rồi chọn **Nhập dữ liệu thủ công** hoặc **Nhập từ file CSV**. File có tiêu đề tiếng Việt tự chuyển sang thị trường Việt Nam |
| 2 | `src/pages/TryForm.jsx` (trang `/nhap-thu-cong`) | Nhập 1 hội viên theo 4 bước: thông tin cơ bản, hợp đồng, thói quen tập, kiểm tra. Bấm Đánh giá thì gọi `POST /api/predict` |
| 3 | `node_backend/server.js` | `/api/predict` là **API công khai duy nhất**: không cần token, không đọc/ghi MongoDB, giới hạn 60 lần / 10 phút cho mỗi IP (`middleware/publicLimit.js`) |
| 4 | `routes/predict.js` (`/csv`) | Chấm cả file CSV, tối đa 2 MB, 2.000 dòng. Trả kèm `Member_ID`, `Full_name` và cột `Churn` (nếu có) |
| 5 | `src/lib/trial.jsx` | Giữ kết quả trong bộ nhớ trang (mất khi tải lại), tách theo thị trường. Có cột `Churn` thì so "dự đoán rời bỏ" (điểm từ 50%) với thực tế và đếm tỉ lệ khớp. Xuất CSV đúng định dạng file của phòng tập |

---

## 4. Phần AI: giải thích bằng lời thường

### 4.1. Mô hình học cái gì

Mỗi hội viên trong dữ liệu có cột `Churn`: 1 là đã rời bỏ, 0 là ở lại. Mô hình học xem **những hội viên đã bỏ đi thường có đặc điểm gì**, rồi áp dụng cho hội viên hiện tại.

Mô hình dùng **7 thông tin** (`FEATURES` trong `flask_ai/train_model.py`), đúng thứ tự trong file CSV của phòng tập:

| # | Tên cột | Tiêu đề trong file Việt Nam | Nghĩa |
| --- | --- | --- | --- |
| 1 | `Contract_period` | Thời hạn gói tập đã đăng ký (tháng) | Gói mấy tháng (Việt Nam: 1, 3, 6, 12; Quốc tế: 1, 6, 12) |
| 2 | `Group_visits` | Tham gia lớp tập nhóm (1 = có, 0 = không) | Có tham gia lớp tập nhóm (yoga, zumba, đạp xe…) không |
| 3 | `Age` | Tuổi của hội viên | Tuổi |
| 4 | `Month_to_end_contract` | Số tháng còn lại của gói tập | Còn bao nhiêu tháng hết hợp đồng |
| 5 | `Lifetime` | Số tháng kể từ lần đăng ký đầu tiên | Đã là hội viên bao nhiêu tháng |
| 6 | `Avg_class_frequency_total` | Số buổi tập trung bình mỗi tuần kể từ khi đăng ký | Trung bình số buổi tập/tuần từ trước đến nay |
| 7 | `Avg_class_frequency_current_month` | Số buổi tập trung bình mỗi tuần trong tháng này | Số buổi tập/tuần trong tháng này |

Bộ dữ liệu gốc có 13 cột. Dự án chỉ chọn 7 cột, vì đây là những thông tin phòng tập nào cũng có sẵn và nhân viên hiểu được. Các cột như `Near_Location`, `Partner`, `Promo_friends` thì nhiều phòng tập không ghi lại. Bảng so sánh ở mục 4.4 cho thấy bỏ 6 cột đó gần như không làm giảm độ chính xác.

**Thay đổi 12/2026:** cột tiền chi thêm (`Avg_additional_charges_total`) được thay bằng `Group_visits`, để mô hình nhận đúng file CSV thật của phòng tập (file này có cột lớp nhóm nhưng không có cột chi tiêu). Kết quả sau khi huấn luyện lại không giảm, thậm chí nhỉnh hơn (xem bảng "trước và sau" ở mục 4.4). Hồ sơ cũ thiếu `Group_visits` sẽ bị báo "Thiếu" khi đánh giá lại; cách bổ sung xem `node_backend/scripts/them_group_visits.js`.

### 4.2. Logistic Regression hoạt động thế nào

1. **Chuẩn hóa** (`StandardScaler`): đưa 7 con số về cùng thang đo. Nếu không, "tuổi 30" và "0,6 buổi/tuần" không so sánh được với nhau.
2. Mỗi cột có một **hệ số** (trọng số) mà mô hình học được. Ví dụ, hệ số của "số buổi tháng này" là âm: tập càng nhiều thì nguy cơ càng thấp.
3. Cộng (giá trị × hệ số) của 7 cột lại, rồi đưa qua hàm sigmoid để ra **xác suất từ 0 đến 1**.
4. Nhân 100 và làm tròn thì ra **điểm nguy cơ %** hiển thị trên giao diện.

**Vì sao chọn Logistic Regression** mà không chọn mô hình phức tạp hơn như Random Forest:
- **Giải thích được:** mỗi lý do ("tập ít hơn trước") tính trực tiếp từ hệ số. Nhân viên cần biết *vì sao* để biết nói gì khi gọi, chứ không chỉ cần một con số.
- **Độ chính xác gần như ngang Random Forest** trên dữ liệu này (xem mục 4.4).
- **Nhẹ, nhanh:** chấm 500 hội viên trong vài giây, chạy được trên gói miễn phí của Vercel.

**"Cân bằng"** (`class_weight='balanced'`) nghĩa là gì: trong dữ liệu chỉ khoảng 27% hội viên rời bỏ. Nếu không cân bằng, mô hình "lười" và đoán gần như ai cũng ở lại. Cân bằng buộc mô hình chú ý hơn tới nhóm rời bỏ. Đổi lại, nó báo nhầm nhiều hơn. Phòng tập chấp nhận đánh đổi này: gọi nhầm một người không sao, bỏ sót một người sắp nghỉ mới là mất tiền.

**Hệ quả cần nói rõ khi bảo vệ: con số % là "điểm nguy cơ", chưa phải xác suất thật.** Cân bằng lớp làm điểm cao hơn thực tế. Trên dữ liệu Việt Nam, tỉ lệ rời bỏ thật là 27,8% nhưng điểm trung bình mô hình chấm là 47,1% (Quốc tế: 26,5% so với 32,2%). Vì vậy "79%" nên hiểu là "xếp hạng rủi ro cao, cần ưu tiên gọi", không phải "79 trên 100 người như vậy sẽ rời bỏ". Nếu cần xác suất thật, có thể hiệu chỉnh thêm bằng `CalibratedClassifierCV` của scikit-learn.

**Ví dụ tính tay** (mô hình Việt Nam, hệ số lấy từ `vn_model.pkl`): hội viên gói 1 tháng, còn 1 tháng, mới 2 tháng, 25 tuổi, không tập nhóm, trung bình 1,5 buổi/tuần nhưng tháng này 0 buổi.

```
z = −0,16 (hệ số tự do)
    + 1,28 (tháng này 0 buổi)  + 0,26 (sắp hết hạn)  + 0,24 (hội viên mới)
    + 0,15 (không tập nhóm)     + 0,03 (gói ngắn)      − 0,08 (tần suất trung bình) ≈ 1,72
xác suất = 1 / (1 + e^(−1,72)) ≈ 84,8%  ->  Nguy cơ cao
```

Hệ số mạnh nhất là số buổi tập tháng này (−0,81), sau đó là số tháng còn lại (−0,32), lớp nhóm (−0,19) và thời gian là hội viên (−0,15). Tuổi và thời hạn gói gần như không ảnh hưởng.

### 4.3. Lý do "vì sao" được tính thế nào

Hàm `explain` trong `flask_ai/app.py` tính, với mỗi cột:

```
đóng góp = hệ số × (giá trị của hội viên − trung bình) ÷ độ lệch chuẩn
```

- **Đóng góp > 0** đẩy nguy cơ lên. Ba cột đẩy lên mạnh nhất trở thành "Vì sao" (lý do).
- **Đóng góp < 0** kéo nguy cơ xuống. Các cột này trở thành "Điểm tốt".
- Hai cột tần suất tập (tổng và tháng này) gộp thành một yếu tố "xu hướng tập luyện", vì chúng gần như đi cùng nhau. So sánh hai cột cho biết hội viên **đang tập ít đi**, **tăng lên** hay **ổn định**.

### 4.4. Mô hình tốt đến đâu (số thật)

Mỗi bộ có 4.000 hội viên, chia 70% để học (2.800) và 30% để kiểm tra (1.200). Kết quả đo trên phần kiểm tra, lấy từ `model_metrics_vn.json` và `model_metrics_global.json`:

| Chỉ số | Việt Nam | Quốc tế | Nghĩa |
| --- | --- | --- | --- |
| Accuracy | 62,2% | 90,7% | Tỉ lệ đoán đúng nói chung |
| Recall | 70,4% | 89,6% | Trong số người thật sự rời bỏ, bắt được bao nhiêu % |
| Precision | 39,8% | 78,5% | Trong số người bị báo "sẽ rời bỏ", bao nhiêu % đúng |
| F1 | 0,51 | 0,84 | Cân bằng giữa Recall và Precision |
| AUC | 0,70 | 0,97 | Khả năng xếp người rủi ro cao lên trên (0,5 là đoán bừa, 1 là hoàn hảo) |
| Đoán "ai cũng ở lại" | 72,2% | 73,5% | Mốc so sánh: độ chính xác khi không dùng mô hình |

Ma trận nhầm lẫn trên 1.200 hội viên kiểm tra (dự đoán "rời bỏ" khi điểm từ 50%):

| | Việt Nam | Quốc tế |
| --- | --- | --- |
| Rời bỏ, bắt được (TP) | 235 | 285 |
| Rời bỏ, bỏ sót (FN) | 99 | 33 |
| Ở lại, báo nhầm (FP) | 355 | 78 |
| Ở lại, đúng (TN) | 511 | 804 |

So sánh các mô hình đã thử (AUC, cùng cách chia dữ liệu):

| Mô hình | Quốc tế 13 cột | Quốc tế 7 cột | Việt Nam 13 cột | Việt Nam 7 cột |
| --- | --- | --- | --- | --- |
| Logistic Regression | 0,975 | 0,972 | 0,702 | 0,705 |
| Logistic Regression cân bằng | 0,974 | **0,972 (được chọn)** | 0,698 | **0,702 (được chọn)** |
| Random Forest | 0,968 | — | 0,705 | — |

Trước và sau khi thay cột chi tiêu thêm bằng `Group_visits` (Logistic Regression cân bằng, 7 cột):

| Chỉ số | Việt Nam trước | Việt Nam sau | Quốc tế trước | Quốc tế sau |
| --- | --- | --- | --- | --- |
| Accuracy | 60,7% | 62,2% | 90,3% | 90,7% |
| Recall | 69,8% | 70,4% | 88,7% | 89,6% |
| AUC | 0,702 | 0,702 | 0,972 | 0,972 |

**Nhận xét thẳng thắn, nên chuẩn bị trước khi bảo vệ:**
- **Bộ Quốc tế** (dữ liệu thật) cho kết quả tốt: AUC 0,97.
- **Bộ Việt Nam** yếu hơn nhiều: AUC 0,70, và accuracy 62,2% còn **thấp hơn** mốc "ai cũng ở lại" 72,2%. Có hai lý do:
  - dữ liệu Việt Nam là dữ liệu **tự tạo** (synthetic), quan hệ giữa các cột không rõ như dữ liệu thật;
  - bản cân bằng chủ động hy sinh accuracy để bắt được nhiều người rời bỏ hơn. So với bản không cân bằng, recall tăng từ 18,9% lên 70,4%.
- Cách trả lời hợp lý: *"Với bài toán giữ chân, bỏ sót người sắp nghỉ đắt hơn gọi nhầm, nên em ưu tiên Recall. Mô hình Việt Nam cần dữ liệu thật của phòng tập để huấn luyện lại; hệ thống đã thiết kế để thay file mô hình mà không phải sửa phần còn lại."*

### 4.5. Ngưỡng 70% và 50%

| Điểm | Mức | Màu |
| --- | --- | --- |
| từ 70% | Nguy cơ cao | Đỏ đậm |
| 50% – dưới 70% | Cần lưu ý | Hổ phách |
| dưới 50% | Ổn định | Xanh lá |

- Ngưỡng nằm ở `THRESHOLDS` trong `train_model.py` và được lưu vào file mô hình.
- Đây là **lựa chọn nghiệp vụ**, không phải do mô hình tự tìm ra. 50% là ranh giới tự nhiên ("khả năng nghỉ cao hơn ở lại"). 70% tách ra nhóm nhỏ cần gọi ngay trong ngày, để danh sách đủ ngắn mà nhân viên làm kịp.
- Ngưỡng so trên **điểm đã làm tròn** (`display_score` trong `app.py`), để "70%" hiển thị luôn đi kèm nhãn Nguy cơ cao.

### 4.6. Cảnh báo dữ liệu

`validate` trong `app.py` kiểm tra giá trị nhập vào:
- giá trị sai thì báo lỗi, ví dụ tuổi âm;
- giá trị **ngoài vùng mô hình đã học** thì gắn cờ cảnh báo, ví dụ tuổi 90. Giao diện hiện cờ này thành "Cần kiểm tra lại dữ liệu".

---

## 5. Dữ liệu lưu trong MongoDB

| Collection | Model (file) | Chứa gì |
| --- | --- | --- |
| `users` | `models/User.js` | Tài khoản Admin/Staff: tên đăng nhập, mật khẩu đã băm, họ tên, vai trò |
| `customers` | `models/Customer.js` | Hội viên: họ tên, SĐT, 7 cột số liệu, `region`, `status`; `prediction` (điểm, mức, lý do), `predictionHistory`; `outreach` và `outreachLog` (chăm sóc) |
| `offers` | `models/Offer.js` | Mã ưu đãi: mã, hội viên, % giảm, số tiền, hạn dùng, người tạo, `kind` (`batch` / `single` / `manager`), tin nhắn soạn sẵn |
| `settings` | `models/Setting.js` | Theo từng thị trường: hạn mức ưu đãi tháng của nhân viên |

---

## 6. Bảo mật đã làm

| Biện pháp | Ở đâu | Chống lại gì |
| --- | --- | --- |
| Mật khẩu băm bằng bcrypt | `routes/auth.js` | Lộ database cũng không đọc được mật khẩu |
| Token JWT hạn 1 ngày | `middleware/auth.js` | Phải đăng nhập mới gọi được API (trừ `/api/predict` của trang chủ dùng thử) |
| API dùng thử chỉ chấm điểm, giới hạn 60 lần / 10 phút mỗi IP | `server.js`, `middleware/publicLimit.js` | Người ngoài ghi dữ liệu, gửi dồn dập làm quá tải Flask |
| Phân quyền ở máy chủ | `requireAdmin` / `requireStaff` | Staff sửa code giao diện cũng không vào được chức năng Admin |
| Giới hạn đăng nhập sai | `routes/auth.js` | Dò mật khẩu |
| Khóa `AI_API_KEY` giữa Node và Flask | `utils/ai.js`, `flask_ai/app.py` | Người ngoài gọi thẳng Flask |
| CORS chỉ cho phép địa chỉ giao diện | `server.js` (`CORS_ORIGIN`) | Trang web lạ gọi API |
| `helmet` (header bảo mật) | `server.js` | Nhúng trang, đoán kiểu nội dung |
| Bí mật để trong biến môi trường | `.env` ở máy, Environment Variables trên Vercel | Lộ khóa lên GitHub |

---

## 7. Câu hỏi hội đồng hay hỏi (tự trả lời trước, xem gợi ý sau)

1. **Hệ thống gồm những phần nào, vì sao tách 3 phần?** Xem mục 2.
2. **Mô hình dùng những thông tin nào, vì sao bỏ 6 cột? Vì sao thay cột chi tiêu thêm bằng lớp nhóm?** Xem mục 4.1 và bảng so sánh ở 4.4.
3. **Vì sao chọn Logistic Regression mà không phải Random Forest hay mạng nơ-ron?** Vì giải thích được lý do, độ chính xác ngang nhau, nhẹ (mục 4.2).
4. **Accuracy bộ Việt Nam chỉ 62,2%, thấp hơn đoán bừa, vậy mô hình có dùng được không?** Xem nhận xét ở 4.4, nhấn vào Recall và dữ liệu tự tạo.
5. **"Cân bằng lớp" là gì, có tác dụng gì?** Mục 4.2.
6. **Lý do "vì sao" trên giao diện được tính ra sao, có phải AI tự viết không?** Không phải. Lý do được tính từ hệ số theo công thức ở mục 4.3, rồi ghép vào câu mẫu có sẵn bằng 2 ngôn ngữ.
7. **Ngưỡng 70% từ đâu ra?** Lựa chọn nghiệp vụ (mục 4.5).
   - **Điểm 79% có nghĩa là 79% khả năng rời bỏ không?** Không hẳn: đó là điểm xếp hạng rủi ro, cao hơn xác suất thật do cân bằng lớp (mục 4.2).
   - **Người ngoài vào trang chủ có xem hay sửa được dữ liệu phòng tập không?** Không. Trang chủ chỉ gọi `/api/predict`: chấm điểm rồi trả về, không đọc/ghi MongoDB (mục 3.9 và 6).
8. **Làm sao đảm bảo nhân viên không xem được báo cáo của quản lý?** Phân quyền ở Node, không chỉ ẩn nút (mục 3.1 và 6).
9. **Dữ liệu hội viên mới vào thì điểm cập nhật thế nào?** Nhập CSV thì chấm ngay. Số liệu thay đổi thì bấm "Cập nhật đánh giá" từng người hoặc cả bộ (mục 3.2, 3.5).
10. **Làm sao biết app giúp giữ chân thật sự?** Tổng quan đếm "gia hạn sau chăm sóc" và số mã ưu đãi đã dùng. Hạn chế: con số này phụ thuộc vào việc nhân viên chọn đúng trạng thái "Đã gia hạn".
11. **Mô hình có bị lỗi thời không, khi nào cần huấn luyện lại?** Khi có dữ liệu thật của phòng tập, hoặc khi thói quen hội viên thay đổi. Chạy `python train_model.py` sẽ ra file `.pkl` mới. Thay file đó là xong, không phải sửa code.
12. **Nếu Flask chết thì sao?** Node báo lỗi rõ ràng ("Dịch vụ đánh giá tạm thời không phản hồi"). Xem danh sách, ghi kết quả gọi vẫn dùng bình thường, vì điểm cũ đã lưu trong database.
13. **Hệ thống có bảo mật không?** Mục 6.
14. **Kiểm thử thế nào?** Có bộ test tự động cho Node (46 test, gồm test tích hợp chạy thật với Flask), Flask (20 test) và phần tính tiền ở giao diện (thư mục `tests/` mỗi phần), cùng tài liệu Test Plan / Test Case trong `docs/testing/`.

---

## 8. Bài tập tự làm để hiểu sâu

Làm ở máy, **không push**. Làm xong thì hoàn tác bằng `git checkout -- <tên file>`.

1. **Lần theo một yêu cầu:** mở app ở máy, bấm F12, mở tab Network, bấm "Cập nhật đánh giá". Đọc JSON trả về và tìm từng trường trong `MemberDetail.jsx`.
2. **Đổi chữ:** sửa tên nút "Cập nhật đánh giá" trong `src/lib/copy.js`, đổi qua lại VI/EN để thấy song ngữ hoạt động.
3. **Thử phân quyền:** tạo tài khoản Staff, đăng nhập, gõ thẳng `/app/overview` lên thanh địa chỉ. Tìm trong `App.jsx` và `routes/customer.js` chỗ đã chặn.
4. **Đọc một bài test:** mở một file trong `node_backend/tests/` và đọc xem nó kiểm tra điều gì. Một bài test chính là mô tả "chức năng này đúng nghĩa là gì".
5. **Thử mô hình bằng tay:** trong thư mục `flask_ai`, chạy Python và gọi `predict_one` với một hội viên tự đặt số liệu. Tăng dần số buổi tập/tuần và xem điểm giảm thế nào.

   ```python
   from app import predict_one
   r = predict_one({'Contract_period': 3, 'Group_visits': 0, 'Age': 28, 'Month_to_end_contract': 1,
                    'Lifetime': 3, 'Avg_class_frequency_total': 2, 'Avg_class_frequency_current_month': 0.5}, 'vn', 'vi')
   print(r['probability_percent'], r['risk_level'], [x['text'] for x in r['reasons']])
   ```

6. **Nhờ Claude hỏi bài:** *"Đóng vai hội đồng bảo vệ, hỏi tôi 10 câu về dự án Power Gym.AI dựa trên docs/HIEU_DU_AN.md, chấm từng câu trả lời."*
