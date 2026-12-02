// Promotions (pricing.promotionState / atTime): a product's promotion prices apply between its start and end only.
const test = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../../api/_lib/shop/pricing.js');

const START = '2026-12-02T00:00:00+09:00';
const END = '2026-12-06T23:59:59+09:00';
const at = (s) => new Date(s);

// Life Artist as on its page: ₩2,190,000 regular, ₩1,690,000 during the early bird; 3 × ₩590,000.
const la = {
  id: 1, slug: 'lifeartist', name: '라이프 아티스트', status: 'open', price_krw: 2190000, price_usd: null, compare_krw: null, compare_usd: null,
  instalment_first: 590000, instalment_monthly: 590000, instalment_count: 2, price_options: [],
  promo_starts_at: START, promo_ends_at: END, promo: { label: '얼리버드', price_krw: 1690000 },
};

test('promotion state: scheduled, active, ended, none', () => {
  assert.equal(pricing.promotionState(la, at('2026-12-01T23:59:59+09:00')).state, 'scheduled');
  assert.equal(pricing.promotionState(la, at(START)).state, 'active');
  assert.equal(pricing.promotionState(la, at('2026-12-06T23:59:58+09:00')).state, 'active');
  assert.equal(pricing.promotionState(la, at(END)).state, 'ended');
  assert.equal(pricing.promotionState({ ...la, promo: {} }, at(START)).state, 'none');
  assert.equal(pricing.promotionState({ ...la, promo_starts_at: null, promo_ends_at: null }, at(START)).state, 'none');
  const s = pricing.promotionState(la, at(START));
  assert.equal(s.label, '얼리버드');
  assert.equal(s.ends_at, new Date(END).toISOString());
});

test('during the promotion: the promotion price, the regular one crossed out', () => {
  const p = pricing.atTime(la, at('2026-12-03T12:00:00+09:00'));
  assert.equal(p.price_krw, 1690000);
  assert.equal(p.compare_krw, 2190000);
  assert.equal(p.regular.price_krw, 2190000);
  assert.equal(pricing.quote(p, { currency: 'KRW' }).total, 1690000);
  // The instalment plan has no promotion price here: unchanged.
  assert.deepEqual(pricing.quote(p, { currency: 'KRW', plan: 'instalment' }).payments.map((x) => x.amount), [590000, 590000, 590000]);
});

test('before and after the promotion: the product is unchanged', () => {
  for (const t of ['2026-12-01T10:00:00+09:00', END, '2027-01-01T00:00:00+09:00']) {
    const p = pricing.atTime(la, at(t));
    assert.equal(p.price_krw, 2190000);
    assert.equal(p.compare_krw, null);
    assert.equal(pricing.quote(p, { currency: 'KRW' }).total, 2190000);
  }
});

test('the product\'s own regular price wins as the crossed-out one when higher', () => {
  const p = pricing.atTime({ ...la, compare_krw: 2500000 }, at('2026-12-03T00:00:00+09:00'));
  assert.equal(p.compare_krw, 2500000);
});

test('a promotion price that is not lower changes nothing', () => {
  const p = pricing.atTime({ ...la, promo: { price_krw: 2190000 } }, at('2026-12-03T00:00:00+09:00'));
  assert.equal(p.price_krw, 2190000);
  assert.equal(p.compare_krw, null);
});

test('instalment amounts under the promotion; the count never changes', () => {
  const p = pricing.atTime({ ...la, promo: { instalment_first: 500000, instalment_monthly: 500000 } }, at('2026-12-03T00:00:00+09:00'));
  const q = pricing.quote(p, { currency: 'KRW', plan: 'instalment' });
  assert.deepEqual(q.payments.map((x) => x.amount), [500000, 500000, 500000]);
  assert.equal(p.regular.plan.total, 1770000);
  // A coupon on the promotional plan is spread as usual.
  assert.equal(pricing.quote(p, { currency: 'KRW', plan: 'instalment', discount: 150000 }).total, 1350000);
});

test('pricing options: each option gets its promotion price, the first one is the product\'s', () => {
  const prod = {
    ...la, instalment_first: null, instalment_monthly: null, instalment_count: null, price_usd: 150000,
    price_options: [
      { key: 'basic', label: '기본', price_krw: 2190000, price_usd: 150000 },
      { key: 'vip', label: 'VIP', price_krw: 3000000, price_usd: 220000, compare_krw: 3500000 },
    ],
    promo: { options: { basic: { price_krw: 1690000 }, vip: { price_krw: 2500000, price_usd: 180000 } } },
  };
  const p = pricing.atTime(prod, at('2026-12-03T00:00:00+09:00'));
  assert.equal(p.price_krw, 1690000);
  assert.equal(p.price_options[0].compare_krw, 2190000);
  assert.equal(p.price_options[0].price_usd, 150000);
  assert.equal(p.price_options[1].price_krw, 2500000);
  assert.equal(p.price_options[1].compare_krw, 3500000);
  assert.equal(p.price_options[1].compare_usd, 220000);
  assert.equal(pricing.quote(p, { currency: 'USD', option: 'vip' }).total, 180000);
  // The stored product is never changed.
  assert.equal(prod.price_options[0].price_krw, 2190000);
});

test('atTime keeps a missing product missing', () => {
  assert.equal(pricing.atTime(null), null);
});
