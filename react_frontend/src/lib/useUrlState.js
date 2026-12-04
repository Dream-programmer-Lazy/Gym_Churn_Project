import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Bộ lọc / trang / sắp xếp lưu trong URL (?level=high&page=2) để:
 * - quay lại từ hồ sơ hội viên vẫn giữ nguyên chỗ đang làm,
 * - có thể gửi đường dẫn cho đồng nghiệp.
 * Giá trị bằng mặc định thì không ghi vào URL cho gọn.
 */
export function useUrlState(defaults) {
  const [params, setParams] = useSearchParams();

  const get = (key) => params.get(key) ?? defaults[key];

  const set = useCallback((patch) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => {
        if (v === null || v === undefined || v === '' || String(v) === String(defaults[k])) next.delete(k);
        else next.set(k, String(v));
      });
      return next;
    }, { replace: true });
    // defaults là hằng số do trang truyền vào
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setParams]);

  return [get, set];
}
