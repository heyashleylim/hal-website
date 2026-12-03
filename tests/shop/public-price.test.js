// The prices a sales page reads from its product (api/_lib/shop/public-price.js).
const test = require('node:test');
const assert = require('node:assert/strict');
const publicPrice = require('../../api/_lib/shop/public-price.js');

const la = {
  id: 1, slug: 'lifeartist', name: '라이프 아티스트 2기', status: 'open', price_krw: 2190000, price_usd: null, compare_krw: null, compare_usd: null,
  instalment_first: 590000, instalment_monthly: 590000, instalment_count: 2, price_options: [], addon_only: false,
  promo_starts_at: '2026-12-02T00:00:00+09:00', promo_ends_at: '2026-12-06T23:59:59+09:00', promo: { label: '얼리버드', price_krw: 1690000 },
};
const at = (s) => new Date(s);

test('during the promotion: the promotion prices now, the regular ones for its end', () => {
  const r = publicPrice.build(la, { now: at('2026-12-03T00:00:00+09:00'), instalments: true });
  assert.deepEqual(r.current.krw, { price: 1690000, compare: 2190000 });
  assert.deepEqual(r.current.plan, { first: 590000, monthly: 590000, payments: 3, total: 1770000, period: 'month' });
  assert.deepEqual(r.regular.krw, { price: 2190000, compare: null });
  assert.deepEqual(r.promotion, { state: 'active', label: '얼리버드', ends_at: '2026-12-06T14:59:59.000Z' });
  assert.deepEqual(r.checkout, { full: '/checkout/lifeartist', instalment: '/checkout/lifeartist?plan=instalment' });
  assert.equal(r.current.usd, null);
});

test('a promotion not started yet: only its start, never its prices', () => {
  const r = publicPrice.build(la, { now: at('2026-12-01T00:00:00+09:00') });
  assert.deepEqual(r.promotion, { state: 'scheduled', starts_at: '2026-12-01T15:00:00.000Z' });
  assert.deepEqual(r.current.krw, { price: 2190000, compare: null });
  assert.equal(r.regular, null);
  assert.ok(!JSON.stringify(r).includes('1690000'));
});

test('after the promotion, and links only while on sale (the plan only while the shop sells plans)', () => {
  const r = publicPrice.build(la, { now: at('2026-12-07T00:00:00+09:00') });
  assert.equal(r.promotion, null);
  assert.deepEqual(r.current.krw, { price: 2190000, compare: null });
  assert.deepEqual(r.checkout, { full: '/checkout/lifeartist', instalment: null });
  const closed = publicPrice.build({ ...la, status: 'closed' }, { now: at('2026-12-03T00:00:00+09:00'), instalments: true });
  assert.equal(closed.open, false);
  assert.deepEqual(closed.checkout, { full: null, instalment: null });
});
