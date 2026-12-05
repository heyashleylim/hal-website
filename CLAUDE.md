# HAL website — Ashley Lim

Marketing site for Ashley Lim (애슐리 림) and her programs, starting with 내성만방 (NSMB).
Korean-first copy, long-form sales pages, deployed on Vercel from GitHub.

- Repo: https://github.com/heyashleylim/hal-website (`main` = production)
- Hosting: Vercel. Push to `main` → production deploy. Any other branch → preview URL.
- Stack: static HTML + CSS + vanilla JS. No framework, no build step.
  npm is used **only for the API functions** (`package.json`: the Neon database driver and `@vercel/blob`, approved 2026-10-23 for the private podcast).
  Pages in `site/` never import npm packages. Do not add a framework, a build step or another dependency without asking first.

## Folder structure

```
hal-website/
├── CLAUDE.md              ← this file
├── README.md              ← human quick-start (preview, deploy)
├── vercel.json            ← outputDirectory: "site", clean URLs, cache headers
├── api/waitlist.js        ← Vercel function: NSMB waitlist v2 → ActiveCampaign (sign-up, personal link codes, Q1–Q3, ManyChat); logic in api/_lib/waitlist.js, setup in docs/waitlist.md
├── api/admin.js           ← the admin API for every section (/api/admin?action=…); sections' code in api/_lib/admin/
├── api/podcast-*.js       ← private podcast functions for students and AC (docs/podcast-plan.md); shared code in api/_lib/ (not endpoints)
├── api/learn.js           ← the student area 내 강의실 (/learn): sign-in, pages, audio, progress (docs/student-area-plan.md); code in api/_lib/learn/
├── api/shop*.js           ← checkout: shop-page.js (pages), shop.js (order API), shop-callback.js (CiderPay / PayPal notices)
├── api/_lib/shop/         ← shop rules (pricing, ledger, orders, flow, pay/ciderpay, pay/paypal, sync, copy.ko…); admin actions in api/_lib/admin/shop-*.js (docs/commerce-plan.md)
├── api/_lib/emails/       ← Emails section: score.js (performance score, pure), ac-sync.js (copies AC's emails and stats), translate.js (saved English translations); admin actions in api/_lib/admin/emails.js
├── db/migrations/         ← database schema (Neon Postgres): podcast (001–004, 012 episode types), shop (005–006, 009 add-ons, 010 pricing options, 016 refunds, 017 coupons, 018–019 instalment plans, 024 address per product, 025 promotions, 026 instalment period), emails (007–008), student area (011, 013), contacts + students (014), snippet "good for" categories (015), program reviews (016_program_reviews), snippet removal (022), strategy (023), full-name permission (027), video interview (028), applied with `npm run db:migrate`
├── tests/                 ← `npm test` (node:test, no extra packages)
├── package.json           ← API function dependencies only
├── middleware.js          ← login pages for /preview/* (PREVIEW_USER / PREVIEW_PASSWORD) and /admin/* (ADMIN_USER / ADMIN_PASSWORD)
├── tools/rebuild/         ← capture + generator that recreates live ashleylim.com pages (see its README)
├── api/_lib/contacts/     ← ac-sync.js: copies ActiveCampaign contacts (read-only on AC); admin actions in api/_lib/admin/contacts.js
├── api/review.js          ← review form pages (/lifeartist/review, /nsmb/review) → Students section; logic in api/_lib/students/ (forms.js = the questions, reviews.js)
├── tools/students/        ← import.js (student spreadsheet → database), translations.js (English written in a Claude session), reviews.js (review CSV export), analysis.js (an analysis round of reviews), categories.js
├── tools/contacts/        ← fake-ac.js: made-up AC contacts for the local server and the tests
├── tools/podcast/         ← podcast database migration script (npm run db:migrate)
├── tools/waitlist/        ← link-codes.js: terminal version of the /admin button "Give personal links to the waitlist" (api/_lib/admin/waitlist.js)
├── tools/shop/            ← dev-server.js: the site with its API and FAKE payment providers on this computer, inside a rolled-back transaction ("shop-admin" preview); e2e.js: `npm run test:shop`
├── tools/emails/          ← fake-ac.js: made-up ActiveCampaign campaigns for the local server and the tests; translations.js: export the emails to translate / save translations written in a Claude session
├── tools/podcast-studio/  ← source of Podcast Studio, a standalone Mac app shared as a zip (bash tools/build-podcast-studio-zip.sh → ~/Downloads/Podcast-Studio.zip). Not deployed; not part of the site
├── .env.example           ← names of the env vars the function needs (values live in Vercel only)
├── .gitignore
├── .claude/
│   ├── launch.json        ← local preview server ("site", port 8791)
│   ├── settings.json      ← shared project settings (committed, when needed)
│   └── skills/            ← optional: project copies of skills, so they travel with the repo
├── docs/                  ← NOT deployed
│   ├── DESIGN.md          ← web design system
│   ├── FRAME.md           ← video/frame companion (reels, thumbnails), not for web pages
│   ├── content/nsmb.md    ← source copy per page, verbatim from Ashley's live pages
│   ├── waitlist.md        ← waitlist v2: AC fields/tags, double opt-in, personal links, ManyChat setup
│   └── decisions.md       ← short log of design/content decisions and why
├── _originals/            ← git-ignored: unoptimized source images and unused downloads
└── site/                  ← the ONLY folder Vercel serves
    ├── index.html         ← / — rebuild of the ashleylim.com home (link-in-bio: profile + program cards)
    ├── engine/index.html  ← /engine — ENGINE-style NSMB page (ENGINE palette, its own CSS/JS)
    ├── nsmb/index.html    ← /nsmb — rebuild of ashleylim.com/nsmb in Ashley's design system (hand-built, customised)
    ├── nsmb/waitlist/index.html ← /nsmb/waitlist — the waitlist form on its own page (noindex; personal links ?c=CODE)
    ├── lifeartist/review/, nsmb/review/ ← the review forms (noindex; js/review-flow.js), saved into the admin; thanks/ for posts without JS. Written by tools/students/review-page.js
    ├── lifeartist/, eft/, chosen/, switch/              ← generated from the live pages (tools/rebuild); /lifeartist = live /lifeartist2026
    ├── lifeartist-oto/    ← PRIVATE frozen copy of /lifeartist's December presale (Ashley, 2026-12-04): hand-copied, not generated; noindex meta + X-Robots-Tag (vercel.json), no GTM/analytics/canonical, not in robots.txt (that would reveal it) or the sitemap. Its offer texts use data-sale-frozen so sale.js leaves them
    ├── terms-and-conditions/, refund-policy/, privacy-policy/  ← generated from the live pages
    ├── preview/<page>/    ← PRIVATE copies incl. elements hidden on the live site (password + noindex)
    ├── 404.html           ← shown by Vercel for any address that doesn't exist (site header/footer, noindex)
    ├── robots.txt         ← disallows /preview/, points to the sitemap
    ├── sitemap.xml        ← generated by tools/sitemap.py (public pages; not /preview, noindex pages or /engine). Rerun it after adding or removing a page
    ├── <page>/index.html  ← each new page gets a folder → clean URL /<page>
    ├── favicon.png, apple-touch-icon.png
    ├── og/                ← social share images (1200×630 JPEG)
    └── assets/
        ├── css/
        │   ├── brand.css       ← Ashley's design system (DESIGN.md): tokens, base, buttons
        │   ├── header.css      ← the main header (logo + optional button), shared by every page except home
        │   ├── footer.css      ← the site footer, shared by EVERY page (self-contained: own tokens, font, resets)
        │   ├── faq.css         ← the FAQ accordion (the /nsmb style), shared by every page with a FAQ
        │   ├── lv-carousel.css ← arrows/dots for rebuilt image carousels (with js/lv-carousel.js)
        │   ├── pages/nsmb.css  ← /nsmb section layouts
        │   ├── tokens.css      ← ENGINE palette variables (/engine only)
        │   ├── base.css        ← /engine: reset, typography, layout, reveal
        │   └── components.css  ← /engine: components + responsive
        ├── js/main.js          ← /engine: enrollment state, countdown, reveal, lite-YouTube, forms
        ├── js/nsmb.js          ← /nsmb: progress bars, lite-YouTube
        ├── js/waitlist-flow.js ← /nsmb + /waitlist: name/email, then Q1–Q3 one at a time (with css/waitlist-flow.css)
        ├── js/lv-carousel.js   ← generated pages: image carousel (autoplay, loop, arrows, dots), no dependencies
        ├── js/lv-masonry.js    ← generated pages: balances an image masonry (overrides.json "masonry"); CSS columns without JS
        ├── css/fonts.css       ← @font-face for every page (link before page CSS)
        ├── fonts/              ← subset woff2: gmarket-sans-300/500/700, pretendard-400/500/600/700
        └── img/
            ├── shared/         ← logo, Ashley portraits
            ├── home/           ← homepage avatar and program images
            └── nsmb/           ← page-specific images (message-NN, review-*, yt-*)
```
Rules for the structure:
- Anything in `site/` is public. Docs, drafts, source files and notes never go there.
- One page = one folder with an `index.html`. Shared code lives in `site/assets/`, never copied per page.
- Page-specific CSS stays in a `<style>` block in that page only while it is small. Once two pages need it, move it to `components.css`.
- Asset paths are root-relative (`/assets/img/...`) so they work from any page folder.
- Filenames: lowercase, kebab-case, ASCII only (`nsmb-review-cho.webp`, not `내성만방-review-CHO-Small.png`). Korean filenames break URLs and caching.

