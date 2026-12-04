/*
 * shop-price.js: a sales page's price section, read from its product in the Shop admin (Alex, 2026-12-02).
 * GET /api/shop?action=product&slug=… (api/_lib/shop/public-price.js). The HTML already holds the prices as they were
 * when the page was written, so it reads correctly without JavaScript or if the request fails; this keeps it in step
 * with the product (prices, instalment plan, promotion) and switches at a promotion's start and end by itself.
 *
 * Markup (any element inside <… data-shop-product="<slug>">):
 *   data-shop="price"         price now (pay in full)           data-shop="compare"      the crossed-out price (hidden when none)
 *   data-shop="saving"        compare − price (hidden if none)  data-shop="plan-first" | "plan-monthly" | "plan-payments" | "plan-total"
 *   data-shop="plan-compare"  crossed-out price of the plan: the pay-in-full one crossed out, else the pay-in-full price
 *   data-shop="plan-saving"   plan-compare − plan total         data-shop="ends"         the promotion's last day
 *   data-shop="countdown"     <b data-u="d|h|m|s"> to the promotion's end (hidden without one)
 *   data-shop-cur="usd"       dollars instead of won            data-shop-option="<key>" a pricing option's prices
 *   data-shop-format="man"    "50만 원" (whole 만 only); on "ends": "datetime" adds the time, "long" = "12월 8일 화요일 KST 자정"          data-shop-text="{} 할인"  the value inside a text
 *   data-shop-show="promo" | "no-promo" | "open" | "plan"   shown only while a promotion runs / doesn't / the product is
 *                             on sale / its instalment plan is sold
 *   data-shop-href="full" | "instalment"   the link becomes the checkout while that is on sale (else it is left as is)
 * Test a time with ?shop-now=2026-12-07T00:00:00%2B09:00.
 */
