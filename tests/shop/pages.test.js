// The checkout and thank-you pages (HTML), the ActiveCampaign updates of a purchase, and the Telegram message.
const test = require('node:test');
const assert = require('node:assert/strict');
const page = require('../../api/_lib/shop/page.js');
const orders = require('../../api/_lib/shop/orders.js');
const sync = require('../../api/_lib/shop/sync.js');
const notify = require('../../api/_lib/shop/notify.js');
const copy = require('../../api/_lib/shop/copy.ko.js');

const EVIL = '<script>alert(1)</script>"\'><img src=x onerror=alert(2)>';
const product = {
  id: 1, slug: 'nsmb', name: '내성만방 프로그램', status: 'open', price_krw: 2690000, price_usd: 229900,
  instalment_first: 930000, instalment_monthly: 930000, instalment_count: 2, usd_vat: 'taxable',
  purchase_tag: 'purchased_nsmb_03_202701', extra_tags: ['customer'], content: { summary: '12주 라이브 프로그램', included: ['라이브 그룹 코칭', '프라이빗 커뮤니티'], image: '/assets/img/shop/nsmb.webp', thanks: '첫 줄\n둘째 줄', page: '/nsmb' },
};
const offers = orders.offers(product);
const order = {
  id: 9, number: 100042, token: 'abcdefghijklmnopqrstuv', product_id: 1, product_name: '내성만방 프로그램', currency: 'KRW', plan: 'full',
  total: 2690000, due_today: 2690000, status: 'paid', paid_at: '2026-11-11T03:00:00Z', tracked_at: null, customer_id: 4,
  billing: { name: '김지연', email: 'j@example.com', phone: '01012345678' },
};
const dataOf = (html) => JSON.parse(/<script type="application\/json" id="co-data">([\s\S]*?)<\/script>/.exec(html)[1]);

test('only the payment methods this deployment has keys for are offered', () => {
  assert.deepEqual(orders.offers(product, ['ciderpay']).map((o) => o.currency), ['KRW']);
  assert.deepEqual(orders.offers(product, ['paypal']).map((o) => o.currency), ['USD']);
  assert.deepEqual(orders.offers(product, []), []);
});

test('while the shop doesn’t sell instalment plans, the checkout only offers pay-in-full', () => {
  assert.deepEqual(offers.map((o) => `${o.currency} ${o.plan} ${o.provider} ${o.dueToday}`), ['KRW full ciderpay 2690000', 'USD full paypal 229900']);
});

