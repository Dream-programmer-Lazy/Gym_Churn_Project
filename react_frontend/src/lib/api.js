import axios from 'axios';
import { API_URL } from '../config';

/**
 * AXIOS DÙNG CHUNG
 * - Gắn token từ localStorage vào mọi request.
 * - 401 khi đang có phiên -> phiên hết hạn: xóa phiên và báo cho AuthProvider (onSessionExpired).
 * - 403 = không có quyền (không đăng xuất).
 */
// 120s: đủ cho lần đầu sau khi máy chủ Render (gói miễn phí) ngủ dậy, gồm cả Node gọi lại Flask một lần
export const api = axios.create({ baseURL: API_URL, timeout: 120000 });

const TOKEN_KEY = 'pg.token';
const USER_KEY = 'pg.user';

export const session = {
  token: () => localStorage.getItem(TOKEN_KEY),
  user: () => {
    try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; }
  },
  save: (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    // khóa của bản cũ
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

/** Đọc hạn dùng (exp) trong JWT. Token hỏng coi như hết hạn. */
export const isTokenExpired = (token) => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return !payload.exp || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

let expiredHandler = null;
export const onSessionExpired = (fn) => { expiredHandler = fn; };

api.interceptors.request.use((config) => {
  const token = session.token();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLogin = err.config?.url?.includes('/auth/login');
    if (err.response?.status === 401 && !isLogin) {
      err.sessionExpired = true;
      if (session.token()) {
        session.clear();
        expiredHandler?.();
      }
    }
    return Promise.reject(err);
  },
);

/** Câu lỗi để hiện cho người dùng */
export const errorText = (err, t) => {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.response?.status === 403) return t('common.noPermission');
  if (err?.response) return t('common.loadError');
  return t('common.networkError');
};
