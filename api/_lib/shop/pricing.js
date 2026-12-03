/*
 * Shop prices (pure: no database, no network). Every amount a customer is shown or charged is worked out
 * here, on the server, from the product: the browser only ever says "this product, this currency, this plan".
 * Unit-tested in tests/shop/pricing.test.js. Change the rules here and in the tests only.
 *
 * Money is a whole number in the currency's smallest unit: won for KRW, cents for USD.
 * Prices include VAT (10%). Coupons come in as quote()'s `discount`.
 */

const CURRENCIES = ['KRW', 'USD'];
const VAT_RATE = 10; // percent, included in the price

// A pricing problem with a stable code (the checkout turns codes into Korean messages; the admin shows `message`).
class PricingError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.status = 400;
    this.expose = true;
  }
}

function isAmount(n) {
  return Number.isInteger(n) && n >= 0;
}

// Splits a VAT-inclusive amount into supply (공급가액) and VAT (부가세): supply = amount × 10/11, rounded
// to the unit; VAT is the rest, so the two always add up. rule 'zero' = zero-rated or not taxable: no VAT.
// Works for negative amounts (refunds): the split of −x is the negative of the split of x.
function vatSplit(amount, rule = 'taxable') {
  if (!Number.isInteger(amount)) throw new PricingError('bad_amount', 'amount must be a whole number');
  if (rule === 'zero') return { supply: amount, vat: 0 };
  const sign = amount < 0 ? -1 : 1;
  const abs = Math.abs(amount);
  const supply = Math.round((abs * 100) / (100 + VAT_RATE));
  return { supply: sign * supply, vat: sign * (abs - supply) };
}

// How VAT applies to a sale of this product in this currency.
function vatRule(product, currency) {
  return currency === 'USD' && product.usd_vat === 'zero' ? 'zero' : 'taxable';
}

// How often a plan charges after its first payment: 'month' (the default) or 'week' (Alex, 2026-12-03, for tests).
const PERIODS = ['month', 'week'];
const periodOf = (x) => (x === 'week' ? 'week' : 'month');

// The product's instalment plan (KRW only), or null: { first, monthly, count, payments, total, period }.
// `monthly` is the amount of each payment after the first, whatever the period.
function instalmentPlan(product) {
  const { instalment_first: first, instalment_monthly: monthly, instalment_count: count } = product;
  if (first == null || monthly == null || count == null) return null;
  return { first, monthly, count, payments: count + 1, total: first + monthly * count, period: periodOf(product.instalment_period) };
}

/*
 * An instalment plan with a discount (a coupon), Alex 2026-11-19: the plan's total goes down by the discount
 * first, then the first payment and each monthly payment go down in the same proportion. The monthly amount is
 * rounded to the unit and stays the same every month (CiderPay charges one fixed amount); the first payment takes
 * the rounding, so the payments always add up to the new total exactly.
 *   discountedPlan({ first: 930000, monthly: 930000, count: 2, … }, 279000) → first 837000, monthly 837000 (₩2,511,000)
 * A discount that would leave a payment at zero or less is refused (discount_too_big).
 */
function discountedPlan(plan, discount = 0) {
  if (!isAmount(discount)) throw new PricingError('bad_discount', 'discount must be a whole number, zero or more');
  if (!discount) return { ...plan };
  if (discount >= plan.total) throw new PricingError('discount_too_big', 'the discount is larger than the plan');
  const total = plan.total - discount;
  const monthly = Math.round((plan.monthly * total) / plan.total);
  const first = total - monthly * plan.count;
  if (monthly <= 0 || first <= 0) throw new PricingError('discount_too_big', 'the discount leaves an instalment at zero');
  return { first, monthly, count: plan.count, payments: plan.payments, total, period: periodOf(plan.period) };
}

// Is the product on sale at `now`? → { open, reason } with reason 'draft' | 'closed' | 'not_started' | 'ended'.
function saleState(product, now = new Date()) {
  if (product.status === 'draft') return { open: false, reason: 'draft' };
  if (product.status !== 'open') return { open: false, reason: 'closed' };
  if (product.sale_starts_at && now < new Date(product.sale_starts_at)) return { open: false, reason: 'not_started' };
  if (product.sale_ends_at && now >= new Date(product.sale_ends_at)) return { open: false, reason: 'ended' };
  return { open: true, reason: null };
}