## Source of truth (in this order)

1. **Ashley's copy** (`docs/content/`, or the live page it came from). Words, prices, dates and testimonials are hers.
2. **`docs/DESIGN.md`**: colors, type, spacing, components for the web. Tokens in `site/assets/css/tokens.css` must match it.
3. **Skills**: they advise. When a skill and DESIGN.md disagree, DESIGN.md wins. Flag the conflict instead of silently choosing.

`FRAME.md` is for video frames (1920×1080, 1080×1920, 1080×1080). Use it for reels, covers and thumbnails, not for page layout.

## Skills: when to use which

- **frontend-design**: new pages or sections, and any time the aesthetic direction is open. Use it to make choices that feel intentional, then express them through DESIGN.md tokens.
- **ui-ux-pro-max**: focused checks and fixes, such as accessibility, contrast, touch targets, forms, responsive layout, motion and the pre-delivery checklist. Query one concern at a time (`--domain ux`, `--stack html-tailwind` for HTML/CSS patterns). Do not let `--design-system` replace DESIGN.md.
- **ashley-lim-voice / ashley-lim-market**: any new or edited Korean copy, testimonial selection, persona or offer questions.
- **ashley-lim-design**: quick reference for Ashley's brand tokens. If it differs from DESIGN.md, ask.

## Content rules (non-negotiable)

- Never invent testimonials, numbers, results, prices, deadlines, guarantees or names. Use only what Ashley has published or provided.
- Keep testimonial text verbatim, including emoji and informal spelling. Anonymized names stay anonymized (`김00`).
  Exception (Ashley, 2026-12-05): reviews sent through the /nsmb/review form may be excerpted or lightly edited for marketing without changing their meaning, as its consent says. The stored answers themselves are never altered (Students section).
- If source copy contradicts itself (for example two different refund periods on one page), keep it and flag it. Don't fix it silently.
- Structural labels (eyebrows, section tags) may be added for design, but list them in the change summary.
- Legal/business footer details (사업자등록번호, 통신판매업신고, address) must match the live ashleylim.com footer exactly.

## Code conventions

- **Tokens only**: components use CSS variables (`var(--accent)`), never raw hex.
- **"Accent color" = Vermilion `#DB4A2B`** (`--accent`, hover `--accent-hover` `#F16344`). Whenever the accent color is mentioned, use this — never the dusty rose `--rose` `#C37568` or the ENGINE red `#bd1b1b`.
  The admin only (Alex, 2026-12-01): accent-coloured text and the vermilion buttons use `--accent-text` `#C2411F`
  (5.2:1 against white; `#DB4A2B` is 4.2:1), hover `--accent-text-hover` `#A8381B`, and its grey `--muted` is `#666666`. Both are set on `.admin` in `admin.css`.
