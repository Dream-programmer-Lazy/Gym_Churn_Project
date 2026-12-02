/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, isTokenExpired, onSessionExpired, session } from './api';
import { useT } from './prefs';

const AuthContext = createContext(null);

/** Phiên hợp lệ lúc tải trang (đọc 1 lần) */
const initialUser = () => {
  const token = session.token();
  const user = session.user();
  if (!token || !user) return { user: null, expired: false };
  if (isTokenExpired(token)) {
    session.clear();
    return { user: null, expired: true };
  }
  return { user, expired: false };
};

export function AuthProvider({ children }) {
  const t = useT();
  const [state] = useState(initialUser);
  const [user, setUser] = useState(state.user);

  useEffect(() => {
    if (state.expired) toast.error(t('session.expired'), { id: 'session-expired' });
    onSessionExpired(() => {
      setUser(null);
      toast.error(t('session.expired'), { id: 'session-expired' });
    });
    return () => onSessionExpired(null);
  }, [state.expired, t]);

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    session.save(res.data.token, res.data.user);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const logout = useCallback(() => {
    session.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user, login, logout, isAdmin: user?.role === 'Admin',
  }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** Trang mặc định sau khi đăng nhập: Quản lý -> Tổng quan, Nhân viên -> Danh sách ưu tiên chăm sóc */
export const homeFor = (user) => (user?.role === 'Admin' ? '/app/overview' : '/app/outreach');
