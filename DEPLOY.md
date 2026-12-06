# Hướng dẫn đưa Power Gym.AI lên Vercel

Mục tiêu: một đường dẫn dùng lâu dài, không cần bật máy. Cả 3 phần chạy trên Vercel (gói Hobby), database vẫn là MongoDB Atlas hiện tại.

Tạo **3 project Vercel** từ cùng một repo, mỗi project dùng một thư mục:

| Project (tên gợi ý) | Root Directory | Framework Preset | Vai trò |
| --- | --- | --- | --- |
| `powergym-ai` | `flask_ai` | Flask | Tính điểm nguy cơ |
| `powergym-api` | `node_backend` | Express | API, đăng nhập, đọc/ghi MongoDB |
| `powergym` | `react_frontend` | Vite | Giao diện. **Đây là link đưa cho người dùng** |

Làm **đúng thứ tự** Flask → Node → Giao diện, vì phần sau cần địa chỉ của phần trước. Cuối cùng quay lại Node để khóa CORS.

Code cần deploy nằm ở nhánh **`feature/b2b-redesign`**. Mỗi project phải đặt nhánh này làm bản chính (bước 1.4), hoặc gộp nhánh vào `main` trước.

---

## 0. Chuẩn bị

### 0.1. Hai chuỗi bí mật

Tạo trên máy bạn và lưu tạm ở chỗ an toàn (ví dụ trình quản lý mật khẩu). **Không** dán vào GitHub hay chat.

Chạy lệnh này hai lần, mỗi lần ra một chuỗi:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

- Chuỗi thứ nhất là **`AI_API_KEY`**, khóa dùng chung giữa Node và Flask.
- Chuỗi thứ hai là **`JWT_SECRET`**.
  - Có thể dùng lại giá trị đang có trong `node_backend/.env` ở máy.
  - Đặt chuỗi mới cũng được, chỉ là mọi người phải đăng nhập lại một lần.

### 0.2. MongoDB Atlas cho phép Vercel kết nối

Vercel không có địa chỉ IP cố định, nên Atlas phải cho phép mọi địa chỉ. Dữ liệu vẫn được bảo vệ bằng tên đăng nhập và mật khẩu trong chuỗi kết nối.

1. Mở Atlas, vào **Security → Network Access**.
2. Kiểm tra đã có dòng `0.0.0.0/0` ở trạng thái **Active** chưa. Ảnh chụp ngày 05/12 cho thấy đã có ("Cho phep tat ca IP").
3. Nếu chưa có, bấm **Add IP Address → Allow Access from Anywhere → Confirm**, rồi chờ trạng thái chuyển sang Active.

---

## 1. Flask AI (`powergym-ai`)

### 1.1. Tạo project

1. Trên Vercel, bấm **Add New… → Project** rồi chọn repo `Gym_Churn_Project`.
2. Mục **Root Directory**: bấm **Edit**, chọn `flask_ai`.
3. **Framework Preset**: chọn **Flask**. Vercel thường tự nhận ra vì `requirements.txt` có `flask`.
4. **Build and Output Settings**: để mặc định, không điền gì.

Những thứ Vercel tự làm:

- Lấy phiên bản Python từ `flask_ai/.python-version` (3.14).
- Cài thư viện từ `requirements.txt`.
- Chạy biến `app` trong `app.py`.
- Đọc `flask_ai/vercel.json`:
  - cho phép chạy tối đa 300 giây;
  - bỏ 2 file CSV dữ liệu train khỏi gói chạy cho nhẹ.

### 1.2. Biến môi trường

| Tên biến | Giải thích |
| --- | --- |
| `AI_API_KEY` | Chuỗi bí mật thứ nhất ở bước 0.1. Flask từ chối mọi yêu cầu không mang đúng khóa, trừ `/health`. |

### 1.3. Deploy

Bấm **Deploy**. Lần build đầu mất vài phút vì phải cài scikit-learn, scipy, pandas và numpy (khoảng 250 MB, dưới giới hạn 500 MB).

### 1.4. Đặt nhánh chính (làm cho cả 3 project)

Vercel lấy nhánh mặc định của repo (thường là `main`) làm bản chính (Production). Nhánh khác chỉ thành bản xem trước (Preview), có địa chỉ khác và bị khóa đăng nhập Vercel.

