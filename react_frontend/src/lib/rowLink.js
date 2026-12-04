/**
 * Tên hội viên trong bảng là một <a> thật nằm trong dòng bấm được.
 * - Bấm thường: để dòng xử lý (mở hồ sơ kèm trang gốc cho nút quay lại).
 * - Ctrl / Cmd / Shift + bấm: để trình duyệt mở tab hoặc cửa sổ mới, và không cho dòng chuyển trang hiện tại.
 * (Bấm chuột giữa không phát sự kiện click nên trình duyệt tự mở tab mới.)
 */
export function onRowLinkClick(e) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) {
    e.stopPropagation();
    return;
  }
  e.preventDefault();
}
