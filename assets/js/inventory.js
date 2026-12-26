/* شبیه‌ساز موجودی: منطق WCBN_Control::changed و stock برای هشدار موجودی کم، اتمام و تأمین مجدد */
(function () {
  'use strict';
  var BY = window.BY;
  function S() { return BY.state.settings; }
  function threshold(p, st) { st = st || BY.state; if (p.low !== '' && p.low != null) return +p.low; return st.settings.limit === '' ? 2 : +st.settings.limit; }
  function level(p, st) { return p.stock <= 0 ? 'out' : (p.stock <= threshold(p, st) ? 'low' : 'ok'); }
  function initLevels(st) { st.products.forEach(function (p) { p.level = level(p, st); }); }
  var TITLES = { out: 'پایان موجودی', low: 'موجودی کم', restock: 'تأمین مجدد' };

  function changed(p) {
    var before = p.level, lv = level(p);
    if (lv === before) return [];
    p.level = lv;
    var c = S(); if (!c.stock) return [];
    var events = lv === 'ok' ? [] : [lv];
    if (before && (lv === 'ok' || before === 'out')) events.push('restock');
    var sent = [];
    events.forEach(function (ev) {
      if (!c[ev]) return;
      var text = [TITLES[ev], p.name, 'کد کالا • ' + (p.sku || '—'), 'موجودی ' + BY.fa(p.stock) + ' | حد هشدار ' + BY.fa(threshold(p)), 'https://shop.example.com/wp-admin/post.php?action=edit&post=' + p.id].join('\n');
      var ids = [], dest = BY.notifications.destination('inventory');
      if (dest) ids.push(dest);
      BY.notifications.active().forEach(function (r) { if (r.stock && ids.indexOf(r.id) < 0) ids.push(r.id); });
      if (!ids.length) { BY.state.stockResult = BY.date(Date.now(), true) + ' • اتصال و آیدی عددی مقصد را بررسی کنید.'; return; }
      ids.forEach(function (id) {
        var res = BY.notifications.manage(id, text, 'stock');
        BY.state.stockResult = BY.date(Date.now(), true) + ' • ' + (res === true ? 'هشدار پذیرفته شد (شبیه‌سازی).' : res);
        sent.push({ ev: ev, ok: res === true, msg: res });
      });
    });
    return sent;
  }
  function setStock(p, qty, silent) {
    p.stock = Math.max(0, Math.min(9999, Math.round(qty)));
    var sent = changed(p);
    if (!silent) {
      if (sent.length) {
        var ok = sent.filter(function (s) { return s.ok; });
        BY.toast(ok.length ? 'هشدار «' + TITLES[ok[0].ev] + '» شبیه‌سازی شد.' : sent[0].msg, !ok.length);
      }
      BY.change('stock');
    }
    return sent;
  }
  function render() {
    var box = BY.$('#by-stock-table'); if (!box) return;
    box.innerHTML = '<div class="wcbn-scroll"><table class="by-inv"><thead><tr><th>کالا</th><th>موجودی</th><th>حد هشدار</th><th>وضعیت</th><th>تغییر موجودی</th></tr></thead><tbody>' +
      BY.state.products.map(function (p) {
        var lv = level(p), name = { ok: 'موجود', low: 'موجودی کم', out: 'ناموجود' }[lv];
        return '<tr><td><strong>' + BY.esc(p.name) + '</strong><br><small dir="ltr">' + BY.esc(p.sku) + '</small></td><td>' + BY.num(p.stock) + '</td><td>' + BY.fa(threshold(p)) + (p.low !== '' ? ' <span class="chip">محصول</span>' : '') + '</td><td><span class="lvl ' + lv + '">' + name + '</span></td>' +
          '<td><div class="stock-ctl"><button type="button" class="by-mini" data-stock="-1" data-pid="' + p.id + '" aria-label="کاهش موجودی ' + BY.esc(p.name) + '">−</button>' +
          '<input type="number" min="0" max="9999" value="' + p.stock + '" data-stock-set="' + p.id + '" aria-label="موجودی ' + BY.esc(p.name) + '">' +
          '<button type="button" class="by-mini" data-stock="1" data-pid="' + p.id + '" aria-label="افزایش موجودی ' + BY.esc(p.name) + '">+</button>' +
          '<button type="button" class="by-mini" data-stock="restock" data-pid="' + p.id + '">تأمین ۱۰</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
    var r = BY.$('[data-stock-result]'); if (r) r.textContent = BY.state.stockResult || '';
  }
  function init() {
    var page = BY.$('[data-page="manage"]');
    page.addEventListener('click', function (e) {
      var b = e.target.closest('[data-stock]'); if (!b) return;
      var p = BY.state.products.filter(function (x) { return x.id === +b.getAttribute('data-pid'); })[0]; if (!p) return;
      var v = b.getAttribute('data-stock');
      setStock(p, v === 'restock' ? p.stock + 10 : p.stock + (+v));
    });
    page.addEventListener('change', function (e) {
      var i = e.target.closest('[data-stock-set]'); if (!i) return;
      var p = BY.state.products.filter(function (x) { return x.id === +i.getAttribute('data-stock-set'); })[0];
      if (p) setStock(p, +BY.en(i.value) || 0);
    });
    BY.on('change', function (w) { if (w !== 'tick') render(); });
  }
  BY.inventory = { init: init, initLevels: initLevels, setStock: setStock, threshold: threshold, level: level, render: render };
})();