/*
 * Promotions (Alex, 2026-12-02): between promo_starts_at and promo_ends_at a product sells at its promotion prices
 * (shop_products.promo: { label, price_krw, price_usd, instalment_first, instalment_monthly, options: { key: { price_krw,
 * price_usd } } }; an empty price keeps the regular one). Before and after, the product is unchanged.
 *
 * promotionState(product, now) → { state: 'none' | 'scheduled' | 'active' | 'ended', label, starts_at, ends_at }
 * (ISO strings, or null when there is no promotion).
 */
const promoOf = (product) => (product && product.promo && typeof product.promo === 'object' && !Array.isArray(product.promo) ? product.promo : {});
const isoOf = (t) => (t == null || t === '' ? null : new Date(t).toISOString());

function promoHasPrices(promo) {
  if (['price_krw', 'price_usd', 'instalment_first', 'instalment_monthly'].some((k) => promo[k] != null)) return true;
  const opts = promo.options && typeof promo.options === 'object' ? Object.values(promo.options) : [];
  return opts.some((o) => o && (o.price_krw != null || o.price_usd != null));
}

function promotionState(product, now = new Date()) {
  const promo = promoOf(product);
  const starts = isoOf(product && product.promo_starts_at), ends = isoOf(product && product.promo_ends_at);
  if (!starts || !ends || !promoHasPrices(promo)) return { state: 'none', label: '', starts_at: null, ends_at: null };
  const t = now.getTime();
  const state = t < Date.parse(starts) ? 'scheduled' : t >= Date.parse(ends) ? 'ended' : 'active';
  return { state, label: String(promo.label || ''), starts_at: starts, ends_at: ends };
}

// One price under the promotion: { price, compare }. The crossed-out price is the product's own regular price
// (compare_*) when it is higher than its price, else its price. A promotion price that isn't lower changes nothing.
function promoted(regularPrice, regularCompare, promoPrice) {
  if (regularPrice == null || promoPrice == null || !(promoPrice < regularPrice)) return { price: regularPrice, compare: regularCompare == null ? null : regularCompare };
  return { price: promoPrice, compare: regularCompare != null && regularCompare > regularPrice ? regularCompare : regularPrice };
}

/*
 * The product as it is sold at `now`: a copy with `promotion` (promotionState) and `regular` (its own prices:
 * { price_krw, price_usd, compare_krw, compare_usd, plan, options }), and, while the promotion is active, its prices
 * replaced by the promotion's (pay in full, each pricing option, the instalment amounts; the regular price becomes
 * the crossed-out one). Every checkout, order and page price reads products through this (orders.productBySlug).
 * Orders keep their own amounts, so an instalment plan sold during a promotion keeps its amounts afterwards.
 */
function atTime(product, now = new Date()) {
  if (!product) return product;
  const promotion = promotionState(product, now);
  const regular = {
    price_krw: product.price_krw == null ? null : product.price_krw, price_usd: product.price_usd == null ? null : product.price_usd,
    compare_krw: product.compare_krw == null ? null : product.compare_krw, compare_usd: product.compare_usd == null ? null : product.compare_usd,
    plan: instalmentPlan(product), options: priceOptions(product),
  };
  const out = { ...product, promotion, regular };
  if (promotion.state !== 'active') return out;
  const promo = promoOf(product);
  for (const cur of ['krw', 'usd']) {
    const x = promoted(product[`price_${cur}`], product[`compare_${cur}`], promo[`price_${cur}`]);
    out[`price_${cur}`] = x.price;
    out[`compare_${cur}`] = x.compare;
  }
  if (regular.plan) {
    if (promo.instalment_first != null) out.instalment_first = promo.instalment_first;
    if (promo.instalment_monthly != null) out.instalment_monthly = promo.instalment_monthly;
  }
  if (regular.options.length) {
    const byKey = promo.options && typeof promo.options === 'object' ? promo.options : {};
    out.price_options = regular.options.map((o) => {
      const p = byKey[o.key] || {};
      const k = promoted(o.price_krw, o.compare_krw, p.price_krw), u = promoted(o.price_usd, o.compare_usd, p.price_usd);
      return { ...o, price_krw: k.price, compare_krw: k.compare, price_usd: u.price, compare_usd: u.compare };
    });
    // The product's own prices are the first option's (lists and checks read them).
    out.price_krw = out.price_options[0].price_krw;
    out.price_usd = out.price_options[0].price_usd;
  }
  return out;
}