test('checkout page: the product, the price and a form that works without JavaScript', () => {
  const html = page.checkoutPage({ product, offers, currency: 'KRW' });
  assert.match(html, /<form class="co-form" id="co-form" method="post" action="\/api\/shop\?action=order" novalidate data-currency="KRW">/);
  assert.match(html, /<input type="hidden" name="slug" value="nsmb">/);
  assert.match(html, /<input type="hidden" name="shown_currency" value="KRW">/);
  assert.match(html, /<input type="hidden" name="plan" value="full">/);
  // The payment method is a choice between card (won) and PayPal (dollars), card picked.
  assert.match(html, /<input type="radio" name="currency" id="co-method-card" value="KRW" checked>/);
  assert.match(html, /<input type="radio" name="currency" id="co-method-paypal" value="USD">/);
  assert.ok(html.includes('<span class="co-choice__name">신용/체크카드</span>') && html.includes('<span class="co-choice__name">PayPal</span>'));
  assert.ok(!html.includes('안전 결제'), 'no secure-payment pill');
  assert.ok(!html.includes('name="option"'), 'no pricing options for a product without them');
  assert.ok(html.includes('내성만방 프로그램'));
  assert.ok(html.includes('₩2,690,000 결제하기'));
  assert.ok(html.includes('부가세 ₩244,545 포함'));
  assert.ok(html.includes('라이브 그룹 코칭'));
  assert.ok(!html.includes('930,000'), 'the instalment plan is not offered yet');
  assert.equal((html.match(/<h1/g) || []).length, 1);
  for (const name of ['name', 'email', 'phone', 'postcode', 'address1', 'address2']) {
    assert.match(html, new RegExp(`<label for="co-${name}">`), name);
    assert.match(html, new RegExp(`<input id="co-${name}" name="${name}"`), name);
  }
  // The address's country, Korea first and chosen.
  assert.match(html, /<select id="co-country" name="country" autocomplete="country" required[^>]*>\s*<option value="KR" selected>대한민국<\/option>/);
  // The phone's country: a labelled list, Korea chosen, the number field beside it.
  assert.match(html, /<label class="sr-only" for="co-phone_cc">국가 번호<\/label>\s*<select id="co-phone_cc" name="phone_cc"/);
  assert.match(html, /<option value="KR" data-dial="82" selected>대한민국 \+82<\/option>/);
  assert.match(html, /<option value="US" data-dial="1">/);
  assert.match(html, /<option value="AU" data-dial="61">/);
  assert.equal((html.match(/ selected>/g) || []).length, 2, 'one country chosen in each list');
  assert.ok(html.includes(copy.consent), 'the published consent line is the default');
  assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive">/);
  assert.ok(html.includes('GTM-MK4FNWNV'));
  assert.ok(html.includes('사업자등록번호 : 708-81-01999'), 'legal business details from the site footer');
  assert.ok(html.includes('<header class="site-header">') && html.includes('<footer class="site-footer">'), 'the site’s own header and footer');
  assert.ok(html.includes('/assets/css/header.css') && html.includes('/assets/css/footer.css'));
  assert.match(html, /<h1 class="co-title">내성만방 프로그램<\/h1>/);
  assert.deepEqual([...html.matchAll(/<span class="co-step__n" aria-hidden="true">(\d)<\/span>([^<]+)/g)].map((m) => m[1] + m[2]), ['1내 정보', '2주소', '3결제 방법']);
  assert.ok(html.indexOf('co-order__title') < html.indexOf('id="co-pay"'), 'the order and its total sit right above the button');
  assert.ok(html.includes('₩2,690,000 결제하기 →'));
  const data = dataOf(html);
  assert.equal(data.slug, 'nsmb');
  assert.deepEqual(data.options, [{ key: '', label: '', KRW: 2690000, USD: 229900 }]);
  assert.deepEqual(data.vatRule, { KRW: 'taxable', USD: 'taxable' });
  // The order's lines that checkout.js keeps up to date when the method changes.
  assert.ok(html.includes('<span data-main-amount>₩2,690,000</span>') && html.includes('<strong data-total>₩2,690,000</strong>'));
});

test('beside the form: what you get, the guarantee and reviews, only when the product has them', () => {
  const rich = { ...product, content: { ...product.content, guarantee: '14일 전액 환불 보장\n조건이 있어요.', testimonials: [{ text: '인생의 마스터 키를 쥔 기분.\n정말로요', name: '유00' }, { text: '이름 없는 후기', name: '' }] } };
  let html = page.checkoutPage({ product: rich, offers, currency: 'KRW' });
  assert.ok(html.includes('<h2 class="co-side__title" id="co-g-title">14일 전액 환불 보장</h2>') && html.includes('<p>조건이 있어요.</p>'));
  assert.ok(html.includes('인생의 마스터 키를 쥔 기분.<br>정말로요') && html.includes('<figcaption>유00</figcaption>'));
  assert.equal((html.match(/<figure class="co-review">/g) || []).length, 2);
  assert.equal((html.match(/<figcaption/g) || []).length, 1, 'no empty name line');
  assert.ok(html.includes('src="/assets/img/shop/nsmb.webp"') && /<img class="co-side__img"[^>]*width="\d+" height="\d+" loading="lazy"/.test(html));
  // What's included: plain lines (older products) are titles; entries have a title and a paragraph.
  assert.ok(html.includes('<h2 class="co-side__title" id="co-inc-title">포함 내용</h2>') && html.includes('<p class="co-inc__name">라이브 그룹 코칭</p>'));
  html = page.checkoutPage({ product: { ...product, content: { included_title: '이 모든 걸 받아요', included: [{ title: '8주 라이브', text: '매주 화요일.\n\n녹화본 제공.' }, { title: '커뮤니티', text: '' }] } }, offers, currency: 'KRW' });
  assert.ok(html.includes('id="co-inc-title">이 모든 걸 받아요</h2>'));
  assert.ok(html.includes('<p class="co-inc__name">8주 라이브</p><p class="co-inc__text">매주 화요일.</p><p class="co-inc__text">녹화본 제공.</p>'));
  assert.ok(html.includes('<p class="co-inc__name">커뮤니티</p></div>'), 'no empty paragraph');
  // nothing set: nothing empty
  html = page.checkoutPage({ product: { ...product, content: {} }, offers, currency: 'KRW' });
  assert.ok(!html.includes('co-inc') && !html.includes('co-reviews') && !html.includes('co-sub') && !html.includes('co-side__img'));
  // the shop-wide guarantee line (Settings) is used when the product has none
  html = page.checkoutPage({ product: { ...product, content: {} }, offers, currency: 'KRW', settings: { checkout_texts: { guarantee: '환불 보장' } } });
  assert.ok(html.includes('id="co-g-title">환불 보장</h2>'));
});

