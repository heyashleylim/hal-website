"""
Generate a static page from a live-page capture (cap.js dumps at 1440 / 900 / 390px).

  python3 gen.py <slug> [--sticky-header] [--public-only | --preview-only]

Writes:
  site/<page>/index.html          public: elements hidden at every breakpoint are dropped
  site/preview/<page>/index.html  private: every element shown; hidden ones outlined + labelled
Images go to site/assets/img/<page>/ when visible publicly, else site/preview/<page>/img/.
<page> is the live slug, or the "path" set for it in overrides.json.
"""
import hashlib, html, json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sitelinks import localize_html
from gtm import add_gtm, add_vercel_analytics
from sale_end import end_sale, deadline_of
import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
SITE = os.path.join(REPO, 'site')
CACHE = os.path.join(HERE, 'imgcache'); os.makedirs(CACHE, exist_ok=True)
os.makedirs(os.path.join(HERE, 'dumps'), exist_ok=True)

INHERITED = {'font-family','font-size','font-weight','font-style','line-height','color','text-align','letter-spacing',
             'text-transform','white-space','word-break','text-decoration-line','text-decoration-color',
             'text-underline-offset','list-style-type','visibility','fill','stroke'}
IMGLIKE = {'img','iframe','video'}
VOID = {'br','img','input','hr','source','wbr'}
INLINE_TAGS = {'a','span','strong','b','em','i','u','s','small','sup','sub','mark','code','label','br','img'}
BPS = ['d','t','m']
BP_LABEL = {'d':'데스크톱','t':'태블릿','m':'모바일'}
GOOGLE = {'Newsreader':'Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500',
          'Poppins':'Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400',
          'Abhaya Libre':'Abhaya+Libre:wght@400;500;600;700',
          'Noto Serif KR':'Noto+Serif+KR:wght@400;500;700'}
ICON_FONTS = re.compile(r'icomoon|eicons|Font Awesome|fa-|elementor-icons', re.I)

slug = sys.argv[1]; STICKY = '--sticky-header' in sys.argv
DEBUG = '--debug' in sys.argv
NOWRAP = '--no-nowrap' not in sys.argv
MODES = [False] if '--public-only' in sys.argv else [True] if '--preview-only' in sys.argv else [False, True]
D = json.loads(open(os.path.join(HERE, 'dumps', slug + '.d.json')).read().replace('http://127.0.0.1:8799', 'https://ashleylim.com').replace('"/wp-content/', '"https://ashleylim.com/wp-content/').replace('(\\"/wp-content/', '(\\"https://ashleylim.com/wp-content/').replace('(/wp-content/', '(https://ashleylim.com/wp-content/'))
T = json.loads(open(os.path.join(HERE, 'dumps', slug + '.t.json')).read().replace('http://127.0.0.1:8799', 'https://ashleylim.com').replace('"/wp-content/', '"https://ashleylim.com/wp-content/').replace('(\\"/wp-content/', '(\\"https://ashleylim.com/wp-content/').replace('(/wp-content/', '(https://ashleylim.com/wp-content/'))['styles']
M = json.loads(open(os.path.join(HERE, 'dumps', slug + '.m.json')).read().replace('http://127.0.0.1:8799', 'https://ashleylim.com').replace('"/wp-content/', '"https://ashleylim.com/wp-content/').replace('(\\"/wp-content/', '(\\"https://ashleylim.com/wp-content/').replace('(/wp-content/', '(https://ashleylim.com/wp-content/'))['styles']
meta = D['meta']
# Optional second desktop pass at 1920px: tells fixed widths/paddings apart from percentage ones.
_wp = os.path.join(HERE, 'dumps', slug + '.w.json')
WD = json.loads(open(_wp).read())['styles'] if os.path.exists(_wp) else {}
_np = os.path.join(HERE, 'dumps', slug + '.n.json')   # and at 1100px (narrow desktop)
ND = json.loads(open(_np).read())['styles'] if os.path.exists(_np) else {}
# Tablet and phone ranges, captured at their other end too: 1024px (with the 900px pass) and 767px (with 390px).
def _pass(suffix):
    f = os.path.join(HERE, 'dumps', slug + suffix + '.json')
    return json.loads(open(f).read())['styles'] if os.path.exists(f) else {}
PAIR = {'t': _pass('.tw'), 'm': _pass('.mw')}
# Extra captures per breakpoint range: (lower end, upper end) around the main capture.
RANGE = {'d': (ND, WD), 't': (_pass('.tl'), PAIR['t']), 'm': ({}, PAIR['m'])}

def _tabs(suffix):
    f = os.path.join(HERE, 'dumps', slug + suffix + '.tabs.json')
    return json.loads(open(f).read())['styles'] if os.path.exists(f) else {}
def _overlay(styles, tabs):
    # Styles of tab panels recorded while open (cap.js capturePanels); the panel keeps its own "hidden on load" flag.
    for k, v in tabs.items():
        old = styles.get(k, {})
        styles[k] = dict(v, __hidden=old.get('__hidden', False)) if '__hidden' in old else v
for _sfx, _st in (('.t', T), ('.m', M), ('.w', WD), ('.n', ND), ('.tw', PAIR['t']), ('.tl', RANGE['t'][0]), ('.mw', PAIR['m'])):
    _overlay(_st, _tabs(_sfx))
_DTABS = _tabs('.d')

nodes, parent = {}, {}
def index(n, p=None):
    nodes[n['i']] = n; parent[n['i']] = p
    for c in n.get('c', []):
        if isinstance(c, dict): index(c, n['i'])
for r in D['tree']:
    if r['node']: index(r['node'])
for _k, _v in _DTABS.items():
    if int(_k) in nodes:
        _old = nodes[int(_k)]['s']; nodes[int(_k)]['s'] = dict((k, x) for k, x in _v.items() if k != '__p')
        nodes[int(_k)]['s']['__hidden'] = _old.get('__hidden', False)
        if '__p' in _v: nodes[int(_k)]['p'] = _v['__p']

ROLE = {}
for r in D['tree']:
    if r['node']:
        stack = [r['node']]
        while stack:
            x = stack.pop(); ROLE[x['i']] = r['role']
            stack.extend(c for c in x.get('c', []) if isinstance(c, dict))
def in_role(i, role): return ROLE.get(i) == role

# Deliberate differences from the live page (overrides.json), e.g. equal-height cards at every width.
OVR = json.load(open(os.path.join(HERE, 'overrides.json'))).get(slug, {})
# Our URL for the page: the live slug unless overrides.json gives another "path" (e.g. lifeartist2026 → /lifeartist).
PAGE = OVR.get('path', slug)
def node_text(i):
    n = nodes[i]
    return ''.join(c if isinstance(c, str) else node_text(c['i']) for c in n.get('c', []))
EQUAL_GRIDS, CARD_FILL = set(), set()
CARD_COL, CARD_GROW, CARD_PUSH = set(), set(), set()
PAD_SCALE = {}
EXTRA_CSS = {}
SALE_ATTR = {}
CAROUSEL_TRACK, CAROUSEL_VP, BOTTOM_SPACE = set(), set(), {}
MASONRY, MASONRY_CELL = {}, set()
def top_section(i):
    # The page section (child of the main content root) that contains node i.
    root = D['tree'][1]['node']['i']
    while parent[i] is not None and parent[i] != root and parent[parent[i]] is not None: i = parent[i]
    x = i
    while parent[x] is not None and parent[x] != root: x = parent[x]
    return x
