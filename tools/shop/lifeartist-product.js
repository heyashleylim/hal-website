/*
 * Creates (or updates) the Shop product "lifeartist" from what the /lifeartist page says (Alex, 2026-12-02).
 * Every value goes through the admin's own checks (productInput), exactly as if typed in /admin/shop/products.
 * Saved as Closed (the page shows its prices, its checkout is shut): open it in the admin once the tests of
 * docs/commerce-plan.md are done. Running it again keeps the status but overwrites
 * the product's prices and texts with these, so after the first run change them in the admin instead.
 *
 *   node --env-file-if-exists=.env.local tools/shop/lifeartist-product.js --preview   (the preview database)
 *   node --env-file-if-exists=.env.local tools/shop/lifeartist-product.js             (production)
 *
 * Sources (verbatim): tools/rebuild/partials/lifeartist-{hero,program,pricing,faq}.html.
 */
const preview = process.argv.includes('--preview');
if (!preview) delete process.env.PODCAST_DATABASE_URL; // db.js prefers the preview database when it is set
else if (!process.env.PODCAST_DATABASE_URL) throw new Error('PODCAST_DATABASE_URL is not set');

const db = require('../../api/_lib/db.js');
const { productInput } = require('../../api/_lib/admin/shop-products.js');

const form = {
  name: '라이프 아티스트 2기',
  slug: 'lifeartist',
  status: 'closed',                        // closed, not draft: /lifeartist reads its prices (and switches when the promotion ends) while its checkout stays shut; open it in the admin after the real-payment tests. A re-run keeps the status set in the admin.
  price_krw: '2190000',                    // regular (pricing partial: crossed out during the early bird)
  instalment_first: '760000',              // 3회 분할 after the early bird: ₩760,000 × 3 = ₩2,280,000 (Alex, 2026-12-04)
  instalment_monthly: '760000',
  instalment_count: '2',
  // Early bird: ₩1,690,000 until 6 December (23:59:59) — the regular price is back at 00:00 on the 7th.
  promo_starts_at: '2026-12-02T00:00',
  promo_ends_at: '2026-12-09T00:00',     // last day 2026-12-08 (Alex moved it in the admin, 2026-12-04)
  promo: { label: '얼리버드', price_krw: '1690000', instalment_first: '590000', instalment_monthly: '590000' }, // early bird: ₩590,000 × 3
  // Cohort 1 had purchased_lifeartist_2026; this tag and its refund_/instalment_/cancelled_ tags exist in AC (2026-12-03).
  purchase_tag: 'purchased_lifeartist_2027',
  ask_address: false,                      // nothing is shipped
  content: {
    summary: '내성만방에서 만난 배움과 지혜를, 일상으로 가져가는 12주 심화 프로그램이에요.',
    included_title: '라이프 아티스트 구성',
    included: [
      { title: '총 6번의 격주 라이브 세션', text: '각 세션의 목적은 더 많은 정보를 쌓는 것이 아니라, 이미 알고 있는 것들을 일상에서 살아내며, 새로운 선택과 행동, 실제 삶의 변화로 이어지게 하는 데 있어요.' },
      { title: '세션 사이, 삶에 적용하는 실전 과제', text: '쓰며 분석하는 과제를 넘어서, 실전 과제로…🌟 다음 세션까지, 내 삶에 직접 적용해보며 — 아는 것이, 하는 것이 되도록.' },
      { title: '12주간 매주 텔레그램 보이스 Q&A', text: '배움을 적용하는 과정에서 생기는 질문이나 막히는 지점, 흔들리는 순간들을 남겨주시면 12주 동안 수요일마다, 보이스 노트로 답변드려요.' },
      { title: '같은 방향을 바라보는 사람들의 커뮤니티', text: '서로의 변화를 가장 가까이에서 지켜보며, 함께 걸어가요.' },
      { title: '세션 녹화본 · 커뮤니티 기록 1년간 열람', text: '' },
    ],
    image: '/assets/img/lifeartist/life-artist-d257e8.webp',
    page: '/lifeartist',
    guarantee: '🤍 2기 시작 전까지는, 언제든 전액 환불이 가능해요.\n2기 첫 세션이 시작되기 전까지는, 이유와 상관없이 전액 환불해드려요. 분할 결제 중이라면 결제된 금액을 모두 돌려드리고, 남은 결제는 진행되지 않아요.\n첫 세션이 진행되면, 일반 환불 정책을 따릅니다.',
    testimonials: [
      '"내성만방이 방향성과 그 방법을 배운 곳이라면, 라이프 아티스트는 이제 이걸 가지고 내 삶의 변화를 위한 근육을 키우는 실전편이라고 생각해요. 신청하기 전 기대했던 것보다 훨씬 더 큰 내면의 변화를 느낀 사람으로서, 정말 추천해요..!"\n— 김○○ · 라이프 아티스트 1기',
      '"마음 한편에 \'더 해보고 싶다\', \'여기서 멈추고 싶지 않다\'는 마음이 있다면 저는 라이프 아티스트를 추천하고 싶어요… 이렇게 다양한 내용을 하나의 관점으로 통합해서 설명하고, 그것을 삶에 적용할 수 있도록 안내해줄 수 있는 분은 많지 않다고 생각해요. 무엇보다 그 지식이 머리에만 머무르지 않고 삶과 몸에 새겨질 수 있도록 도와주신다는 점이 저에게는 특별했어요."\n— 유○○ · 라이프 아티스트 1기',
      '"내성만방이 자신에게 맞았다고 느꼈다면, 이 길을 더 가기 위해서 라이프 아티스트도 함께하기를 꼭 추천해요. … 내성만방에서 배웠던 내용을 좀 더 딥하게 알 수 있어요. 좀 더 제대로 배우고 삶에 더 실천하고 싶다면 애슐리쌤을 믿고 들으세요!"\n— 이○○ · 라이프 아티스트 1기',
    ].join('\n\n'),
    thanks: '📌 2기 시작: 2027년 6월 초\n✅ 신청 후 이메일을 꼭 확인해 주세요!',
  },
};

(async () => {
  const p = productInput(form);
  const cols = Object.keys(p);
  const json = new Set(['content', 'price_options', 'promo']);
  const cast = { extra_tags: '::text[]', legacy_ids: '::int[]', addon_ids: '::int[]', content: '::jsonb', price_options: '::jsonb', promo: '::jsonb' };
  const values = cols.map((c) => (json.has(c) ? JSON.stringify(p[c]) : p[c]));
  const row = await db.one(
    `INSERT INTO shop_products (${cols.join(', ')}) VALUES (${cols.map((c, i) => `$${i + 1}${cast[c] || ''}`).join(', ')})
     ON CONFLICT (slug) DO UPDATE SET ${cols.filter((c) => c !== 'slug' && c !== 'status').map((c) => `${c} = EXCLUDED.${c}`).join(', ')}, updated_at = now()
     RETURNING id, slug, status, price_krw, promo_starts_at, promo_ends_at, promo`,
    values,
  );
  console.log(`${preview ? 'Preview' : 'Production'} database: product ${row.id} (${row.slug}), ${row.status}, ₩${row.price_krw.toLocaleString('en-US')}, promotion ${JSON.stringify(row.promo)} ${row.promo_starts_at.toISOString()} → ${row.promo_ends_at.toISOString()}`);
})().catch((err) => { console.error(err.message); process.exit(1); });