test('checkout page in USD: PayPal picked, a country list in Korean, dollars', () => {
  const html = page.checkoutPage({ product, offers, currency: 'USD', settings: { checkout_texts: { paypal_instalments: 'PayPal 화면에서 분할 결제를 선택할 수 있는 경우가 있어요.' } } });
  assert.ok(html.includes('$2,299 결제하기'));
  assert.ok(html.includes('<option value="US">미국</option>'));
  assert.ok(html.includes('PayPal 화면에서 분할 결제를 선택할 수 있는 경우가 있어요.'));
  assert.match(html, /<input type="radio" name="currency" id="co-method-paypal" value="USD" checked>/);
  assert.match(html, /<input type="radio" name="currency" id="co-method-card" value="KRW">/);
  assert.match(html, /<input type="hidden" name="shown_currency" value="USD">/);
  assert.ok(html.includes('co-pay--paypal'));
  // The address search is there for a Korean address, whichever the method.
  assert.ok(html.includes('id="co-kakao"'));
  // Only the methods this site can take: with PayPal only, no card choice.
  const only = page.checkoutPage({ product, offers: orders.offers(product, ['paypal']), currency: 'USD' });
  assert.ok(!only.includes('co-method-card') && only.includes('co-method-paypal'));
});

test('a buyer abroad: their country comes back, the postcode is optional', () => {
  const html = page.checkoutPage({ product, offers, currency: 'USD', values: { country: 'AU', postcode: '2000' }, errors: { address1: 'address1_required' }, problem: 'invalid' });
  assert.match(html, /<option value="AU" selected>오스트레일리아<\/option>|<option value="AU" selected>호주<\/option>/);
  assert.match(html, /<label for="co-postcode">우편번호 \(선택\)<\/label>/);
  assert.doesNotMatch(html, /<input id="co-postcode"[^>]*required/);
  const kr = page.checkoutPage({ product, offers, currency: 'USD' });
  assert.match(kr, /<input id="co-postcode"[^>]*maxlength="5" pattern="\[0-9\]\{5\}" required/);
});

test('pricing options: picked right before the payment method, each with its prices, the first picked', () => {
  const opt = { ...product, instalment_first: null, instalment_monthly: null, instalment_count: null, price_options: [
    { key: 'basic', label: '기본', note: '', price_krw: 2690000, price_usd: 229900, compare_krw: null, compare_usd: null, tag: '' },
    { key: 'vip', label: 'VIP', note: '1:1 코칭 2회 포함', price_krw: 3990000, price_usd: 329900, compare_krw: 4990000, compare_usd: null, tag: 'nsmb_vip' },
  ] };
  const html = page.checkoutPage({ product: opt, offers: orders.offers(opt), currency: 'KRW' });
  assert.deepEqual([...html.matchAll(/<span class="co-step__n" aria-hidden="true">(\d)<\/span>([^<]+)/g)].map((m) => m[1] + m[2]), ['1내 정보', '2주소', '3옵션 선택', '4결제 방법']);
  assert.match(html, /<input type="radio" name="option" id="co-option-basic" value="basic" checked>/);
  assert.match(html, /<input type="radio" name="option" id="co-option-vip" value="vip">/);
  assert.ok(html.includes('1:1 코칭 2회 포함'));
  assert.ok(html.includes('<span class="co-money" data-cur="KRW"><s><span class="sr-only">정가 </span>₩4,990,000</s> <strong><span class="sr-only">판매가 </span>₩3,990,000</strong></span>'), 'regular price crossed out, in won');
  assert.ok(!html.includes('$4,990'), 'no regular dollar price where none is set');
  assert.ok(html.includes('<span class="co-money" data-cur="USD" hidden><strong>$3,299</strong></span>'), 'the dollar price is there, hidden until PayPal is picked, without a regular price it doesn’t have');
  assert.ok(html.includes('<dt data-main-name>내성만방 프로그램 · 기본</dt>'));
  assert.ok(html.includes('₩2,690,000 결제하기'));
  assert.deepEqual(dataOf(html).options, [{ key: 'basic', label: '기본', KRW: 2690000, USD: 229900 }, { key: 'vip', label: 'VIP', KRW: 3990000, USD: 329900 }]);
  // After a failed submit the option picked stays picked, and is what the total says.
  const again = page.checkoutPage({ product: opt, offers: orders.offers(opt), currency: 'KRW', values: { option: 'vip' } });
  assert.match(again, /id="co-option-vip" value="vip" checked>/);
  assert.ok(again.includes('₩3,990,000 결제하기') && again.includes('내성만방 프로그램 · VIP'));
  // An option that no longer exists falls back to the first.
  assert.match(page.checkoutPage({ product: opt, offers: orders.offers(opt), currency: 'KRW', values: { option: 'gone' } }), /id="co-option-basic" value="basic" checked>/);
});