- **Korean typography**: `word-break: keep-all`; body line-height ≥ 1.6; no positive letter-spacing on Hangul (Latin-only labels may track out); never fake-italicize Korean (`font-synthesis: none` on `em`).
- **Fonts**: pages in Ashley's style use the self-hosted subsets in `site/assets/fonts/` via `brand.css` (KS X 1001 Hangul + Latin + symbols; full originals live in `_originals/fonts/`). If new copy uses a rare Hangul syllable outside that set, re-run the subset with the extra characters. `/engine` still loads its ENGINE fonts from Google Fonts / Fontshare / jsDelivr.
- **Images**: WebP (JPEG fallback only if needed), explicit `width`/`height`, `loading="lazy"` below the fold, `fetchpriority="high"` on the hero only. Max ~300 KB each, ~2000px on the long edge.
- **Video**: lite-YouTube pattern (thumbnail + play button, iframe on click, `youtube-nocookie.com`). No autoplaying embeds.
- **JS**: vanilla, progressive enhancement. The page must read correctly with JS off (reveals default to visible).
- **Motion**: transform/opacity only, and respect `prefers-reduced-motion`.
- **Accessibility**: one `h1` per page, sequential headings, visible focus rings, labels on every input, 44px touch targets, text contrast ≥ 4.5:1, skip link.
- **Responsive**: check 375px, 768px, 1024px and 1440px. There must be no horizontal scroll at 375px.
- **Third parties**: no new trackers, pixels, chat widgets or CDNs without asking. Fonts may come from Google Fonts or jsDelivr only until self-hosted.
- **Google Tag Manager** (`GTM-MK4FNWNV`, asked for by Ashley) is on every public page, never on `/preview/*`, `/admin/*` or the private podcast pages (`/podcast/*`, feeds, audio: a student's secret token is in those URLs). `/nsmb/waitlist` has it, but an inline script before the GTM snippet moves the personal code (`?c=`) out of the URL first; keep that order: head script right after `<meta charset>`, `<noscript>` iframe right after `<body>`. `tools/rebuild/gtm.py` adds it (gen.py runs it; run it on any new hand-built page). Tags, pixels and analytics are managed in GTM, not in this repo.
- **Vercel Web Analytics** is enabled in the Vercel project and loaded on the same public pages as GTM (never `/preview/*`, `/admin/*` or the private podcast pages): `window.va` queue + `<script defer src="/_vercel/insights/script.js">` right before `</head>`. `tools/rebuild/gtm.py` adds both (gen.py runs it). Locally the script 404s; that's expected.

## Generated pages and private previews

- `/lifeartist` (from the live `/lifeartist2026`; the old URL redirects in `vercel.json`), `/eft`, `/chosen`, `/switch` and the three policy pages are **generated** by `tools/rebuild/` from captures of the live pages. Each has its CSS inline, with one class per style combination. **Don't hand-edit them**: when the live page changes, re-capture and regenerate (see `tools/rebuild/README.md`). If a page here should diverge from the live site, hand-build it like `/nsmb` instead.
- `/preview/<page>` shows the same page **including elements hidden on the live site**, outlined in rose with a "숨김 · 데스크톱/태블릿/모바일" tag. Images used only by hidden elements live under `/preview/<page>/img/`, so they're protected too.
- Previews are protected by `middleware.js`: any `/preview/*` URL shows a login page (아이디 / 비밀번호), and a correct login sets an HttpOnly cookie for `/preview` valid 30 days. Changing `PREVIEW_PASSWORD` logs everyone out. Don't switch back to the browser's Basic Auth pop-up: its credentials don't reach the middleware behind Vercel's deployment protection. `PREVIEW_USER` and `PREVIEW_PASSWORD` are set in Vercel (all environments). Without them `/preview/*` returns 503 for everyone. They're also `noindex` (meta + `X-Robots-Tag`) and disallowed in `robots.txt`.
- Every FAQ uses the /nsmb accordion style (`faq.css`): the generator rebuilds each live accordion as `<div class="faq"><details><summary>…<span class="pm"></span></summary><div class="ans">…</div></details></div>`, keeping the live questions and answers word for word.
- Deliberate differences from the live pages (asked for by Ashley) live in `tools/rebuild/overrides.json` so they survive regeneration. Currently: equal-height EFT cards ("수업이 끝나면, 이렇게 달라집니다") at every width; the EFT review screenshots as a masonry (3 columns desktop, 2 tablet, 1 phone, including the large review that sits below the grid on live); extra space after the FAQ on /switch and /lifeartist and after the last section of the policy pages; the /lifeartist plan hover outline (live behaviour the capture can't record); Korean words never split across lines on every generated page (`keep_words`); slimmer one-line buttons on /eft phones; 20px side padding on the policy pages below 1025px. `"meta"` (Alex, 2026-12-04) sets a page's title and description and adds Open Graph / Twitter tags: /lifeartist is "라이프 아티스트 - Ashley Lim" (no year), share image `og/lifeartist.jpg`.
  On /lifeartist (Notion "LA Sales Page", Ashley, 2026-12-02) most of the page is hand-written partials in `tools/rebuild/partials/lifeartist-*.html`, styled by `assets/css/lifeartist.css` (classes `la-*`): hero and identity wording (`rewrite_text`: each `<p>` replaces one live paragraph and keeps its look; other blocks, e.g. the identity `<h2>`, are written as given), the button "라이프 아티스트 합류하기" (`replace_text`), the new "내성만방 이후" section (`insert_section`), and `replace_section` for the program ("12주 동안, 이렇게 함께해요"), results + reviews + "흔들려도", the price section (`id="price-section"`, the hero button's target) and the FAQ. The live page's own FAQ and program text are no longer used.
- Every page except home uses the same main header: the `<header class="site-header">` markup from `site/nsmb/index.html` plus `header.css` (sticky, 60px, 1px #D7D7D7 bottom rule, logo linking to ashleylim.com). The generator copies it into each generated page without /nsmb's button; pages whose live header has a button (`/eft`, `/chosen`) keep theirs, with its live look, linking to the price section on the same page. Change the header in `site/nsmb/index.html`, then regenerate.
- Every page uses the same footer: the `<footer class="site-footer">` markup from `site/index.html` plus `footer.css`. The generator copies that markup from the home page each time it runs, so change the footer in `site/index.html` (and `/nsmb`), then regenerate the generated pages.
- Every link to an ashleylim.com page is a site path (`/eft`, `/refund-policy`, `/` for the logo; `/lifeartist2026` → `/lifeartist`) and opens in the same tab, so links follow whatever domain serves the site (www.ashleylim.com). Only payment links keep `https://ashleylim.com/?product=…`: add-to-cart links into the WooCommerce / cafe24 checkout, which stays on WordPress at ashleylim.com. `tools/rebuild/sitelinks.py` does this (gen.py runs it; run it on hand-built pages after pasting live links).
- Public pages carry `<link rel="canonical">` naming the page on `https://www.ashleylim.com` (this site, once the domain moves to Vercel).

## Programs, cohorts and students (formerly "Private podcast")

Audio programs for Ashley's courses, heard in the student area `/learn` only: the private podcast feed was retired
(Alex, 2026-11-15: no podcast apps, no offline listening). Several **shows**, each with cohorts (weekly drip, 1-year access). A **student**
(one per email) listens in the student area `/learn` (below) and is **enrolled** in any number of cohorts, including several
of the same show (they get every episode any running enrolment releases; access lasts until the latest end).
ActiveCampaign automation and admin pages.
Plan, decisions and phases: `docs/podcast-plan.md`. Built on the `podcast` branch.
- Data lives in Neon Postgres (`DATABASE_URL`), never in the repo (it is public). All SQL goes through `api/_lib/db.js`.
- Previews use their own Neon branch (`PODCAST_DATABASE_URL`, set for Preview only; without it the preview admin refuses
  changes). Run `npm run db:migrate` and `npm run db:migrate:preview` after adding a migration. Both share one Blob store:
  previews upload under `preview/` and can't delete production's files.
- Release and access rules are in `api/_lib/release.js` (pure, unit-tested). Change them there and in its tests only.
- **One admin for the whole site** at `/admin` (its own login in middleware; `/api/admin` checks the same cookie itself).
  Home `/admin` (sections + system status), global `/admin/activity`, and one folder per section: `/admin/podcast/`
  (Overview, `episodes/`, `cohorts/`, `students/`, `programs/`, `automation/`). Later sections (e-commerce…) get their own
  folder. Navigation is on the left, like ActiveCampaign's admin: a dark teal icon rail (always visible: Home, sections,
  Activity, Log out) and the current section's collapsible menu (grouped links; Learning, the `podcast` section, adds the program switcher). Content is on
  white. Drawn by `site/assets/js/admin/admin.js` (SECTIONS and ICONS; pages use `<body data-section="…">` and an empty
  `<header class="admin-bar">`); styles in `assets/css/admin/admin.css` (one rule per selector: change a value where its
  selector is, never add an override further down).
  After changing admin pages or styles, run `tools/admin/layout-check.js` (paste it in the browser console of the
  `shop-admin` preview): it checks field, button and checkbox alignment and overflow on every page at four widths.
  Every admin button has a `data-tip` saying what it does (shown as a tooltip by admin.js; `npm test` fails without it). API: `api/admin.js` routes actions from
  `api/_lib/admin/system.js` (health, activity) and `api/_lib/admin/podcast-*.js` (content, cohorts, students, automation);
  a new section adds its module there (unique action names). `admin_log` records each action's section.
- "Access until" dates shown anywhere are the last listening day: access ends at 00:00 KST the day after.
- Episode types (Alex, 2026-11-15; `api/_lib/episodes.js`): **Week, Q&A, Live, Bonus**. A week number can be shared by
  several episodes (Week needs one; the others may name their week). Release: N days after each cohort's start, or a
  fixed date and time for every cohort (`episodes.release_at`, Seoul time in the admin); a cohort's own date
  (Cohorts page) still wins. Only Week episodes drive the AC week tags (`_epNN_released/_downloaded`, `_completed`),
  once per week number.
- Uploads go straight from the browser to the private Blob store through a short-lived signed URL (`upload-url`), so
  there's no 4.5 MB function limit. Cover art is served publicly at `/a/art/<show>.<ext>`.
- The admin API only runs on Vercel deployments: the local `site` preview serves static files only.
- No personal links (Alex, 2026-11-26): students go to `/learn` and sign in with email + code. Old `/learn/start/<token>`
  links (the former one-tap sign-in) open `/learn`.
  Retired 2026-11-15: the personal page (`/podcast/<token>` and `/podcast/help` redirect into `/learn`), the feeds
  `/f/<token>/<show>` (podcast apps still following one get a valid feed with no episodes and a notice pointing to
  `/learn`, `api/podcast-feed.js`) and their audio `/a/<token>/…` (404). `/a/art/<show>.<ext>` still serves cover art.
  All are noindex and in robots.txt.
- In the admin, a show is called a **program** (the data model and code say `show`). The program switcher (left menu) scopes
  Episodes, Cohorts, the Programs page, imports and the AC sync; the Students page covers all programs. A cohort's AC tag
  is unique across programs.
- The AC sync names students from the contact's **First name** only: Ashley's team keeps the full Korean name (e.g. 김지연) there.
- ActiveCampaign automation (`api/_lib/automation.js`, page `/admin/podcast/automation`): the site never calls AC during a
  student's request; it queues updates in `ac_outbox` (dedupe keys: each tag once per student and program) and sends them
  right after admin actions/webhooks, on "Send pending now", or in the daily job (`vercel.json` crons, 09:10 KST,
  production only, `CRON_SECRET`). Webhook `POST /api/learning-ac?key=…` (same function as the older `/api/podcast-ac`,
  which keeps working; key derived from PODCAST_SECRET) enrols on purchase tags (set up as AC's account webhook
  "Contact Tag Added": it fires for every tag, non-cohort tags are ignored); `&action=revoke&tag=…` for refunds.
  **Tags (renamed from `podcast_…` on 2026-11-26, Alex; migration 021 changed the prefixes)**, per program with prefix
  e.g. `learning_nsmb`: `<prefix>_enrolled`, `_not_started_3d/7d` (nothing played yet), `_weekNN_released`, `_completed`
  (every Week lesson finished, 90%), `_expiring_30d`, `_expired`, `_revoked`. No link field: emails link to
  https://www.ashleylim.com/learn. Removed: `learning_link_reset` (2026-11-26, with the personal link), `_subscribed`,
  `_epNN_downloaded`. The Automation page lists old → new names. Email drafts: `docs/emails/learn-welcome.md`.
  Students added by hand only reach AC when "Tell ActiveCampaign" is ticked.

## Student area "내 강의실" (/learn)

Plan and decisions: `docs/student-area-plan.md`. Built on the `podcast` branch. Admin section "Learning" (`/admin/podcast/`).
- `api/learn.js` (rewrites `/learn`, `/learn/:path*`), pages in `api/_lib/learn/pages.js`, player `site/assets/js/learn-player.js`,
  styles `site/assets/css/pages/learn.css` (on top of `podcast.css`). Private: noindex, no GTM / analytics, in robots.txt.
- Sign-in (`api/_lib/learn/auth.js`): email → 6-digit code (10 min, used once, 5 tries, 5 per hour per student, 20 requests
  per hour per network, `learn_requests`), then an HttpOnly cookie `hal_learn` for 30 days from the last visit (Alex,
  2026-11-15). Only hashes are stored (`learn_codes`, `learn_sessions`). Email + code is the only way in.
  **Who gets a code** (Alex, 2026-11-15): purchasers (an ActiveCampaign tag starting with `purchased`, looked up only for
  emails not enrolled here; a purchaser without a row gets one), students enrolled in a cohort, and shop customers with a
  paid order (for `/my`, 2026-11-21). Revoked students never.
  The page never says whether an email qualifies. A revoked student is signed out at once.
- First sign-in ever → `/learn?welcome=1`: a card explaining how to save the student area on the home screen (phones and
  tablets only; `site/learn.webmanifest`, icons in `assets/img/app/`). `/learn/help` = the help page (no sign-in needed).
- Listening needs a connection (no offline mode, no podcast app: Alex, 2026-11-15). The Overview flags students signed in
  on more than 5 devices in 30 days (the old feed-based "link sharing" check is gone).
- Codes are emailed through Ashley's Google Workspace with the Gmail API (`api/_lib/learn/mail.js`, no package):
  `GOOGLE_SA_EMAIL`, `GOOGLE_SA_KEY`, `LEARN_MAIL_FROM` (service account, domain-wide delegation, `gmail.send` scope only).
- Audio `/learn/audio/<guid>.<ext>` checks the session and access on every request (`api/_lib/audio-stream.js`, shared with
  `/a/<token>/…`). Web listening is not logged as podcast downloads.
- Progress (`listening`, `api/_lib/learn/progress.js`): position, furthest point, real time listened; done at 90%.
- Chapters: `episodes.chapters` = `[{ start, title }]`, read from the MP3's ID3 CHAP frames (Podcast Studio) on upload
  (`api/_lib/learn/chapters.js`), "Read chapters from files" on the Episodes page for older files, editable there.
- Local: the `shop-admin` preview serves `/learn` too; codes are printed and listed at `/__fake/learn-mail`.
  `npm run test:learn` runs the end-to-end checks (rolled back).

## Shop (e-commerce, replacing WooCommerce)

Plan, decisions and phases: `docs/commerce-plan.md` (phase table at the top; section 10 = the checkout as built and
Alex's real-payment tests). Built on the `shop` branch. Phase 1 (products, orders, tax ledger) and phase 2 (checkout,
pay in full) are built; phase 3 has refunds, coupons, orders made by hand and instalment plans (switched off until tested). The site's payment
links still go to WordPress until go-live (phase 5).
**This code takes real money: every change needs `npm test` and `npm run test:shop` to pass, and a browser check.**
- Pages: `/checkout/<product>` and `/checkout/complete` (rewrites in `vercel.json` → `api/shop-page.js`), rendered on the
  server by `api/_lib/shop/page.js`, in Korean (`copy.ko.js` holds every customer-facing string), `noindex`, with GTM.
  `/checkout`, `/checkout/order-received/*` and `/checkout/order-pay/*` still redirect to WordPress; a product can't use
  those addresses or `complete`.
- Admin section `/admin/shop/` (Overview, `orders/`, `products/`, `coupons/`, `referrals/`, `reports/`, `settings/`); API modules `api/_lib/admin/shop-*.js`,
  actions prefixed `shop-`.
- Money is a whole number in the smallest unit (won; cents for USD), VAT included. **Every amount is computed on the
  server by `api/_lib/shop/pricing.js`** (pure, unit-tested); the browser never sends an amount. Change price rules there
  and in `tests/shop/` only.
- KRW → CiderPay (hosted payment page, then a "feedback" notice to `/api/shop-callback?p=ciderpay&k=…`). USD → PayPal
  (redirect, capture on return to `/checkout/complete`, webhooks as a safety net). No PayPal script on the page.
  CiderPay has no test mode and no payment lookup: a notice is believed only with the address key, the order token and
  our signature (`pay/ciderpay.js`), and the exact amount (`orders.decide`).
- A payment is recorded once, with its ledger line and the order state, by one statement (`orders.recordPayment`;
  unique `(provider, kind, provider_ref)`). Opening the thank-you page never marks an order paid. A second, different
  payment for an already-paid order is held (logged as `extra` in `shop_callbacks`, Telegram alert), never recorded.
- Production always uses PayPal live (`PAYPAL_ENV` only applies to previews). The shop refuses to run on a preview
  without its own database (`db.separateFromProduction()`). Only payment methods with keys present are offered.
- `shop_ledger` is the tax record: one permanent line per payment or refund (supply + VAT), built by
  `api/_lib/shop/ledger.js`. A database trigger refuses edits and deletes (only a USD line's exchange-rate columns can
  change); a correction is a new line. Orders, payments and ledger lines are never deleted automatically.
- ActiveCampaign: `shop_outbox` (own queue, like the podcast's), sent by `sync.js` after a payment, from the thank-you
  page, by "Send to ActiveCampaign now" in the admin, and by the daily cron. A product's purchase tag is the one
  WooCommerce used (`purchased_eft`, `purchased_chosen_2026`, `purchased_switch`, `purchased_nsmb_XX_YYYYMM`), set per
  product. Order fields (`ORDER_NUMBER`…) that don't exist in AC are skipped, never blocking the tags.
- **Add-ons** (order bump, Alex 2026-11-13; Marie Forleo's "Popular add-ons" style, layout from the Copy Cure checkout):
  an add-on is a product of its own (prices, optional crossed-out regular price `compare_krw/usd`, tags,
  `content.addon_details` / `addon_note`); a product lists the add-ons its checkout offers (`addon_ids`, max 6);
  `addon_only` products have no checkout of their own. The form sends `addon_<id>` ticks; `flow.start` refuses an add-on
  that isn't offered right now (`addon_unavailable`) rather than dropping it. An order's items (`shop_order_items`) add
  up to its total; its payments get one tax ledger line per VAT rule (`ledger.lines`). Each add-on's purchase tag is
  added in AC. Not with instalment plans yet.
- **Checkout page** (Alex 2026-11-14): Copy Cure layout without its logo. Left (below the form on a phone), as text on
  the page background: name, summary, picture, what's included (`content.included` = `[{ title, text }]`, heading
  `content.included_title`), guarantee, reviews. Right, the form: 내 정보 → 주소 (country first, Korea by default; the
  Kakao search only for a Korean address) → 옵션 선택 (only with pricing options) → 결제 방법 (신용/체크카드 = KRW/CiderPay,
  PayPal = USD; only the methods with keys) → add-ons → order → button. The method sets the currency: every price is
  written in both (`[data-cur]`) and `checkout.js` shows the one picked. Without JavaScript, a form posted with another
  method than the prices shown (`shown_currency`) comes back once in that currency (`currency_changed`) before paying.
  **Address per product** (Alex, 2026-12-02; migration 024): `shop_products.ask_address` (admin: "Ask for the address",
  on by default). Off: the 주소 step and the Kakao search are left out, the steps renumber (1, 2… via `step(++n)`),
  and `validate.checkoutInput(input, { address: false })` ignores any address fields and saves them empty.
- **Pricing options** (Alex 2026-11-14): `shop_products.price_options` = none or 2–6 `{ key, label, note, price_krw,
  price_usd, compare_krw, compare_usd, tag }`; every option carries the same currencies; the product's own prices are the
  first option's (set by the admin). The form sends `option=<key>`; an order of a product with options must name one
  (`option_unavailable` otherwise). The order keeps `{ key, label, tag }` in `shop_orders.price_option`, its main item
  is named "product · option", and the option's tag is added in AC with the product's. Not with instalment plans yet:
  they join the same picker in phase 3.
- **Promotions** (Alex, 2026-12-02; migration 025, plan section 20): per product `promo_starts_at`, `promo_ends_at`
  and `promo` (`{ label, price_krw, price_usd, instalment_first, instalment_monthly, options: { key: { price_krw,
  price_usd } } }`, an empty price keeps the regular one). In between, `pricing.atTime(product, now)` gives the product
  as sold (promotion prices, the regular price as the crossed-out `compare_*`); `orders.productBySlug`, add-ons, manual
  orders and the admin's price check read products through it. Orders keep their amounts (a plan sold during a
  promotion keeps them). Not the same as `sale_starts_at/ends_at` (when the product can be bought at all). Admin:
  Products → "Promotion" (an end at 00:00 = the day before was the last day).
- **Sales pages linked to a product**: `GET /api/shop?action=product&slug=…` (`api/_lib/shop/public-price.js`, pure;
  CDN 30 s; draft/add-on-only 404; a promotion not started shows its start only, never its prices) is read by
  `site/assets/js/shop-price.js`: a section with `data-shop-product="<slug>"` and `data-shop="price|compare|saving|
  plan-first|plan-monthly|plan-payments|plan-total|plan-compare|plan-saving|ends|countdown"` (`data-shop-format="man"` for 만 원; on `ends`, `"long"` = "12월 8일(화) 자정", Alex 2026-12-04), `data-shop-show="promo|
  no-promo|open|plan"`, `data-shop-href="full|instalment"` (markup documented at the top of the script). The HTML keeps
  the prices it was written with (no JS, or the request fails); the script switches at the promotion's end by itself.
  gen.py adds the script when a page has `data-shop-product=`. /lifeartist's price section is linked to `lifeartist`
  (product created by `tools/shop/lifeartist-product.js [--preview]`, as Closed: the page reads its prices, the checkout stays shut until it is opened in the admin).
- **Reports** (phase 4, plan section 15): `/admin/shop/reports`, read from `shop_ledger` only. Rules in
  `api/_lib/shop/reports.js` (pure, tested), actions `shop-report`, `shop-report-csv`, `shop-fx-set` in
  `api/_lib/admin/shop-reports.js`. Periods are Seoul dates. USD exchange rates are typed in the admin per Seoul day
  or per line (no rate service); only the ledger's `fx_rate`, `fx_source`, `amount_krw` may change. CSVs are UTF-8
  with a BOM for Korean Excel, formula-like text cells prefixed with an apostrophe. Printable order and customer
  statement at `/admin/shop/print/` (`?order=`, `?customer=`). Monthly ledger CSVs in the private Blob store
  (`api/_lib/shop/backup.js`, `shop-ledger/YYYY-MM.csv`, previews under `preview/`), written by the daily job.
- **"내 주문" `/my`** (plan section 16): the customer's own orders, payments, CiderPay receipts and instalment plan, and
  a "결제하기" button for a missed instalment (it makes that instalment's payment link, like the admin's). Same sign-in
  and cookie as `/learn` (one login for both; shop buyers with a paid order get a code too). Routes in `api/learn.js`
  (`/my`, `POST /my/pay`; rewrites in `vercel.json`), data in `api/_lib/shop/my.js`, page `api/_lib/shop/my-page.js`
  + `pages/my.css`, strings in `copy.ko.js` (`my`). Private: noindex, no GTM / analytics, in robots.txt.
- **Referrals** (plan section 17): `/r/<code>[/<product>]` remembers a referral code 30 days (cookie `hal_ref`); the
  checkout applies it like a coupon. The friend's discount is the coupon campaign marked `referral` (key `referral`);
  each customer's code is a coupon tied to them (`shop_coupons.referrer_id`). Rewards per product (`reward_*` on
  `shop_products`), one per payment in `shop_rewards`: pending 14 days, then approved by the daily job; refunds lower
  or cancel them. Rules in `api/_lib/shop/referrals.js` (tested), admin `/admin/shop/referrals`. **Rewards are not paid
  out yet** (cash or credit waits for the accountant, O2).
- **ActiveCampaign tags and fields** (plan 3.4, section 19): with every paid order `sync.customerOps` also writes
  `ORDER_PAID_TOTAL`, `MY_ORDERS_LINK`, `CUSTOMER_TOTAL_SPENT`, `CUSTOMER_ORDER_COUNT` (and `referred_customer`); referral
  tags `referrer`, `referral_sale`, `referral_reward_approved` (repeatable events: removed then added) and fields
  `REFERRAL_CODE`, `REFERRAL_BALANCE`. Abandoned checkouts (`api/_lib/shop/abandoned.js`, daily job):
  `checkout_abandoned_<product>` + `CHECKOUT_LINK`, **off by default** (Settings) until the privacy policy mentions it.
  Not built yet: the CiderPay tax-doc check and the WooCommerce import.
- **Instalment plans** (phase 3, `api/_lib/shop/instalments.js`, migration 018, plan section 14): KRW card only, through
  CiderPay's 정기 결제 (`ciderpay.requestPlan`: first payment at once, then monthly on the billing day, ending 7 days after
  the last date; **weekly** for tests: `shop_products.instalment_period` = `week` (migration 026, admin "Charged every",
  Alex 2026-12-03) sends `WEEK` with the weekday 1 = Monday … 7 = Sunday (our assumption: CiderPay documents no
  weekday numbering) and dates every 7 days; CiderPay has no daily cycle; orders keep `plan_terms.period`; `devID`/`devToken` headers = the member id and API token). **Sold only while Shop → Settings → "Sell
  instalment plans" is ticked** (off until a real plan has been tested): then the checkout of a product with a plan offers
  "결제 방식": 일시불 or 분할 결제, under the card only, in one page (Alex, 2026-11-20); `checkout.js` switches the order
  in place (today / each month, no add-ons, coupon spread like `pricing.discountedPlan`); `?plan=instalment` preselects
  it; without JavaScript `plan_changed` / `plan_card_only` post back once. The order carries its terms (`plan_terms`) and schedule (`shop_instalments`, dated again from the
  first payment). Notices (`cmd`): agree (keeps `rp_token`), reject (cancels the unpaid order), completeRpPayment
  (`turnSeq` 0 = instalment 1, through `flow.confirm`; later ones recorded with their tax line by `confirmInstalment`),
  errorRpPayment (instalment failed, plan overdue, Telegram + AC `instalment_failed_<product>` at once). The daily job flags
  instalments whose date was yesterday or before with no notice (same alert), and ends agreements of completed/stopped plans at
  CiderPay. A charge for an instalment already paid, or for a stopped/completed plan, is held (not recorded) with an
  alert. Admin order page: pause / resume / stop (at CiderPay; stop can be forced after checking its dashboard), record
  an instalment paid another way, or make a payment link for one instalment (`/checkout/pay/<token>?i=<n>`, 14 days;
  paid by card on CiderPay's one-time page, var1 `<token>.<n>`, recorded by its notice like a charge; migration 019). A full refund stops the plan. AC: `instalment_active_`, `instalment_paid_<product>_<n>`,
  `instalment_completed_`, `instalment_failed_`, `cancelled_<product>`; fields `INSTALMENT_NEXT_DATE`,
  `INSTALMENT_NEXT_AMOUNT`, `INSTALMENT_REMAINING`. The refund window is 14 days.
- **Refunds** (phase 3, `api/_lib/shop/refunds.js`, table `shop_refunds`, migration 016): on the admin order page, all or
  part of a payment, with a reason. CiderPay: `/oapi/payment/cancel`, or `/cancelRequest` once settled (`requested`
  until CiderPay's CANCEL notice). PayPal: `/v2/payments/captures/{id}/refund` (`custom_id` = `r<refund id>`; its
  `PAYMENT.CAPTURE.REFUNDED` webhook confirms, or records a refund made inside PayPal). No answer from the provider →
  `check`: a person says "It went through" / "It didn't". A cancel made in CiderPay's dashboard is flagged, then
  recorded by hand ("Record a refund made at …"): its notice doesn't say how much. The amount is reserved on the order
  first (`refund_pending`, one guarded UPDATE) and the database refuses refunds above what was paid. Once done, one
  statement writes the refund payment (`refund_of`), its negative tax lines and the order's totals/status; then AC
  (`refund_<product>` or `refund_partial_<product>`, `REFUND_AMOUNT`, `REFUND_DATE`; a full refund removes the purchase
  tags), podcast access revoked on a full refund (`api/_lib/enrolments.js`, shared with the AC revoke webhook), Telegram.
- **Coupons** (phase 3, `api/_lib/shop/coupons.js`, migration 017, admin `/admin/shop/coupons/`): a campaign holds the
  rule (1–99% rounded down, or a fixed amount per currency; products; dates; paid orders per email) and the AC tag key
  (`coupon_issued_<key>`, `coupon_used_<key>`; can't change). Codes are shared (anyone, optional max uses) or personal
  (one email, one use, `valid_days` from the day given, last day = Seoul date). A coupon lowers the product's own price
  only (the option picked, never add-ons) and never to zero. On an instalment plan it comes off the plan's total, then every payment goes down in proportion (`pricing.discountedPlan`). The checkout's "쿠폰이 있으신가요?" box
  has its own small GET form (`?coupon=` re-opens the page with it; checkout.js asks `/api/shop?action=coupon` instead);
  the order form carries the applied code in a hidden `coupon`, checked again with the email by `flow.start`
  (`coupons.forOrder`). An unpaid order under an hour old holds a limited code (not for the same email); a payment is
  never refused because of a coupon. 20 unknown codes per network per hour → `too_many`. Personal codes: given in the
  admin (emails, or everyone with an AC tag in the Contacts copy) or by AC's automation Webhook step
  (`/api/shop-callback?p=ac-coupon&k=…&campaign=<key>`, address shown on the campaign); a person holding a working
  code keeps it. AC gets `COUPON_CODE`, `COUPON_EXPIRES`, `COUPON_LINK` first, then the tag.
- **Orders made by hand** (phase 3, `api/_lib/shop/manual.js`, admin Orders → "New order"; plan section 13):
  `origin = 'manual'`, priced by `pricing.quote()` with an optional special price for the product (the difference is
  the discount). Paid by a **payment link** `/checkout/pay/<token>` (14 days, `orders.LINK_DAYS`; no GTM on that page:
  the token is in its address; card in won needs the customer's mobile), **already paid** (a `manual` payment on the
  day received, with its tax line), or **free** (paid at 0, no payment, no tax line, AC tags still added). Any unpaid
  order can be recorded as paid by hand or cancelled from its page. `pay` is a reserved product slug.
- Env vars: `SHOP_SECRET` (never change once live), `CIDERPAY_*`, `PAYPAL_*`, `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_IDS` (`.env.example`).
  **Alerts go to Telegram** (Alex, 2026-12-03; Slack before): `api/_lib/shop/notify.js` posts each payment, refund and
  problem to every chat in `TELEGRAM_CHAT_IDS` (plain text, `[TEST]` outside production); the token is never logged.
  Previews use the PayPal sandbox and need Vercel's "Protection Bypass for Automation" so providers can reach them.
- The Kakao address search loads from `t1.kakaocdn.net` with no parameters (the script refuses any, with an alert).
- Local testing with nothing saved and no money: the `shop-admin` preview (`tools/shop/dev-server.js`, port 8793) runs
  the site, the admin and the checkout against fake CiderPay/PayPal inside one transaction that is rolled back when it
  stops (pending migrations are applied inside it; it uses `PODCAST_DATABASE_URL` when set). Only one can run at a
  time: stop it before `npm run test:shop`, which uses the same mechanism.

## Emails (archive and performance)

Every email Ashley has sent, in the admin: find one, read it again, and spot the ones worth sending again.
- Admin section `/admin/emails/` (Overview, `browse/` = All emails with the reader, `sync/` = Import & sync); API module
  `api/_lib/admin/emails.js`, actions prefixed `emails-`. Tables `emails` and `email_sync_runs` (migrations 007–008).
  The emails are never in the repo (it is public).
- Two sources. **Spreadsheet** (`source = 'import'`): the emails not sent from ActiveCampaign, uploaded as .xlsx on the
  Import & sync page; the browser reads the file itself (`site/assets/js/admin/xlsx.js`, no library) and posts the rows.
  Importing again updates (same date + campaign name), never duplicates. The sheet's `Resend` and `Perf` columns are not
  read: "send again" marks and notes only come from the admin (set in the table, one email or several at once, or in the reader).
  Spreadsheet dates are Seoul time. **ActiveCampaign** (`source = 'ac'`): `api/_lib/emails/ac-sync.js` lists every
  campaign (the list carries the numbers, so all stats are refreshed each run) and fetches subject + body once per email.
  It only reads from AC. It runs in the daily job (`/api/admin?action=cron`, after podcast and shop) and on "Sync now".
  Automation emails are kept (`kind = 'automation'`) but not scored.
- **The score is never stored**: `api/_lib/emails/score.js` (pure, unit-tested) computes it on every read. Each broadcast
  sent to 300+ people and older than 3 days is compared with the 30 sends closest in time to a similar audience (half to
  double its size): z-score of its open rate and, when it has a link, of its click rate; score = their average.
  ≥ +2 = outlier, ≥ +1 = above usual. Change the rules there and in `tests/emails/score.test.js` only. `legacy()` keeps the
  old spreadsheet formula ("Perf") for comparison.
- **English translations are saved, never made while reading**: `api/_lib/emails/translate.js` translates each email's
  subject and body once (`subject_en`, `body_en`) and again only when the Korean changes (`translated_of` = md5 of what was
  translated). It runs after an import or a sync (the Import & sync page loops on `emails-translate-run`, 40 s per call),
  on "Translate now" and in the daily job. The model is reached through Vercel AI Gateway with plain `fetch` (no package):
  `AI_GATEWAY_API_KEY`, else the deployment's OIDC token; `EMAILS_TRANSLATE_MODEL` overrides the model. Only email text is
  sent, never subscriber data. The reader shows English next to the Korean original; lists show both subjects.
- **How translations are actually made (Alex, 2026-11-12): by Claude in a working session, not by the paid service.**
  AI Gateway needs a credit card on the Vercel account, which Alex did not want. So: `node --env-file-if-exists=.env.local
  tools/emails/translations.js export <folder outside the repo>` writes the waiting emails in batches, Claude translates
  each batch into `batch-NN.out.txt`, and `… translations.js import <folder>` (then again with `--preview`) saves them.
  Same columns, so the admin shows them the same way. New emails stay untranslated until this is run again: the Overview
  says how many are waiting. `translate.js` stays for the day a card is added (then it runs by itself).
- Local testing: the `shop-admin` preview serves the section too, with made-up AC campaigns (`tools/emails/fake-ac.js`)
  and a stand-in translator (each line prefixed `[EN]`).

## Contacts (ActiveCampaign contacts, read-only)

Every ActiveCampaign contact, copied into `contacts`, with everything the site knows about each person.
- Admin section `/admin/contacts/` (Overview, `browse/` = All contacts with the contact page, `sync/`); API module
  `api/_lib/admin/contacts.js`, actions prefixed `contacts-`. Migration 014.
- **Read-only on AC: nothing here creates, changes or deletes anything in ActiveCampaign.** A contact deleted inside AC
  stays here, with `gone_from_ac_at` (only after a GET of that contact answers 404).
- `api/_lib/contacts/ac-sync.js`, within a time budget: recent changes (`filters[updated_after]`), a resumable full pass
  over every contact (weekly; state in `contact_sync_state`), then tags/lists/fields per contact (`GET /contacts/<id>`,
  ~4/s) for new or changed contacts, contacts flagged by the "tag added" webhook (`api/podcast-ac.js` calls `flag`), and
  every 30 days. Own daily job: `/api/admin?action=cron-contacts` at 09:40 KST (`vercel.json`), 240 s; "Sync now" /
  "Keep syncing" on the sync page. Times compared with the database clock (`clock_timestamp()`), never the server's.
- The contact page joins by email or AC id: shop orders, Learning (`students`), and Students records (`program_students.contact_id`).

## Students (what program students said: texts, analyses, snippets)

Not the Learning section's students (`/admin/podcast/students`): this is research material from sales calls,
onboarding questionnaires and testimonials, starting with NSMB. Admin section `/admin/students/` (Overview, `list/`,
`student?id=`, `snippets/`, `reference/`); API module `api/_lib/admin/program-students.js`, actions prefixed `program-`.
- **Students' words are never altered.** `student_texts.text_ko` can't be changed or deleted (trigger); a correction is a
  new version (`superseded_by`). A snippet (`student_snippets`) must be an exact passage of its text: a trigger checks
  `substr(text_ko, start, length) = quote` and refuses any change to its words. Snippets added in the admin are found
  again in the text on the server. Keep testimonials verbatim everywhere else too (content rules above).
- Analyses (`student_analyses`) are kept per round side by side: `v2-2026-07` (the spreadsheet's), `reread-2026-11`
  (independent second read, Nov 2026) and `third-read-2026-11` (another model, blind, Nov 2026, with a 0–3 fit score per
  persona in `extra.persona_fit`). A new round: run `_originals/students-third-read/PROMPT.md` in a fresh session, then
  `import.js … --second-read <its json> --round-name <name>` (and add the name to ROUNDS in `student-records.js`).
  Where every round agrees, the import sets the decision; otherwise the admin decides (`program_students.persona` /
  `rating`), and never gets overwritten by a re-import. A decision the import set that a new round disputes goes back
  to undecided, unless the admin has saved that student. Persona names come from the
  persona sheet in `student_reference`, not from the public site files.
- **None of it is in the repo** (it is public). Source files live outside it or in the git-ignored `_originals/`
  (`_originals/students-reanalysis-2026-11-18/` = the second read; `_originals/students-translations/` = translated batches).
  Import: `node --env-file-if-exists=.env.local tools/students/import.js <file.xlsx> --second-read <json> --same 49:21 [--preview]`
  (safe to run again).
- **English translations are written by Claude in a session** (like the Emails): `tools/students/translations.js export
  <folder> [--preview]`, translate each `batch-NN.json` into `batch-NN.out.txt`, then `… import <folder>` (production) and
  again with `--preview`. Items are keyed by the md5 of their Korean, so one folder serves both databases. Texts,
  snippets, names, occupations, analysis top lines and Korean cells of the reference sheets all get English.
- **"Good for" categories** (Alex, 2026-11-18): each snippet has `use_cats` (migration 015), a fixed list in `USE_CATS`
  (`api/_lib/admin/program-students.js`: before, why, objection, outcome, transformation, hook, recommend, method,
  context), next to its free-text note `use_for`. The Snippets page filters on it; it is ticked on each snippet card and
  picked when saving a new snippet. Filled once from the notes by `tools/students/categories.js <mapping.json> [--preview]`
  (mapping written in a Claude session, kept in `_originals/students-reanalysis-2026-11-18/use-categories.json`; it only
  fills snippets with no category, never overwriting the admin's choices).
- **Programs and reviews** (Alex, 2026-11-25; migration 016): `student_programs` lists the programs (NSMB, Life Artist;
  `personas` = whether its analysis assigns P1–P6). Every list, the overview and the snippet library filter by program
  (empty = all); the list sorts by strength, newest review or name. A person's enrolments in several programs (same
  contact, same email, or "same as") are one profile, shown as tabs on the student page; a Life Artist student shows her
  NSMB persona. A review = one text per answer (kind `review`, `question_key`, `submitted_at`); the questions live in
  `api/_lib/students/forms.js` (the form page's labels must match: `npm test`). Line breaks are stored as `\n`.
  Reviews come from the form pages `/lifeartist/review` and `/nsmb/review` (written from forms.js by
  `node tools/students/review-page.js <form key>`: change a question there, then rerun it; `api/review.js`: same-site,
  honeypot, 5 s minimum, 10 per network per hour in `review_requests`; the page says reviews are introduced with the name hidden (e.g. 김00), so a review sets permission to `yes`; the optional "full name" tick sets `name` = may be used with her full name (Alex, 2026-12-04; migration 027). Her latest review decides between the two; the admin's `ask` / `no` are never changed) or from
  a CSV export on `/admin/students/import` (or `tools/students/reviews.js`). Each is linked to her AC contact by email,
  and to her NSMB record when exactly one has her name and the contact has a `purchased_nsmb…` tag. A review sent from a form page adds the form's `ac_tag` (forms.js: `review_submitted_nsmb`, `review_submitted_lifeartist`; Alex, 2026-12-05) to her AC contact (created if AC lacks her) so reminder emails can leave her out; the CSV import sends nothing to AC. Each form review also posts a Telegram message (`api/_lib/students/notify.js`, Alex 2026-12-05: name, program, cohort, the two ticks, admin link; never her email or answers) to `TELEGRAM_REVIEW_CHAT_IDS` if set, else the shop's `TELEGRAM_CHAT_IDS`. The NSMB form also asks (optional) whether she is open to a video interview → `program_students.video_interview` (migration 028).
  The NSMB form (Alex, 2026-11-25: cohort 10's questions, found in their testimonials, no hints yet) serves every cohort:
  the cohort is read from her highest `purchased_nsmb_<N>_…` tag, and her answers join her existing record of that
  cohort (same email or contact, else the one spreadsheet record with her name) instead of creating a duplicate.
  The strength of a program with one analysis round shows as "suggested · not decided" until the admin decides. Only
  snippets of a text's current version are shown. The strength column is still `rating` in the data.
- **Sensitive topics are only flagged** (Alex, 2026-12-01): snippets about health, suicide, abuse, children… get
  `sensitive` and a "Sensitive topic" badge, and stay in the library and in every list. Never leave one out, skip it
  or decide for Alex whether to use it; Alex decides. `permission` per student says whether her words may be used publicly.
- **Snippet notes and removals** (Alex, 2026-12-01; migration 022): `note` = Alex's note on a snippet (why it was
  picked), shown and edited on every card and asked for when saving a selection. "Remove…" asks why: `hidden` = removed,
  with `removed_reason` and `removed_at`; never deleted, restorable, listed with reasons under Snippets → Removed
  (`removed=only`). Read the removed ones and the notes before picking snippets in a new analysis round.
- **Personas & method: July and November** (Alex, 2026-12-01): `/admin/students/reference` switches between the July
  2026 spreadsheet's sheets (`student_reference`, as imported) and the November 2026 analysis (`?analysis=november`): the
  same tabs (Personas, Distribution, Testimonial ratings, Methodology) counted on every load from the two November reads
  by `api/_lib/students/november.js` (pure, `tests/students/november.test.js`), with July and Alex's decisions alongside.
  Quotes there are November snippets only (removed ones left out), Korean with English. Merged personas and the Instagram
  plan are July only (the re-reads didn't redo the strategy); never fill November gaps with invented numbers.
  Life Artist (`?program=lifeartist`, November only: no July analysis): `buildLifeArtist` counts the one review read
  (`la-read-2026-11`) under each student's NSMB persona (decision, else both November NSMB reads), her snippets grouped by
  review question, and a "Feedback on the program" tab (the read's `extra.feedback` next to her whole "improve" answer).
  **Strategy on top of the November round** (Alex, 2026-12-01; migration 023, table `student_strategy`): the Instagram
  buyer concentration is not a tab: its dimensions (priority, buyer signals, pillars, hook ideas KO+EN, filters, proof,
  measures) and a readout are rows at the bottom of each persona table; NSMB also gets a "Merged personas (3)" tab
  (N1 = P1+P2+P5, N2 = P3+P4, N3 = P6 with the mother overlay; members counted live). Life Artist's version is about
  which NSMB alumni to invite, with a live "Asked for more" row (return signal in both NSMB reads, no Life Artist
  review). Written in a Claude session into `_originals/students-strategy-2026-12/{nsmb,lifeartist}.json` (never the
  repo: it describes students), saved with `node --env-file-if-exists=.env.local tools/students/strategy.js <file>
  [--preview --skip-missing]`. Texts say #N / #LN (expanded to names); quotes are snippet ids (production numbering).
- **Always Korean with English** (Alex, 2026-12-01): wherever students' words or quotes are shown (snippets, texts,
  Personas & method sheets), show the Korean original next to the English; translations can be off.

## Page configuration

Sales pages keep cohort-specific values in one place: the `data-state` and `data-deadline` attributes on `#page`.

- `data-state="open" | "closed"`: closed shows the waitlist and the "registration closed" notices.
- `data-deadline`: ISO date with `+09:00` (KST). After it passes, the page switches to closed on its own.
- Preview either state with `?enroll=open` / `?enroll=closed`.

**Timed sales on generated pages (e.g. /eft):** `"sale"` in `tools/rebuild/overrides.json` sets the deadline (KST), the texts that disappear at the deadline, the price that changes and where the countdown goes. `site/assets/js/sale.js` shows the countdown and switches the page in the browser at the deadline (test with `?sale-now=2026-10-17T00:00:00%2B09:00`); `.github/workflows/sale-end.yml` then runs `tools/rebuild/sale_end.py` just after it and pushes the regular version, so the HTML itself changes too. The WooCommerce price is scheduled in WordPress (product → Sale price → Schedule), with the same end date and the WordPress timezone set to Seoul. For a new sale: update `"sale"`, regenerate the page, and change the cron line in the workflow (UTC).

**Price section on /lifeartist (Ashley, 2026-12-02, Notion "LA Sales Page"):** `replace_section` in `overrides.json` → `tools/rebuild/partials/lifeartist-pricing.html` (styles in `assets/css/lifeartist.css`): the title "내성만방 11기만을 위한 사전 오픈" (vermilion; "결제 플랜 선택하기" once the early bird ends), laid out after Alex's mockup (2026-12-04): the included list, the December bonus box ("🎁 **12월 합류 보너스** · 3월 · 5월 그룹 코칭 라이브 2회") and the countdown, centred, above two plan cards side by side (stacked below 768px; name, crossed-out price, price in 만 원 via `data-shop-format="man"`, saving, filled button, lock line; 일시불: 219만 원 crossed out, 169만 원 until 2026-12-08 23:59:59 KST (moved from 12-06 in the admin, Alex 2026-12-04); 3회 분할: 59만 원 × 3, no total shown (Alex, 2026-12-04)), a wide grey refund box, three graduate quotes and a "라이프 아티스트 합류하기" button back to the cards. **Since 2026-12-02 its prices, countdown and early-bird end come from the Shop product `lifeartist` (shop-price.js, see Shop → Promotions), not sale.js / sale-end.yml**: change them in the admin. The numbers in the HTML are the no-JavaScript fallback. The payment links in `values` (`pif_link`, `instalment_link`) are used as written (e.g. WooCommerce); while the product is open on the new checkout, shop-price.js points the buttons to it instead (the plan only while the shop sells plans). While both are empty and the product isn't open, the buttons open an email to hello@ashleylim.com. Regenerate after changing them (`python3 tools/rebuild/gen.py lifeartist2026`).
**After the early bird (from 2026-12-09 00:00 KST, the promotion end set in the admin; Ashley 2026-12-04):** every offer text carries `data-shop-show="promo"` (badges, crossed-out prices, countdown, December bonus box, "사전 오픈" subtitle, the "가장 큰 혜택" and "가장 좋은 조건" lines, the FAQ March/May bonus paragraph; the FAQ section is also linked to `lifeartist`) and disappears when the product's promotion ends; the prices become the product's regular ones: 일시불 ₩2,190,000, 3회 분할 ₩760,000 × 3 (총 ₩2,280,000; Alex, 2026-12-04). Without JavaScript the HTML keeps the early-bird version until the page is regenerated with other fallback numbers.

**New cohort checklist:** deadline, prices, payment links, refund-request date (guarantee section and FAQ), live-session count/day, waitlist form endpoint, `og:` image, footer year.

## Working on this repo

- **Preview locally:** start the `site` preview from `.claude/launch.json` (static server on `site/`, port 8791). Asset paths are root-relative (`/assets/...`), so always preview through the server, not by opening the file.
- **Before saying a change is done:** reload, check the console for errors, check desktop and 375px, and test any interaction you touched (forms, FAQ, countdown, video).
- **Big changes** (new page, redesign, restructure): work on a branch and share the Vercel preview URL before merging to `main`.
- **Commits:** small, one concern each, imperative subject ("Add FAQ to EFT page"). Commit or push only when asked.
- **Never commit:** `.DS_Store`, `.claude/settings.local.json`, raw exports, `.psd`/`.fig`, unoptimized originals (keep those outside the repo or in Drive).
- **Fonts and licenses:** Pretendard is OFL. Check Gmarket Sans terms before serving or redistributing its files publicly.

## Open decisions

- [ ] `/engine` uses the ENGINE palette (red `#bd1b1b`, Instrument Serif). DESIGN.md specifies Ashley's palette (terracotta/coral, Gmarket Sans + Pretendard). Decide which is canonical for the site, then update this file.
- [ ] Set the ActiveCampaign env vars in Vercel (see `.env.example`) and, for double opt-in, the AC form id.
- [x] Refund window is 14 days (Alex, 2026-11-10). `/nsmb` already said 14일; the "7일 환불 보장" line on `/engine` and in `docs/content/nsmb.md` now reads "14일 전액 환불 보장". Still "7일" on the live WordPress NSMB page (and so in the generated `/preview/nsmb`): change it in WordPress, then re-capture.
- [ ] Check Gmarket Sans license terms for public web hosting (subset woff2 files are now served).
- [ ] Decide whether to keep `/engine` or delete it.
- [ ] Domain move: www.ashleylim.com → Vercel, ashleylim.com (no www) stays on WordPress for the checkout. `vercel.json` already sends WordPress/WooCommerce addresses that arrive on www back to ashleylim.com (`/?product=`, `/?add-to-cart=`, `/?wc-api=`, `/checkout`, `/cart`, `/my-account`, `/product`, `/shop`, `/wp-admin`, `/wp-login.php`, `/wp-json`, `/wp-content`); payment gateway webhooks should still be set to ashleylim.com directly. WordPress must not redirect ashleylim.com → www (its Site URL must stay `https://ashleylim.com`), or the payment links would land on this site.