// The product's pricing options (기본 / VIP…): [] when it is sold at its own price. Each one is
// { key, label, note, price_krw, price_usd, compare_krw, compare_usd, tag } (checked by the admin).
function priceOptions(product) {
  return Array.isArray(product && product.price_options) ? product.price_options.filter((o) => o && typeof o.key === 'string' && o.key) : [];
}

// The option bought: null for a product without options; the option with `key`; the first one when no key is
// given (lists and price checks). An unknown key, or a key for a product without options, is refused.
function optionOf(product, key) {
  const list = priceOptions(product);
  const k = key == null ? '' : String(key);
  if (!list.length) {
    if (k) throw new PricingError('bad_option', `this product has no pricing option "${k}"`);
    return null;
  }
  if (!k) return list[0];
  const found = list.find((o) => o.key === k);
  if (!found) throw new PricingError('bad_option', `unknown pricing option "${k}"`);
  return found;
}

// Which currencies and plans this product can be bought with. With pricing options, a currency is offered
// when the options have a price in it (the admin makes every option carry the same currencies).
function options(product) {
  const out = [];
  const sources = priceOptions(product).length ? priceOptions(product) : [product];
  if (sources.some((s) => s.price_krw != null)) {
    out.push({ currency: 'KRW', plan: 'full' });
    if (instalmentPlan(product) && !priceOptions(product).length) out.push({ currency: 'KRW', plan: 'instalment' });
  }
  if (sources.some((s) => s.price_usd != null)) out.push({ currency: 'USD', plan: 'full' });
  return out;
}

/*
 * The price of one purchase.
 *   quote(product, { currency: 'KRW', plan: 'instalment' })
 *   quote(product, { currency: 'KRW', option: 'vip', addons: [addonProduct, …] })   (pay in full only)
 * → { currency, plan, option, subtotal, discount, total, dueToday, vatRule, supply, vat, payments: [{ number, amount }],
 *     items: [{ kind, product_id, name, amount, vatRule, option? }], groups: [{ vatRule, amount, supply, vat }] }
 * `option` is the pricing option bought ({ key, label, tag }, or null for a product without options); the
 * product's item is then named "product · option".
 * `total` is everything the customer will pay; `dueToday` what is charged at checkout; `payments` lists each
 * charge in order (one entry for pay-in-full). A discount applies to the product; with the instalment plan it
 * lowers the plan's total and every payment in proportion (discountedPlan).
 * `vatRule` is the product's; with add-ons under another rule, `groups` has one entry per rule.
 */