test('what the buyer typed comes back after an error, with the message next to the field', () => {
  const html = page.checkoutPage({ product, offers, currency: 'KRW', values: { name: '김지연', email: 'wrong', phone: '010' }, errors: { email: 'email_invalid', phone: 'phone_invalid' }, problem: 'invalid' });
  assert.ok(html.includes('value="김지연"'));
  assert.ok(html.includes(copy.errors.email_invalid));
  assert.ok(html.includes(copy.errors.phone_invalid));
  // A buyer who chose another country gets it back with their number.
  const again = page.checkoutPage({ product, offers, currency: 'KRW', values: { phone_cc: 'AU', phone: '0412' }, errors: { phone: 'phone_invalid_intl' }, problem: 'invalid' });
  assert.match(again, /<option value="AU" data-dial="61" selected>/);
  assert.ok(!/<option value="KR" data-dial="82" selected>/.test(again));
  assert.ok(again.includes('<span class="co-phone__shown" aria-hidden="true">+61</span>'));
  assert.ok(html.includes(copy.problems.invalid));
  assert.match(html, /<input id="co-email"[^>]*aria-invalid="true"/);
  assert.doesNotMatch(html, /<input id="co-name"[^>]*aria-invalid/);
});

test('nothing typed by a buyer or stored on a product can inject markup', () => {
  const evilProduct = { ...product, name: EVIL, content: { summary: EVIL, included: [EVIL], thanks: EVIL, image: 'javascript:alert(1)', page: 'javascript:alert(1)', guarantee: EVIL + '\n' + EVIL, testimonials: [{ text: EVIL, name: EVIL }] } };
  const pages = [
    page.checkoutPage({ product: evilProduct, offers: orders.offers(evilProduct), currency: 'KRW', values: { name: EVIL, email: EVIL, phone: EVIL, postcode: EVIL, address1: EVIL, address2: EVIL }, query: { utm_source: EVIL, utm_campaign: '"><script>x</script>' }, settings: { checkout_texts: { consent: EVIL, guarantee: EVIL, secure_note: EVIL } } }),
    page.checkoutPage({ product: evilProduct, offers: orders.offers(evilProduct), currency: 'USD', values: { country: EVIL }, settings: { checkout_texts: { paypal_instalments: EVIL } } }),
    page.closedPage({ product: evilProduct, reason: 'ended' }),
    page.completePage({ order: { ...order, product_name: EVIL, billing: { name: EVIL } }, product: evilProduct, receiptUrl: 'javascript:alert(1)' }),
    page.completePage({ order: { ...order, status: 'awaiting_payment', paid_at: null, product_name: EVIL }, product: evilProduct }),
  ];
  for (const html of pages) {
    // Our own scripts are the only <script> elements; the hostile text only ever appears escaped.
    const withoutOurs = html.replace(/<script type="application\/json" id="co-data">[\s\S]*?<\/script>/g, '').replace(/<script[^>]*src="[^"]*"[^>]*><\/script>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '');
    assert.ok(!/<script/i.test(withoutOurs), 'no injected script element');
    assert.ok(!/<img src=x/i.test(html), 'no injected element');
    assert.ok(!html.includes('href="javascript:'), 'no javascript: link');
    assert.ok(!html.includes('src="javascript:'), 'no javascript: image');
    const m = /<script type="application\/json" id="co-data">([\s\S]*?)<\/script>/.exec(html);
    if (m) { assert.ok(!m[1].includes('<'), 'JSON in the page never contains a raw <'); JSON.parse(m[1]); }
  }
});

