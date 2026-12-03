/*
 * A product's prices for the sales pages linked to it (GET /api/shop?action=product&slug=…, read by
 * site/assets/js/shop-price.js). Pure: tested in tests/shop/public-price.test.js.
 *
 * Only what a buyer can see on the checkout anyway: the prices now, the crossed-out ones, the instalment plan and
 * a running promotion's name and end. A promotion that hasn't started is announced by its start time only (no
 * prices), so the page knows when to ask again. While a promotion runs, `regular` carries the prices that come back
 * at its end, so the page switches at that second without asking.
 *
 * → { slug, name, open, reason, now, checkout: { full, instalment }, promotion, current, regular }
 *   current / regular = { krw: { price, compare }, usd: { price, compare }, plan: { first, monthly, payments, total, period: month|week } | null,
 *                         options: [{ key, label, note, krw, usd }] }   (amounts in won / cents; compare = null when none)
 */
const pricing = require('./pricing.js');

const pair = (price, compare) => (price == null ? null : { price, compare: compare != null && compare > price ? compare : null });

function prices(p) {
  const plan = pricing.instalmentPlan(p);
  return {
    krw: pair(p.price_krw, p.compare_krw),
    usd: pair(p.price_usd, p.compare_usd),
    plan: plan ? { first: plan.first, monthly: plan.monthly, payments: plan.payments, total: plan.total, period: plan.period } : null,
    options: pricing.priceOptions(p).map((o) => ({ key: o.key, label: String(o.label || ''), note: String(o.note || ''), krw: pair(o.price_krw, o.compare_krw), usd: pair(o.price_usd, o.compare_usd) })),
  };
}

// `product` is a stored row (not yet through atTime); `instalments` = whether the shop sells plans (Shop → Settings).
function build(product, { now = new Date(), instalments = false } = {}) {
  const at = pricing.atTime(product, now);
  const sale = pricing.saleState(at, now);
  const promo = at.promotion;
  const sellsPlan = Boolean(instalments && pricing.instalmentPlan(at) && at.price_krw != null && !pricing.priceOptions(at).length);
  return {
    slug: at.slug,
    name: at.name,
    open: sale.open,
    reason: sale.reason,
    now: now.toISOString(),
    checkout: { full: sale.open ? `/checkout/${at.slug}` : null, instalment: sale.open && sellsPlan ? `/checkout/${at.slug}?plan=instalment` : null },
    promotion: promo.state === 'active' ? { state: 'active', label: promo.label, ends_at: promo.ends_at }
      : promo.state === 'scheduled' ? { state: 'scheduled', starts_at: promo.starts_at } : null,
    current: prices(at),
    regular: promo.state === 'active' ? prices(product) : null,
  };
}

module.exports = { build };
