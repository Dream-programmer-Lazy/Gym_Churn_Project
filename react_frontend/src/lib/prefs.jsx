/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DICTIONARY } from './copy';

/**
 * TÙY CHỌN NGƯỜI DÙNG: ngôn ngữ (vi/en), giao diện (dark/light), thị trường đang xem (vn/global).
 * Lưu trong localStorage để mở lại vẫn giữ.
 * Thị trường và ngôn ngữ luôn đi cùng nhau ở MỌI màn hình: Việt Nam = tiếng Việt, Quốc tế = tiếng Anh.
 * Đổi một bên (setMarket hoặc setLang) thì bên kia đổi theo.
 */
const PrefsContext = createContext(null);
const THEME_KEY = 'pg.ui-theme';

const read = (key, allowed, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
};

const LANG_OF = { vn: 'vi', global: 'en' };
const MARKET_OF = { vi: 'vn', en: 'global' };

const lookup = (dict, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), dict);

export function PrefsProvider({ children }) {
  // Khóa mới 'pg.ui-theme' (đổi từ 'pg.theme' khi chuyển sang mặc định sáng): bản cũ tự ghi 'dark' cho mọi người,
  // nên không đọc lại khóa cũ. Ai chủ động chọn tối sau lần đổi này thì vẫn được giữ.
  const [theme, setTheme] = useState(() => read(THEME_KEY, ['dark', 'light'], 'light'));
  const [market, setMarket] = useState(() => read('pg.market', ['vn', 'global'], 'vn'));
  // Ngôn ngữ suy ra từ thị trường (máy còn lưu cặp lệch nhau từ bản cũ thì theo thị trường)
  const lang = LANG_OF[market];
  const setLang = useCallback((l) => { if (MARKET_OF[l]) setMarket(MARKET_OF[l]); }, []);

  useEffect(() => { localStorage.setItem('pg.lang', lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { localStorage.setItem(THEME_KEY, theme); localStorage.removeItem('pg.theme'); document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => { localStorage.setItem('pg.market', market); }, [market]);

  const t = useCallback((key, vars) => {
    // Số ít tiếng Anh: dùng khóa "<key>_one" khi n = 1 (nếu có)
    const one = vars && String(vars.n) === '1' ? lookup(DICTIONARY[lang], `${key}_one`) : undefined;
    let s = typeof one === 'string' ? one : lookup(DICTIONARY[lang], key);
    if (s === undefined) s = lookup(DICTIONARY.vi, key);
    if (typeof s !== 'string') return key;
    if (!vars) return s;
    return s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === null ? m : String(vars[k])));
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, theme, setTheme, market, setMarket, t }), [lang, setLang, theme, market, t]);
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export const usePrefs = () => useContext(PrefsContext);
export const useT = () => useContext(PrefsContext).t;