function quote(product, { currency = 'KRW', plan = 'full', discount = 0, addons = [], option: optionKey = null } = {}) {
  if (!CURRENCIES.includes(currency)) throw new PricingError('bad_currency', `unknown currency "${currency}"`);
  if (plan !== 'full' && plan !== 'instalment') throw new PricingError('bad_plan', `unknown plan "${plan}"`);
  if (!isAmount(discount)) throw new PricingError('bad_discount', 'discount must be a whole number, zero or more');
  if (!Array.isArray(addons)) throw new PricingError('bad_addon', 'addons must be a list of products');

  const opt = optionOf(product, optionKey);
  const option = opt ? { key: opt.key, label: String(opt.label || ''), tag: String(opt.tag || '') } : null;
  if (opt && plan === 'instalment') throw new PricingError('option_plan', 'pricing options cannot be combined with the instalment plan yet');
  const price = priceIn(opt || product, currency);
  if (price == null) throw new PricingError('no_price', opt ? `the option "${option.label}" has no ${currency} price` : `this product has no ${currency} price`);
  if (!isAmount(price)) throw new PricingError('bad_amount', 'a price must be a whole number');

  const rule = vatRule(product, currency);
  let subtotal = price;
  let mainAmount = price;
  let payments;
  let period = null;
  if (plan === 'instalment') {
    const p = currency === 'KRW' ? instalmentPlan(product) : null;
    if (!p) throw new PricingError('no_plan', currency === 'KRW' ? 'this product has no instalment plan' : 'instalments are only available in KRW');
    if (addons.length) throw new PricingError('addon_plan', 'add-ons cannot be combined with the instalment plan yet');
    const d = discountedPlan(p, discount);
    period = p.period;
    subtotal = p.total;
    mainAmount = d.total;
    payments = [{ number: 1, amount: d.first }];
    for (let i = 1; i <= d.count; i++) payments.push({ number: i + 1, amount: d.monthly });
  } else {
    if (discount > price) throw new PricingError('discount_too_big', 'the discount is larger than the price');
    mainAmount = price - discount;
  }

  // What the order holds: the product (less any discount), then each add-on at its price in this currency.
  const mainName = option && option.label ? `${product.name} · ${option.label}` : product.name;
  const items = [{ kind: 'main', product_id: product.id == null ? null : product.id, name: mainName, amount: mainAmount, vatRule: rule, option }];
  const seen = new Set([product.id]);
  for (const a of addons) {
    if (!a || a.id == null || seen.has(a.id)) throw new PricingError('bad_addon', 'an add-on is missing, repeated or the product itself');
    seen.add(a.id);
    const amount = priceIn(a, currency);
    if (amount == null) throw new PricingError('no_price', `the add-on "${a.name}" has no ${currency} price`);
    items.push({ kind: 'addon', product_id: a.id, name: a.name, amount, vatRule: vatRule(a, currency) });
    subtotal += amount;
  }
  const total = subtotal - discount;
  if (!payments) payments = [{ number: 1, amount: total }];

  // VAT is split once per VAT rule (normally one: the whole order), so the order's lines add up exactly.
  const groups = vatGroups(items);
  const supply = groups.reduce((s, g) => s + g.supply, 0);
  const vat = groups.reduce((s, g) => s + g.vat, 0);
  return { currency, plan, period, option, subtotal, discount, total, dueToday: payments[0].amount, vatRule: rule, supply, vat, payments, items, groups };
}

const priceIn = (product, currency) => (currency === 'KRW' ? product.price_krw : product.price_usd);
const compareIn = (product, currency) => (currency === 'KRW' ? product.compare_krw : product.compare_usd);

// Items → one entry per VAT rule: [{ vatRule, amount, supply, vat }] ('taxable' first). Items need { amount, vatRule }.
function vatGroups(items) {
  const sums = new Map();
  for (const it of items) {
    const rule = it.vatRule || it.vat_rule;
    if (rule !== 'taxable' && rule !== 'zero') throw new PricingError('bad_rule', `unknown VAT rule "${rule}"`);
    if (!isAmount(it.amount)) throw new PricingError('bad_amount', 'an item amount must be a whole number, zero or more');
    sums.set(rule, (sums.get(rule) || 0) + it.amount);
  }
  return ['taxable', 'zero'].filter((r) => sums.has(r)).map((r) => ({ vatRule: r, amount: sums.get(r), ...vatSplit(sums.get(r), r) }));
}

/*
 * The add-ons the checkout of `product` offers in `currency` at `now`, in the order set in the admin:
 * [{ product, amount, compare, vatRule }]. `all` is a list of products (at least those in product.addon_ids).
 * An add-on is left out when it is the product itself, not on sale, or has no price in this currency.
 * `compare` (the regular price, shown crossed out) is null unless it is higher than the price.
 */
