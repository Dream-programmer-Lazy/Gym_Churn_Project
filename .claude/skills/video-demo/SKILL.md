---
name: video-demo
description: Làm video demo KLTN Power Gym.AI có lồng tiếng tiếng Việt, phụ đề và nhạc nền, quay tự động từ app chạy ở local. Dùng khi người dùng muốn làm, sửa hoặc xuất lại video demo / video giới thiệu đồ án.
---

# Làm video demo Power Gym.AI

Video dùng để nộp kèm KLTN và chiếu khi bảo vệ. Người xem là hội đồng: cần thấy trong vài phút **bài toán là gì, app giải quyết thế nào, và các góp ý của cô đã được sửa**.

Thành phẩm: một file MP4 1920×1080, 30 fps, dài 4–7 phút, có giọng đọc tiếng Việt, phụ đề tiếng Việt in sẵn trên hình, nhạc nền nhỏ dưới giọng đọc.

## Thư mục

```
docs/video_demo/
  kich_ban.md          kịch bản (commit)
  canh.json            danh sách cảnh, sinh từ kịch bản (commit)
  tools/               script quay, TTS, ghép (commit)
  nhac/                nhạc nền do người dùng cung cấp (không commit)
  out/                 giọng đọc, đoạn quay, phụ đề, video cuối (không commit)
```

Thêm `docs/video_demo/out/` và `docs/video_demo/nhac/` vào `.gitignore` trước khi tạo file trong đó.

## Bước 1: Kịch bản (phải được duyệt)

Viết `docs/video_demo/kich_ban.md`, mỗi cảnh một bảng gồm: mã cảnh, màn hình (URL), thao tác trên màn hình, lời thoại, thời lượng ước tính. Lời thoại tiếng Việt, câu ngắn, đọc khoảng 140 từ mỗi phút, dùng đúng bảng thuật ngữ trong `CLAUDE.md`, không nói "model", "churn", "feature".

Khung gợi ý (điều chỉnh theo `docs/nhan_xet/TONG_HOP.md` nếu đã có):

1. Mở đầu (10 giây): tên đề tài, tên sinh viên, giảng viên hướng dẫn. Người dùng cung cấp các thông tin này, không tự điền.
2. Bài toán (20 giây): hội viên lặng lẽ bỏ tập, phòng tập biết quá muộn.
3. Chấm điểm không cần đăng nhập: `/` và `/du-bao`, dự báo một hội viên, dự báo từ file CSV (bước Kiểm tra file), xuất file Excel.
4. Đăng nhập Admin, Tổng quan: tình hình trong 10 giây.
5. Danh sách ưu tiên chăm sóc: lọc, sắp xếp, mở hồ sơ, xem lý do nguy cơ, quay lại giữ bộ lọc.
6. Hồ sơ hội viên: ghi kết quả gọi, Ưu đãi giữ chân.
7. Nhập dữ liệu, giao nhân viên phụ trách, mục Dự báo trong app.
8. Vai Staff: chỉ thấy phần được phép.
9. Đổi thị trường Quốc tế: giao diện chuyển tiếng Anh, tiền USD.
10. Các góp ý đã sửa qua 3 buổi demo (ảnh trước / sau từ `docs/nhan_xet/anh/`).
11. Kết: hướng phát triển, cảm ơn.

Dừng lại cho người dùng duyệt kịch bản. Sau khi duyệt, chuyển thành `canh.json` (mỗi cảnh: `id`, `url`, `actions`, `loi_thoai`).

## Bước 2: Chuẩn bị công cụ (hỏi trước khi cài)

| Việc | Công cụ | Cài |
| --- | --- | --- |
| Quay màn hình tự động | Playwright (Node) trong `docs/video_demo/tools/` | `npm i -D playwright` rồi `npx playwright install chromium` |
| Giọng đọc | `edge-tts`, giọng `vi-VN-HoaiMyNeural` (nữ) hoặc `vi-VN-NamMinhNeural` (nam) | `pip install edge-tts` |
| Ghép, phụ đề, nhạc | FFmpeg | `winget install Gyan.FFmpeg` |

Lưu ý khi hỏi người dùng:

- `edge-tts` gửi lời thoại lên dịch vụ đọc của Microsoft. Lời thoại chỉ là mô tả đồ án nên thường không sao, nhưng vẫn nói rõ. Nếu người dùng muốn tự đọc, nhận file ghi âm theo từng cảnh (`out/giong/<id>.mp3`) và bỏ bước TTS.
- Nhạc nền phải có giấy phép dùng tự do (YouTube Audio Library, Pixabay Music…). Người dùng tự tải và đặt vào `docs/video_demo/nhac/`. Không tự tải nhạc từ mạng. Ghi tên bài và nguồn ở cảnh kết.

## Bước 3: Dữ liệu và tài khoản để quay

- App chạy ở local bằng skill `run-app`. Trang công khai quay được ngay.
- Các màn trong `/app` cần tài khoản. Hỏi người dùng tài khoản Admin và Staff dùng để quay, đọc từ biến môi trường (`DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`…), không ghi mật khẩu vào script, kịch bản hay chat.
- MongoDB Atlas là dữ liệu **thật**. Cảnh nào có thao tác ghi (ghi kết quả gọi, tạo ưu đãi, nhập CSV, cập nhật đánh giá) thì hỏi trước: quay trên dữ liệu thật, dùng một database demo riêng, hay chỉ quay tới bước mở hộp thoại rồi đóng lại.
- Kiểm tra dữ liệu hiển thị không lộ thông tin cá nhân thật (tên, số điện thoại). Nếu có, đề xuất dùng bộ dữ liệu mẫu.

## Bước 4: Giọng đọc trước, hình sau

Thời lượng mỗi cảnh do giọng đọc quyết định:

1. Sinh `out/giong/<id>.mp3` cho từng cảnh, đo độ dài bằng `ffprobe`.
2. Script Playwright quay từng cảnh thành `out/canh/<id>.webm` (viewport 1920×1080, `recordVideo`), thao tác chậm như người thật (gõ có `delay`, di chuột trước khi bấm, chờ trang tải xong), giữ cảnh ít nhất bằng độ dài giọng đọc cộng 0,5 giây.
3. Giao diện sáng, tiếng Việt, ẩn thanh cuộn nếu được. Cảnh 9 đổi sang Quốc tế.
4. Ảnh trước / sau ở cảnh 10 dựng bằng FFmpeg từ ảnh tĩnh, chuyển cảnh mờ dần 0,3 giây.

## Bước 5: Phụ đề

- Sinh `out/phu_de.srt` từ lời thoại, mỗi dòng tối đa khoảng 42 ký tự, tối đa 2 dòng, khớp thời điểm giọng đọc (edge-tts có thể xuất mốc thời gian theo từ bằng `--write-subtitles`).
- In phụ đề lên hình bằng FFmpeg `subtitles` filter, phông Be Vietnam Pro (phông của app), chữ trắng viền đen mỏng, cách đáy 60 px. Không che nút đang được bấm; nếu che, đẩy phụ đề lên trên.
- Xuất thêm file `.srt` riêng để nộp kèm.

## Bước 6: Ghép

1. Nối các cảnh theo thứ tự, mỗi cảnh ghép với giọng đọc của nó.
2. Nhạc nền: lặp nếu ngắn, âm lượng khoảng 10–15% và tự hạ khi có giọng đọc (`sidechaincompress`), mờ vào 2 giây đầu, mờ ra 3 giây cuối.
3. Chuẩn hóa âm lượng tổng (`loudnorm`, khoảng -16 LUFS).
4. Xuất `out/PowerGym_demo_v<k>.mp4` (H.264, AAC). Mỗi lần xuất lại tăng `k`, không ghi đè bản cũ.

## Bước 7: Tự kiểm tra trước khi báo xong

- Xem lại toàn bộ video: tiếng và hình khớp, không có màn hình trắng, lỗi, spinner kéo dài, cửa sổ hệ thống, dữ liệu nhạy cảm.
- Phụ đề đúng chính tả, đúng dấu tiếng Việt, khớp lời đọc.
- Nhạc không lấn giọng đọc.
- Báo cáo: đường dẫn file, thời lượng, danh sách cảnh kèm mốc thời gian, những chỗ chưa ưng ý và đề xuất sửa. Chờ người dùng duyệt rồi mới xuất bản tiếp theo.