test('the consent line keeps links to this site only', () => {
  assert.equal(page.consentHtml(''), page.consentHtml(copy.consent));
  assert.ok(page.consentHtml('').includes('<a href="/terms-and-conditions" target="_blank" rel="noopener">이용 약관</a>'));
  const out = page.consentHtml('동의 <a href="https://evil.example">x</a> <a href="/privacy-policy" onclick="x()">정책</a> <b>굵게</b>');
  assert.ok(out.includes('<a href="/privacy-policy" target="_blank" rel="noopener">정책</a>'));
  assert.ok(!out.includes('evil.example">'));
  assert.ok(!out.includes('onclick'));
  assert.ok(out.includes('&lt;b&gt;'));
});

test('a product that is not on sale gets a clear page, not a form', () => {
  for (const [reason, text] of [['not_started', copy.closed.notStarted], ['ended', copy.closed.ended], ['closed', copy.closed.closed]]) {
    const html = page.closedPage({ product, reason });
    assert.ok(html.includes(text));
    assert.ok(!html.includes('<form'));
    assert.ok(html.includes('href="/nsmb"'));
  }
});

test('thank-you page: paid', () => {
  const html = page.completePage({ order, product, receiptUrl: 'https://ciderpay.com/receipt/1' });
  assert.ok(html.includes(copy.complete.paidTitle));
  assert.ok(html.includes('김지연님, 감사합니다.'));
  assert.ok(html.includes('100042'));
  assert.ok(html.includes('₩2,690,000'));
  assert.ok(html.includes('2026년 11월 11일'));
  assert.ok(html.includes('href="https://ciderpay.com/receipt/1"'));
  assert.ok(html.includes('첫 줄<br>둘째 줄'));
  const data = dataOf(html);
  assert.deepEqual(data.purchase, { transaction_id: '100042', value: 2690000, tax: 244545, currency: 'KRW', items: [{ item_id: 'nsmb', item_name: '내성만방 프로그램', price: 2690000, quantity: 1 }] });
  // The purchase event carries no personal data.
  assert.ok(!JSON.stringify(data.purchase).includes('김지연') && !JSON.stringify(data.purchase).includes('example.com'));
  // The order token is taken out of the address before Google Tag Manager loads.
  assert.ok(html.indexOf("history.replaceState(null,'',u.pathname)") < html.indexOf('googletagmanager.com/gtm.js'));
  assert.ok(html.indexOf("history.replaceState") > 0);
});

test('thank-you page: no thank-you text and no receipt means no line and no link', () => {
  for (const thanks of [undefined, '', '   ']) {
    const html = page.completePage({ order, product: { ...product, content: { ...product.content, thanks } } });
    assert.ok(!html.includes('class="co-thanks"'));
    assert.ok(!html.includes(copy.complete.receipt));
  }
  // Only an https address becomes a link.
  for (const receiptUrl of ['', 'http://ciderpay.com/r/1', 'ciderpay.com/r/1']) {
    assert.ok(!page.completePage({ order, product, receiptUrl }).includes(copy.complete.receipt));
  }
});

test('thank-you page: the purchase event is only offered once', () => {
  assert.equal(dataOf(page.completePage({ order: { ...order, tracked_at: '2026-11-11T03:01:00Z' }, product })).purchase, null);
});

test('thank-you page: USD amounts in dollars for analytics', () => {
  const usd = { ...order, currency: 'USD', total: 229900, due_today: 229900 };
  const data = dataOf(page.completePage({ order: usd, product }));
  assert.equal(data.purchase.value, 2299);
  assert.equal(data.purchase.tax, 209);
  assert.equal(data.purchase.currency, 'USD');
  assert.equal(dataOf(page.completePage({ order: usd, product: { ...product, usd_vat: 'zero' } })).purchase.tax, 0);
});