function addonChoices(product, all, currency, now = new Date()) {
  const byId = new Map((all || []).map((p) => [p.id, p]));
  const out = [];
  for (const id of [...new Set(product.addon_ids || [])]) {
    const a = byId.get(id);
    if (!a || a.id === product.id || !saleState(a, now).open) continue;
    const amount = priceIn(a, currency);
    if (amount == null) continue;
    const compare = compareIn(a, currency);
    out.push({ product: a, amount, compare: compare != null && compare > amount ? compare : null, vatRule: vatRule(a, currency) });
  }
  return out;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function daysInMonth(year, month) { // month 1–12
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// The day of the month CiderPay charges a plan started on `start` ('YYYY-MM-DD'): that day, capped at 30, and
// 28 for a plan started on 29 February (the rule of the WooCommerce plugin, sent as periodDateVal).
function billingDay(start) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(start));
  if (!m) throw new PricingError('bad_schedule', 'not a date (YYYY-MM-DD)');
  const month = Number(m[2]), day = Number(m[3]);
  return month === 2 && day === 29 ? 28 : Math.min(day, 30);
}

// The ISO weekday of a Seoul date 'YYYY-MM-DD': 1 = Monday … 7 = Sunday (a weekly plan's charge day).
function weekday(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  if (!m) throw new PricingError('bad_schedule', 'not a date (YYYY-MM-DD)');
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay();
  return d === 0 ? 7 : d;
}

// The charge day CiderPay is given for a plan started on `start`: the day of the month (billingDay), or for a
// weekly plan the weekday (1 = Monday … 7 = Sunday).
function chargeDay(start, period = 'month') {
  return periodOf(period) === 'week' ? weekday(start) : billingDay(start);
}

function addDaysTo(date, n) {
  const [y, mo, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/*
 * Due dates of an instalment plan that starts on `start` ('YYYY-MM-DD', Seoul date) with `payments` charges:
 * the first is due that day, then
 *   month: one per month on the billing day (billingDay, or `day`), and on the month's last day in shorter months
 *          (30 Jan → 28 or 29 Feb → 30 Mar);
 *   week:  one per week on the weekday `day` (1 = Monday … 7 = Sunday; the start's weekday by default): the first
 *          such day after the start, then every 7 days.
 */
function schedule(start, payments, chargeDayGiven = null, period = 'month') {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(start));
  if (!m || !Number.isInteger(payments) || payments < 1) throw new PricingError('bad_schedule', 'schedule needs a start date (YYYY-MM-DD) and a number of payments');
  const year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) throw new PricingError('bad_schedule', 'not a real date');
  const dates = [`${m[1]}-${m[2]}-${m[3]}`];
  if (periodOf(period) === 'week') {
    const wd = chargeDayGiven == null ? weekday(start) : chargeDayGiven;
    if (!Number.isInteger(wd) || wd < 1 || wd > 7) throw new PricingError('bad_schedule', 'the weekday must be 1–7');
    let next = addDaysTo(dates[0], ((wd - weekday(start) + 7) % 7) || 7);
    for (let i = 1; i < payments; i++) { dates.push(next); next = addDaysTo(next, 7); }
    return dates;
  }
  // `day`: the billing day agreed with CiderPay when it differs from the start's (a plan paid after midnight).
  const day0 = chargeDayGiven == null ? billingDay(start) : chargeDayGiven;
  if (!Number.isInteger(day0) || day0 < 1 || day0 > 30) throw new PricingError('bad_schedule', 'the billing day must be 1–30');
  for (let i = 1; i < payments; i++) {
    const index = month - 1 + i;
    const y = year + Math.floor(index / 12);
    const mo = (index % 12) + 1;
    dates.push(`${y}-${pad(mo)}-${pad(Math.min(day0, daysInMonth(y, mo)))}`);
  }
  return dates;
}

// '₩2,690,000', '$2,299', '$19.50'. Negative amounts keep their sign in front: '-₩10,000'.
function formatMoney(amount, currency) {
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  if (currency === 'USD') {
    const dollars = Math.floor(abs / 100).toLocaleString('en-US');
    const cents = abs % 100;
    return `${sign}$${dollars}${cents ? '.' + pad(cents) : ''}`;
  }
  return `${sign}₩${abs.toLocaleString('en-US')}`;
}

module.exports = { CURRENCIES, VAT_RATE, PricingError, vatSplit, vatRule, vatGroups, instalmentPlan, discountedPlan, saleState, promotionState, atTime, priceOptions, optionOf, options, quote, addonChoices, priceIn, compareIn, billingDay, weekday, chargeDay, PERIODS, periodOf, schedule, formatMoney };
