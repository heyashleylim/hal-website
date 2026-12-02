# Rebuilding pages from ashleylim.com

These tools recreate a live ashleylim.com (Elementor) page as a static page in `site/`,
at the same layout for desktop (1440px), tablet (900px) and mobile (390px).

| File | What it does |
|------|--------------|
| `collector.py` | Local helper on `http://127.0.0.1:8799`. Serves a live page same-origin (`/p/<path>`) so its fonts and scripts load, serves `cap.js`, and saves captures to `dumps/`. |
| `cap.js` | Runs inside the live page: records every element's structure, text, attributes and computed styles. |
| `gen.py` | Turns the three captures into `site/<slug>/index.html` (public) and `site/preview/<slug>/index.html` (private, hidden elements shown and outlined). |

## Steps (with Claude Code's Browser pane)

1. `python3 tools/rebuild/collector.py` (leave it running).
2. Open `http://127.0.0.1:8799/p/<slug>` at 1440px wide, load the script and capture:
   `s=document.createElement('script');s.src='/cap.js';document.head.appendChild(s)` then `await __C.capture('<slug>.d')`.
3. Set the viewport to 900px, **reload** `/p/<slug>`, load `/cap.js` again → `await __C.capturePassFresh('<slug>.t', N)`;
   same at 390px → `await __C.capturePassFresh('<slug>.m', N)`. `N` is `meta.n` of `dumps/<slug>.d.json` (element count);
   a page that loaded differently is refused instead of saved. (Don't just resize a loaded page: it can keep stale
   styles, e.g. desktop button padding.)
   Then capture the other ends of each range the same way (fresh load at each width):
   desktop 1920px → `.w` and 1100px → `.n`; tablet 1024px → `.tw` and 768px → `.tl`; phone 767px → `.mw`. From 1100 / 1440 / 1920 the generator tells fixed widths and
   paddings apart from percentage ones (e.g. the header's 8% padding, 40/60 columns, text boxes that shrink
   below 1440 but stop growing above it), so pages match the live site on any desktop screen, not only at 1440.
   Pages with tabs (e.g. the /lifeartist2026 plan picker): on the same loaded page after each capture, also run
   `await __C.capturePanels('<slug>.<suffix>.tabs', N)` (e.g. `lifeartist2026.d.tabs`, `.t.tabs`, … for all 8 widths).
   It opens each tab that's closed on load and records its panel's layout, which the plain capture can't see
   (closed panels have no size); without it, the other tabs' content is misaligned.
4. `python3 tools/rebuild/gen.py <slug>` (writes `site/<slug>/`, or `site/<path>/` when overrides.json gives the slug a
   `path`: `lifeartist2026` → `/lifeartist`) — add `--sticky-header` only for pages whose live header is sticky
   (currently `eft`, `chosen` and the `nsmb` preview; `switch`, `lifeartist2026` and the policy pages scroll it away).
   Add `--public-only` or `--preview-only` when needed (policy pages: `--public-only`);
   `--debug` writes an element-tagged copy to `site/_debug/` for comparing against the capture).
5. Check the page at 1440 / 900 / 390px, then commit.

Notes
- FAQs aren't copied as-is: each `<details>` accordion is rebuilt in the /nsmb style (`/assets/css/faq.css`),
  with the live question and answer text.
- `overrides.json` holds deliberate differences from the live page, per slug (e.g. `equal_height_cards`:
  card grids under a given heading get equal-height cards at every width). The anchor text must exist on the page.
  `masonry` turns the image grid around an image (`img`: part of its file name) into a masonry with `columns`
  [desktop, tablet, mobile] and a `gap` (px, or [desktop, tablet, mobile]); image-only boxes right after the grid join it. CSS columns lay it out,
  and `/assets/js/lv-masonry.js` rebalances the columns (tallest image into the shortest column).
- Image carousels (Elementor image-carousel, e.g. /switch) are rebuilt for `/assets/js/lv-carousel.js` +
  `/assets/css/lv-carousel.css`, using the widget's captured settings (autoplay timing, slides per view, loop, arrows/dots).
- Tab lists (e.g. the /lifeartist2026 plan picker) get selected / not-selected styles from the capture; hover styles
  can't be captured, so they come from `overrides.json` (`tab_hover`).
- Links to ashleylim.com pages become site paths opening in the same tab (`sitelinks.py`); payment links (`?product=…`) keep ashleylim.com; the canonical tag names the page on www.ashleylim.com.
- Ordered lists keep their `start` numbers.
- The header isn't copied either: every generated page gets the main header from `site/nsmb/index.html`
  (`/assets/css/header.css`), plus the page's own header button if the live header has one (class
  `site-header__btn`, live styles kept). Same-page links (`ashleylim.com/<this page>#x`) become `#x`.
- The footer isn't captured: every generated page gets the home page's `<footer class="site-footer">` (from
  `site/index.html`) and `/assets/css/footer.css`, so all pages share one footer. Regenerate after changing it.
- Checking a rebuild: compare against the live page at 1440 / 900 / 390px (section heights, and every text's
  font, weight, size, colour and underline), and check 375 / 768 / 1024px for content sticking out.
- Why some generated rules exist (each fixed a measured difference from the live site):
  - values the capture skips because they equal the parent's fall back to the live body's (weight 400, no
    underline, 15px/21px on phones), so browser defaults (bold headings, underlined links) don't leak in;
  - default paragraph/heading margins are written in px (the browser's 1em would shrink on phones);
  - grids whose items share one height get `repeat(n, 1fr)` rows, applied per width only where the capture shows it;
  - widths and side paddings from the captures at both ends of each range (desktop 1100/1440/1920, tablet
    768/900/1024, phone 390/767): fixed, %, calc, "fill up to N px" or capped with max-/min-width, so every screen
    width matches, not only the capture widths;
  - text in a row (checklist lines) keeps its natural width unless live shows a fixed one; full-width buttons get
    width 100%; divider lines either side of a label share the free space (flex: 1); small badges keep their size;
  - a border style without a captured width is 0px (the browser would otherwise draw 3px borders);
  - grid items are centred/end-aligned within their own column, measured from the capture's offsets;
  - lines that fill their row get 3px of slack (FAQ questions: no-wrap) against sub-pixel font differences.
- `collector.py` keeps visible "https://ashleylim.com" text intact (only URLs in attributes/CSS are rewritten).
- Elements hidden on the live page at every width are left out of the public page and shown, outlined, in the preview.
- Images download to `site/assets/img/<slug>/` (public) or `site/preview/<slug>/img/` (only used by hidden elements).
- `dumps/`, `imgcache/` and `proxycache/` are local working files (git-ignored).
- If new copy uses Hangul syllables outside the font subset, re-subset `site/assets/fonts/` from `_originals/fonts/`.
- Other `overrides.json` rules that use `partials/`: `replace_section` (a live section swapped for hand-written markup),
  `insert_section` (new markup `before`/`after` the section around a text) and `rewrite_text` (new wording for a block of
  paragraphs: each `<p>` of the partial replaces one live paragraph in order and keeps its styles).
