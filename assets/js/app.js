/* هسته دمو: وضعیت، ابزارها و راه‌اندازی. همه چیز محلی و داخل مرورگر است. */
(function () {
  'use strict';
  var BY = window.BY = window.BY || {};
  var CFG = window.MODIRVANA_CONFIG || {};
  BY.cfg = CFG;
  BY.data = BY.demoData();

  /* ---------- utils ---------- */
  var FA = '۰۱۲۳۴۵۶۷۸۹';
  BY.fa = function (v) { return String(v).replace(/[0-9]/g, function (d) { return FA[d]; }); };
  BY.en = function (v) { return String(v).replace(/[۰-۹]/g, function (d) { return FA.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); };
  BY.num = function (n) { return BY.fa(Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '٬')); };
  BY.money = function (n) { return BY.num(n) + ' تومان'; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  BY.date = function (ts, withTime, jalali) {
    var d = new Date(ts);
    var j = jalali === undefined ? BY.state.settings.jalali : jalali;
    var s;
    if (j) {
      try {
        var parts = new Intl.DateTimeFormat('en-u-ca-persian', { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
        var o = {}; parts.forEach(function (p) { o[p.type] = p.value; });
        s = o.year.replace(/\D/g, '') + '/' + o.month + '/' + o.day;
      } catch (e) { s = d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate()); }
    } else {
      s = d.getFullYear() + '/' + pad(d.getMonth() + 1) + '/' + pad(d.getDate());
    }
    if (withTime) s += ' \u200F' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    return BY.fa(s);
  };
  BY.dayKey = function (ts) { var d = new Date(ts); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  BY.startOfDay = function (ts) { var d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
  BY.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  BY.$ = function (s, r) { return (r || document).querySelector(s); };
  BY.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  BY.normalize = function (id) {
    if (typeof id !== 'string') return '';
    id = BY.en(id.replace('−', '-').trim());
    return /^(?:-?[1-9]\d{0,19}|@[a-zA-Z0-9_]{3,64})$/.test(id) ? id.toLowerCase() : '';
  };
  BY.chat = function (id) {
    id = BY.normalize(id);
    for (var i = 0; i < BY.data.chats.length; i++) if (BY.data.chats[i].id.toLowerCase() === id) return BY.data.chats[i];
    return null;
  };
  BY.typeName = { private: 'گفتگوی خصوصی', group: 'گروه', supergroup: 'گروه', channel: 'کانال' };

  /* ---------- events ---------- */
  var subs = {};
  BY.on = function (ev, fn) { (subs[ev] = subs[ev] || []).push(fn); };
  BY.emit = function (ev, arg) { (subs[ev] || []).forEach(function (fn) { try { fn(arg); } catch (e) { console.error(e); } }); };

  /* ---------- state ---------- */
  var KEY = CFG.storageKey || 'modirvana-demo-v1';
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) { var s = JSON.parse(raw); if (s && s.v === 1) return s; }
    } catch (e) { /* storage may be blocked */ }
    return null;
  }
  var saveTimer = 0;
  BY.save = function () {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(BY.state)); }
      catch (e) {
        /* large images may exceed quota: keep working in memory */
        try { var c = JSON.parse(JSON.stringify(BY.state)); c.messages = {}; localStorage.setItem(KEY, JSON.stringify(c)); } catch (e2) {}
      }
    }, 150);
  };
  BY.change = function (what) { BY.save(); BY.emit('change', what || ''); };

  function seed(state) {
    /* سفارش‌های گذشته ساختگی برای پر شدن گزارش فروش */
    var now = Date.now(), d = BY.data, k = 0;
    var plan = [[13, 2], [12, 1], [10, 3], [9, 1], [8, 2], [6, 1], [5, 2], [4, 1], [3, 3], [2, 1], [1, 2]];
    plan.forEach(function (p) {
      for (var i = 0; i < p[1]; i++) {
        k++;
        var ts = BY.startOfDay(now - p[0] * 864e5) + (9 + (k * 3) % 11) * 36e5 + (k * 7 % 60) * 6e4;
        var prod = d.products[k % d.products.length], prod2 = d.products[(k + 2) % d.products.length];
        var items = [{ pid: prod.id, qty: 1 + (k % 2) }];
        if (k % 3 === 0) items.push({ pid: prod2.id, qty: 1 });
        var o = BY.orders.build({
          items: items, customer: k % d.customers.length, shipping: k % 2 ? 'post' : 'courier',
          payment: 'online', coupon: k % 5 === 0 ? 'DEMO10' : '', note: '', tax: false, created: ts, seeded: true
        }, state);
        o.status = p[0] > 2 ? 'completed' : 'processing';
        if (k === 4) { o.status = 'cancelled'; o.paid = 0; }
        if (k === 9) { o.refund = Math.round(o.total * 0.5); o.refundAt = ts + 864e5; }
        o.delivery = { done: true, at: ts + 60000, seeded: true, routes: [{ name: 'اصلی', id: '100000001', done: true, mode: 'full', images: 1, messages: 1, at: ts + 60000 }] };
        o.modified = ts + 2 * 36e5;
        state.orders.push(o);
      }
    });
    /* یک سفارش قدیمی بدون تغییر برای یادآوری */
    var last = state.orders[state.orders.length - 1];
    if (last) { last.status = 'processing'; last.modified = now - 30 * 36e5; }
  }

  BY.reset = function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    BY.state = BY.defaultState();
    BY.inventory.initLevels(BY.state);
    seed(BY.state);
    BY.save();
    BY.emit('reset');
    BY.emit('change', 'reset');
  };

  /* ---------- toast & lightbox ---------- */
  var toastTimer;
  BY.toast = function (msg, bad) {
    var t = BY.$('.by-toast');
    if (!t) return;
    t.textContent = msg; t.classList.toggle('bad', !!bad); t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 3800);
  };
  BY.lightbox = function (src, alt) {
    var dlg = BY.$('#lightbox');
    BY.$('img', dlg).src = src; BY.$('img', dlg).alt = alt || 'تصویر فاکتور';
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  };
  BY.confirm = function (text) {
    var dlg = BY.$('#by-confirm');
    return new Promise(function (resolve) {
      BY.$('p', dlg).textContent = text;
      var done = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        dlg.removeEventListener('click', done); dlg.close(); resolve(b.value === 'yes');
      };
      dlg.addEventListener('click', done);
      dlg.showModal();
    });
  };
  BY.download = function (href, name) {
    var a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };

  /* ---------- landing behaviour ---------- */
  function landing() {
    var btn = BY.$('.menu-btn'), nav = BY.$('.top-nav');
    if (btn) btn.addEventListener('click', function () { var o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
    BY.$$('.top-nav a').forEach(function (a) { a.addEventListener('click', function () { nav.classList.remove('open'); btn && btn.setAttribute('aria-expanded', 'false'); }); });
    BY.$$('[data-buy]').forEach(function (el) {
      if (CFG.purchaseUrl) {
        el.href = CFG.purchaseUrl; el.textContent = CFG.purchaseLabel || 'خرید'; el.removeAttribute('aria-disabled'); el.target = '_blank'; el.rel = 'noopener';
      } else {
        el.removeAttribute('href'); el.setAttribute('aria-disabled', 'true'); el.textContent = CFG.purchaseFallback || 'لینک خرید به‌زودی';
        el.title = 'لینک خرید هنوز تنظیم نشده است';
      }
    });
    BY.$$('[data-version]').forEach(function (el) { el.textContent = BY.fa(CFG.version || '1.0.0'); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -40px 0px' });
      BY.$$('.reveal').forEach(function (el) { io.observe(el); });
    } else BY.$$('.reveal').forEach(function (el) { el.classList.add('in'); });
    BY.$$('[data-goto-tab]').forEach(function (el) {
      el.addEventListener('click', function () { BY.dashboard.go(el.getAttribute('data-goto-tab')); BY.$('#demo').scrollIntoView({ behavior: 'smooth' }); });
    });
    var lb = BY.$('#lightbox');
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.closest('button')) lb.close(); });
  }

  /* ---------- init ---------- */
  function init() {
    var s = load();
    if (s) { BY.state = s; }
    else { BY.state = BY.defaultState(); BY.inventory.initLevels(BY.state); seed(BY.state); BY.save(); }
    landing();
    BY.notifications.init();
    BY.dashboard.init();
    BY.invoice.init();
    BY.orderSim.init();
    BY.inventory.init();
    BY.reports.init();
    BY.emit('change', 'init');
    BY.notifications.resume();
    BY.invoice.renderShowcase();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
