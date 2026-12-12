"""Ghép video demo theo danh sách đoạn SEGMENTS, thêm nhạc nền nhỏ tự hạ khi có giọng nói.
Chạy: python -X utf8 docs/video_demo/tools/ghep.py <số phiên bản>
Mọi thay đổi đoạn cắt / chỗ ghép phải được người dùng duyệt trước."""
import subprocess, sys, os
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
VID = r"C:\Users\datmc\Videos"
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "out")
MUSIC = os.path.join(HERE, "..", "nhac", "ivan_luzan-presentation-background-625430.mp3")

# Thứ tự các đoạn: (file, bắt đầu, kết thúc) tính theo giây trong file gốc.
# v3 (đã duyệt 13/12): chèn Dự báo của quản lý vào 1:23.5 và Dự báo của nhân viên vào 1:43.0 của video 2;
# chỉ bỏ 8 giây im lặng đầu "du bao nhan vien" và 4 giây im lặng cuối "du bao quan li".
SEGMENTS = [
    ("dự báo .mp4", 0, 215.33),
    ("quan li-nhan vien.mp4", 0, 83.5),
    ("du bao quan li.mp4", 0, 17.5),
    ("quan li-nhan vien.mp4", 83.5, 103.0),
    ("du bao nhan vien.mp4", 8.0, 19.43),
    ("quan li-nhan vien.mp4", 103.0, 114.43),
]

args, fc, labels, total = [FF, "-y", "-hide_banner", "-v", "error"], [], [], 0.0
files = list(dict.fromkeys(f for f, _, _ in SEGMENTS))
for f in files:
    args += ["-i", os.path.join(VID, f)]
for j, (f, a, b) in enumerate(SEGMENTS):
    i = files.index(f); d = b - a; total += d
    fc.append(f"[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,scale=1920:970,setsar=1,fps=30[v{j}];")
    fc.append(f"[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.08,afade=t=out:st={max(d - 0.08, 0)}:d=0.08[a{j}];")
    labels.append(f"[v{j}][a{j}]")
args += ["-stream_loop", "-1", "-i", MUSIC]
mi = len(files)
fc.append("".join(labels) + f"concat=n={len(labels)}:v=1:a=1[vc][voice0];")
fc.append(f"[vc]fade=t=in:d=0.6,fade=t=out:st={total - 1.2}:d=1.2[v];")
fc.append("[voice0]highpass=f=80,loudnorm=I=-16:TP=-1.5:LRA=11,asplit=2[voice][key];")  # chỉ cân âm lượng giọng nói
fc.append(f"[{mi}:a]atrim=0:{total},asetpts=PTS-STARTPTS,volume=0.08,afade=t=in:d=2,afade=t=out:st={total - 3}:d=3[mus];")
fc.append("[mus][key]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[duck];")
fc.append("[voice][duck]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a]")
k = sys.argv[1] if len(sys.argv) > 1 else "1"
dst = os.path.join(OUT, f"PowerGym_demo_v{k}.mp4")
args += ["-filter_complex", "".join(fc), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
         "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", dst]
print(f"Tong thoi luong: {int(total // 60)}:{total % 60:04.1f}")
subprocess.run(args, check=True)
print(dst)
