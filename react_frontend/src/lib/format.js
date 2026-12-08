/** ĐỊNH DẠNG SỐ, TIỀN, NGÀY THEO NGÔN NGỮ */

const locale = (lang) => (lang === 'en' ? 'en-US' : 'vi-VN');
// Ngày tiếng Anh theo kiểu ngày/tháng/năm (en-GB) để không nhầm với 10/14/2026 kiểu Mỹ
const dateLocale = (lang) => (lang === 'en' ? 'en-GB' : 'vi-VN');

export const fmtNum = (n, lang, digits = 1) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return '–';
  return Number(n).toLocaleString(locale(lang), { maximumFractionDigits: digits });
};

export const fmtInt = (n, lang) => fmtNum(Math.round(Number(n) || 0), lang, 0);

export const fmtPct = (part, total, lang) => {
  if (!total) return '0%';
  return `${fmtNum((part / total) * 100, lang, 0)}%`;
};

/** currency: 'VND' | 'USD' (giá trị đã ở đơn vị thật: đồng / đô) */
export const fmtMoney = (value, currency, lang) => {
  const n = Math.round(Number(value) || 0);
  if (currency === 'USD') return `$${n.toLocaleString('en-US')}`;
  return `${n.toLocaleString(locale(lang))} ₫`;
};

export const currencyOf = (market) => (market === 'global' ? 'USD' : 'VND');

/** Chi tiêu thêm: mô hình VN lưu nghìn đồng, Quốc tế lưu USD */
export const MONEY_SCALE = { vn: 1000, global: 1 };
export const addOnMoney = (modelValue, market, lang) =>
  fmtMoney((Number(modelValue) || 0) * MONEY_SCALE[market], currencyOf(market), lang);

export const fmtDate = (d, lang) => {
  if (!d) return '–';
  return new Date(d).toLocaleDateString(dateLocale(lang), { day: '2-digit', month: '2-digit', year: 'numeric' });
};

export const fmtDateTime = (d, lang) => {
  if (!d) return '–';
  return new Date(d).toLocaleString(dateLocale(lang), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** "3 ngày trước" / "3 days ago" */
export const fmtRelative = (d, lang) => {
  if (!d) return '–';
  const diff = (new Date(d).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale(lang), { numeric: 'auto' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return fmtDate(d, lang);
};

export const initials = (name = '') =>
  name.trim().split(/\s+/).filter(Boolean).slice(-2).map((n) => n[0]).join('').toUpperCase() || '–';
