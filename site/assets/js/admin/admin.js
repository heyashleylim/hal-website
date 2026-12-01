/* Shared code for every admin page (/admin): the left navigation (icon rail + collapsible section menu + program
   switcher), API calls to /api/admin, uploads and formatting.

   Adding a section (e.g. e-commerce): add it to SECTIONS (icon, groups of pages; add its icon to ICONS); its pages use
   <body class="admin" data-section="<key>"> and an empty <header class="admin-bar"></header>. */
window.Admin = (function () {
  // Left navigation: an icon rail (always visible) + the current section's menu (collapsible).
  // A page belongs to a section with <body class="admin" data-section="podcast">.
  var ICONS = {
    menu: '<path d="M4 5h16v14H4z" fill="none" stroke="currentColor" stroke-width="1.8" rx="2"/><path d="M9 5v14" stroke="currentColor" stroke-width="1.8"/>',
    home: '<path d="M4 11l8-7 8 7v9h-5v-6h-6v6H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
    podcast: '<rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    activity: '<path d="M4 6h16M4 12h16M4 18h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    shop: '<path d="M5 8h14l-1 12H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 8V7a3 3 0 0 1 6 0v1" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    emails: '<rect x="3.5" y="5.5" width="17" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 7.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    contacts: '<circle cx="9" cy="8.5" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M17.5 14.3c1.6.6 2.6 2.2 3 4.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    students: '<path d="M2.5 9L12 4.5 21.5 9 12 13.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M6.5 11v4.5c1.5 1.4 3.4 2 5.5 2s4-.6 5.5-2V11M21.5 9v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    logout: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  };
  var SECTIONS = [
    { key: 'podcast', label: 'Learning', icon: 'podcast', home: '/admin/podcast', groups: [
      { items: [['/admin/podcast', 'Overview']] },
      { title: 'Manage', items: [
        ['/admin/podcast/episodes', 'Episodes'],
        ['/admin/podcast/cohorts', 'Cohorts'],
        ['/admin/podcast/students', 'Students'],
        ['/admin/podcast/programs', 'Programs'],
      ] },
      { title: 'Automation', items: [['/admin/podcast/automation', 'ActiveCampaign']] },
    ] },
    { key: 'shop', label: 'Shop', icon: 'shop', home: '/admin/shop', groups: [
      { items: [['/admin/shop', 'Overview']] },
      { title: 'Manage', items: [
        ['/admin/shop/orders', 'Orders'],
        ['/admin/shop/products', 'Products'],
        ['/admin/shop/coupons', 'Coupons'],
        ['/admin/shop/referrals', 'Referrals'],
      ] },
      { title: 'Records', items: [['/admin/shop/reports', 'Reports']] },
      { title: 'Setup', items: [['/admin/shop/settings', 'Settings']] },
    ] },
    { key: 'emails', label: 'Emails', icon: 'emails', home: '/admin/emails', groups: [
      { items: [['/admin/emails', 'Overview']] },
      { title: 'Review', items: [['/admin/emails/browse', 'All emails']] },
      { title: 'Setup', items: [['/admin/emails/sync', 'Import & sync']] },
    ] },
    { key: 'contacts', label: 'Contacts', icon: 'contacts', home: '/admin/contacts', groups: [
      { items: [['/admin/contacts', 'Overview']] },
      { title: 'Review', items: [['/admin/contacts/browse', 'All contacts']] },
      { title: 'Setup', items: [['/admin/contacts/sync', 'ActiveCampaign sync']] },
    ] },
    { key: 'students', label: 'Students', icon: 'students', home: '/admin/students', groups: [
      { items: [['/admin/students', 'Overview']] },
      { title: 'Review', items: [
        ['/admin/students/list', 'All students'],
        ['/admin/students/snippets', 'Snippets'],
      ] },
      { title: 'Research', items: [['/admin/students/reference', 'Personas & method']] },
      { title: 'Data', items: [['/admin/students/import', 'Import reviews']] },
    ] },
  ];
  var COLLAPSE_KEY = 'admin-menu-collapsed';

  // The podcast program being edited (Episodes, Cohorts, Programs pages, imports, the AC sync), remembered on this browser.
  var SHOW_KEY = 'podcast-admin-show';
  function currentShow() {
    try { return localStorage.getItem(SHOW_KEY) || ''; } catch (e) { return ''; }
  }
  function setShow(slug) {
    try { localStorage.setItem(SHOW_KEY, slug); } catch (e) { /* private mode: falls back to the first show */ }
  }

  function handle(res) {
    if (res.status === 401) {
      location.href = '/admin/login?next=' + encodeURIComponent(location.pathname);
      return new Promise(function () {});
    }
    return res.json().catch(function () {
      throw new Error('The admin API did not answer (HTTP ' + res.status + '). It only runs on Vercel deployments, not on the local preview server.');
    }).then(function (body) {
      if (!res.ok) throw new Error(body.error || 'HTTP ' + res.status);
      return body;
    });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function icon(name) {
    return '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">' + ICONS[name] + '</svg>';
  }

  function stored(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
  function store(key, v) { try { localStorage.setItem(key, v); } catch (e) { /* private mode */ } }

  // Draws the left navigation into <header class="admin-bar">.
  function nav() {
    var bar = document.querySelector('.admin-bar');
    if (!bar || bar.dataset.ready) return;
    bar.dataset.ready = '1';
    var here = location.pathname.replace(/\/$/, '') || '/admin';
    var key = document.body.dataset.section || '';
    var section = SECTIONS.find(function (x) { return x.key === key; });
    var small = window.matchMedia('(max-width: 720px)').matches;
    var collapsed = small || stored(COLLAPSE_KEY) === '1';

    function rail(href, label, name, current) {
      return '<a class="rail__item" href="' + href + '" data-label="' + esc(label) + '"' + (current ? ' aria-current="page"' : '') + '>' + icon(name) + '<span class="sr-only">' + esc(label) + '</span></a>';
    }
    var menu = section ? '<nav class="subnav" id="subnav" aria-label="' + esc(section.label) + '">' +
      '<div class="subnav__head"><p class="subnav__title">' + esc(section.label) + '</p></div>' +
      '<div class="subnav__slot"></div>' +
      section.groups.map(function (g) {
        return (g.title ? '<p class="subnav__group">' + esc(g.title) + '</p>' : '') + '<ul>' +
          g.items.map(function (it) { return '<li><a href="' + it[0] + '"' + (here === it[0] ? ' aria-current="page"' : '') + '>' + esc(it[1]) + '</a></li>'; }).join('') + '</ul>';
      }).join('') + '</nav>' : '';

    bar.innerHTML =
      '<div class="rail">' +
        (section ? '<button class="rail__item rail__toggle" type="button" data-label="' + (collapsed ? 'Show menu' : 'Hide menu') + '" aria-controls="subnav" aria-expanded="' + String(!collapsed) + '">' + icon('menu') + '<span class="sr-only">Menu</span></button>' : '') +
        rail('/admin', 'Home', 'home', here === '/admin') +
        SECTIONS.map(function (x) { return rail(x.home, x.label, x.icon, x === section); }).join('') +
        '<span class="rail__spacer"></span>' +
        rail('/admin/activity', 'Activity', 'activity', here === '/admin/activity') +
        rail('/admin/logout', 'Log out', 'logout', false) +
      '</div>' + menu;
    document.body.classList.toggle('has-subnav', Boolean(section));
    document.body.classList.toggle('subnav-collapsed', Boolean(section) && collapsed);

    var toggle = bar.querySelector('.rail__toggle');
    if (toggle) toggle.addEventListener('click', function () {
      var nowCollapsed = !document.body.classList.contains('subnav-collapsed');
      document.body.classList.toggle('subnav-collapsed', nowCollapsed);
      toggle.setAttribute('aria-expanded', String(!nowCollapsed));
      toggle.dataset.label = nowCollapsed ? 'Show menu' : 'Hide menu';
      if (!window.matchMedia('(max-width: 720px)').matches) store(COLLAPSE_KEY, nowCollapsed ? '1' : '0');
    });
    // Phones: the menu is a drawer over the page; tapping outside it or Escape closes it.
    function closeDrawer() {
      if (!toggle || !window.matchMedia('(max-width: 720px)').matches || document.body.classList.contains('subnav-collapsed')) return;
      document.body.classList.add('subnav-collapsed');
      toggle.setAttribute('aria-expanded', 'false');
    }
    document.addEventListener('click', function (ev) { if (!ev.target.closest('.admin-bar')) closeDrawer(); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeDrawer(); });
    if (key === 'podcast') programSwitcher(bar.querySelector('.subnav__slot'));
  }

  // Podcast pages: which program they work on.
  function programSwitcher(row) {
    var label = document.createElement('label');
    label.className = 'show-switch';
    label.innerHTML = '<span>Program</span><select id="show-switch" aria-label="Program you are working on"><option>…</option></select>';
    row.appendChild(label);
    api.get('shows').then(function (r) {
      var sel = document.getElementById('show-switch');
      var cur = currentShow();
      if (!r.shows.some(function (x) { return x.slug === cur; }) && r.shows.length) { cur = r.shows[0].slug; setShow(cur); }
      sel.innerHTML = r.shows.map(function (x) { return '<option value="' + esc(x.slug) + '"' + (x.slug === cur ? ' selected' : '') + '>' + esc(x.title) + '</option>'; }).join('') || '<option value="">No program yet</option>';
      sel.addEventListener('change', function () { setShow(sel.value); location.reload(); });
      var curShow = r.shows.find(function (x) { return x.slug === cur; });
      document.querySelectorAll('[data-show-title]').forEach(function (n) { n.textContent = curShow ? curShow.title : ''; });
      document.dispatchEvent(new CustomEvent('admin:shows', { detail: { shows: r.shows, current: cur } }));
    }).catch(function () { label.hidden = true; });
  }

  // Dates in the show's timezone (Seoul), e.g. "Sun 25 Oct 2026, 09:00".
  function kst(value, withTime) {
    if (!value) return '–';
    var opts = { timeZone: 'Asia/Seoul', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };
    if (withTime !== false) { opts.hour = '2-digit'; opts.minute = '2-digit'; opts.hourCycle = 'h23'; }
    return new Intl.DateTimeFormat('en-GB', opts).format(new Date(value));
  }

  // Last day of access (access ends at 00:00 the next day), e.g. "Sun 10 Oct 2027".
  function lastDay(value) {
    return value ? kst(new Date(new Date(value).getTime() - 1), false) : '–';
  }

  // "YYYY-MM-DD" and "HH:MM" of an instant in Seoul time (for date/time inputs).
  // Episode types (api/_lib/episodes.js): "Week 2", "Week 2 · Q&A", "Live", "Bonus".
  var KIND_NAMES = { week: 'Week', module: 'Week', qa: 'Q&A', live: 'Live', bonus: 'Bonus' };
  function episodeLabel(e) {
    var n = e.number ? 'Week ' + e.number : '';
    if (e.kind === 'week' || e.kind === 'module' || !e.kind) return n || 'Week';
    return n ? n + ' · ' + KIND_NAMES[e.kind] : KIND_NAMES[e.kind] || e.kind;
  }

  function kstParts(value) {
    var p = {};
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(value)).forEach(function (x) { p[x.type] = x.value; });
    return { date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute };
  }

  // Money in the smallest unit (won, cents) → "₩2,690,000", "$2,299", "$19.50"; negative amounts keep their sign in front.
  function money(amount, currency) {
    if (amount == null) return '–';
    var abs = Math.abs(amount), sign = amount < 0 ? '-' : '';
    if (currency === 'USD') {
      var c = abs % 100;
      return sign + '$' + Math.floor(abs / 100).toLocaleString('en-US') + (c ? '.' + String(c).padStart(2, '0') : '');
    }
    return sign + '₩' + abs.toLocaleString('en-US');
  }

  // Cents → the number typed in a dollar field: 2299 → "22.99", 2300 → "23"; empty when unset.
  function dollars(cents) {
    return cents == null ? '' : (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
  }

  // An instant → the value of a datetime-local input in Seoul time ("2026-12-01T09:00"); empty when unset.
  function kstInput(value) {
    if (!value) return '';
    var k = kstParts(value);
    return k.date + 'T' + k.time;
  }

  // One label/value pair of a <dl class="facts"> or <dl class="stats">. The value is HTML: escape it first.
  function fact(label, value) {
    return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
  }

  function size(bytes) {
    if (bytes == null) return '–';
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }

  function duration(seconds) {
    if (!seconds) return '–';
    var h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
  }

  function audioDuration(file) {
    return new Promise(function (resolve) {
      var a = document.createElement('audio');
      a.preload = 'metadata';
      a.onloadedmetadata = function () { resolve(isFinite(a.duration) ? Math.round(a.duration) : null); URL.revokeObjectURL(a.src); };
      a.onerror = function () { resolve(null); };
      a.src = URL.createObjectURL(file);
    });
  }

  function imageSize(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(img.src); };
      img.onerror = function () { reject(new Error('This file is not a readable image.')); };
      img.src = URL.createObjectURL(file);
    });
  }

  function contentType(file) {
    if (file.type) return file.type === 'audio/mp3' ? 'audio/mpeg' : file.type;
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    return { mp3: 'audio/mpeg', m4a: 'audio/x-m4a', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' }[ext] || '';
  }

  var api = {
    esc: esc, money: money, dollars: dollars, fact: fact, kst: kst, kstParts: kstParts, kstInput: kstInput, episodeLabel: episodeLabel, lastDay: lastDay, size: size, duration: duration, audioDuration: audioDuration, imageSize: imageSize,
    get: function (action, params) {
      var q = new URLSearchParams(Object.assign({ action: action, show: currentShow() }, params || {}));
      return fetch('/api/admin?' + q, { credentials: 'same-origin' }).then(handle);
    },
    post: function (action, data) {
      return fetch('/api/admin?action=' + encodeURIComponent(action), {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ show: currentShow() }, data || {})),
      }).then(handle);
    },
    // Uploads a file straight to the private store. onProgress(0–100). Resolves with the stored pathname.
    upload: function (file, purpose, onProgress) {
      var type = contentType(file);
      return api.post('upload-url', { purpose: purpose, content_type: type, size: file.size }).then(function (target) {
        return new Promise(function (resolve, reject) {
          var xhr = new XMLHttpRequest();
          xhr.open('PUT', target.url);
          Object.keys(target.headers).forEach(function (k) { if (target.headers[k]) xhr.setRequestHeader(k, target.headers[k]); });
          xhr.upload.onprogress = function (e) { if (e.lengthComputable && onProgress) onProgress(Math.round(e.loaded / e.total * 100)); };
          xhr.onload = function () {
            if (xhr.status >= 200 && xhr.status < 300) resolve(target.pathname);
            else reject(new Error('Upload failed (HTTP ' + xhr.status + '). ' + (xhr.responseText || '').slice(0, 200)));
          };
          xhr.onerror = function () { reject(new Error('Upload failed: network error.')); };
          xhr.send(file);
        });
      });
    },
    contentType: contentType,
    currentShow: currentShow,
    setShow: setShow,
    // Shows a message in a role=status element.
    say: function (el, message, isError) {
      el.textContent = message || '';
      el.classList.toggle('is-error', Boolean(isError));
    },
  };

  // Tooltips: every button says what it does in data-tip (a test checks this). Shown on hover (after a short pause)
  // and on keyboard focus, above the button (below when there is no room), kept inside the window.
  function tooltips() {
    var box = document.createElement('div');
    box.className = 'tip';
    box.id = 'admin-tip';
    box.setAttribute('role', 'tooltip');
    box.hidden = true;
    document.body.appendChild(box);
    var current = null, pending = null, timer = null;
    function hide() {
      clearTimeout(timer);
      if (current) current.removeAttribute('aria-describedby');
      current = pending = null;
      box.hidden = true;
    }
    function show(el) {
      current = el;
      box.textContent = el.getAttribute('data-tip');
      box.hidden = false;
      el.setAttribute('aria-describedby', box.id);
      var r = el.getBoundingClientRect(), b = box.getBoundingClientRect(), gap = 8;
      var top = r.top - b.height - gap;
      box.classList.toggle('tip--below', top < gap);
      if (top < gap) top = r.bottom + gap;
      var left = Math.max(gap, Math.min(r.left + r.width / 2 - b.width / 2, window.innerWidth - b.width - gap));
      box.style.top = Math.round(top) + 'px';
      box.style.left = Math.round(left) + 'px';
      box.style.setProperty('--arrow', Math.round(r.left + r.width / 2 - left) + 'px');
    }
    function target(e) { return e.target.closest ? e.target.closest('[data-tip]') : null; }
    document.addEventListener('mouseover', function (e) {
      var el = target(e);
      if (el && (el === current || el === pending)) return;
      hide();
      if (el) { pending = el; timer = setTimeout(function () { show(el); }, 250); }
    });
    document.addEventListener('mouseout', function (e) {
      var el = target(e);
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) hide();
    });
    document.addEventListener('focusin', function (e) { var el = target(e); hide(); if (el && el.matches(':focus-visible')) show(el); });
    document.addEventListener('focusout', hide);
    document.addEventListener('click', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, true);
  }

  function start() { nav(); tooltips(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
  return api;
})();