def img_size(f):
    out = subprocess.check_output(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', f]).decode().split()
    return int(out[-3]), int(out[-1])
def _under(x, a):
    while x is not None:
        if x == a: return True
        x = parent[x]
    return False
def apply_overrides():
  for i, n in nodes.items():  # image carousels: the slide track and its clipping viewport
      if any(isinstance(c, dict) and 'swiper-slide' in c['a'].get('cls', '') for c in n.get('c', [])):
          CAROUSEL_TRACK.add(i); CAROUSEL_VP.add(parent[i])
  for rule in OVR.get('bottom_space', []):
      hits = [i for i, n in nodes.items() if rule['after'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, rule['after']))
      BOTTOM_SPACE[top_section(hits[0])] = rule['px']
  for rule in OVR.get('replace_text', []):
      # Ashley's wording here (e.g. a new deadline) where the live page still shows the old one.
      found = False
      for n in nodes.values():
          for k, c in enumerate(n.get('c', [])):
              if isinstance(c, str) and rule['from'] in c: n['c'][k] = c.replace(rule['from'], rule['to']); found = True
      if not found: print('overrides.json: "%s" not on the live page any more (%s); nothing replaced' % (rule['from'], slug))
  for text in OVR.get('break_before', []):
      # A line break before a sentence (the live page runs it on after the previous one).
      done = False
      for n in list(nodes.values()):
          for k, c in enumerate(n.get('c', [])):
              if isinstance(c, str) and text in c and not c.startswith(text):
                  a, b = c.split(text, 1)
                  nid = max(nodes) + 1; br = {'i': nid, 't': 'br', 'a': {}, 'c': [], 's': {}, 'raw': '<br>'}
                  nodes[nid] = br; parent[nid] = n['i']
                  n['c'][k:k + 1] = [a.rstrip(), br, text + b]; done = True; break
          if done: break
      if not done: print('overrides.json: break_before "%s" not found on %s' % (text, slug))
  for name in OVR.get('remove_images', []):
      # Drop an image the live page shows (with its single-child wrappers), e.g. a review Ashley took out here.
      hits = [i for i, n in nodes.items() if n['t'] == 'img' and name in n['a'].get('src', '')]
      if not hits: sys.exit('overrides.json: image not found on %s: %s' % (slug, name))
      x = hits[0]
      while parent[x] is not None and len([c for c in nodes[parent[x]].get('c', []) if isinstance(c, dict) and c['t'] != 'source']) == 1: x = parent[x]
      nodes[parent[x]]['c'] = [c for c in nodes[parent[x]]['c'] if not (isinstance(c, dict) and c['i'] == x)]
  for rule in OVR.get('masonry', []):
      # An image grid shown as a masonry (CSS columns): every image keeps its own height, no gaps under short ones.
      # The images right after the grid in the same container (e.g. one large review below it) join the masonry.
      hits = [i for i, n in nodes.items() if rule['img'] in n['a'].get('src', '')]
      if not hits: sys.exit('overrides.json: masonry image not found on %s: %s' % (slug, rule['img']))
      g = hits[0]
      while g is not None and 'grid' not in S('d', g).get('display', ''): g = parent[g]
      if g is None: sys.exit('overrides.json: no grid around %s' % rule['img'])
      box = nodes[parent[g]]
      kids = [c for c in box['c'] if isinstance(c, dict)]
      for c in kids[kids.index(nodes[g]) + 1:]:
          if not node_text(c['i']).strip() and any(nodes[x]['t'] == 'img' for x in nodes if _under(x, c['i'])):
              box['c'].remove(c); nodes[g]['c'].append(c); parent[c['i']] = g
      MASONRY[g] = rule
      MASONRY_CELL.update(c['i'] for c in nodes[g]['c'] if isinstance(c, dict))
      # Extra images (not on the live page), each entry one cell; a list of images = one cell, kept together.
      nxt = max(nodes) + 1
      for group in rule.get('add', []):
          group = group if isinstance(group, list) else [group]
          imgs = []
          for k, im in enumerate(group):
              f = os.path.join(SITE, 'assets', 'img', PAGE, im['file'])
              if not os.path.exists(f): sys.exit('overrides.json: masonry image missing: %s' % f)
              w, h = img_size(f)
              imgs.append('<img src="/assets/img/%s/%s" alt="%s" width="%d" height="%d" loading="lazy" decoding="async" style="display:block;width:100%%;height:auto%s">'
                          % (PAGE, im['file'], html.escape(im.get('alt', ''), quote=True), w, h, ';margin-top:6px' if k else ''))
          first = ' data-lv-mobile-first' if any(im.get('mobile_first') for im in group) else ''
          extra = {'i': nxt, 't': 'div', 'a': {}, 'c': [], 's': {},
                   'raw': '<div class="lv-mx"%s style="break-inside:avoid;margin-top:20px">%s</div>' % (first, ''.join(imgs))}
          nodes[g]['c'].append(extra); nodes[nxt] = extra; parent[nxt] = g
          nxt += 1
  for rule in OVR.get('background', []):
      # A background image the capture missed (Elementor lazy-loads section backgrounds), on the section around a text.
      hits = [i for i, n in nodes.items() if rule['in'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, rule['in']))
      x = hits[0]
      while x is not None and S('d', x).get('background-color', 'rgba(0, 0, 0, 0)') in ('rgba(0, 0, 0, 0)', 'transparent'): x = parent[x]
      if x is None: sys.exit('overrides.json: no section background around %s' % rule['in'])
      f = os.path.join(SITE, 'assets', 'img', PAGE, rule['image'])
      if not os.path.exists(f): sys.exit('overrides.json: background image missing: %s' % f)
      for bp_ in BPS:
          st = {'background-image': 'url("/assets/img/%s/%s")' % (PAGE, rule['image']),
                'background-position': rule.get('position', 'center'), 'background-repeat': rule.get('repeat', 'no-repeat')}
          if rule.get('size'): st['background-size'] = rule['size']
          st.update(rule.get('per_bp', {}).get(bp_, {}))   # e.g. {"m": {"background-position": "50% 100%"}}
          EXTRA_CSS.setdefault((x, bp_), {}).update(st)
  for rule in OVR.get('image_carousel', []):
      # A new image carousel (lv-carousel.js, styled like the rebuilt ones) inserted after the section around a text.
      hits = [i for i, n in nodes.items() if rule['after'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, rule['after']))
      sec = top_section(hits[0]); root = parent[sec]
      slides = ''
      for im in rule['images']:
          f = os.path.join(SITE, 'assets', 'img', PAGE, im['file'])
          if not os.path.exists(f): sys.exit('overrides.json: carousel image missing: %s' % f)
          w, h = img_size(f)
          slides += ('<div class="lv-slide"><img src="/assets/img/%s/%s" alt="%s" width="%d" height="%d" loading="lazy" decoding="async"></div>'
                     % (PAGE, im['file'], html.escape(im.get('alt', ''), quote=True), w, h))
      raw = ('<section class="lv-cx" aria-label="%s"><div class="lv-cx__in" data-lv-carousel="%s"><div class="lv-viewport">'
             '<div class="lv-track">%s</div></div></div></section>'
             % (html.escape(rule.get('label', ''), quote=True), html.escape(json.dumps(rule.get('settings', {}), ensure_ascii=False), quote=True), slides))
      nid = max(nodes) + 1
      extra = {'i': nid, 't': 'section', 'a': {}, 'c': [], 's': {}, 'raw': raw}
      k = next(k for k, c in enumerate(nodes[root]['c']) if isinstance(c, dict) and c['i'] == sec)
      nodes[root]['c'].insert(k + 1, extra); nodes[nid] = extra; parent[nid] = root
  for rule in OVR.get('insert_section', []):
      # A new section of hand-written markup (tools/rebuild/partials/<file>) before or after the page section around
      # a text, e.g. the /lifeartist "내성만방 이후" section between the hero and the identity text.
      key = 'before' if 'before' in rule else 'after'
      hits = [i for i, n in nodes.items() if rule[key] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: insert_section anchor not found on %s: %s' % (slug, rule[key]))
      sec = top_section(hits[0]); par = parent[sec]
      raw = re.sub(r'<!--.*?-->\s*', '', open(os.path.join(HERE, 'partials', rule['partial']), encoding='utf-8').read(), flags=re.S)
      nid = max(nodes) + 1
      extra = {'i': nid, 't': 'section', 'a': {}, 'c': [], 's': {}, 'raw': raw.strip()}
      sib = nodes[par]['c']
      k = next(k for k, c in enumerate(sib) if isinstance(c, dict) and c['i'] == sec)
      sib.insert(k if key == 'before' else k + 1, extra); nodes[nid] = extra; parent[nid] = par
  for rule in OVR.get('rewrite_text', []):
      # Ashley's new wording for a block of paragraphs (e.g. the /lifeartist hero), keeping the live look: each <p> of
      # tools/rebuild/partials/<file> takes the place of one live paragraph, in order, with that paragraph's styles
      # (extra ones copy the last paragraph's). Inline markup (<strong>, <br>, <i>) is written as given.
      hits = [i for i, n in nodes.items() if rule['in'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: rewrite_text anchor not found on %s: %s' % (slug, rule['in']))
      x = hits[0]
      while x is not None and nodes[x]['t'] != 'p': x = parent[x]
      if x is None: sys.exit('overrides.json: no paragraph around %s' % rule['in'])
      box = nodes[parent[x]]
      ps = [c for c in box['c'] if isinstance(c, dict) and c['t'] == 'p']
      if any(isinstance(c, dict) and c['t'] != 'p' for c in box['c']):
          sys.exit('overrides.json: rewrite_text block around %s holds more than paragraphs' % rule['in'])
      raw = re.sub(r'<!--.*?-->\s*', '', open(os.path.join(HERE, 'partials', rule['partial']), encoding='utf-8').read(), flags=re.S)
      # Top-level blocks in order: a <p> takes a live paragraph's place; anything else (e.g. an <h2> title) is
      # written as given.
      blocks = [(m.group(1), re.sub(r'\s*\n\s*', '', m.group(3) if m.group(1) == 'p' else m.group(0)))
                for m in re.finditer(r'<(p|h[1-6]|div|ul)(\s[^>]*)?>(.*?)</\1>', raw, flags=re.S)]
      if not any(t == 'p' for t, _ in blocks): sys.exit('overrides.json: %s has no <p>' % rule['partial'])
      out = []; k = -1
      for t, inner in blocks:
          if t != 'p':
              rid = max(nodes) + 1
              r = {'i': rid, 't': t, 'a': {}, 'c': [], 's': {}, 'raw': inner}
              nodes[rid] = r; parent[rid] = box['i']; out.append(r)
              continue
          k += 1
          if k < len(ps): p = ps[k]
          else:
              src = ps[-1]; p = dict(src, i=max(nodes) + 1); nodes[p['i']] = p; parent[p['i']] = box['i']
              for st in (T, M, WD, ND, PAIR['t'], RANGE['t'][0], PAIR['m']):
                  if str(src['i']) in st: st[str(p['i'])] = st[str(src['i'])]
          rid = max(nodes) + 1
          r = {'i': rid, 't': 'span', 'a': {}, 'c': [], 's': {}, 'raw': inner}
          nodes[rid] = r; parent[rid] = p['i']; p['c'] = [r]; out.append(p)
      box['c'] = out
  for rule in OVR.get('replace_section', []):
      # A whole section of the live page replaced by hand-written markup (tools/rebuild/partials/<file>), e.g. the
      # /lifeartist price box built like the /eft one. {{key}} in the partial = rule["values"][key] ({{key|fallback}}:
      # the fallback while the value is empty); blocks marked
      # data-needs="key" are dropped when that value is empty, and data-unless="key" ones when it is set.
      hits = [i for i, n in nodes.items() if rule['anchor'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: replace_section anchor not found on %s: %s' % (slug, rule['anchor']))
      sec = top_section(hits[0]); par = parent[sec]
      raw = open(os.path.join(HERE, 'partials', rule['partial']), encoding='utf-8').read()
      raw = re.sub(r'<!--.*?-->\s*', '', raw, flags=re.S)
      vals = rule.get('values', {})
      for key, val in vals.items():
          if not val:
              raw = re.sub(r'<(\w+)[^>]*\bdata-needs="%s"[^>]*>.*?</\1>' % re.escape(key), '', raw, flags=re.S)
          else:
              raw = re.sub(r'<(\w+)[^>]*\bdata-unless="%s"[^>]*>.*?</\1>' % re.escape(key), '', raw, flags=re.S)
          raw = re.sub(r'\{\{%s(?:\|([^}]*))?\}\}' % re.escape(key), lambda m: html.escape(val or m.group(1) or '', quote=True), raw)
      raw = re.sub(r'\s*data-(?:needs|unless)="[^"]*"', '', raw)
      if '{{' in raw: sys.exit('overrides.json: %s has a {{value}} without a value' % rule['partial'])
      nid = max(nodes) + 1
      extra = {'i': nid, 't': 'section', 'a': {}, 'c': [], 's': {}, 'raw': raw.strip()}
      sib = nodes[par]['c']
      k = next(k for k, c in enumerate(sib) if isinstance(c, dict) and c['i'] == sec)
      sib[k] = extra; nodes[nid] = extra; parent[nid] = par
  sale = OVR.get('sale')
  if sale:
      # Timed sale: elements to hide at the deadline, the price that changes, and a countdown (sale.js / sale_end.py).
      def block(text):
          hits = [i for i, n in nodes.items() if text in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
          if not hits: sys.exit('overrides.json: sale anchor not found on %s: %s' % (slug, text))
          x = hits[0]
          while parent[x] is not None and nodes[x]['t'] in INLINE_TAGS: x = parent[x]
          return x
      for text in sale.get('hide', []): SALE_ATTR[block(text)] = ' data-sale="hide"'
      p = sale['price']; SALE_ATTR[block(p['text'])] = ' data-sale="price" data-sale-after="%s"' % html.escape(p['after'], quote=True)
      if p.get('move_after'):
          # Show the sale price right under another block (e.g. under the crossed-out price).
          pb, tb = block(p['text']), block(p['move_after'])
          if parent[pb] != parent[tb]: sys.exit('overrides.json: sale price and move_after are not siblings')
          sib = nodes[parent[pb]]['c']; node = next(c for c in sib if isinstance(c, dict) and c['i'] == pb)
          sib.remove(node); sib.insert(next(k for k, c in enumerate(sib) if isinstance(c, dict) and c['i'] == tb) + 1, node)
      if sale.get('countdown_after'):
          after = block(sale['countdown_after']); par = parent[after]
          label = sale.get('countdown_label', '')
          cd = ('<div class="sale-cd" data-sale="countdown" data-sale-deadline="%s" role="timer" aria-label="%s" hidden>%s<div class="sale-cd__t">'
                % (sale['deadline'], html.escape(sale.get('countdown_aria', label), quote=True),
                   '<p class="sale-cd__label">%s</p>' % html.escape(label) if label else '') +
                ''.join('<span class="sale-cd__u"><b data-u="%s">00</b><small>%s</small></span>' % u for u in (('d', '일'), ('h', '시간'), ('m', '분'), ('s', '초'))) +
                '</div></div>')
          nid = max(nodes) + 1
          extra = {'i': nid, 't': 'div', 'a': {}, 'c': [], 's': {}, 'raw': cd}
          k = next(k for k, c in enumerate(nodes[par]['c']) if isinstance(c, dict) and c['i'] == after)
          nodes[par]['c'].insert(k + 1, extra); nodes[nid] = extra; parent[nid] = par
  for rule in OVR.get('css', []):
      # Extra CSS on the block around a text, at chosen breakpoints (e.g. keep a price on one line on phones).
      hits = [i for i, n in nodes.items() if rule['text'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, rule['text']))
      x = hits[0]
      while parent[x] is not None and nodes[x]['t'] in INLINE_TAGS: x = parent[x]
      for bp_ in rule.get('bp', BPS): EXTRA_CSS.setdefault((x, bp_), {}).update(rule['set'])
  for rule in OVR.get('padding_scale', []):
      # Scale the padding of the box around a heading (e.g. halve a card's padding).
      hits = [i for i, n in nodes.items() if rule['in'] in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, rule['in']))
      x = parent[hits[0]]
      while x is not None and not any((px(S('d', x).get('padding-' + k, '0')) or 0) > 0 for k in ('top', 'right', 'bottom', 'left')): x = parent[x]
      if x is None: sys.exit('overrides.json: no padded box around %s' % rule['in'])
      PAD_SCALE[x] = rule['factor']
  for anchor in OVR.get('equal_height_cards', []):
      hits = [i for i, n in nodes.items() if anchor in ''.join(c for c in n.get('c', []) if isinstance(c, str))]
      if not hits: sys.exit('overrides.json: anchor not found on %s: %s' % (slug, anchor))
      x = hits[0]
      def grids_under(i):
          out = [i] if 'grid' in S('d', i).get('display', '') else []
          for c in nodes[i].get('c', []):
              if isinstance(c, dict): out += grids_under(c['i'])
          return out
      while x is not None and not grids_under(x): x = parent[x]
      for g in grids_under(x):
          EQUAL_GRIDS.add(g)
          for item in [c for c in nodes[g].get('c', []) if isinstance(c, dict)]:
              k = item
              while True:  # the card box inside the grid cell: follow single-child wrappers down
                  kids = [c for c in k.get('c', []) if isinstance(c, dict)]
                  if len(kids) != 1 or any(isinstance(c, str) and c.strip() for c in k.get('c', [])): break
                  k = kids[0]; CARD_FILL.add(k['i'])
              if anchor in OVR.get('last_line_bottom', []):
                  # Card's last line (e.g. "→ 결과") at the bottom: card = column, its text box grows, last line pushed down.
                  kids = [c for c in k.get('c', []) if isinstance(c, dict)]
                  if kids:
                      CARD_COL.add(k['i']); t = kids[-1]; CARD_GROW.add(t['i'])
                      tk = [c for c in t.get('c', []) if isinstance(c, dict)]
                      if tk: CARD_PUSH.add(tk[-1]['i'])

def S(bp, i):
    if bp == 'd': return nodes[i]['s']
    return (T if bp == 't' else M).get(str(i), nodes[i]['s'])
def P(bp, i):
    if bp == 'd': return nodes[i].get('p')
    return (T if bp == 't' else M).get(str(i), {}).get('__p')

def eff(bp, i, prop):
    """Inherited property as rendered: captured values only differ from the parent, so walk up."""
    x = i
    while x is not None:
        v = S(bp, x).get(prop)
        if v: return v
        x = parent[x]
    # Nothing captured up the tree: the value is the body's (15px/21px on phones, see the base CSS). Without these, browser defaults leak through
    # (bold h1-h6, underlined links), because the capture only records values that differ from the parent.
    if bp == 'm' and prop in ('font-size', 'line-height'): return {'font-size': '15px', 'line-height': '21px'}[prop]
    return {'line-height': D['meta']['bodyLH'], 'font-size': D['meta']['bodySize'], 'font-weight': '400',
            'font-style': 'normal', 'color': D['meta']['bodyColor'], 'font-family': D['meta']['bodyFont'],
            'text-decoration-line': 'none', 'letter-spacing': 'normal', 'text-transform': 'none'}.get(prop)

def in_summary(i):
    # Single-line FAQ questions that fill their row: pinned to one line, else sub-pixel font differences wrap them.
    # (Only there: elsewhere it would overflow between breakpoints.)
    p = i
    while p is not None:
        if nodes[p]['t'] == 'summary': return True
        p = parent[p]
    return False

def is_panel(i): return nodes[i]['a'].get('role') == 'tabpanel'
def in_details_body(i):
    # Content of a closed <details> (FAQ accordion) reports display:none, but it's interactive, not hidden.
    c, p = i, parent[i]
    while p is not None:
        if nodes[p]['t'] == 'details': return nodes[c]['t'] != 'summary'
        c, p = p, parent[p]
    return False
def is_toggle_icon(i):
    # Accordion open/closed icons swap via display:none — interactive state, not hidden content.
    c = i
    while c is not None:
        if re.search(r'\be-(opened|closed)\b', nodes[c]['a'].get('cls', '')): return True
        c = parent[c]
    return False
def hid(bp, i):
    st = S(bp, i)
    if not st.get('__hidden') or is_panel(i) or in_details_body(i) or is_toggle_icon(i): return False
    if in_role(i, 'header') and st.get('display') != 'none' and not S('d', i).get('__hidden'):
        return False  # Elementor's sticky header toggles visibility on the original while a clone shows
    return True
def hidden_all(i): return all(hid(bp, i) for bp in BPS)
def anc_hidden_all(i):
    p = parent[i]
    while p is not None:
        if hidden_all(p): return True
        p = parent[p]
    return False
def public_visible(i): return not hidden_all(i) and not anc_hidden_all(i)
def anc_hidden_bp(bp, i):
    p = parent[i]
    while p is not None:
        if hid(bp, p): return True
        p = parent[p]
    return False

fonts_used = set()
def map_font(v):
    if ICON_FONTS.search(v): return None
    if 'Gmarket' in v: return 'var(--font-head)'
    for g in GOOGLE:
        if g in v:
            # Keep the live fallback chain (e.g. Poppins, "Noto Sans KR"): Korean characters in these Latin-only
            # fonts then fall back exactly as on the live page.
            fonts_used.add(g); return v
    return 'var(--font-body)'

def px(v):
    try: return float(str(v).replace('px', ''))
    except ValueError: return None

def fr_tracks(v):
    parts = v.split()
    if parts and all(re.fullmatch(r'[\d.]+px', p) for p in parts):
        return ' '.join('minmax(0,%sfr)' % round(float(p[:-2]), 2) for p in parts)
    return v

IMGMAP = {}      # live url -> (public?, local url)
IMGDIM = {}      # live url -> (w, h) of the local file
img_public = {}  # live url -> bool used publicly
def note_img(url, i):
    if not url or url.startswith('data:'): return
    img_public[url] = img_public.get(url, False) or public_visible(i)

UA_INH = {}
for t_ in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'): UA_INH[t_] = ('font-size', 'font-weight')
for t_ in ('strong', 'b', 'th'): UA_INH[t_] = ('font-weight',)
for t_ in ('em', 'i', 'cite', 'address', 'dfn', 'var'): UA_INH[t_] = ('font-style',)
for t_ in ('small', 'big', 'sub', 'sup'): UA_INH[t_] = ('font-size',)
for t_ in ('code', 'kbd', 'pre', 'samp', 'tt'): UA_INH[t_] = ('font-family', 'font-size')
for t_ in ('button', 'input', 'select', 'textarea', 'option'):
    UA_INH[t_] = ('font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'color', 'letter-spacing', 'text-align', 'text-transform')
UA_INH['a'] = ('color', 'text-decoration-line')
UA_INH['mark'] = ('color',)

# Chrome's default margins, in px at the capture's 16px. The capture skips values equal to the default, but the
# defaults are em-based here, so on phones (15px body text) they'd shrink: write them out in px instead.
UA_MARGIN = {'p': 16, 'ul': 16, 'ol': 16, 'dl': 16, 'blockquote': 16, 'figure': 16,
             'h1': 21.44, 'h2': 19.92, 'h3': 18.72, 'h4': 21.28, 'h5': 22.1776, 'h6': 24.9776}

def _line(p1, w1, p2, w2):
    """Width as a straight line of the parent's width through two captures: (slope, offset), or None."""
    if abs(p2 - p1) < 2: return None
    a = (w2 - w1) / (p2 - p1)
    if a < -0.02 or a > 1.02: return None
    return max(a, 0), w1 - max(a, 0) * p1

def _css(line, extra):
    a, b = line
    if a < 0.0005: return '%gpx' % round(b + extra, 2)
    if abs(b) <= 1.5 and not extra: return '%.4f%%' % (a * 100)
    return 'calc(%.4f%% + %.2fpx)' % (a * 100, b + extra)

def desk_width(i, w, pw, extra=0, bp='d'):
    """Desktop width from the 1100 / 1440 / 1920px captures, as CSS props: fixed, a share of the parent, a mix
    (calc), or a scaling width capped where the live box stops growing (max-width) / starts (min-width).
    None when the captures don't give a usable answer (the caller then keeps the 1440px pixels)."""
    s0, s2 = RANGE[bp][0].get(str(i)), RANGE[bp][1].get(str(i))
    if not pw: return None
    up = _line(pw, w, s2['__pw'], s2['__w']) if s2 and s2.get('__w') is not None and s2.get('__pw') else None
    lo = _line(s0['__pw'], s0['__w'], pw, w) if s0 and s0.get('__w') is not None and s0.get('__pw') else None
    if up is None and lo is None: return None
    if up is None: return {'width': _css(lo, extra)}
    if lo is None: return {'width': _css(up, extra)}
    if abs(up[0] - lo[0]) < 0.01 and abs(up[1] - lo[1]) < 2: return {'width': _css(up, extra)}   # one line
    if up[0] < 0.0005 and abs(s0['__w'] - s0['__pw']) <= 1 and w < pw - 1:
        # fills its parent at the low end, fixed from here up: min(100%, Wpx) (e.g. an 800px column, centred)
        return {'width': '100%', 'max-width': 'min(100%%, %gpx)' % round(w + extra, 2)}
    if up[0] < 0.0005 and lo[0] > 0.0005:   # grows up to here, fixed above: scale, capped
        return {'width': _css(lo, extra), 'max-width': 'min(100%%, %gpx)' % round(w + extra, 2)}
    if lo[0] < 0.0005 and up[0] > 0.0005:   # fixed below, grows above
        return {'width': _css(up, extra), 'min-width': '%gpx' % round(w + extra, 2)}
    return {'width': _css(up, extra)}

def fluid(wv, pw, pdisp, pi, bp='t', i=None, w=None):
    """A captured width, written so the box keeps the live behaviour between captures.
    Desktop: from the 1440/1920 pair (fixed, % or calc). Tablet/mobile: a share of the parent's width, so
    768-1024px (900px capture) and phones scale instead of overflowing. At the capture width it's the same pixels."""
    if not pw or pw < 200 or pdisp.startswith('inline') or pdisp in ('contents', 'table-cell') or \
            (pi is not None and S('d', pi).get('position') in ('absolute', 'fixed') and not in_role(pi, 'header')):
        return '%gpx' % wv   # (the header's 'fixed' is Elementor's sticky state, dropped in our output)
    r = desk_width(i, w if w is not None else wv, pw, (wv - w) if w is not None else 0, bp) if i is not None else None
    if r: return r
    return {'width': '%gpx' % wv} if bp == 'd' else '%.4f%%' % (wv / pw * 100)

def put_width(out, key, val):
    """Apply fluid()/desk_width() output: a plain value, or a dict with width (+ max-/min-width)."""
    if isinstance(val, dict):
        out[key] = val['width']
        for k in ('max-width', 'min-width'):
            if k in val: out[k] = val[k]
    else: out[key] = val

def equal_fr_rows(i):
    """Rows of a grid whose items all share one height at desktop (Elementor's repeat(n, 1fr) rows), else 0."""
    s = S('d', i)
    if 'grid' not in s.get('display', ''): return 0
    kids = [c for c in nodes[i].get('c', []) if isinstance(c, dict) and not hid('d', c['i'])]
    hs = [S('d', c['i']).get('__h') for c in kids]
    tc = s.get('grid-template-columns', 'none')
    cols = len(tc.split()) if tc != 'none' else 1
    if len(kids) > cols and all(hs) and max(hs) - min(hs) <= 1: return -(-len(kids) // cols)
    return 0

def decls(i, bp, preview):
    n = nodes[i]; s = S(bp, i); out = {}
    if hid(bp, i):
        if not preview: return {'display': 'none'}
        for alt in BPS:  # preview: borrow styles from a breakpoint where it shows
            if not hid(alt, i): s = S(alt, i); break
    for k, v in s.items():
        if k.startswith('__'): continue
        if k == 'font-family':
            f = map_font(v)
            if f: out[k] = f
            continue
        if k == 'visibility' and v == 'hidden' and (preview or in_role(i, 'header')): continue
        if k == 'display' and v == 'none':
            # Interactive states (tabs, accordion bodies, accordion icons) are handled by [hidden] / details CSS.
            if preview or is_panel(i) or in_details_body(i) or is_toggle_icon(i):
                alt = next((S(b, i).get('display') for b in BPS if S(b, i).get('display') not in (None, 'none')), None)
                if alt: out['display'] = alt
                continue
        if k == 'grid-template-columns': v = fr_tracks(v)
        if k == 'transition': continue
        if k == 'background-image' and 'url(' in v:
            for u in re.findall(r'url\("?([^")]+)"?\)', v): note_img(u, i)
        out[k] = v
    if is_panel(i) and out.get('display') == 'none': out.pop('display')
    # A border style without a captured width means 0px on the live page (0 is the default, so the capture skips it);
    # left alone, the browser would draw 'medium' (3px) borders.
    for side in ('top', 'right', 'bottom', 'left'):
        if out.get('border-%s-style' % side, 'none') not in ('none', 'hidden') and 'border-%s-width' % side not in out:
            out['border-%s-width' % side] = '0px'
    for prop in UA_INH.get(n['t'], ()):
        if prop not in out:
            v = eff(bp, i, prop)
            if v:
                if prop == 'font-family':
                    v = map_font(v)
                    if not v: continue
                out[prop] = v
    if n['t'] in UA_MARGIN:
        for side in ('margin-top', 'margin-bottom'):
            if side not in out: out[side] = '%gpx' % UA_MARGIN[n['t']]
    # Side paddings that scale with the page on the live site (e.g. the header's 8%): proportional to the parent's
    # width at both 1440px and 1920px -> write them as percentages.
    s0, s2 = RANGE[bp][0].get(str(i)), RANGE[bp][1].get(str(i))
    if s2 and s.get('__pw') and s2.get('__pw') and abs(s2['__pw'] - s['__pw']) >= 2 and \
            all(abs((px(s0.get(k, '0px')) or 0) / s0['__pw'] - (px(s.get(k, '0px')) or 0) / s['__pw']) < 0.001
                for k in ('padding-left', 'padding-right')) if s0 and s0.get('__pw') else s2 and s.get('__pw') and s2.get('__pw') and abs(s2['__pw'] - s['__pw']) >= 2:
        for k in ('padding-left', 'padding-right'):
            v1, v2 = px(s.get(k, '0px')) or 0, px(s2.get(k, '0px')) or 0
            if v1 > 0 and abs(v2 - v1) > 0.5 and abs(v1 / s['__pw'] - v2 / s2['__pw']) < 0.001:
                out[k] = '%.4f%%' % (v1 / s['__pw'] * 100)
    # ----- layout -----
    w, pw = s.get('__w'), s.get('__pw')
    disp = s.get('display', '')
    pi = parent[i]; pd = S(bp, pi) if pi is not None else {}
    pdisp, pdir = s.get('__pdisp', ''), s.get('__pdir', 'row')
    if n['t'] in IMGLIKE and w:
        h = s.get('__h')
        ptag = nodes[pi]['t'] if pi is not None else ''
        if pw and abs(w - pw) <= 1 and ptag not in ('picture', 'a', 'span', 'figure'): out['width'] = '100%'
        else: out['max-width'] = '100%'; put_width(out, 'width', desk_width(i, w, pw, 0, bp) or '%gpx' % w)
        if n['t'] == 'img':
            nw, nh = n['a'].get('nw'), n['a'].get('nh')
            fit = s.get('object-fit', 'fill')
            if fit not in ('fill', '') or (nw and nh and h and abs(h / w - nh / nw) > 0.02):
                out['height'] = '%gpx' % h
                if fit in ('fill', ''): out['object-fit'] = 'cover'
            else: out['height'] = 'auto'
        elif h: out['aspect-ratio'] = '%g / %g' % (w, h); out['height'] = 'auto'
    elif w is not None and n['t'] not in ('svg', 'br'):
        inline = disp.startswith('inline') or disp in ('contents', 'table-cell')
        h = s.get('__h')
        fs = px(eff(bp, i, 'font-size') or '16px') or 16
        lh = px(eff(bp, i, 'line-height') or '') or fs * 1.2
        only_text = all(isinstance(c, str) or c['t'] in ('span', 'strong', 'b', 'em', 'i', 'u', 'a', 'br', 'mark', 'small', 'sup', 'sub')
                        for c in n.get('c', [])) \
            and any(isinstance(c, dict) or c.strip() for c in n.get('c', []))  # empty boxes (bar fills) aren't text
        single_line = only_text and h is not None and h <= lh * 1.45
        if 'flex' in pdisp and pdir.startswith('row'):
            if pw and abs(w - pw) <= 1 and not inline and s.get('flex-grow', '0') == '0' and not only_text:
                out['width'] = '100%'  # full-width row item: in a centred row it would otherwise shrink to its content
            if pw and w < pw - 1 and not inline:
                if s.get('flex-grow', '0') in ('0',):
                    if not single_line:
                        fw = fluid((int(w) + 3) if only_text else w, pw, pdisp, pi, bp, i, w)
                        fv = fw['width'] if isinstance(fw, dict) else fw
                        # Text in a row (e.g. a checklist line next to its icon): on the live page it's sized by its
                        # own text, wrapping only when it must. Keep that unless the live width is fixed.
                        if not (only_text and not re.fullmatch(r'[\d.]+px', fv) and bp != 'd'):
                            put_width(out, 'width', fw)
                else:
                    if s.get('flex-basis', 'auto') in ('auto', ''):   # keep a live basis such as 'content'
                        put_width(out, 'flex-basis', fluid(w, pw, pdisp, pi, bp, i, w))
            # Items that don't fill the row's height must have had an explicit height (stretch is the default).
            if h and pd.get('align-items', 'normal') in ('normal', 'stretch') and pd.get('flex-wrap', 'nowrap') == 'nowrap' \
                    and s.get('align-self', 'auto') in ('auto', 'normal', 'stretch'):
                ph = S(bp, pi).get('__h') if pi is not None else None
                if ph:
                    pad = sum(px(pd.get(k, '0')) or 0 for k in ('padding-top', 'padding-bottom', 'border-top-width', 'border-bottom-width'))
                    if h < ph - pad - 1.5: out['height'] = '%gpx' % h
        elif 'grid' in pdisp:
            # Grid items centred / end-aligned in their cell (justify-self/-items isn't captured): use the offsets.
            # Offsets are measured from the grid's edges, so work out the item's own column (cell) first.
            gl, gr = s.get('__ml'), s.get('__mr')
            tracks = pd.get('grid-template-columns', 'none')
            ncol = len(tracks.split()) if tracks not in ('none', '') else 1
            gap = px(pd.get('column-gap', '0')) or 0
            if gl is not None and gr is not None and w and pw and ncol >= 1:
                cell = (pw - gap * (ncol - 1)) / ncol
                col = max(0, min(ncol - 1, int((gl + 1) // (cell + gap)))) if cell > 0 else 0
                lm = gl - col * (cell + gap); rm = cell - w - lm
                if w < cell - 1:
                    if lm > 1 and abs(lm - rm) <= 1.5: out['justify-self'] = 'center'
                    elif lm > 1 and rm <= 1: out['justify-self'] = 'end'
        elif 'flex' in pdisp and pw and abs(w - pw) <= 1 and not inline and not only_text and \
                (pd.get('align-items', 'normal') not in ('normal', 'stretch') or s.get('align-self', 'auto') not in ('auto', 'normal', 'stretch')):
            out['width'] = '100%'  # full-width box in a centred / start-aligned column: it won't stretch by itself
        elif pw and abs(w + (px(s.get('margin-left', '0')) or 0) + (px(s.get('margin-right', '0')) or 0) - pw) <= 1 \
                and 'flex' not in pdisp and not inline:
            pass  # a block that fills its parent apart from its margins (e.g. an indented list): auto width does that
        elif pw and abs(w - pw) > 1 and not inline and not single_line:
            # In a flex column, only stretched items can have had an explicit width; centred / start-aligned
            # items are sized by their own text, and pinning that width makes sub-pixel differences wrap.
            stretch = pd.get('align-items', 'normal') in ('normal', 'stretch') and \
                s.get('align-self', 'auto') in ('auto', 'normal', 'stretch')
            has_br = any(isinstance(c, dict) and c['t'] == 'br' for c in n.get('c', []))
            # Shrink-to-fit text only stays narrower than its parent when a <br> sets the line length.
            text_fit = only_text and has_br
            if 'flex' not in pdisp or stretch or not text_fit:
                out['max-width'] = '100%'; put_width(out, 'width', fluid((int(w) + 3) if only_text else w, pw, pdisp, pi, bp, i, w))
        # Single-line text that fills (almost) all of its room on the live page: keep it on one line here too.
        if NOWRAP and single_line and only_text and pw and w >= pw * 0.9 and not n['a'].get('href'):
            if in_summary(i): out['white-space'] = 'nowrap'
            elif disp in ('block', 'flow-root', '') and n['t'] not in INLINE_TAGS and (px(out.get('margin-left', '0')) or 0) == 0 \
                    and (px(out.get('margin-right', '0')) or 0) == 0 and 'width' not in out \
                    and pi is not None and S(bp, pi).get('__w') and S(bp, pi).get('__pw') \
                    and S(bp, pi)['__w'] + (px(S(bp, pi).get('margin-left', '0')) or 0) + (px(S(bp, pi).get('margin-right', '0')) or 0) \
                        < S(bp, pi)['__pw'] - 1:  # only inside a box sized to its content (not just indented)
                # A line that fills its row: 3px of slack so sub-pixel font differences don't wrap it at the
                # capture width, while it can still wrap on narrower screens (nowrap would overflow there).
                ta = eff(bp, i, 'text-align') or 'start'
                if ta == 'center': out['margin-left'] = out['margin-right'] = '-1.5px'
                elif ta in ('right', 'end'): out['margin-left'] = '-3px'
                else: out['margin-right'] = '-3px'
        mw = s.get('__maxw', 'none')
        if mw not in ('none', '') and n['t'] != 'svg': out['max-width'] = mw
        has_text = any(isinstance(c, str) and c.strip() for c in n.get('c', []))
        if disp == 'inline-block' and pw and abs(w - pw) <= 1 and 'width' not in out and n['t'] not in IMGLIKE:
            out['width'] = '100%'   # full-width buttons (live: width 100%); shrink-to-fit would centre a narrow one
        if inline and disp != 'inline' and not has_text and h and n.get('c') and not node_text(i).strip():
            out['width'] = '%gpx' % w; out['height'] = '%gpx' % h  # icon-only inline boxes (e.g. social icons)
        ml, mr = px(s.get('margin-left', '0')), px(s.get('margin-right', '0'))
        if ml and mr and ml > 0 and abs(ml - mr) <= 1 and pw and abs((pw - w) / 2 - ml) <= 1.5 \
                and ('width' in out or 'max-width' in out):  # negative margins are real offsets; auto needs a width
            out['margin-left'] = out['margin-right'] = 'auto'
        mh = s.get('__minh', '0px')
        if mh not in ('0px', 'auto', ''): out['min-height'] = mh
        txt = ''.join(c for c in n.get('c', []) if isinstance(c, str)).strip()
        if only_text and txt and len(txt) <= 4 and h and not inline:
            vpad = sum(px(s.get(k, '0')) or 0 for k in ('padding-top', 'padding-bottom', 'border-top-width', 'border-bottom-width'))
            if abs(h - (lh + vpad)) > 1: out['height'] = '%gpx' % h  # fixed-size badges ("1", "#1"), taller or shorter than a line
            hpad = sum(px(s.get(k, '0')) or 0 for k in ('padding-left', 'padding-right', 'border-left-width', 'border-right-width'))
            small = w and pw and (w < pw - 1 or w <= 60)   # a badge, not a full-width line of short text ("01")
            if small and w > len(txt) * fs * 0.7 + hpad + 6 and 'flex' in pdisp: out['width'] = '%gpx' % w; out['flex-shrink'] = '0'
            elif small and w <= 60 and 'width' not in out:
                out['width'] = '%gpx' % w; out['flex-shrink'] = '0'
                if 'height' not in out and h: out['height'] = '%gpx' % h
        has_kids = any(isinstance(c, dict) or (isinstance(c, str) and c.strip()) for c in n.get('c', []))
        if h and not has_kids and n['t'] not in VOID:
            out['height' if 'background-image' not in out else 'min-height'] = '%gpx' % h
            if P(bp, i) and w and out.get('width') in (None, '100%'):
                out['width'] = '%gpx' % w   # icon-font glyph boxes (::before): our fallback glyph has another width
    # Equal-height grids: Elementor grids use 1fr rows, so every row is as tall as the tallest item. The capture
    # only has the resulting pixel heights, so when all items share one height, make the rows equal again.
    if 'grid' in disp:
        kids = [c for c in n.get('c', []) if isinstance(c, dict) and not hid(bp, c['i'])]
        hs = [S(bp, c['i']).get('__h') for c in kids]
        cols = len(s.get('grid-template-columns', 'none').split()) if s.get('grid-template-columns', 'none') != 'none' else 1
        fr_rows = equal_fr_rows(i)
        if fr_rows:
            # The explicit row count is set once (desktop) and usually kept at every width: on a one-column phone
            # layout only the first rows are equalised, the rest size to their content. Apply it at this width only
            # if the captured row heights show it (a page can override the rows per breakpoint).
            row_h = [max(hs[k:k + cols]) for k in range(0, len(hs), cols)] if all(hs) else []
            first = row_h[:fr_rows]
            out['grid-template-rows'] = 'repeat(%d, 1fr)' % fr_rows if first and max(first) - min(first) <= 1 else 'none'
        elif kids and all(hs) and s.get('__h'):
            # fr rows with top-aligned items leave the grid taller than its rows of content: keep the live height.
            rows = [max(hs[k:k + cols]) for k in range(0, len(hs), cols)]
            gap = px(s.get('row-gap', '0')) or 0
            box = sum(px(s.get(k_, '0')) or 0 for k_ in ('padding-top', 'padding-bottom', 'border-top-width', 'border-bottom-width'))
            if s['__h'] > sum(rows) + gap * (len(rows) - 1) + box + 1: out['min-height'] = '%gpx' % s['__h']
    # ...and a grid item's single box that fills the whole cell on the live page (cards) fills it here too.
    if pi is not None and 'grid' in S(bp, pi).get('__pdisp', '') and w is not None and n['t'] not in IMGLIKE and not disp.startswith('inline'):
        ph_ = S(bp, pi).get('__h'); h_ = s.get('__h')
        sibs = [c for c in nodes[pi].get('c', []) if isinstance(c, dict)]
        if ph_ and h_ and len(sibs) == 1 and abs(ph_ - h_) <= 1: out['height'] = '100%'
    # A box that fills its parent here but is capped at the top of this width range on the live page
    # (e.g. 1000px content, centred, at 1024px): give it that max-width, and auto margins if it's centred.
    if w is not None and pw and abs(w - pw) <= 1 and not disp.startswith('inline') and out.get('width', '100%') == '100%' \
            and n['t'] not in IMGLIKE:
        s2 = RANGE[bp][1].get(str(i))
        if s2 and s2.get('__w') and s2.get('__pw') and s2['__w'] < s2['__pw'] - 1:
            if out.get('max-width', '100%') in ('100%', 'none'): out['max-width'] = 'min(100%%, %gpx)' % s2['__w']
            ml2, mr2 = s2.get('__ml') or 0, s2.get('__mr') or 0
            if ml2 > 1 and abs(ml2 - mr2) <= 1.5: out['margin-left'] = out['margin-right'] = 'auto'
            elif ml2 > 1 and mr2 <= 1: out['margin-left'] = 'auto'
    if i in EQUAL_GRIDS: out['grid-template-rows'] = 'none'; out['grid-auto-rows'] = '1fr'; out['align-items'] = 'stretch'
    if i in CARD_FILL: out['height'] = '100%'
    if i in CARD_COL: out.update({'display': 'flex', 'flex-direction': 'column'})
    if i in CARD_GROW: out.update({'display': 'flex', 'flex-direction': 'column', 'flex': '1 1 auto'})
    if i in CARD_PUSH: out['margin-top'] = 'auto'
    if (i, bp) in EXTRA_CSS: out.update(EXTRA_CSS[(i, bp)])
    if i in PAD_SCALE:
        for k in ('top', 'right', 'bottom', 'left'):
            v = px(out.get('padding-' + k, '') or S(bp, i).get('padding-' + k, ''))
            if v: out['padding-' + k] = '%gpx' % (v * PAD_SCALE[i])
    if i in MASONRY:
        for k in [k for k in out if k.startswith('grid-') or k in ('min-height', 'justify-content', 'align-content', 'justify-items', 'align-items')]: out.pop(k)
        gap = MASONRY[i].get('gap', 20)
        if isinstance(gap, list): gap = gap[{'d': 0, 't': 1, 'm': 2}[bp]]   # [desktop, tablet, mobile]
        out.update({'display': 'block', 'columns': str(MASONRY[i]['columns'][{'d': 0, 't': 1, 'm': 2}[bp]]), 'column-gap': '%dpx' % gap})
    if i in MASONRY_CELL:
        gap = MASONRY[parent[i]].get('gap', 20)
        if isinstance(gap, list): gap = gap[{'d': 0, 't': 1, 'm': 2}[bp]]
        for k in ('justify-self', 'align-self', 'grid-column', 'grid-row', 'height'): out.pop(k, None)
        out.update({'break-inside': 'avoid', 'margin-bottom': '0px' if [c for c in nodes[parent[i]]['c'] if isinstance(c, dict)][-1] is nodes[i] else '%dpx' % gap, 'width': '100%'})
    if pi is not None and pi in MASONRY_CELL and n['t'] not in IMGLIKE: out['display'] = 'block'
    if n['t'] == 'img' and any(_under(i, c) for c in MASONRY_CELL):
        out.update({'width': '100%', 'height': 'auto', 'display': 'block'}); out.pop('max-width', None)
    if out.get('position') == 'absolute' and w is not None and pw:
        # Computed left/right/top/bottom come back as pixels on both sides; keep only the side the box hugs.
        for a_, b_ in (('left', 'right'), ('top', 'bottom')):
            va, vb = px(out.get(a_, '')), px(out.get(b_, ''))
            if va is not None and vb is not None:
                size = w if a_ == 'left' else (s.get('__h') or 0)
                full = pw if a_ == 'left' else (S(bp, pi).get('__h') if pi is not None else 0) or 0
                if size < full - 2: out.pop(a_ if va > vb else b_)
    if out.get('position') == 'fixed' and in_role(i, 'header'):
        # Elementor's sticky header switches to position:fixed while scrolled; we use position:sticky instead.
        for k in ('position', 'top', 'left', 'right', 'width'): out.pop(k, None)
    if STICKY and n['i'] == D['tree'][0]['node']['i']:
        # Sticky on every device (as live: sticky_on desktop/tablet/mobile), with the /nsmb header's 1px rule.
        # The -1px margin keeps the page from shifting by the rule's pixel.
        out.update({'position': 'sticky', 'top': '0', 'z-index': '100'})
        bar = next((c for c in n.get('c', []) if isinstance(c, dict)), None)
        if not (bar and (px(S(bp, bar['i']).get('border-bottom-width', '0')) or 0) >= 1):   # live bar has no rule of its own
            out.update({'border-bottom': '1px solid rgb(215, 215, 215)', 'margin-bottom': '-1px'})
    if i in CAROUSEL_TRACK: out.pop('transform', None)  # lv-carousel.js positions the slides
    if i in BOTTOM_SPACE: out['padding-bottom'] = '%dpx' % BOTTOM_SPACE[i][{'d': 0, 't': 1, 'm': 2}[bp]]
    if OVR.get('keep_words') and out.get('word-break') not in (None, 'keep-all'):
        out['word-break'] = 'keep-all'; out['overflow-wrap'] = 'break-word'   # elements with their own word-break too
    if bp in ('t', 'm') and OVR.get('side_padding') and i == D['tree'][1]['node']['i']:
        # Side padding on tablets and phones for the page content (overrides.json), e.g. text pages that run edge to edge.
        out['padding-left'] = out['padding-right'] = '%dpx' % OVR['side_padding']
    if bp == 'm' and OVR.get('mobile_button_padding') and n['t'] in ('a', 'button') and not in_role(i, 'header'):
        # Slimmer buttons on phones (overrides.json): links drawn as filled buttons.
        bg = s.get('background-color', '')
        if bg and bg not in ('rgba(0, 0, 0, 0)', 'transparent') and (px(s.get('padding-top', '0')) or 0) >= 12:
            v, h = OVR['mobile_button_padding']
            out.update({'padding-top': v, 'padding-bottom': v, 'padding-left': h, 'padding-right': h})
            # One line (arrow included): label at most 18px, shrinking on very narrow phones (4.8vw = 18px at 375px).
            f = min(px(eff('m', i, 'font-size')) or 16, 18)
            out.update({'font-size': 'min(%gpx, 4.8vw)' % f, 'white-space': 'nowrap'})
    return out

CHECK_MASK = ('url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 16 16\'%3E%3Cpath '
              'd=\'M13.3 3.3 6 10.6 2.7 7.3 1.3 8.7 6 13.4l8.7-8.7z\'/%3E%3C/svg%3E") center/contain no-repeat')
def pdecls(i, bp, preview):
    p = P(bp, i) if not (hid(bp, i) and preview) else (P('d', i) or P('t', i) or P('m', i))
    if not p: return {}
    res = {}
    # Divider lines on both sides of a label in a flex row ("—— 해외 거주자 ——"): on the live page they share
    # the free space; captured as fixed pixels they'd only centre the label at the capture width.
    node_s0 = S(bp, i) if not hid(bp, i) else {}
    split = 'flex' in node_s0.get('display', '') and not node_s0.get('flex-direction', 'row').startswith('column') and \
        all(ps in p and p[ps].get('content') in ('""', "''") and p[ps].get('position', 'static') == 'static' for ps in ('::before', '::after'))
    for ps, st in p.items():
        o = {}
        if split and ps in ('::before', '::after'):
            st = {k: v for k, v in st.items() if k != 'width'}; o['flex'] = '1 1 0'
        absolute = st.get('position') in ('absolute', 'fixed')
        node_s = S(bp, i) if not hid(bp, i) else {}
        for k, v in st.items():
            if absolute and k in ('top', 'right', 'bottom', 'left') and v != 'auto':
                o[k] = v; continue
            if absolute and k in ('width', 'height') and v.endswith('px'):
                box = node_s.get('__w' if k == 'width' else '__h')
                if box and abs(float(v[:-2]) - box) <= 2: o[k] = '100%'; continue
            if v in ('auto', 'none', 'normal', '0px', 'rgba(0, 0, 0, 0)', 'static') and k != 'content': continue
            if k == 'font-family':
                if ICON_FONTS.search(v):
                    o['font-family'] = 'var(--font-body)'
                    if re.fullmatch(r'"\\?[^"]{1}"', st.get('content', '')) or len(st.get('content', '')) <= 4:
                        # Icon-font check → a check shape in the icon's colour. Not the "✔" character: phones
                        # draw that as a grey emoji, and it's larger than the live icon.
                        o.update({'content': '""', 'display': 'inline-block', 'width': '.95em', 'height': '.95em',
                                  'vertical-align': '-.05em', 'background-color': 'currentColor',
                                  '-webkit-mask': CHECK_MASK, 'mask': CHECK_MASK})
                    continue
                f = map_font(v); v = f or v
            if k == 'background-image' and 'url(' in v:
                for u in re.findall(r'url\("?([^")]+)"?\)', v): note_img(u, i)
            if k not in o: o[k] = v
        res[ps] = o
    return res

def diff(prev, cur):
    o = {}
    for k, v in cur.items():
        if prev.get(k) != v: o[k] = v
    for k in prev:
        if k not in cur:
            o[k] = 'inherit' if k in INHERITED else ({'width': 'auto', 'max-width': 'none', 'height': 'auto',
                    'min-height': '0', 'min-width': 'auto', 'aspect-ratio': 'auto'}.get(k, 'revert'))
    return o

def build(preview):
    classes, css_by_class = {}, {}
    def cls_for(i):
        D_ = decls(i, 'd', preview); T_ = decls(i, 't', preview); M_ = decls(i, 'm', preview)
        pd_ = {bp: pdecls(i, bp, preview) for bp in BPS}
        key = json.dumps([D_, diff(D_, T_), diff(T_, M_), pd_], sort_keys=True)
        if key not in classes:
            c = 'x%d' % len(classes); classes[key] = c
            css_by_class[c] = (D_, diff(D_, T_), diff(T_, M_), pd_)
        return classes[key]
    hidden_count = [0]

    def attrs_html(n, cls, extra=''):
        a = n['a']; t = n['t']
        keep = ' '.join(c for c in a.get('cls', '').split() if c in ('e-opened', 'e-closed'))
        out = [('class', cls + (' ' + keep if keep else ''))]
        for k in ('id', 'role', 'aria-controls', 'aria-selected', 'aria-labelledby', 'type', 'name', 'placeholder',
                  'value', 'for', 'title', 'open', 'required', 'checked', 'selected', 'start', 'reversed'):
            if k in a and not (t == 'iframe' and k == 'title'): out.append((k, a[k]))
        if t == 'a' and a.get('href'):
            href = a['href']
            m = re.match(r'https://ashleylim\.com(/[^#?]*)#(.+)$', href)
            if m and m.group(1).rstrip('/') == meta['path'].replace('/p/', '/').rstrip('/'): href = '#' + m.group(2)
            out.append(('href', href))
            if a.get('target'): out.append(('target', a['target'])); out.append(('rel', 'noopener'))
        if t == 'form': out.append(('action', '#'))
        if is_panel(n['i']) and S('d', n['i']).get('__hidden'): out.append(('hidden', ''))
        if DEBUG: out.append(('data-c', n['i']))
        s = ''.join(' %s="%s"' % (k, html.escape(str(v), quote=True)) if v != '' else ' %s' % k for k, v in out)
        return s + extra

    INLINE_KEEP = {'strong': 'strong', 'b': 'strong', 'em': 'em', 'i': 'em', 'u': 'u', 'br': 'br', 'a': 'a', 'span': None, 'mark': None}
    def inline_html(n):
        out = []
        for c in n.get('c', []):
            if isinstance(c, str): out.append(html.escape(c)); continue
            if not preview and not public_visible(c['i']): continue
            t = INLINE_KEEP.get(c['t'], None) if c['t'] in INLINE_KEEP else 'BLOCK'
            if c['t'] == 'br': out.append('<br>')
            elif t == 'a':
                href = c['a'].get('href', '')
                out.append('<a href="%s"%s>%s</a>' % (html.escape(href, quote=True),
                           ' target="_blank" rel="noopener"' if c['a'].get('target') else '', inline_html(c)))
            elif t in ('strong', 'em', 'u'): out.append('<%s>%s</%s>' % (t, inline_html(c), t))
            else: out.append(inline_html(c))
        return ''.join(out)
    def answer_html(n):
        # Paragraphs of the live answer, without the live styling (the /nsmb FAQ style applies).
        kids = [c for c in n.get('c', []) if isinstance(c, dict) and (preview or public_visible(c['i']))]
        has_text = any(isinstance(c, str) and c.strip() for c in n.get('c', []))
        if n['t'] in ('ul', 'ol'):
            return '<%s>%s</%s>' % (n['t'], ''.join('<li>%s</li>' % inline_html(li) for li in kids), n['t'])
        if has_text or (kids and all(c['t'] in INLINE_KEEP for c in kids)):
            return '<p>%s</p>' % inline_html(n).strip()
        return ''.join(answer_html(c) for c in kids)
    def faq_item(n, flag):
        summ = next(c for c in n['c'] if isinstance(c, dict) and c['t'] == 'summary')
        q = re.sub(r'\s+', ' ', node_text(summ['i'])).strip()
        body = ''.join(answer_html(c) for c in n['c'] if isinstance(c, dict) and c is not summ)
        return '<details%s%s><summary>%s<span class="pm" aria-hidden="true"></span></summary><div class="ans">%s</div></details>' % (
            ' open' if 'open' in n['a'] else '', flag, html.escape(q), body)

    first_imgs = [0]
    def render(n, depth=0, flagged_bps=frozenset()):
        i = n['i']
        if n.get('raw'): return n['raw']   # extra markup from overrides.json (e.g. masonry images)
        if not preview and not public_visible(i): return ''
        if preview and in_role(i, 'header') and S('d', i).get('visibility') == 'hidden' and hidden_all(i):
            return ''  # Elementor's sticky-header placeholder clone: not content, skip it in previews too
        t = n['t']; cls = cls_for(i)
        if t == 'svg':
            svg = re.sub(r'^<svg', '<svg class="%s"' % cls, n.get('svg', ''), count=1)
            return svg
        hb = frozenset(bp for bp in BPS if hid(bp, i))
        flag = ''
        mark = preview and hb and not (hb <= flagged_bps)
        if mark:
            hidden_count[0] += 1
            flag = ' data-hidden-on="%s"' % ' · '.join(BP_LABEL[b] for b in BPS if b in hb)
            cls += ' lv-hidden'
        if t == 'img':
            src = n['a'].get('src', ''); note_img(src, i)
            first_imgs[0] += 1
            lazy = ' loading="lazy" decoding="async"' if first_imgs[0] > 2 else ''
            dims = ' width="%d" height="%d"' % (n['a']['nw'], n['a']['nh']) if n['a'].get('nw') else '@@DIM:' + src + '@@'
            return '<img class="%s" src="%s" alt="%s"%s%s%s>' % (cls, '@@IMG:' + src + '@@', html.escape(n['a'].get('alt', ''), quote=True), dims, lazy, flag)
        if t == 'iframe':
            src = n['a'].get('src', '')
            m = re.search(r'youtube(?:-nocookie)?\.com/embed/([\w-]{11})', src)
            if m: src = 'https://www.youtube-nocookie.com/embed/%s?rel=0' % m.group(1)
            return '<iframe class="%s" src="%s" title="%s" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen%s></iframe>' % (cls, html.escape(src, quote=True), html.escape(n['a'].get('title') or '동영상', quote=True), flag)
        if t == 'details': return faq_item(n, (' class="lv-hidden"' + flag) if mark else '')
        if i in CAROUSEL_TRACK: cls += ' lv-track'
        if i in CAROUSEL_VP: cls += ' lv-viewport'
        if i in SALE_ATTR: flag += SALE_ATTR[i]
        if i in MASONRY: flag += ' data-lv-masonry' + (' data-lv-masonry-limit="%d"' % MASONRY[i]['mobile_limit'] if MASONRY[i].get('mobile_limit') else '')
        if 'swiper-slide' in n['a'].get('cls', ''): cls += ' lv-slide'
        if n['a'].get('settings') and 'carousel' in n['a'].get('wt', ''):
            flag += ' data-lv-carousel="%s"' % html.escape(n['a']['settings'], quote=True)
        if any(isinstance(c, dict) and c['t'] == 'details' for c in n.get('c', [])): cls += ' faq faq--gen'
        if t == 'br': return '<br>'
        if t == 'source': return ''
        if t in ('input',): return '<input%s>' % attrs_html(n, cls, flag)
        inner = []
        if n['a'].get('video'):
            v = n['a']['video']; m = re.search(r'(?:v=|youtu\.be/|embed/|shorts/)([\w-]{11})', v)
            if m: inner.append('<iframe class="lv-video" src="https://www.youtube-nocookie.com/embed/%s?rel=0" title="동영상" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>' % m.group(1))
        else:
            for c in n.get('c', []):
                if isinstance(c, str): inner.append(html.escape(c))
                else: inner.append(render(c, depth + 1, flagged_bps | hb))
        tag = {'header': 'header', 'footer': 'footer'}.get(t, t)
        if tag in ('button',) and n['a'].get('role') != 'tab' and 'type' not in n['a']: pass
        return '<%s%s>%s</%s>' % (tag, attrs_html(n, cls, flag), ''.join(inner), tag)

    parts = []
    for r in D['tree']:
        if not r['node']: continue
        if r['role'] == 'footer':
            parts.append(SITE_FOOTER)  # every page shares the home page's footer (styles: footer.css)
            continue
        if r['role'] == 'header':
            # Every page shares the main header (styles: header.css). A page whose live header has a button keeps
            # it (its live look), placed on the right of the bar.
            btn = ''
            def first_link(x, vis):
                if x['t'] == 'a' and x['a'].get('href') and node_text(x['i']).strip() and (not vis or public_visible(x['i'])): return x
                for c in x.get('c', []):
                    if isinstance(c, dict):
                        f = first_link(c, vis)
                        if f: return f
            ln = first_link(r['node'], True) or (first_link(r['node'], False) if preview else None)
            if ln:
                btn = re.sub(r'^<a class="', '<a class="site-header__btn ', render(ln), count=1)
            parts.append(SITE_HEADER.replace('<!--btn-->', btn))
            continue
        h = render(r['node'])
        if r['role'] in ('wp-page', 'wp-post', 'main'): h = '<main id="main">' + h + '</main>'
        parts.append(h)
    body = '\n'.join(parts)

    tab_css = []
    VIS = ('border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'border-top-width',
           'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style',
           'border-bottom-style', 'border-left-style', 'background-color', 'color', 'box-shadow')
    for i, n in nodes.items():
        if n['a'].get('role') != 'tablist' or (not preview and not public_visible(i)): continue
        tabs = [c for c in n.get('c', []) if isinstance(c, dict) and c['a'].get('role') == 'tab']
        on = [t for t in tabs if t['a'].get('aria-selected') == 'true']; off = [t for t in tabs if t['a'].get('aria-selected') != 'true']
        if not on or not off: continue
        tl = cls_for(i).split()[0]
        for bp in BPS:
            dn, df = decls(on[0]['i'], bp, preview), decls(off[0]['i'], bp, preview)
            keys = [k for k in VIS if dn.get(k) != df.get(k)]
            if not keys: continue
            rules = ('.%s>[role=tab][aria-selected="true"]{%s}' % (tl, ';'.join('%s:%s' % (k, dn[k]) for k in keys if k in dn)) +
                     '.%s>[role=tab][aria-selected="false"]{%s}' % (tl, ';'.join('%s:%s' % (k, df[k]) for k in keys if k in df)))
            tab_css.append(rules if bp == 'd' else '@media (max-width:%s){%s}' % ('1024px' if bp == 't' else '767px', rules))
        hov = OVR.get('tab_hover')
        if hov:
            tab_css.append('.%s>[role=tab]{transition:border-color .3s,background-color .3s,color .3s;cursor:pointer}' % tl)
            tab_css.append('@media (hover:hover){.%s>[role=tab][aria-selected="false"]:hover{%s}}' % (tl, ';'.join('%s:%s' % kv for kv in hov.items())))

    def css_block(sel, d):
        return '%s{%s}' % (sel, ';'.join('%s:%s' % (k, v) for k, v in d.items())) if d else ''
    lines, tab, mob = [], [], []
    for c, (d_, t_, m_, p_) in css_by_class.items():
        lines.append(css_block('.' + c, d_))
        tab.append(css_block('.' + c, t_)); mob.append(css_block('.' + c, m_))
        prev = {}
        for bp, target in (('d', lines), ('t', tab), ('m', mob)):
            for ps, st in (p_.get(bp) or {}).items():
                target.append(css_block('.%s%s' % (c, ps), st if bp == 'd' else diff((p_.get('d') or {}).get(ps, {}), st)))
    css = '\n'.join(x for x in lines if x)
    css += '\n@media (max-width:1024px){' + ''.join(x for x in tab if x) + '}'
    css += '\n@media (max-width:767px){' + ''.join(x for x in mob if x) + '}'
    if tab_css: css += '\n/* tab states (selected / not selected / hover) */\n' + '\n'.join(tab_css)
    return body, css, hidden_count[0]

def localize_images(html_text, css_text):
    urls = set(re.findall(r'@@IMG:(.*?)@@', html_text)) | set(re.findall(r'url\("?(https?://[^")]+)"?\)', css_text))
    pub_dir = os.path.join(SITE, 'assets', 'img', PAGE); prv_dir = os.path.join(SITE, 'preview', PAGE, 'img')
    for u in sorted(urls):
        if u in IMGMAP: continue
        base = re.sub(r'\?.*$', '', u.split('/')[-1])
        stem, ext = os.path.splitext(base)
        safe = re.sub(r'[^a-z0-9]+', '-', stem.lower()).strip('-')[:40] or 'img'
        safe += '-' + hashlib.md5(u.encode()).hexdigest()[:6]
        raw = os.path.join(CACHE, hashlib.md5(u.encode()).hexdigest() + ext.lower())
        if not os.path.exists(raw):
            subprocess.run(['curl', '-sfL', '-A', 'Mozilla/5.0', '-o', raw, u])
            if not os.path.exists(raw) or os.path.getsize(raw) == 0: print('  ! download failed:', u)
        public = img_public.get(u, True) and MODES != [True]  # preview-only pages keep all their images private
        d = pub_dir if public else prv_dir; os.makedirs(d, exist_ok=True)
        if ext.lower() in ('.svg', '.gif', '.webp'):  # already web formats: copy as-is
            name = safe + ext.lower(); dst = os.path.join(d, name)
            if os.path.exists(raw): open(dst, 'wb').write(open(raw, 'rb').read())
        else:
            name = safe + '.webp'; dst = os.path.join(d, name)
            if not os.path.exists(dst) and os.path.exists(raw):
                subprocess.run(['cwebp', '-quiet', '-q', '82', '-m', '6', '-resize', '1600', '0', raw, '-o', dst]) \
                    if _width(raw) > 1600 else subprocess.run(['cwebp', '-quiet', '-q', '82', '-m', '6', raw, '-o', dst])
        if not os.path.exists(dst): print('  ! no output for:', u, '(raw', os.path.exists(raw) and os.path.getsize(raw), ')')
        IMGMAP[u] = ('/assets/img/%s/%s' % (PAGE, name)) if public else ('/preview/%s/img/%s' % (PAGE, name))
        if os.path.exists(dst) and not dst.endswith('.svg'):
            r = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', dst], capture_output=True, text=True).stdout
            m_ = re.findall(r'pixel(?:Width|Height): (\d+)', r)
            if len(m_) == 2: IMGDIM[u] = (int(m_[0]), int(m_[1]))
    return IMGMAP

def _width(f):
    r = subprocess.run(['sips', '-g', 'pixelWidth', f], capture_output=True, text=True).stdout
    m = re.search(r'pixelWidth: (\d+)', r); return int(m.group(1)) if m else 0

# The site-wide footer, taken verbatim from the home page so there is one source of truth.
SITE_FOOTER = re.search(r'<footer class="site-footer">.*?</footer>', open(os.path.join(SITE, 'index.html')).read(), re.S).group(0)
# The main header, taken from /nsmb (the reference page) without its own button; '<!--btn-->' marks where a
# page's button goes.
SITE_HEADER = re.sub(r'\s*<a class="btn btn--header"[^>]*>.*?</a>', '<!--btn-->',
                     re.search(r'<header class="site-header">.*?</header>', open(os.path.join(SITE, 'nsmb', 'index.html')).read(), re.S).group(0), count=1, flags=re.S)
if '<!--btn-->' not in SITE_HEADER:   # /nsmb has no header button: a page's own button goes after the logo
    SITE_HEADER = re.sub(r'(</a>)(\s*</div>\s*</header>)$', r'\1<!--btn-->\2', SITE_HEADER, count=1)

def page(body, css, preview, nhidden):
    fl = ''
    gfam = [GOOGLE[f] for f in sorted(fonts_used)]
    if gfam:
        fl = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
              '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=%s&display=swap">' % '&family='.join(gfam))
    title = meta['title']; desc = meta.get('description', '')
    live_url = 'https://ashleylim.com' + meta['path'].replace('/p/', '/').rstrip('/')
    robots = '<meta name="robots" content="noindex, nofollow, noarchive">' if preview else '<link rel="canonical" href="%s">' % live_url
    banner = ''
    pcss = ''
    if preview:
        banner = ('<div class="lv-banner">비공개 미리보기 · 실제 페이지에서 숨겨진 요소 <b>%d개</b>를 점선으로 표시했어요 · '
                  '<a href="/%s">공개 페이지 보기 →</a></div>' % (nhidden, PAGE))
        pcss = ('.lv-banner{position:relative;z-index:1001;background:#082D2E;color:#FFFDF7;font:500 14px/1.4 var(--font-body);padding:10px 16px;text-align:center}'
                '.lv-banner a{color:#F8F6D3}'
                '.lv-hidden{outline:2px dashed #C37568!important;outline-offset:3px}'
                '[data-hidden-on]:not(img):not(span):not(strong):not(a)::marker{color:inherit}'
                '.lv-hidden{position:relative}'
                '.lv-hidden::before{content:"숨김 · " attr(data-hidden-on)!important;position:absolute!important;top:-12px!important;left:6px!important;z-index:5!important;'
                'display:block!important;width:auto!important;height:auto!important;background:#C37568!important;color:#fff!important;font:700 11px/1.6 var(--font-body)!important;'
                'padding:0 8px!important;border-radius:100px!important;opacity:1!important;transform:none!important;pointer-events:none}')
    base = ('*,*::before,*::after{box-sizing:border-box}html{-webkit-text-size-adjust:100%%;scroll-behavior:smooth}'
            'body{margin:0;background:%s;color:%s;font-family:var(--font-body);font-size:%s;line-height:%s;-webkit-font-smoothing:antialiased;overflow-x:clip}'
            'img{max-width:100%%;height:auto}a{color:inherit}[hidden]{display:none!important}'
            'details>summary{list-style:none;cursor:pointer}details>summary::-webkit-details-marker{display:none}'
            'details:not([open]) .e-opened{display:none!important}details[open] .e-closed{display:none!important}'
            '.lv-video{display:block;width:100%%;aspect-ratio:16/9;border:0}'
            # ashleylim.com's Elementor kit drops body text to 15px/21px on phones (measured on the live site)
            '@media (max-width:767px){body{font-size:15px;line-height:21px}}'
            ':root{--font-head:"GmarketSans","Pretendard","Noto Sans KR",sans-serif;--font-body:"Pretendard","Noto Sans KR",-apple-system,BlinkMacSystemFont,sans-serif}'
            % (meta['bodyBg'], meta['bodyColor'], meta['bodySize'], meta['bodyLH']))
    if STICKY:
        # In-page links (e.g. → #price-section) stop below the 60px sticky header, with a little air.
        base += 'html{scroll-padding-top:64px}'
    if OVR.get('keep_words'):
        # Korean lines break between words, never inside one (overrides.json); very long tokens (URLs) may still break.
        base += 'body{word-break:keep-all;overflow-wrap:break-word}'
    tabs_js = ('<script>document.querySelectorAll(\'[role=tab]\').forEach(function(t){t.addEventListener(\'click\',function(){'
               'var list=t.closest(\'[role=tablist]\')||t.parentElement;list.querySelectorAll(\'[role=tab]\').forEach(function(o){o.setAttribute(\'aria-selected\',o===t?\'true\':\'false\');'
               'var p=document.getElementById(o.getAttribute(\'aria-controls\'));if(p){if(o===t)p.removeAttribute(\'hidden\');else p.setAttribute(\'hidden\',\'\')}})})})</script>') \
        if '[role=tab]' in body or 'role="tab"' in body else ''
    return ('<!doctype html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<title>%s</title>\n%s%s\n<link rel="icon" href="/favicon.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n'
            '<link rel="stylesheet" href="/assets/css/fonts.css">\n<link rel="stylesheet" href="/assets/css/header.css">\n<link rel="stylesheet" href="/assets/css/footer.css">\n%s%s\n'
            '<style>\n/* Generated from ashleylim.com%s (captured at 1440/900/390px). Edit with care: regenerate instead. */\n%s\n%s\n%s\n</style>\n</head>\n<body>\n%s%s\n%s\n</body>\n</html>\n'
            % (html.escape(title), robots, ('<meta name="description" content="%s">' % html.escape(desc, quote=True)) if desc else '',
               ('<link rel="stylesheet" href="/assets/css/faq.css">\n' if '<details' in body else '') +
               ('<link rel="stylesheet" href="/assets/css/lv-carousel.css">\n<script src="/assets/js/lv-carousel.js" defer></script>\n'
                if 'data-lv-carousel' in body else '') +
               ('<script src="/assets/js/lv-masonry.js" defer></script>\n' if 'data-lv-masonry' in body else '') +
               ('<link rel="stylesheet" href="/assets/css/sale.css">\n<script src="/assets/js/sale.js" defer></script>\n' if 'data-sale=' in body else '') +
               # A price section linked to a Shop product (shop-price.js; its countdown uses sale.css).
               ('<link rel="stylesheet" href="/assets/css/sale.css">\n' if 'data-shop="countdown"' in body and 'data-sale=' not in body else '') +
               ('<script src="/assets/js/shop-price.js" defer></script>\n' if 'data-shop-product=' in body else '') +
               ('<link rel="stylesheet" href="/assets/css/lifeartist.css">\n' if 'class="la-' in body else '') +
               ('<script src="/assets/js/anchors.js" defer></script>\n' if 'href="#' in body else ''), fl,
               meta['path'].replace('/p/', '/'), base, pcss, css, banner, body, tabs_js))

apply_overrides()
for preview in MODES:
    body, css, nh = build(preview)
    localize_images(body, css)
    # overrides.json "image_swap": {"<captured file>": "<file in site/assets/img/<page>/>"}: show another picture in its
    # place (e.g. a new hero photo, Alex 2026-12-04), so regenerating keeps it. The value can also be
    # {"file": "...", "shade": "<CSS gradient>"}: a background image then gets that gradient on top (text legibility).
    shades_ = {}
    for old_, new_ in OVR.get('image_swap', {}).items():
        shade_ = new_.get('shade') if isinstance(new_, dict) else None
        new_ = new_['file'] if isinstance(new_, dict) else new_
        if not os.path.exists(os.path.join(SITE, 'assets', 'img', PAGE, new_)): sys.exit('overrides.json: image_swap file missing: %s' % new_)
        hits_ = [u_ for u_, v_ in IMGMAP.items() if v_.endswith('/' + old_) or v_.endswith('/' + new_)]  # second mode: already swapped
        if not hits_: sys.exit('overrides.json: image_swap: no captured image %s' % old_)
        for u_ in hits_: IMGMAP[u_] = '/assets/img/%s/%s' % (PAGE, new_); IMGDIM.pop(u_, None)
        if shade_: shades_['/assets/img/%s/%s' % (PAGE, new_)] = shade_
    body = re.sub(r'@@IMG:(.*?)@@', lambda m: IMGMAP.get(m.group(1), m.group(1)), body)
    body = re.sub(r'@@DIM:(.*?)@@', lambda m: (' width="%d" height="%d"' % IMGDIM[m.group(1)]) if m.group(1) in IMGDIM else '', body)
    css = re.sub(r'url\("?(https?://[^")]+)"?\)', lambda m: 'url("%s")' % IMGMAP.get(m.group(1), m.group(1)), css)
    for img_, shade_ in shades_.items():
        css = css.replace('background-image:url("%s")' % img_, 'background-image:%s,url("%s")' % (shade_, img_))
    out = os.path.join(SITE, 'preview', PAGE) if preview else os.path.join(SITE, PAGE)
    if DEBUG: out = os.path.join(SITE, '_debug', PAGE)
    os.makedirs(out, exist_ok=True)
    html_out = localize_html(page(body, css, preview, nh))   # ashleylim.com page links → /paths
    ended = deadline_of(html_out)   # a sale in overrides.json or in a partial (replace_section)
    if ended and datetime.datetime.now(datetime.timezone.utc) >= ended:
        html_out = end_sale(html_out)   # regenerated after the sale ended: regular version only
    if not preview: html_out = add_vercel_analytics(add_gtm(html_out))   # GTM + Vercel Web Analytics, public pages only
    open(os.path.join(out, 'index.html'), 'w').write(html_out)
    print(('preview' if preview else 'public'), out, len(body) // 1024, 'KB html', len(css) // 1024, 'KB css', 'hidden marked:', nh)
print('images:', len(IMGMAP), 'public:', sum(1 for u in IMGMAP if img_public.get(u, True)), 'fonts:', sorted(fonts_used))
