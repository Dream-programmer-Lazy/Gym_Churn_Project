/**
 * DIỄN GIẢI KẾT QUẢ ĐÁNH GIÁ THÀNH NGÔN NGỮ VẬN HÀNH
 * Backend lưu khóa ổn định ('Cao' | 'Trung bình' | 'Thấp') và các yếu tố có cấu trúc (field, state, value, mean).
 * Giao diện chỉ hiển thị: Nguy cơ cao / Cần lưu ý / Ổn định, điểm 0–100 và câu lý do có số liệu cụ thể.
 */
import { addOnMoney, fmtNum } from './format';

export const LEVEL_KEY = { 'Cao': 'high', 'Trung bình': 'watch', 'Thấp': 'healthy' };
export const LEVEL_DB = { high: 'Cao', watch: 'Trung bình', healthy: 'Thấp' };
export const levelOf = (riskLevel) => LEVEL_KEY[riskLevel] || 'pending';

export const scoreOf = (probability) =>
  (probability === null || probability === undefined ? null : Math.round(Number(probability)));

export const OUTREACH = ['none', 'contacted', 'scheduled', 'renewed', 'no_response'];

/** Tên trường dữ liệu -> khóa nhãn trong copy.field */
export const FIELD_LABEL_KEY = {
  Age: 'field.age',
  Contract_period: 'field.plan',
  Month_to_end_contract: 'field.monthsLeft',
  Lifetime: 'field.memberFor',
  Avg_class_frequency_total: 'field.freqTotal',
  Avg_class_frequency_current_month: 'field.freqNow',
  Avg_additional_charges_total: 'field.addOn',
};

/** Một yếu tố có cấu trúc -> câu nghiệp vụ */
export const factorText = (f, market, t, lang) => {
  if (!f || !f.field) return '';
  const n = (x, d = 1) => fmtNum(x, lang, d);
  if (f.field === 'frequency_trend') {
    return t(`factor.frequency_trend.${f.state}`, { c: n(f.value), t: n(f.total), m: n(f.mean) });
  }
  if (f.field === 'Month_to_end_contract' && f.state === 'low' && Number(f.value) < 1) {
    return t('factor.Month_to_end_contract.lowZero');
  }
  const v = f.field === 'Avg_additional_charges_total' ? addOnMoney(f.value, market, lang) : n(f.value, 0);
  // n để chọn dạng số ít tiếng Anh (khóa _one), vd. "1 month"
  return t(`factor.${f.field}.${f.state}`, { v, n: v });
};

/** Câu lý do chính của 1 hội viên: ưu tiên yếu tố có cấu trúc, nếu dữ liệu cũ thì lấy tiêu đề câu tiếng Việt đã lưu */
export const mainReasonText = ({ factor, legacy }, market, t, lang) => {
  if (factor) return factorText(factor, market, t, lang);
  if (legacy) return legacy.split('. ')[0];
  return '';
};

/** Danh sách việc nên làm: lời khuyên theo mức + gợi ý theo từng yếu tố */
export const actionsFor = (level, factors, t) => {
  const list = [];
  if (level === 'high' || level === 'watch' || level === 'healthy') list.push(t(`action.${level}`));
  if (level === 'high' || level === 'watch') {
    (factors || []).forEach((f) => {
      const tip = t(`action.${f.field}`);
      if (tip && tip !== `action.${f.field}` && !list.includes(tip)) list.push(tip);
    });
  }
  return list;
};

export const flagText = (flag, t) =>
  t(`flag.${flag.code}`, { label: t(FIELD_LABEL_KEY[flag.field] || 'field.plan') });
