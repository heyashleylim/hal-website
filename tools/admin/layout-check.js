/* Admin layout check: finds misaligned fields, buttons and checkboxes, squashed text and boxes too narrow for their
   content, on every admin page and the forms that open on a click, at 1440, 1024, 768 and 375px.

   How to run: start the "shop-admin" preview (nothing is saved), open any admin page, paste this file into the
   browser console and wait (about 10 minutes; the page must stay open). It prints one line per problem, or "No
   layout problem". Pages with no data locally (a coupon campaign, an order) are only checked once one exists.

   What counts as a problem:
   - fields in the same row whose tops differ, or single-line fields of different heights
   - a button beside fields whose bottom isn't on the fields' bottom line
   - labels in the same row whose tops differ
   - a checkbox not centred on the first line of its text
   - controls in one table cell that aren't level
   - text broken across many lines in a box under 40px wide
   - a card or form whose content is wider than it */
(async function () {
  var PAGES = ['/admin', '/admin/activity', '/admin/contacts', '/admin/contacts/browse', '/admin/contacts/sync',
    '/admin/emails', '/admin/emails/browse', '/admin/emails/sync', '/admin/podcast', '/admin/podcast/automation',
    '/admin/podcast/cohorts', '/admin/podcast/episodes', '/admin/podcast/programs', '/admin/podcast/students',
    '/admin/shop', '/admin/shop/coupons', '/admin/shop/orders', '/admin/shop/products', '/admin/shop/referrals',
    '/admin/shop/reports', '/admin/shop/settings', '/admin/students', '/admin/students/list', '/admin/students/snippets',
    '/admin/students/reference', '/admin/students/reference?analysis=november', '/admin/students/import'];
  // [page, buttons to click in order] for the forms drawn after a click
  var OPENED = [['/admin/podcast/students', ['tr[data-id] [data-open]']], ['/admin/podcast/students', ['#add']],
    ['/admin/podcast/cohorts', ['[data-edit]']], ['/admin/podcast/episodes', ['[data-edit]']],
    ['/admin/shop/products', ['[data-edit]']], ['/admin/shop/coupons', ['[data-open]']], ['/admin/shop/coupons', ['[data-edit]']],
    ['/admin/shop/orders', ['[data-open]']], ['/admin/emails/browse', ['.email-row button.email-name']]];
  var WIDTHS = [1440, 1024, 768, 375];
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function check(d, win) {
    d.querySelectorAll('[hidden]').forEach(function (e) { if (!e.closest('.admin-bar') && e.id !== 'admin-tip') e.hidden = false; });
    d.querySelectorAll('details').forEach(function (e) { e.open = true; });
    var vis = function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && win.getComputedStyle(e).visibility !== 'hidden'; };
    var isField = function (e) { return e.matches('select, textarea, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])'); };
    var name = function (el) { return el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '') + (typeof el.id === 'string' && el.id ? '#' + el.id : ''); };
    var text = function (b) { return (b.matches('label') ? (b.childNodes[0] && b.childNodes[0].textContent || b.textContent) : (b.textContent || b.value || b.placeholder || '')).trim().replace(/\s+/g, ' ').slice(0, 28); };
    var spread = function (xs) { return Math.max.apply(null, xs) - Math.min.apply(null, xs); };
    var issues = [], groups = new Map();
    d.querySelectorAll('main select, main textarea, main input, main button, main .btn, dialog select, dialog textarea, dialog input, dialog button').forEach(function (c) {
      if (!vis(c) || c.matches('input[type=hidden]')) return;
      var box = c.closest('label') || c;
      if (box.closest('table')) return;
      var list = groups.get(box.parentElement) || [];
      if (!list.some(function (x) { return x.box === box; })) list.push({ box: box, c: c });
      groups.set(box.parentElement, list);
    });
    groups.forEach(function (list, parent) {
      if (list.length < 2) return;
      var items = list.map(function (x) { return { box: x.box, c: x.c, r: x.box.getBoundingClientRect(), cr: x.c.getBoundingClientRect() }; }).sort(function (a, b) { return a.r.top - b.r.top; });
      var rows = [], row = null, bottom = -1;
      items.forEach(function (it) { if (!row || it.r.top >= bottom - 1) { row = []; rows.push(row); bottom = it.r.bottom; } row.push(it); bottom = Math.max(bottom, it.r.bottom); });
      rows.forEach(function (rw) {
        if (rw.length < 2) return;
        var fields = rw.filter(function (x) { return isField(x.c); }), lines = fields.filter(function (x) { return !x.c.matches('textarea'); });
        if (fields.length >= 2) {
          var tops = fields.map(function (x) { return Math.round(x.cr.top); });
          if (spread(tops) > 1) issues.push('fields not level (' + spread(tops) + 'px): ' + fields.map(function (x) { return text(x.box); }).join(' | ') + ' in ' + name(parent));
          var hs = lines.map(function (x) { return Math.round(x.cr.height); });
          if (hs.length >= 2 && spread(hs) > 1) issues.push('field heights differ ' + hs.join('/') + ': ' + lines.map(function (x) { return text(x.box); }).join(' | ') + ' in ' + name(parent));
        }
        if (lines.length) {
          var line = Math.round(lines[0].cr.bottom);
          rw.filter(function (x) { return x.c.matches('button, .btn') && !x.c.closest('label'); }).forEach(function (b) {
            var off = Math.round(b.cr.bottom) - line;
            if (Math.abs(off) > 1) issues.push('button off the field line (' + off + 'px): "' + text(b.box) + '" in ' + name(parent));
          });
        }
        var labelled = rw.filter(function (x) { return x.box.matches('label') && isField(x.c); });
        if (labelled.length >= 2) {
          var lt = labelled.map(function (x) { return Math.round(x.r.top); });
          if (spread(lt) > 1) issues.push('labels not level (' + spread(lt) + 'px): ' + labelled.map(function (x) { return text(x.box); }).join(' | ') + ' in ' + name(parent));
        }
      });
    });
    d.querySelectorAll('main label, dialog label').forEach(function (l) {
      var cb = l.querySelector('input[type=checkbox], input[type=radio]');
      if (!cb || !vis(cb)) return;
      var t = Array.prototype.find.call(l.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); }) || l.querySelector('span, strong, b');
      if (!t) return;
      var range = d.createRange(); range.selectNodeContents(t);
      var first = range.getClientRects()[0]; if (!first) return;
      var c = cb.getBoundingClientRect(), off = Math.round((c.top + c.height / 2) - (first.top + first.height / 2));
      if (Math.abs(off) > 2) issues.push('checkbox off its text by ' + off + 'px: "' + l.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) + '" in ' + name(l.parentElement));
    });
    d.querySelectorAll('main td, dialog td').forEach(function (td) {
      var rects = Array.prototype.filter.call(td.querySelectorAll('input:not([type=checkbox]):not([type=hidden]), select, button'), vis).map(function (c) { return c.getBoundingClientRect(); });
      var rows = [];
      rects.forEach(function (r) { var rw = rows.find(function (x) { return Math.abs(x[0].top - r.top) < r.height / 2; }); if (rw) rw.push(r); else rows.push([r]); });
      rows.forEach(function (rw) { var b = rw.map(function (r) { return Math.round(r.bottom); }); if (rw.length > 1 && spread(b) > 1) issues.push('table cell controls not level (' + spread(b) + 'px) in ' + name(td.closest('table'))); });
    });
    d.querySelectorAll('main *, dialog *').forEach(function (el) {
      if (el.children.length || !vis(el)) return;
      var t = el.textContent.trim(); if (t.length < 4) return;
      var r = el.getBoundingClientRect(), lh = parseFloat(win.getComputedStyle(el).lineHeight) || 18;
      if (r.width < 40 && r.height > lh * 3) issues.push('squashed text (' + Math.round(r.width) + 'px wide): "' + t.slice(0, 30) + '" in ' + name(el.parentElement));
    });
    d.querySelectorAll('main .admin-card, main .admin-panel, main .admin-form, dialog').forEach(function (el) {
      if (vis(el) && el.scrollWidth > el.clientWidth + 2 && win.getComputedStyle(el).overflowX !== 'auto') issues.push('content wider than its box (' + (el.scrollWidth - el.clientWidth) + 'px) in ' + name(el));
    });
    return issues;
  }

  var jobs = PAGES.map(function (p) { return [p, []]; }).concat(OPENED), found = 0;
  for (var w of WIDTHS) {
    for (var job of jobs) {
      var frame = document.createElement('iframe');
      frame.style.cssText = 'width:' + w + 'px;height:900px;position:fixed;left:-5000px;top:0';
      document.body.appendChild(frame);
      await new Promise(function (r) { frame.onload = r; frame.src = job[0]; });
      await wait(1800);
      for (var sel of job[1]) { var el = frame.contentDocument.querySelector(sel); if (el) { el.click(); await wait(1500); } }
      var issues = check(frame.contentDocument, frame.contentWindow);
      frame.remove();
      issues.filter(function (x, i) { return issues.indexOf(x) === i; }).forEach(function (x) { found++; console.log(w + 'px ' + job[0] + (job[1].length ? ' (after ' + job[1].join(', ') + ')' : '') + ': ' + x); });
    }
  }
  console.log(found ? found + ' layout problem(s)' : 'No layout problem');
})();