1. Vào **Settings → Environments → Production**. Ở giao diện cũ hơn, mục này là **Settings → Git → Production Branch**.
2. Đặt nhánh `feature/b2b-redesign`.
3. Vào **Deployments**, chọn bản mới nhất của nhánh này, bấm **⋯ → Redeploy**.

### 1.5. Kiểm tra

- Mở `https://powergym-ai.vercel.app/health`. Thay bằng địa chỉ thật ở mục **Domains** của project. Kết quả đúng là:
  - `"status": "ok"`;
  - cả `vn` lẫn `global` đều có `"loaded": true`.
- Mở `https://powergym-ai.vercel.app/metrics`. Kết quả đúng là lỗi **401** "Thiếu hoặc sai khóa…", nghĩa là người ngoài không gọi được.
- Nếu `status` là `degraded`:
  - vào tab **Logs** của project, tìm dòng `❌ Không nạp được …`;
  - gửi dòng đó cho tôi xem.

Ghi lại địa chỉ Flask, ví dụ `https://powergym-ai.vercel.app`.

---

## 2. Node API (`powergym-api`)

### 2.1. Tạo project

1. Bấm **Add New… → Project**, chọn lại cùng repo `Gym_Churn_Project`.
2. **Root Directory**: chọn `node_backend`.
3. **Framework Preset**: chọn **Express**. Vercel tự nhận ra file `server.js`, file này xuất ra `app`.
4. **Build and Output Settings**: để mặc định.

### 2.2. Biến môi trường

| Tên biến | Giải thích |
| --- | --- |
| `MONGODB_URI` | Chuỗi kết nối Atlas, giống `MONGODB_URI` trong `node_backend/.env` ở máy. |
| `JWT_SECRET` | Chuỗi bí mật thứ hai ở bước 0.1, ít nhất 16 ký tự. |
| `FLASK_URL` | Địa chỉ Flask ở bước 1.5, ví dụ `https://powergym-ai.vercel.app`. Không có `/` ở cuối. |
| `AI_API_KEY` | **Giống hệt** `AI_API_KEY` của project Flask. |
| `CORS_ORIGIN` | **Để trống ở bước này.** Điền ở bước 4. |

Không khai báo `PORT`, vì trên Vercel không dùng.

### 2.3. Deploy và đặt nhánh chính

Bấm **Deploy**, rồi làm lại bước 1.4 cho project này.

### 2.4. Kiểm tra

Mở `https://powergym-api.vercel.app/api/health`. Kết quả đúng là `{"status":"ok","mongo":"connected"}`.

Nếu sai, xem bảng sau:

| Kết quả / log | Cách xử lý |
| --- | --- |
| `"mongo":"disconnected"` (mã 503), log có `Lỗi kết nối MongoDB Atlas` | Kiểm tra bước 0.2 và biến `MONGODB_URI`. |
| Log có `Thiếu JWT_SECRET` | Kiểm tra `JWT_SECRET`, phải từ 16 ký tự trở lên, rồi Redeploy. |
| Log có `Flask từ chối khóa AI_API_KEY` | `AI_API_KEY` ở hai project chưa giống nhau. |
| Mọi trang báo "Chưa kết nối được cơ sở dữ liệu…", log có `Thiếu MONGODB_URI` | Chưa khai báo `MONGODB_URI` ở project Node. Thêm biến rồi Redeploy; chờ bao lâu cũng không tự hết. |

Mỗi lần sửa biến môi trường, phải **Redeploy** thì giá trị mới mới có tác dụng.

Ghi lại địa chỉ Node, ví dụ `https://powergym-api.vercel.app`.

---

## 3. Giao diện (`powergym`)

### 3.1. Tạo project

1. Bấm **Add New… → Project**, chọn lại cùng repo.
2. Điền các mục sau:

| Mục | Giá trị |
| --- | --- |
| Root Directory | `react_frontend` |
| Framework Preset | **Vite** |
| Build Command | `npm run build` (mặc định) |
| Output Directory | `dist` (mặc định) |

### 3.2. Biến môi trường

| Tên biến | Giải thích |
| --- | --- |
| `VITE_API_BASE` | Địa chỉ Node ở bước 2.4, ví dụ `https://powergym-api.vercel.app`. Không có `/` ở cuối, không có `/api`. |

Lưu ý:

