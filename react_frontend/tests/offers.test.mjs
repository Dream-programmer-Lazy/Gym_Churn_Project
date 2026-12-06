/**
 * Tính tiền ưu đãi ở giao diện phải khớp backend (node_backend/routes/offers.js: roundMoney).
 * Chạy: cd react_frontend && npm test
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offerCost, cheapestOffer, canAffordOffer } from '../src/lib/offers.js';

const vnAllowance = (budget, remaining) => ({
  budget, remaining, discountOptions: [5, 10, 15],
  prices: { 1: 500000, 3: 1350000, 6: 2500000, 12: 4500000 },
});

test('UT-FE-01: offerCost làm tròn VND tới 1.000đ, USD tới 1$', () => {
  assert.equal(offerCost(1350000, 5, 'vn'), 68000);   // 67.500 -> 68.000
  assert.equal(offerCost(2500000, 10, 'vn'), 250000);
  assert.equal(offerCost(270, 15, 'global'), 41);     // 40,5 -> 41
  assert.equal(offerCost(0, 10, 'vn'), 0);
  assert.equal(offerCost(undefined, 10, 'vn'), 0);
});

test('UT-FE-02: cheapestOffer theo gói và trên mọi gói', () => {
  const a = vnAllowance(1000000, 1000000);
  assert.equal(cheapestOffer(a, 'vn', 12), 225000);
  assert.equal(cheapestOffer(a, 'vn'), 25000);         // gói 1 tháng x 5%
  assert.equal(cheapestOffer(a, 'vn', 4), 0);          // gói không có trong bảng giá
  assert.equal(cheapestOffer({}, 'vn'), 0);
});

test('UT-FE-03: canAffordOffer: hạn mức 0 hoặc phần còn lại không đủ mã rẻ nhất -> không cho tạo', () => {
  assert.equal(canAffordOffer(vnAllowance(0, 0), 'vn'), false);
  assert.equal(canAffordOffer(vnAllowance(300000, 24000), 'vn'), false);
  assert.equal(canAffordOffer(vnAllowance(300000, 25000), 'vn'), true);
  assert.equal(canAffordOffer(vnAllowance(300000, 100000), 'vn', 12), false);
  assert.equal(canAffordOffer(null, 'vn'), false);
});