test('thank-you page: waiting, slow, ended, refunded, unknown', () => {
  const waiting = { ...order, status: 'awaiting_payment', paid_at: null };
  let html = page.completePage({ order: waiting, product, tries: 2 });
  assert.ok(html.includes(copy.complete.pendingTitle));
  assert.match(html, /<noscript><meta http-equiv="refresh" content="4;url=\/checkout\/complete\?o=abcdefghijklmnopqrstuv&amp;n=3"><\/noscript>/);
  assert.equal(dataOf(html).complete, 'pending');
  assert.ok(!html.includes(copy.complete.paidTitle));

  html = page.completePage({ order: waiting, product, tries: 8, slow: true });
  assert.ok(html.includes(copy.complete.slowTitle));
  assert.ok(!html.includes('http-equiv="refresh"'), 'stops reloading itself');
  assert.ok(html.includes('href="/checkout/nsmb"'), 'offers to pay again');

  html = page.completePage({ order: { ...waiting, status: 'expired' }, product });
  assert.ok(html.includes(copy.complete.endedTitle));
  html = page.completePage({ order: { ...order, status: 'refunded' }, product });
  assert.ok(html.includes(copy.complete.refundedTitle));
  assert.ok(!html.includes(copy.complete.paidTitle));
  html = page.completePage({ order: null });
  assert.ok(html.includes(copy.complete.missingTitle));
  assert.ok(!html.includes('co-data'));
});

test('JSON embedded in a page cannot break out of its script element', () => {
  const out = page.json({ a: '</script><script>alert(1)</script>', b: '<!--', c: ' ' });
  assert.ok(!out.includes('<') && !out.includes('>'));
  assert.deepEqual(JSON.parse(out), { a: '</script><script>alert(1)</script>', b: '<!--', c: ' ' });
});

// ---------- ActiveCampaign and Telegram ----------
test('a paid order queues the contact, the product’s tags and the order fields, each once', () => {
  const ops = sync.purchaseOps(order, product, { receiptUrl: 'https://ciderpay.com/receipt/1' });
  assert.deepEqual(ops.map((o) => `${o.op}:${o.payload.tag || ''}`), ['contact:', 'tag_add:purchased_nsmb_03_202701', 'tag_add:customer', 'fields:']);
  assert.equal(new Set(ops.map((o) => o.dedupe)).size, ops.length);
  assert.ok(ops.every((o) => o.dedupe.startsWith('o9:')));
  assert.deepEqual(ops[3].payload.fields, { ORDER_NUMBER: '100042', ORDER_PRODUCT: '내성만방 프로그램', ORDER_DATE: '2026-11-11', ORDER_TOTAL: '₩2,690,000', ORDER_PLAN: '일시불', ORDER_RECEIPT_URL: 'https://ciderpay.com/receipt/1' });
  assert.deepEqual(Object.keys(ops[3].payload.fields), sync.ORDER_FIELDS);
  // no purchase tag set, a repeated tag, blanks: no empty or duplicate tag is ever sent
  const none = sync.purchaseOps(order, { ...product, purchase_tag: '', extra_tags: ['customer', ' customer ', ''] });
  assert.deepEqual(none.filter((o) => o.op === 'tag_add').map((o) => o.payload.tag), ['customer']);
});

test('retries wait longer each time, up to 12 hours', () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => sync.backoffMs(n) / 60000), [5, 10, 20, 40]);
  assert.equal(sync.backoffMs(30), 12 * 60 * 60 * 1000);
});

test('Telegram: the payment message, test payments marked, every chat, the token never logged', async () => {
  assert.equal(notify.paidText(order, '신한카드'), "You've got MONEY!\nYAY!! Paid ₩2,690,000 🎉 (신한카드)\n김지연 - 내성만방 프로그램 [100042]");
  const token = '123456789:AAEexampleexampleexampleexampleexam';
  const env = { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_IDS: '111222333, -1001234567890, not-a-chat' };
  assert.deepEqual(notify.chats(env), ['111222333', '-1001234567890']);
  assert.equal(notify.configured(env), true);
  assert.equal(notify.configured({ TELEGRAM_BOT_TOKEN: 'nonsense', TELEGRAM_CHAT_IDS: '111222333' }), false);
  const calls = [];
  const fetchImpl = async (url, init) => { const b = JSON.parse(init.body); calls.push({ url, chat: b.chat_id, text: b.text }); return { ok: true }; };
  assert.equal(await notify.paid(order, 'PayPal', { notifications: { paid: true } }, { fetchImpl, env }), 2);
  assert.equal(calls[0].url, `https://api.telegram.org/bot${token}/sendMessage`);
  assert.deepEqual(calls.map((c) => c.chat), ['111222333', '-1001234567890']);
  assert.ok(calls[0].text.startsWith('[TEST] '), 'outside production a payment is marked as a test');
  await notify.paid(order, 'PayPal', { notifications: { paid: true } }, { fetchImpl, env: { ...env, VERCEL_ENV: 'production' } });
  assert.ok(calls[2].text.startsWith("You've got MONEY!"));
  assert.equal(await notify.paid(order, 'PayPal', { notifications: { paid: false } }, { fetchImpl, env }), 0, 'switched off in settings');
  assert.equal(await notify.send('x', { fetchImpl, env: {} }), 0, 'no bot: nothing sent');
  // A failure never throws, and the logged error never contains the token (it is in the address).
  const logged = [];
  const orig = console.error;
  console.error = (...a) => logged.push(a.join(' '));
  try {
    assert.equal(await notify.send('x', { fetchImpl: async () => ({ ok: false, status: 401 }), env }), 2);
    assert.equal(await notify.send('x', { fetchImpl: async () => { throw new Error('down'); }, env }), 2);
  } finally { console.error = orig; }
  assert.ok(logged.length === 4 && logged.every((l) => !l.includes(token)));
});

