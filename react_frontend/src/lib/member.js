/**
 * DỮ LIỆU HỘI VIÊN: gói tập theo thị trường, kiểm tra form, đổi đơn vị, file CSV mẫu.
 * Tên trường gửi lên API giữ nguyên như backend; giao diện chỉ hiển thị nhãn dễ đọc.
 */
import { MONEY_SCALE } from './format';

export const PLANS = { vn: [1, 3, 6, 12], global: [1, 6, 12] };
export const MAX_FREQ = 7;

export const emptyValues = () => ({
  fullName: '', actualPhoneNumber: '', Age: '', Contract_period: '', Month_to_end_contract: '',
  Lifetime: '', Avg_class_frequency_total: '', Avg_class_frequency_current_month: '', Avg_additional_charges_total: '',
});

export const parseNum = (x) => {
  if (x === '' || x === null || x === undefined) return NaN;
  if (typeof x === 'number') return x;
  return Number(String(x).trim().replace(/\s/g, '').replace(',', '.'));
};

/** Tiền: bỏ dấu phân cách hàng nghìn ("500.000", "1,200") */
export const parseMoney = (x) => {
  if (x === '' || x === null || x === undefined) return NaN;
  if (typeof x === 'number') return x;
  const s = String(x).replace(/[\s.,₫$đ]/gi, '');
  return s === '' ? NaN : Number(s);
};

/** Hồ sơ từ API -> giá trị form (tiền VN: nghìn đồng -> đồng) */
export const toFormValues = (c, market) => ({
  fullName: c.fullName || '',
  actualPhoneNumber: c.actualPhoneNumber || '',
  Age: c.Age ?? '',
  Contract_period: c.Contract_period ?? '',
  Month_to_end_contract: c.Month_to_end_contract ?? '',
  Lifetime: c.Lifetime ?? '',
  Avg_class_frequency_total: c.Avg_class_frequency_total ?? '',
  Avg_class_frequency_current_month: c.Avg_class_frequency_current_month ?? '',
  Avg_additional_charges_total: c.Avg_additional_charges_total === undefined
    ? '' : Math.round(Number(c.Avg_additional_charges_total) * MONEY_SCALE[market]),
});

/** Giá trị form -> body API */
export const toPayload = (v, market) => ({
  fullName: String(v.fullName).trim(),
  actualPhoneNumber: String(v.actualPhoneNumber || '').trim(),
  region: market,
  Age: parseNum(v.Age),
  Contract_period: parseNum(v.Contract_period),
  Month_to_end_contract: parseNum(v.Month_to_end_contract),
  Lifetime: parseNum(v.Lifetime),
  Avg_class_frequency_total: parseNum(v.Avg_class_frequency_total),
  Avg_class_frequency_current_month: parseNum(v.Avg_class_frequency_current_month),
  Avg_additional_charges_total: parseMoney(v.Avg_additional_charges_total) / MONEY_SCALE[market],
});

/** Kiểm tra form, trả về { field: message } */
export const validate = (v, t) => {
  const e = {};
  if (!String(v.fullName).trim()) e.fullName = t('field.required');
  const num = (name, { integer = false, max, min = 0 } = {}) => {
    const raw = v[name];
    if (raw === '' || raw === null || raw === undefined) { e[name] = t('field.required'); return NaN; }
    const n = parseNum(raw);
    if (Number.isNaN(n)) { e[name] = t('field.notNumber'); return n; }
    if (n < min) { e[name] = t('field.negative'); return n; }
    if (integer && !Number.isInteger(n)) { e[name] = t('field.integer'); return n; }
    if (max !== undefined && n > max) e[name] = t('field.freqMax');
    return n;
  };
  const age = num('Age', { integer: true });
  if (!e.Age && (age < 14 || age > 90)) e.Age = t('field.ageRange');
  if (v.Contract_period === '' || v.Contract_period === null) e.Contract_period = t('field.required');
  const left = num('Month_to_end_contract', { integer: true });
  const plan = parseNum(v.Contract_period);
  if (!e.Month_to_end_contract && !Number.isNaN(plan) && left > plan) e.Month_to_end_contract = t('field.leftGtPlan', { n: plan });
  num('Lifetime', { integer: true });
  num('Avg_class_frequency_total', { max: MAX_FREQ });
  num('Avg_class_frequency_current_month', { max: MAX_FREQ });
  const money = parseMoney(v.Avg_additional_charges_total);
  if (v.Avg_additional_charges_total === '' || v.Avg_additional_charges_total === null) e.Avg_additional_charges_total = t('field.required');
  else if (Number.isNaN(money)) e.Avg_additional_charges_total = t('field.notNumber');
  return e;
};

/* ------------------------------- CSV ------------------------------- */
const BOM = String.fromCharCode(0xfeff);
const csvCell = (v) => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const downloadCsv = (filename, header, rows) => {
  const body = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([BOM + body], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

/** Tiêu đề cột file mẫu (backend nhận cả tiêu đề này lẫn tên trường gốc). Tiền VN tính bằng nghìn đồng. */
export const TEMPLATE = {
  vn: {
    header: ['Họ tên', 'Số điện thoại', 'Tuổi', 'Gói tập (tháng)', 'Số tháng còn lại', 'Số tháng là hội viên',
      'Buổi/tuần trung bình', 'Buổi/tuần tháng này', 'Chi tiêu thêm/tháng (nghìn đồng)'],
    rows: [
      ['Nguyễn Văn An', '0901234567', 24, 1, 1, 3, 2.1, 0.6, 350],
      ['Trần Thị Bích', '0912345678', 35, 12, 9, 20, 3.0, 3.2, 820],
    ],
  },
  global: {
    header: ['Full name', 'Phone', 'Age', 'Plan (months)', 'Months left', 'Member for (months)',
      'Average visits per week', 'Visits per week this month', 'Add-on spend per month (USD)'],
    rows: [
      ['John Carter', '+1 555 0100', 29, 1, 1, 2, 1.8, 0.7, 45],
      ['Emma Wilson', '+1 555 0101', 34, 12, 8, 26, 2.9, 3.1, 160],
    ],
  },
};

export const downloadTemplate = (market) => {
  const tpl = TEMPLATE[market];
  downloadCsv(`power-gym-template-${market}.csv`, tpl.header, tpl.rows);
};
