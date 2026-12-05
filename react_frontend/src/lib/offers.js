/**
 * Tính tiền ưu đãi giữ chân ở frontend — cùng cách làm tròn với backend (node_backend/routes/offers.js: roundMoney):
 * VND làm tròn tới 1.000 ₫, USD làm tròn tới 1 $.
 */
const stepOf = (region) => (region === 'vn' ? 1000 : 1);

/** Chi phí của một mã: giá gia hạn × % giảm, đã làm tròn. Không có giá -> 0. */
export const offerCost = (price, percent, region) => {
  if (!price) return 0;
  const step = stepOf(region);
  return Math.round((price * percent) / 100 / step) * step;
};

/**
 * Mã rẻ nhất có thể tạo, theo thông tin hạn mức (/offers/allowance).
 * - Có `plan`: mã rẻ nhất cho gói đó (dùng ở hồ sơ hội viên).
 * - Không có `plan`: mã rẻ nhất trong mọi gói (dùng ở trang Ưu đãi, chưa biết hội viên nào).
 * Không tính được (thiếu bảng giá) -> 0.
 */
export const cheapestOffer = (allowance, region, plan) => {
  const options = allowance?.discountOptions || [];
  const prices = allowance?.prices || {};
  if (!options.length) return 0;
  const list = plan !== undefined ? [prices[plan]] : Object.values(prices);
  const costs = list.filter(Boolean).map((p) => offerCost(p, Math.min(...options), region));
  return costs.length ? Math.min(...costs) : 0;
};

/** Nhân viên còn tạo được ít nhất một mã không (hạn mức > 0 và phần còn lại đủ cho mã rẻ nhất). */
export const canAffordOffer = (allowance, region, plan) => Boolean(allowance)
  && allowance.budget > 0
  && allowance.remaining >= Math.max(cheapestOffer(allowance, region, plan), 1);
