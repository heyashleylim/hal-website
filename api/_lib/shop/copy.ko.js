/*
 * Every Korean string a customer sees on the checkout and thank-you pages, in one place.
 * Register: 해요체, like the podcast pages (ashley-lim-voice: warm, never blaming, no emoji in forms).
 * Ashley's own lines (consent, guarantee, secure-payment note, PayPal instalments note, thank-you text) come
 * from the admin (Shop → Settings, and each product); the defaults here are only used while those are empty.
 */
const SUPPORT_EMAIL = 'hello@ashleylim.com';

const copy = {
  supportEmail: SUPPORT_EMAIL,
  skip: '본문으로 건너뛰기',
  title: '결제하기',

  summary: {
    title: '주문 요약',
    included: '포함 내용',
    price: '금액',
    total: '총 결제 금액',
    vat: (amount) => `부가세 ${amount} 포함`,
    show: '주문 내용 보기',
  },

  sections: { me: '내 정보', address: '주소', option: '옵션 선택', method: '결제 방법' },

  fields: {
    name: '이름',
    email: '이메일',
    emailHint: '주문과 수업 안내를 받을 주소예요.',
    phone: '휴대폰 번호',
    phoneCountry: '국가 번호',
    postcode: '우편번호',
    address1: '주소',
    address2: '상세 주소',
    address2Hint: '동·호수 등 (선택)',
    country: '국가',
    postcodeOptional: '우편번호 (선택)',
    search: '주소 검색',
    searchAgain: '주소 다시 검색',
    searchClose: '검색 닫기',
    searchTitle: '주소 검색',
    searchFailed: '주소 검색을 불러오지 못했어요. 주소를 직접 입력해 주세요.',
    chooseCountry: '국가를 선택해 주세요',
  },

  // The two payment methods. Card = won (CiderPay), PayPal = dollars: choosing one shows every price in its currency.
  methods: {
    card: '신용/체크카드',
    cardNote: '다음 화면에서 카드 정보를 입력해요. 원화(KRW)로 결제돼요.',
    paypal: 'PayPal',
    paypalNote: 'PayPal 계정 또는 해외 카드로, 달러(USD)로 결제해요.',
  },

  // Pricing options (기본 / VIP…): names, prices and notes come from the product in the admin.
  options: { regular: '정가', price: '판매가' },

  // A promotion running on the product (its name comes from the admin; this is the fallback and the end date).
  promo: { label: '특가', until: (when) => `${when}까지`, regular: '정가', price: '특가' },

  // Default consent line: the wording already published on the WooCommerce checkout (2026-11-10).
  consent: '구매를 진행하면 <a href="/terms-and-conditions" target="_blank" rel="noopener">이용 약관</a> 및 <a href="/privacy-policy" target="_blank" rel="noopener">개인정보 보호정책</a>에 동의하는 것입니다',

  // docs/DESIGN.md: a primary button's label ends in an arrow.
  pay: (amount) => `${amount} 결제하기 →`,
  side: { included: '포함 내용', reviews: '후기' }, // `included` is the default heading; a product can set its own

  // Add-ons offered on the checkout (Marie Forleo's "Popular add-ons" manner). The names, prices and texts of
  // each add-on come from its product in the admin.
  addons: {
    title: '추가 상품',
    add: '추가',
    added: '추가됨',
    addLabel: (name) => `${name} 주문에 추가`,
    more: '자세히 보기',
    remove: '빼기',
    removeLabel: (name) => `${name} 주문에서 빼기`,
    regular: '정가',
    price: '판매가',
  },
  paying: '결제 화면으로 이동하고 있어요…',

  // Coupons (phase 3). The toggle line is the one in docs/commerce-plan.md; the rest is new copy, to review.
  coupon: {
    toggle: '쿠폰이 있으신가요?',
    label: '쿠폰 코드',
    apply: '적용',
    applying: '확인 중…',
    remove: '쿠폰 빼기',
    applied: (code) => `${code} 쿠폰이 적용되었어요.`,
    line: (code) => `쿠폰 할인 (${code})`,
    notHere: '지금 선택하신 옵션이나 결제 방법에는 이 쿠폰이 적용되지 않아요.',
  },

  // Instalment plans (분할 결제, KRW card only), chosen in the payment step. "일시불 / 분할 결제" are the words of the
  // NSMB page; the rest is new copy (2026-11-20), to review.
  plan: {
    title: '결제 방식',
    full: '일시불',
    instalment: '분할 결제',
    todayPrice: (amount) => `오늘 ${amount}`,
    choiceNote: (day, monthly, count, total) => `이후 매월 ${day}일 ${monthly}씩 ${count}회 · 총 ${total}`,
    note: '다음 화면에서 카드를 등록하면 첫 결제가 바로 진행되고, 이후 매월 같은 날 자동으로 결제돼요.',
    today: '오늘 결제',
    monthly: (day, count) => `이후 매월 ${day}일 · ${count}회`,
    each: (amount) => `${amount}씩`,
    // A weekly plan (Alex, 2026-12-03, for tests): the same lines with 매주 and the weekday. New copy, to review.
    weekdays: ['월', '화', '수', '목', '금', '토', '일'],
    choiceNoteWeek: (day, monthly, count, total) => `이후 매주 ${day}요일 ${monthly}씩 ${count}회 · 총 ${total}`,
    noteWeek: '다음 화면에서 카드를 등록하면 첫 결제가 바로 진행되고, 이후 매주 같은 요일에 자동으로 결제돼요.',
    monthlyWeek: (day, count) => `이후 매주 ${day}요일 · ${count}회`,
  },

  // Field problems. Keys are the codes api/_lib/shop/validate.js returns.
  errors: {
    name_required: '이름을 입력해 주세요.',
    name_long: '이름이 너무 길어요. 60자 이내로 입력해 주세요.',
    email_required: '이메일을 입력해 주세요.',
    email_invalid: '이메일 주소를 다시 확인해 주세요.',
    phone_required: '휴대폰 번호를 입력해 주세요.',
    phone_invalid: '휴대폰 번호를 다시 확인해 주세요. (예: 010-1234-5678)',
    phone_invalid_intl: '전화번호를 다시 확인해 주세요. 왼쪽에서 국가를 고른 뒤 번호를 입력해 주세요.',
    postcode_required: '주소 검색으로 우편번호를 입력해 주세요.',
    postcode_invalid: '우편번호는 숫자 5자리예요.',
    postcode_long: '우편번호가 너무 길어요.',
    address1_required: '주소를 입력해 주세요.',
    address1_long: '주소가 너무 길어요.',
    address2_long: '상세 주소가 너무 길어요.',
    country_required: '국가를 선택해 주세요.',
    // Coupons: keys are the codes api/_lib/shop/coupons.js returns.
    coupon_unknown: '사용할 수 없는 쿠폰 코드예요. 다시 확인해 주세요.',
    coupon_not_started: '아직 사용 기간이 아닌 쿠폰이에요.',
    coupon_expired: '사용 기간이 지난 쿠폰이에요.',
    coupon_product: '이 상품에는 사용할 수 없는 쿠폰이에요.',
    coupon_currency: '선택하신 결제 방법으로는 사용할 수 없는 쿠폰이에요. 다른 결제 방법을 선택해 주세요.',
    coupon_not_yours: '이 쿠폰은 쿠폰을 받으신 이메일 주소로만 사용할 수 있어요.',
    coupon_used_up: '사용이 모두 끝난 쿠폰이에요.',
    coupon_already_used: '이미 사용하신 쿠폰이에요.',
    // Referral codes (2026-11-21, new copy to review)
    coupon_own: '본인의 추천 코드는 사용할 수 없어요.',
  },
  emailTypo: (suggestion) => `혹시 ${suggestion} 아닌가요?`,
  emailTypoUse: '이 주소로 바꾸기',

  // Problems with the order as a whole. Keys are the codes the order API returns.
  problems: {
    invalid: '입력하신 내용을 다시 확인해 주세요.',
    closed: '지금은 신청 기간이 아니에요.',
    unavailable: '이 결제 방법은 지금 사용할 수 없어요. 다른 방법을 선택해 주세요.',
    addon_unavailable: '선택하신 추가 상품은 지금 함께 구매할 수 없어요. 주문 내용을 확인하고 다시 시도해 주세요.',
    option_unavailable: '선택하신 옵션은 지금 구매할 수 없어요. 페이지를 새로 고친 뒤 옵션을 다시 선택해 주세요.',
    currency_changed: '결제 방법에 맞춰 금액을 다시 보여 드려요. 주문 내용을 확인하신 뒤 다시 눌러 주세요.',
    plan_changed: '결제 방식에 맞춰 금액을 다시 보여 드려요. 주문 내용을 확인하신 뒤 다시 눌러 주세요.',
    plan_card_only: '분할 결제는 신용/체크카드로만 할 수 있어요. 결제 방법을 확인해 주세요.',
    coupon: '쿠폰을 확인해 주세요.',
    coupon_applied: '쿠폰이 적용된 금액을 보여 드려요. 주문 내용을 확인하신 뒤 다시 눌러 주세요.',
    too_many: '짧은 시간에 요청이 너무 많았어요. 잠시 후 다시 시도해 주세요.',
    provider: '결제 화면을 여는 중에 문제가 생겼어요. 잠시 후 다시 시도해 주세요. 계속되면 ' + SUPPORT_EMAIL + '으로 알려 주세요.',
    not_configured: '지금은 결제를 진행할 수 없어요. ' + SUPPORT_EMAIL + '으로 알려 주시면 바로 도와드릴게요.',
    cancelled: '결제가 완료되지 않았어요. 아래에서 다시 진행하실 수 있어요.',
    declined: '결제가 승인되지 않았어요. 다른 결제 수단으로 다시 시도해 주세요.',
    network: '연결이 불안정해요. 인터넷 연결을 확인하고 다시 시도해 주세요.',
    server: '일시적인 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  },

  closed: {
    title: '지금은 신청 기간이 아니에요',
    notStarted: '아직 신청이 시작되지 않았어요.',
    ended: '이번 신청은 마감되었어요.',
    closed: '지금은 신청을 받고 있지 않아요.',
    back: '프로그램 살펴보기',
    contact: `궁금한 점은 ${SUPPORT_EMAIL}으로 알려 주세요.`,
  },

  notFound: {
    title: '페이지를 찾을 수 없어요',
    body: '주소가 바뀌었거나 잘못 입력되었을 수 있어요.',
    home: '홈으로 가기',
  },

  complete: {
    coupon: '쿠폰',
    planNext: '다음 결제',
    planNextLine: (date, amount, left) => `${date} ${amount} (남은 결제 ${left}회)`,
    paidTitle: '결제가 완료되었어요',
    paidLead: (name) => `${name}님, 감사합니다.`,
    order: '주문 번호',
    product: '프로그램',
    addon: '추가 상품',
    amount: '결제 금액',
    date: '결제일',
    receipt: '영수증 보기',
    thanksDefault: '함께하게 되어 기뻐요.',
    contact: `궁금한 점은 ${SUPPORT_EMAIL}으로 알려 주세요.`,

    pendingTitle: '결제를 확인하고 있어요',
    pendingLead: '잠시만 기다려 주세요. 보통 몇 초 안에 끝나요.',
    pendingKeep: '이 화면을 닫지 말아 주세요.',
    slowTitle: '아직 결제가 확인되지 않았어요',
    slowLead: `결제를 마치셨다면 조금 뒤에 확인될 수 있어요. 몇 분이 지나도 그대로라면 ${SUPPORT_EMAIL}으로 알려 주세요. 주문 번호를 함께 알려 주시면 더 빨리 도와드릴 수 있어요.`,
    retry: '결제를 마치지 않으셨다면 다시 결제하기',
    refresh: '다시 확인하기',

    endedTitle: '결제가 완료되지 않았어요',
    endedLead: '주문이 취소되었거나 시간이 지나 만료되었어요. 다시 진행하실 수 있어요.',
    again: '다시 결제하기',

    refundedTitle: '환불된 주문이에요',
    refundedLead: `환불에 대해 궁금한 점은 ${SUPPORT_EMAIL}으로 알려 주세요.`,

    missingTitle: '주문 정보를 찾을 수 없어요',
    missingLead: `결제를 마치셨다면 걱정하지 마세요. 결제 내역은 안전하게 기록되어 있어요. 확인이 필요하면 ${SUPPORT_EMAIL}으로 알려 주세요.`,
  },

  // The payment link of an order made in the admin (/checkout/pay/<token>). New copy (2026-11-19), to review.
  payLink: {
    title: '결제 안내',
    lead: (name) => `${name}님을 위해 준비한 주문이에요.`,
    order: '주문 번호',
    product: '프로그램',
    addon: '추가 상품',
    discount: '할인',
    amount: '결제 금액',
    method: '결제 방법',
    until: (date) => `이 결제 링크는 ${date}까지 사용할 수 있어요.`,
    // One instalment of a plan, paid from a link (Alex, 2026-11-20). New copy, to review.
    instalmentTitle: '분할 결제 안내',
    instalmentLead: (name) => `${name}님, 아직 결제되지 않은 분할 결제가 있어요. 아래 버튼으로 카드 결제를 진행해 주세요.`,
    turn: '회차',
    turnOf: (number, count) => `${count}회 중 ${number}회차`,
    due: '결제 예정일',
    instalmentEndedLead: `이 결제 링크는 더 이상 사용할 수 없어요. ${SUPPORT_EMAIL}으로 알려 주시면 확인해 드릴게요.`,
    endedTitle: '사용할 수 없는 결제 링크예요',
    endedLead: `기간이 지났거나 취소된 주문이에요. ${SUPPORT_EMAIL}으로 알려 주시면 새 링크를 보내 드릴게요.`,
  },

  // "내 주문" (/my): the customer's own orders, receipts and instalments (2026-11-21). New copy, to review.
  my: {
    title: '내 주문',
    lead: (name) => (name ? `${name}님의 주문과 결제 내역이에요.` : '주문과 결제 내역이에요.'),
    empty: '이 이메일로 결제한 주문이 아직 없어요.',
    emptyHint: '다른 이메일로 결제하셨다면 로그아웃한 뒤 그 이메일로 로그인해 주세요.',
    missedTitle: '결제되지 않은 분할 결제가 있어요',
    missedLead: '카드 한도나 유효 기간 때문에 결제가 되지 않았을 수 있어요. 아래 버튼으로 바로 결제할 수 있어요.',
    missedLine: (date, amount) => `${date} 예정 · ${amount}`,
    payNow: (amount) => `${amount} 결제하기`,
    payGone: `이 회차는 지금 여기에서 결제할 수 없어요. ${SUPPORT_EMAIL}으로 알려 주시면 확인해 드릴게요.`,
    order: '주문 번호',
    placed: '결제일',
    method: '결제 방식',
    full: '일시불',
    plan: (count) => `분할 결제 ${count}회`,
    total: '총 금액',
    paid: '결제한 금액',
    refunded: '환불된 금액',
    discount: '할인',
    items: '구성',
    status: { paid: '결제 완료', refund_requested: '환불 진행 중', partially_refunded: '일부 환불', refunded: '환불 완료', cancelled: '취소됨' },
    payments: '결제 내역',
    refund: '환불',
    receipt: '영수증',
    schedule: '분할 결제 일정',
    planStatus: { active: '진행 중', overdue: '결제가 필요해요', paused: '잠시 멈춤', completed: '모두 결제했어요', stopped: '중단됨' },
    rowStatus: { paid: '결제 완료', due: '결제 예정', failed: '결제 필요', overdue: '결제 필요', cancelled: '취소' },
    next: '다음 결제',
    nextLine: (date, amount) => `${date} ${amount}`,
    card: (digits) => `카드 끝자리 ${digits}로 자동 결제돼요.`,
    left: '남은 금액',
    turn: '회차',
    due: '예정일',
    amount: '금액',
    state: '상태',
    when: '날짜',
    help: `주문이나 환불에 대해 궁금한 점은 ${SUPPORT_EMAIL}으로 알려 주세요.`,
    toLearn: '내 강의실',
    // The referral block (2026-11-21). New copy, to review.
    refTitle: '친구 추천',
    refLead: '아래 링크로 친구가 결제하면 친구는 할인을 받고, 추천해 주신 분께는 보상이 적립돼요. 보상은 환불 기간(14일)이 지나면 확정돼요.',
    refLink: '내 추천 링크',
    refCode: '추천 코드',
    refCopy: '복사',
    refCopied: '복사했어요',
    refVisits: '링크 방문',
    refOrders: '추천으로 결제',
    refPending: '확정 대기 중인 보상',
    refApproved: '확정된 보상',
    refPayout: '확정된 보상을 받는 방법은 따로 안내해 드릴게요.',
    refOwn: '본인의 추천 링크로는 할인을 받을 수 없어요.',
    toMy: '내 주문 · 영수증',
  },

  error: {
    title: '잠시 후 다시 시도해 주세요',
    body: '일시적인 문제로 페이지를 불러오지 못했어요.',
  },
};

module.exports = copy;