- Biến này được ghép vào lúc build, nên mỗi lần đổi phải **Redeploy**.
- Biến này không phải bí mật. **Không** đặt bất kỳ bí mật nào vào biến bắt đầu bằng `VITE_`, vì chúng bị ghép thẳng vào mã chạy trên trình duyệt.

### 3.3. Deploy và đặt nhánh chính

1. Bấm **Deploy**, rồi làm lại bước 1.4.
2. Ghi lại địa chỉ chính thức ở mục **Domains**, ví dụ `https://powergym.vercel.app`. Đây là link đưa cho người dùng. Không dùng địa chỉ dài có mã ngẫu nhiên của từng lần deploy.

---

## 4. Khóa CORS ở Node

1. Vào project `powergym-api`, chọn **Settings → Environment Variables**.
2. Đặt `CORS_ORIGIN` bằng địa chỉ ở bước 3.3, ví dụ `https://powergym.vercel.app`.
   - Không có `/` ở cuối.
   - Nếu có nhiều tên miền (ví dụ thêm tên miền riêng), cách nhau bằng dấu phẩy.
3. **Redeploy** project Node.

---

## 5. Kiểm tra toàn bộ

1. Mở địa chỉ giao diện. Trang giới thiệu phải hiện ra.
2. Bấm **Đăng nhập** bằng tài khoản quản lý. Vào được trang trong là chuỗi Giao diện → Node → Atlas đã thông.
3. Mở **Tổng quan**. Số hội viên phải giống lúc chạy ở máy, vì dùng cùng database.
4. Mở một hội viên, bấm **Cập nhật đánh giá**. Thao tác này ghi điểm mới vào database thật, đúng như khi dùng bình thường.
   - Nếu chạy được thì cả chuỗi Node → Flask đã thông.
   - Nếu báo "Dịch vụ đánh giá chưa được cấu hình đúng", `AI_API_KEY` ở hai project chưa khớp.
   - Nếu báo "Dịch vụ đánh giá tạm thời không phản hồi", kiểm tra `FLASK_URL`.
5. Ở trang đầu danh sách, đang ở `/app/...`, nhấn F5. Trang phải tải lại bình thường, không ra 404.
6. Đăng xuất, đăng nhập bằng tài khoản nhân viên. Thanh bên chỉ có các mục chăm sóc.
7. Mở cửa sổ ẩn danh, vào thẳng `https://<giao-diện>/app/overview`. Trang phải chuyển về Đăng nhập.

Nếu trình duyệt báo lỗi CORS (DevTools, tab Console):

- Kiểm tra `CORS_ORIGIN` ở Node phải đúng **từng ký tự** với địa chỉ trên thanh địa chỉ.
- Kiểm tra bạn đang mở địa chỉ chính thức, không phải địa chỉ Preview.

---

## 6. Lưu ý về gói Hobby

- **Lần mở đầu sau thời gian dài không dùng** sẽ chậm vài giây. Flask chậm nhất vì phải nạp pandas và scikit-learn. Sau đó các lần gọi nhanh như bình thường.
- **Mỗi lần gọi tối đa 300 giây.** "Cập nhật đánh giá" cho khoảng 500 hội viên chỉ mất vài giây, xem kết quả đo trong báo cáo.
- **Mỗi lần gửi lên tối đa 4,5 MB.** App giới hạn file CSV nhập dữ liệu ở 4 MB, tức khoảng 5.000 dòng, để báo lỗi rõ ràng trước khi chạm giới hạn của Vercel.
- **Hạn mức miễn phí mỗi tháng:** 1 triệu lượt gọi hàm, 4 giờ CPU. Dùng nội bộ một phòng tập thì dư rất nhiều.
- **Gói Hobby dành cho mục đích cá nhân, phi thương mại.** Dùng cho đồ án hay demo thì ổn. Nếu phòng tập dùng thật để kinh doanh, nên chuyển project sang gói Pro.
- **Mỗi lần push code** lên nhánh đã chọn, cả 3 project tự deploy lại.

---

## 7. Những gì KHÔNG làm

- Không đưa file `.env` lên GitHub; `.gitignore` đã chặn sẵn, cả thư mục `.vercel/` của Vercel CLI.
- Không dán giá trị thật của `MONGODB_URI`, `JWT_SECRET`, `AI_API_KEY` vào code, README hay chat. Chỉ điền trong **Settings → Environment Variables** của từng project.