(function () {
  'use strict';
  var roots = document.querySelectorAll('[data-shop-product]');
  if (!roots.length || !window.fetch) return;
  var q = /[?&]shop-now=([^&]+)/.exec(location.search);
  var test = q ? Date.parse(decodeURIComponent(q[1])) : NaN;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  function won(n) { return '₩' + Number(n).toLocaleString('en-US'); }
  function money(n, cur) {
    if (cur !== 'usd') return won(n);
    var c = n % 100;
    return '$' + Math.floor(n / 100).toLocaleString('en-US') + (c ? '.' + (c < 10 ? '0' : '') + c : '');
  }
  function format(n, el) {
    var cur = el.getAttribute('data-shop-cur') === 'usd' ? 'usd' : 'krw';
    if (el.getAttribute('data-shop-format') === 'man' && cur === 'krw' && n % 10000 === 0) return (n / 10000).toLocaleString('en-US') + '만 원';
    return money(n, cur);
  }
  // The promotion's last day: one that ends at 00:00 ended the day before (Seoul time).
  // data-shop-format="long" (Alex, 2026-12-04): "12월 8일 화요일 KST 자정" for an end at 00:00, else "… KST 18:00".
  function seoulDay(iso, withTime, long) {
    var d = new Date(Date.parse(iso) - 1000 + 9 * 3600 * 1000);
    if (long) {
      var end = new Date(Date.parse(iso) + 9 * 3600 * 1000);
      var at = end.getUTCHours() === 0 && end.getUTCMinutes() === 0 ? '자정' : ('0' + end.getUTCHours()).slice(-2) + ':' + ('0' + end.getUTCMinutes()).slice(-2);
      return (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일 ' + DAYS[d.getUTCDay()] + '요일 KST ' + at;
    }
    var s = (d.getUTCMonth() + 1) + '월 ' + d.getUTCDate() + '일(' + DAYS[d.getUTCDay()] + ')';
    if (withTime) s += ' ' + ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2);
    return s;
  }
  function put(el, value) {
    if (value == null) { el.hidden = true; return; }
    var t = el.getAttribute('data-shop-text');
    el.textContent = t ? t.replace('{}', value) : value;
    el.hidden = false;
  }

  // The prices of one pay-in-full choice: the product's, or one of its options'.
  function pairOf(set, el) {
    var cur = el.getAttribute('data-shop-cur') === 'usd' ? 'usd' : 'krw';
    var key = el.getAttribute('data-shop-option');
    if (key) { var o = (set.options || []).filter(function (x) { return x.key === key; })[0]; return o ? o[cur] : null; }
    return set[cur];
  }

  function render(root, data, promoOn) {
    var set = promoOn || !data.regular ? data.current : data.regular;
    Array.prototype.forEach.call(root.querySelectorAll('[data-shop]'), function (el) {
      var what = el.getAttribute('data-shop'), p = pairOf(set, el), plan = set.plan;
      var planCompare = plan ? (set.krw && (set.krw.compare || set.krw.price)) : null;
      if (planCompare != null && plan && planCompare <= plan.total) planCompare = null;
      switch (what) {
        case 'price': return put(el, p ? format(p.price, el) : null);
        case 'compare': return put(el, p && p.compare ? format(p.compare, el) : null);
        case 'saving': return put(el, p && p.compare ? format(p.compare - p.price, el) : null);
        case 'plan-first': return put(el, plan ? format(plan.first, el) : null);
        case 'plan-monthly': return put(el, plan ? format(plan.monthly, el) : null);
        case 'plan-payments': return put(el, plan ? String(plan.payments) : null);
        case 'plan-total': return put(el, plan ? format(plan.total, el) : null);
        case 'plan-compare': return put(el, planCompare != null ? format(planCompare, el) : null);
        case 'plan-saving': return put(el, planCompare != null ? format(planCompare - plan.total, el) : null);
        case 'ends': return put(el, promoOn ? seoulDay(data.promotion.ends_at, el.getAttribute('data-shop-format') === 'datetime', el.getAttribute('data-shop-format') === 'long') : null);
        default: return null;
      }
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-shop-show]'), function (el) {
      var w = el.getAttribute('data-shop-show');
      el.hidden = !(w === 'promo' ? promoOn : w === 'no-promo' ? !promoOn : w === 'open' ? data.open : w === 'plan' ? Boolean(data.checkout.instalment) : true);
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-shop-href]'), function (el) {
      var to = data.checkout[el.getAttribute('data-shop-href') === 'instalment' ? 'instalment' : 'full'];
      if (to) el.setAttribute('href', to);
    });
  }

  function countdown(root, end, now, done) {
    var cds = root.querySelectorAll('[data-shop="countdown"]');
    function pad(n) { return (n < 10 ? '0' : '') + n; }
    function tick() {
      var left = Math.max(0, Math.floor((end - now()) / 1000));
      Array.prototype.forEach.call(cds, function (cd) {
        var u = function (k) { return cd.querySelector('[data-u="' + k + '"]'); };
        if (u('d')) u('d').textContent = Math.floor(left / 86400);
        if (u('h')) u('h').textContent = pad(Math.floor(left % 86400 / 3600));
        if (u('m')) u('m').textContent = pad(Math.floor(left % 3600 / 60));
        if (u('s')) u('s').textContent = pad(left % 60);
        cd.hidden = left <= 0;
      });
      if (left <= 0) { clearInterval(timer); done(); }
    }
    var timer = setInterval(tick, 1000);
    tick();
  }

  function load(slug, list) {
    fetch('/api/shop?action=product&slug=' + encodeURIComponent(slug), { headers: { accept: 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        // The server's clock (or the test time) decides, not the visitor's.
        var offset = (isNaN(test) ? Date.parse(data.now) : test) - Date.now();
        function now() { return Date.now() + offset; }
        var promo = data.promotion;
        var end = promo && promo.state === 'active' ? Date.parse(promo.ends_at) : NaN;
        var on = !isNaN(end) && now() < end;
        list.forEach(function (root) {
          render(root, data, on);
          if (on) countdown(root, end, now, function () { render(root, data, false); });
          else Array.prototype.forEach.call(root.querySelectorAll('[data-shop="countdown"]'), function (cd) { cd.hidden = true; });
        });
        // A promotion that starts later: ask again just after it starts (the answer is cached 30 seconds).
        if (promo && promo.state === 'scheduled') {
          var wait = Date.parse(promo.starts_at) - now() + 35000;
          if (wait > 0 && wait < 2147483647) setTimeout(function () { load(slug, list); }, wait);
        }
      })
      .catch(function () { /* the page keeps the prices it was written with */ });
  }

  var bySlug = {};
  Array.prototype.forEach.call(roots, function (root) {
    var slug = root.getAttribute('data-shop-product');
    if (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) (bySlug[slug] = bySlug[slug] || []).push(root);
  });
  Object.keys(bySlug).forEach(function (slug) { load(slug, bySlug[slug]); });
})();
