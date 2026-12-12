/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { levelOf, scoreOf } from './risk';
import { downloadCsv } from './member';
import { downloadXlsx } from './xlsx';

/**
 * DỰ BÁO CÔNG KHAI (trang chủ / và trang Dự báo một hội viên /du-bao), không cần đăng nhập.
 * Kết quả đánh giá chỉ nằm trong bộ nhớ trang (mất khi tải lại), tách theo thị trường, dùng chung cho hai trang.
 * File CSV dùng đúng 7 cột của mô hình + Member_ID, Full_name, Churn (giống file dữ liệu của phòng tập),
 * tiêu đề và dấu thập phân theo thị trường (xem TRIAL_HEADER).
 */

export const TRIAL_FEATURES = ['Contract_period', 'Group_visits', 'Age', 'Month_to_end_contract', 'Lifetime',
  'Avg_class_frequency_total', 'Avg_class_frequency_current_month'];

/**
 * Định dạng file theo thị trường (giống file thật của phòng tập):
 * - Mỹ (global): tiêu đề là tên cột gốc, số thập phân dấu chấm (0.955).
 * - Việt Nam: tiêu đề tiếng Việt, số thập phân dấu phẩy ("0,955", tự đặt trong ngoặc kép).
 * Backend nhận cả hai kiểu tiêu đề (node_backend/utils/ai.js HEADER_ALIASES).
 */
const VN_HEADER = ['Thời hạn gói tập đã đăng ký (tháng)', 'Tham gia lớp tập nhóm (1 = có, 0 = không)', 'Tuổi của hội viên',
  'Số tháng còn lại của gói tập', 'Số tháng kể từ lần đăng ký đầu tiên', 'Số buổi tập trung bình mỗi tuần kể từ khi đăng ký',
  'Số buổi tập trung bình mỗi tuần trong tháng này'];
const TRIAL_HEADER = {
  global: [...TRIAL_FEATURES, 'Member_ID', 'Full_name', 'Churn'],
  vn: [...VN_HEADER, 'Member_ID', 'Full_name', 'Churn'],
};
/** Số trong file: Việt Nam dùng dấu phẩy thập phân */
const fileNum = (v, market) => (market === 'vn' && typeof v === 'number' ? String(v).replace('.', ',') : v);

/** File mẫu: Churn không bắt buộc (có thì trang chủ so sánh với kết quả đánh giá) */
const TRIAL_SAMPLE = {
  global: [
    [6, 1, 29, 5, 3, 0.02, 0, 'KAG-0001', 'Maya Stone', 0],
    [12, 1, 31, 12, 7, 1.92, 1.91, 'KAG-0002', 'Reese Hale', 0],
    [1, 0, 28, 1, 2, 1.86, 1.74, 'KAG-0003', 'Noel Young', 1],
  ],
  vn: [
    [6, 0, 33, 6, 1, 0.955, 0.955, 'DEMO-0001', 'Nguyễn Văn An', 1],
    [1, 1, 36, 1, 4, 2.674, 0.871, 'DEMO-0002', 'Trần Thị Bích', 1],
    [12, 1, 27, 6, 18, 1.977, 1.354, 'DEMO-0003', 'Lê Minh Châu', 0],
  ],
};
export const downloadTrialTemplate = (market) => downloadCsv(`power-gym-mau-du-lieu-${market}.csv`, TRIAL_HEADER[market],
  TRIAL_SAMPLE[market].map((r) => r.map((v) => fileNum(v, market))));

/** "Dự đoán rời bỏ" khi điểm >= 50% (cùng quy tắc với lúc huấn luyện: xác suất >= 0,5) */
export const predictedChurn = (row) => (row.ok && row.score !== null ? (row.score >= 50 ? 1 : 0) : null);

/** Một dòng kết quả, dùng chung cho nhập tay và CSV */
export const toTrialRow = (key, src) => ({
  key,
  line: src.line,
  fullName: src.fullName || '',
  memberId: src.memberId || '',
  input: src.input || {},
  actual: src.actual === 0 || src.actual === 1 ? src.actual : null,
  ok: src.ok !== false,
  score: scoreOf(src.probability_percent),
  level: levelOf(src.risk_level),
  reasons: (src.reasons || []).map((r) => r.title).filter(Boolean),
  error: (src.errors || []).join(' '),
});

/**
 * XUẤT KẾT QUẢ RA FILE EXCEL (.xlsx), dễ đọc cho người không chuyên (góp ý buổi demo 3, B3-17):
 * tiêu đề cột theo ngôn ngữ đang dùng, kết luận bằng chữ, khả năng rời bỏ là số %, có cột rõ ràng và căn chỉnh.
 * File này để đọc, không dùng để nhập lại (muốn nhập lại thì dùng file mẫu CSV).
 */
export const exportTrialXlsx = (rows, market, t) => {
  const hasActual = rows.some((r) => r.actual !== null);
  const hasError = rows.some((r) => !r.ok);
  const columns = [
    { header: t('exportFile.no'), width: 6 },
    { header: t('exportFile.memberId'), width: 14 },
    { header: t('exportFile.fullName'), width: 24 },
    { header: `${t('exportFile.score')} (%)`, width: 14 },
    { header: t('exportFile.verdict'), width: 24 },
    { header: t('exportFile.level'), width: 16 },
    ...(hasActual ? [{ header: t('exportFile.actual'), width: 14 }] : []),
    { header: t('exportFile.reasons'), width: 60, type: 'wrap' },
    ...TRIAL_FEATURES.map((f) => ({ header: t(`wizard.f.${f}`), width: 20, type: 'number' })),
    ...(hasError ? [{ header: t('exportFile.note'), width: 50, type: 'wrap' }] : []),
  ];
  const data = rows.map((r, i) => [
    i + 1,
    r.memberId,
    r.fullName,
    r.ok ? r.score : '',
    r.ok ? t(`level.verdict.${r.level}`) : '',
    r.ok ? t(`level.${r.level}`) : '',
    ...(hasActual ? [r.actual === null ? '' : t(r.actual ? 'start.actualLeft' : 'start.actualStayed')] : []),
    r.reasons.join('\n'),
    ...TRIAL_FEATURES.map((f) => {
      const v = r.input[f];
      if (f === 'Group_visits' && (v === 0 || v === 1)) return t(v ? 'field.groupYes' : 'field.groupNo');
      return typeof v === 'number' ? v : (v ?? '');
    }),
    ...(hasError ? [r.error] : []),
  ]);
  downloadXlsx(`power-gym-ket-qua-du-bao-${market}-${new Date().toISOString().slice(0, 10)}.xlsx`,
    { sheetName: t('exportFile.sheet'), columns, rows: data });
};

const TrialContext = createContext(null);

export function TrialProvider({ children }) {
  const [byMarket, setByMarket] = useState({ vn: [], global: [] });
  const seq = useRef(0);

  const nextKey = useCallback(() => { seq.current += 1; return `r${seq.current}`; }, []);
  /** Thêm vào đầu danh sách (mới nhất ở trên) */
  const add = useCallback((market, rows) => setByMarket((s) => ({ ...s, [market]: [...rows, ...s[market]] })), []);
  const clear = useCallback((market) => setByMarket((s) => ({ ...s, [market]: [] })), []);

  const value = useMemo(() => ({ byMarket, add, clear, nextKey }), [byMarket, add, clear, nextKey]);
  return <TrialContext.Provider value={value}>{children}</TrialContext.Provider>;
}

export const useTrial = () => useContext(TrialContext);
