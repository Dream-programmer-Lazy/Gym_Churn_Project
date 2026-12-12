import { useMemo } from 'react';
import { useApi } from './useApi';

/**
 * NHÂN VIÊN PHỤ TRÁCH (góp ý buổi demo 1, B1-06).
 * Mỗi hội viên có assignedTo = id tài khoản Staff, hoặc null = chưa giao.
 * Staff: backend chỉ trả hội viên được giao cho mình, nên màn hình không cần lọc thêm.
 * Admin: tải danh sách tài khoản nhân viên để hiện tên, lọc và giao.
 */
export const STAFF_ALL = 'all';
export const STAFF_NONE = 'none';

export function useStaff(enabled) {
  const users = useApi(enabled ? '/auth/users' : null);
  return useMemo(() => {
    const list = (users.data || []).filter((u) => u.role === 'Staff');
    const names = new Map(list.map((u) => [String(u._id), u.fullName]));
    return { list, nameOf: (id) => (id ? names.get(String(id)) : undefined), loaded: !!users.data };
  }, [users.data]);
}

/** Lọc theo nhân viên: 'all' = tất cả, 'none' = chưa giao, còn lại là id nhân viên */
export const matchStaff = (filter, assignedTo) => {
  if (!filter || filter === STAFF_ALL) return true;
  if (filter === STAFF_NONE) return !assignedTo;
  return String(assignedTo || '') === filter;
};