test('checkout page without the address: no 주소 step, the steps numbered 1, 2 instead of 1, 2, 3', () => {
  const steps = (html) => [...html.matchAll(/<span class="co-step__n" aria-hidden="true">(\d+)<\/span>([^<]+)<\/legend>/g)].map((m) => `${m[1]} ${m[2]}`);
  const withAddress = page.checkoutPage({ product, offers, currency: 'KRW' });
  assert.deepEqual(steps(withAddress), [`1 ${copy.sections.me}`, `2 ${copy.sections.address}`, `3 ${copy.sections.method}`]);
  const html = page.checkoutPage({ product: { ...product, ask_address: false }, offers, currency: 'KRW' });
  assert.deepEqual(steps(html), [`1 ${copy.sections.me}`, `2 ${copy.sections.method}`]);
  for (const name of ['country', 'postcode', 'address1', 'address2']) assert.ok(!html.includes(`name="${name}"`), name);
  assert.ok(!html.includes('id="co-kakao"') && !html.includes('id="co-search"'));
  assert.match(html, /<input id="co-name" name="name"/);
  // With pricing options the option step follows: 1, 2, 3.
  const opts = { ...product, ask_address: false, price_options: [
    { key: 'a', label: '기본', price_krw: 2690000, price_usd: 229900 }, { key: 'b', label: 'VIP', price_krw: 3690000, price_usd: 299900 }] };
  assert.deepEqual(steps(page.checkoutPage({ product: opts, offers: orders.offers(opts), currency: 'KRW' })), [`1 ${copy.sections.me}`, `2 ${copy.sections.option}`, `3 ${copy.sections.method}`]);
});

test('checkout page during a promotion: its name and end, the regular price crossed out, the order at the promotion price', () => {
  const pricing = require('../../api/_lib/shop/pricing.js');
  const promoted = pricing.atTime({ ...product, promo_starts_at: '2026-12-01T00:00:00+09:00', promo_ends_at: '2026-12-07T00:00:00+09:00', promo: { label: '얼리버드 특가', price_krw: 2190000 } }, new Date('2026-12-03T00:00:00+09:00'));
  const html = page.checkoutPage({ product: promoted, offers: orders.offers(promoted, undefined, { instalments: true }), currency: 'KRW' });
  assert.match(html, /<span class="co-promo__label">얼리버드 특가<\/span> <span>12월 6일\(일\) 23:59까지<\/span>/);
  assert.ok(html.includes('<span data-main-amount>₩2,190,000</span>'));
  assert.match(html, /<s class="co-order__was" data-full-only><span data-cur="KRW"><span class="sr-only">정가 <\/span>₩2,690,000<\/span>/);
  // 일시불 shows the regular price crossed out; the plan is unchanged.
  assert.match(html, /<s><span class="sr-only">정가 <\/span>₩2,690,000<\/s> <strong data-plan-full>₩2,190,000<\/strong>/);
  // After it ends: no promotion anywhere.
  const after = pricing.atTime({ ...product, promo_starts_at: '2026-12-01T00:00:00+09:00', promo_ends_at: '2026-12-02T00:00:00+09:00', promo: { price_krw: 2190000 } });
  const html2 = page.checkoutPage({ product: after, offers: orders.offers(after), currency: 'KRW' });
  assert.ok(!html2.includes('co-promo') && !html2.includes('co-order__was'));
  assert.ok(html2.includes('<span data-main-amount>₩2,690,000</span>'));
});
