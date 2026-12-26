/* موتور ارسال شبیه‌سازی‌شده و نمای گفتگوهای بله.
 * هیچ درخواست شبکه‌ای ساخته نمی‌شود؛ «پذیرفته شد» فقط نتیجه شبیه‌سازی است. */
(function () {
  'use strict';
  var BY = window.BY;
  var current = '', unread = {}, timer = 0;

  function S() { return BY.state.settings; }
  function verified() { return BY.state.token && BY.state.bot.verified; }

  /* معادل WCBN_Routes::active */
  function active() {
    var s = S(), rows = [{ id: BY.normalize(s.chat_id), active: true, name: 'اصلی', full: s.summary !== '1', stock: false }];
    s.routes.forEach(function (r) { rows.push({ id: BY.normalize(r.id), active: r.active, name: r.name || r.id, full: r.full, stock: r.stock }); });
    var seen = {}, out = [], dup = 0;
    rows.forEach(function (r, i) {
      if (!r.active || !r.id) return;
      if (seen[r.id]) { dup++; return; }
      seen[r.id] = 1; r.primary = i === 0; out.push(r);
    });
    out.duplicates = dup;
    return out;
  }
  /* معادل WCBN_Routes::mode */
  function mode(row, chat) {
    var t = chat ? chat.type : '';
    if (t === 'channel' || row.id[0] === '@') return 'channel';
    if (t === 'private') return row.full ? 'full' : 'summary';
    if (t === 'group' || t === 'supergroup') return row.full && (!row.primary || S().group_approval === row.id) ? 'full' : 'summary';
    return 'blocked';
  }
  function destination(kind) { var s = S(); return s[kind] || (s.reuse ? BY.normalize(s.chat_id) : s.management); }

  function intro(o, det) {
    var tpl = S().intro || ''; if (!tpl) return '';
    var cu = BY.data.customers[o.customer] || {};
    if (!S().contact) tpl = tpl.replace(/\{name\}|\{phone\}/g, '');
    if (!S().address) tpl = tpl.replace(/\{address\}/g, '');
    var map = { '{number}': det.number, '{total}': det.total, '{name}': cu.name, '{address}': cu.address, '{phone}': cu.phone, '{payment}': o.payName, '{delivery}': o.shipName, '{tracking}': '', '{products}': o.lines.map(function (l) { return l.name; }).join('، '), '{date}': BY.date(o.created) };
    return tpl.replace(/\{(number|total|name|address|phone|payment|delivery|tracking|products|date)\}/g, function (m) { return map[m] || ''; }) + '\n\n';
  }

  function push(chatId, msg) {
    var m = BY.state.messages; (m[chatId] = m[chatId] || []).push(Object.assign({ at: Date.now() }, msg));
    if (m[chatId].length > 40) m[chatId].splice(0, m[chatId].length - 40);
    if (current !== chatId) unread[chatId] = (unread[chatId] || 0) + 1;
    renderTabs(); if (current === chatId) renderChat();
    BY.save();
  }

  /* ---------- order dispatch ---------- */
  var pendingPreview = null;
  function showPanel(el) {
    var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - 84, behavior:smooth ? 'smooth' : 'instant'});
  }
  function sendOrder(o, preview) {
    if (preview) pendingPreview = o;
    if (!S().on) return;
    if (!verified()) { o.delivery = { paused: true, reason: 'اتصال ربات تأیید نشده است.' }; BY.change('delivery'); return; }
    var list = active();
    if (!list.length) { o.delivery = { paused: true, reason: 'مقصدی انتخاب نشده است.' }; BY.change('delivery'); return; }
    if (list.duplicates) BY.toast('آیدی تکراری فقط یک بار دریافت می‌کند.');
    var fail = BY.state.failNext; BY.state.failNext = false;
    o.delivery = { queued: true, routes: list.map(function (r) { return { name: r.name, id: r.id, primary: r.primary, full: r.full, retries: 0, attempts: [], fail: fail }; }) };
    BY.change('delivery');
    run(o);
  }
  function run(o) {
    var rows = o.delivery.routes.filter(function (r) { return !r.done && !r.skipped && !r.next_at && !r.stopped; });
    if (!rows.length) return finish(o);
    o.delivery.queued = false; o.delivery.progress = true;
    var r = rows[0]; r.sending = true; BY.change('delivery');
    setTimeout(function () {
      if (BY.state.orders.indexOf(o) === -1) return;
      attempt(o, r);
      if (pendingPreview === o && r.done) {
        pendingPreview = null;
        if (!document.querySelector('dialog[open]')) {
          BY.notifications.select(r.id);
          var toolbar = BY.$('.by-demo-tools').getBoundingClientRect();
          if (window.innerWidth <= 1200 && toolbar.bottom > 0 && toolbar.top < window.innerHeight) {
            showPanel(BY.$('.bale-sim'));
          }
        }
      }
      run(o);
    }, 650 + Math.random() * 450);
  }
  function attempt(o, r) {
    r.sending = false;
    var chat = BY.chat(r.id);
    if (!chat) { r.stopped = true; r.reason = 'گفتگو پیدا نشد؛ آیدی را بررسی کنید.'; return; }
    if (r.fail) {
      r.fail = false; r.retries++;
      r.reason = 'محدودیت ارسال (شبیه‌سازی)';
      r.next_at = Date.now() + 30000 * Math.pow(2, r.retries - 1);
      r.attempts.push([Date.now(), r.next_at]);
      push(r.id, { kind: 'fail', text: 'ارسال سفارش #' + BY.fa(o.number) + ' با خطای محدودیت ارسال روبه‌رو شد. تلاش مجدد خودکار تا ' + BY.fa(Math.round((r.next_at - Date.now()) / 1000)) + ' ثانیه دیگر.' });
      tick();
      return;
    }
    var m = mode(r, chat);
    r.mode = m;
    if (m === 'blocked') { r.stopped = true; r.reason = 'نوع گفتگو پشتیبانی نمی‌شود.'; return; }
    var det = BY.orders.details(o, { summary: m === 'summary', filter: true });
    var text = m === 'channel' ? 'یک سفارش جدید ثبت شد.' : intro(o, det) + BY.orders.message(det);
    var photo = m !== 'channel' && S().send_invoice;
    var pages = photo ? BY.invoice.pageCount(det) : 0;
    push(r.id, { kind: 'order', text: text, det: photo ? det : null, mode: m });
    r.done = true; r.reason = ''; r.at = Date.now(); r.images = pages; r.messages = Math.max(1, Math.ceil(text.length / 4000));
  }
  function finish(o) {
    var d = o.delivery; d.progress = false;
    var rows = d.routes;
    if (rows.some(function (r) { return r.next_at; })) d.waiting = true;
    else { d.waiting = false; d.done = rows.some(function (r) { return r.done; }); d.paused = !d.done; if (d.paused) d.reason = rows[0] && rows[0].reason || 'یادداشت سفارش را بررسی کنید.'; d.at = Date.now(); }
    BY.change('delivery');
  }
  function retry(o, now) {
    if (!o || !o.delivery) return;
    o.delivery.routes.forEach(function (r) { if (r.next_at && (now || r.next_at <= Date.now())) { r.next_at = 0; } if (now && r.stopped) { r.stopped = false; } });
    o.delivery.waiting = false; o.delivery.paused = false;
    BY.change('delivery'); run(o);
  }
  function tick() {
    if (timer) return;
    timer = setInterval(function () {
      var pending = false;
      BY.state.orders.forEach(function (o) {
        if (!o.delivery || !o.delivery.routes) return;
        var due = o.delivery.routes.some(function (r) { return r.next_at && r.next_at <= Date.now(); });
        if (o.delivery.routes.some(function (r) { return r.next_at; })) pending = true;
        if (due) retry(o, false);
      });
      BY.emit('tick');
      if (!pending) { clearInterval(timer); timer = 0; }
    }, 1000);
  }

  /* ---------- management send: WCBN_Control::send ---------- */
  function manage(id, text, kind) {
    if (!verified()) return 'اتصال و آیدی عددی مقصد را بررسی کنید.';
    if (!id || id[0] === '@') return 'اتصال و آیدی عددی مقصد را بررسی کنید.';
    var chat = BY.chat(id);
    if (!chat) return 'گفتگو پیدا نشد؛ آیدی را بررسی کنید.';
    var group = chat.type === 'group' || chat.type === 'supergroup';
    if (chat.type !== 'private' && (!group || S().approved.indexOf(chat.id) < 0)) return 'ارسال مدیریتی برای این گفتگو تأیید نشده است. مقصد گروه را دوباره بررسی و ذخیره کنید.';
    push(chat.id, { kind: kind || 'manage', text: text });
    return true;
  }

  /* ---------- test buttons ---------- */
  function test(id, what, target) {
    id = BY.normalize(id);
    if (!verified()) return BY.toast('ابتدا اتصال آزمایشی را فعال کنید.', true);
    if (!id) return BY.toast('آیدی عددی یا ‎@username معتبر وارد کنید.', true);
    if (target === 'inventory' || target === 'sales') {
      var res = manage(id, what === 'report' ? BY.reports.digestText(true) : (target === 'inventory' ? 'آزمایش هشدار انبار مدیروانا\nاین مقصد برای هشدارهای موجودی آماده است.' : 'آزمایش مدیریت مدیروانا\nاین مقصد برای گزارش فروش و یادآوری آماده است.'), what === 'report' ? 'report' : 'test');
      if (res === true) BY.toast('پیام شبیه‌سازی شد و در پنل «گفتگوهای بله» نمایش داده شد.'); else BY.toast(res, true);
      return res;
    }
    var chat = BY.chat(id);
    if (!chat) return BY.toast('گفتگو پیدا نشد؛ آیدی را بررسی کنید.', true);
    if (what === 'invoice') {
      var row = { id: id, full: true, primary: target === 'orders' };
      if (target === 'orders') row.full = S().summary !== '1';
      else { var i = +String(target).replace('extra', ''); if (S().routes[i]) row.full = S().routes[i].full; }
      var m = mode(row, chat);
      if (m === 'channel') { push(chat.id, { kind: 'test', text: 'یک سفارش جدید ثبت شد.' }); BY.toast('به کانال فقط پیام عمومی ثبت سفارش می‌رسد.'); return; }
      var det = BY.orders.details(BY.orders.sample(), { summary: m === 'summary', filter: true, sample: true });
      push(chat.id, { kind: 'test', text: BY.orders.message(det), det: S().send_invoice ? det : null, mode: m });
      BY.toast(m === 'summary' ? 'فاکتور آزمایشی به‌صورت خلاصه شبیه‌سازی شد.' : 'فاکتور آزمایشی شبیه‌سازی شد.');
    } else {
      push(chat.id, { kind: 'test', text: 'پیام آزمایشی مدیروانا\nاتصال این مقصد برقرار است.' });
      BY.toast('پیام آزمایشی شبیه‌سازی شد.');
    }
  }

  /* ---------- simulator panel ---------- */
  function tabs() {
    var s = S(), ids = [], add = function (id) { id = BY.normalize(id || ''); if (id && ids.indexOf(id) < 0 && BY.chat(id)) ids.push(id); };
    add(s.chat_id); s.routes.forEach(function (r) { if (r.id) add(r.id); });
    add(destination('inventory')); add(destination('sales'));
    Object.keys(BY.state.messages).forEach(add);
    return ids;
  }
  function chip(t) { return '<span class="chip ' + (t === 'private' ? 'priv' : t === 'channel' ? 'chn' : 'grp') + '">' + BY.typeName[t] + '</span>'; }
  function renderTabs() {
    var box = BY.$('.bale-tabs'); if (!box) return;
    var ids = tabs();
    if (!current || ids.indexOf(current) < 0) current = ids[0] || '';
    box.innerHTML = ids.map(function (id) {
      var c = BY.chat(id), n = unread[id] || 0;
      return '<button type="button" role="tab" data-chat="' + BY.esc(id) + '" aria-selected="' + (id === current) + '">' + BY.esc(c.title) + (n ? '<span class="n">' + BY.fa(n) + '</span>' : '') + '</button>';
    }).join('') || '<span class="chip">مقصدی تنظیم نشده</span>';
  }
  function renderChat() {
    var box = BY.$('.bale-chat'); if (!box) return;
    var head = BY.$('.bale-sim [data-chat-title]');
    var c = BY.chat(current);
    head.innerHTML = c ? BY.esc(c.title) + ' ' + chip(c.type) + ' <bdi dir="ltr" class="chip">' + BY.esc(c.id) + '</bdi>' : '—';
    var list = BY.state.messages[current] || [];
    if (!list.length) { box.innerHTML = '<p class="empty">هنوز پیامی شبیه‌سازی نشده است. یک سفارش ساختگی ثبت کنید یا «پیام آزمایشی» را بزنید.</p>'; return; }
    box.innerHTML = list.map(function (m, i) {
      var img = m.det ? '<img alt="تصویر فاکتور سفارش" data-msg="' + i + '" width="300" height="400">' : '';
      return '<div class="bmsg' + (m.kind === 'fail' ? ' fail' : '') + '">' + img + BY.esc(m.text) + '<div class="meta"><span>' + BY.date(m.at, true) + '</span><span>' + (m.kind === 'fail' ? 'ناموفق • شبیه‌سازی' : 'شبیه‌سازی') + '</span></div></div>';
    }).join('');
    BY.$$('img[data-msg]', box).forEach(function (img) {
      var m = list[+img.getAttribute('data-msg')];
      BY.invoice.toDataURL(m.det, 1, 0.82).then(function (u) { img.src = u; img.removeAttribute('height'); });
    });
    var last = box.lastElementChild;
    box.scrollTop = last ? box.scrollTop + last.getBoundingClientRect().top - box.getBoundingClientRect().top - 12 : 0;
  }
  function init() {
    var sim = BY.$('.bale-sim');
    var toolbar = BY.$('.by-demo-tools');
    BY.$('[data-see-chat]').addEventListener('click', function () { showPanel(sim); });
    BY.$('[data-back-panel]').addEventListener('click', function () { showPanel(toolbar); });
    sim.addEventListener('click', function (e) {
      var b = e.target.closest('[data-chat]');
      if (b) { current = b.getAttribute('data-chat'); unread[current] = 0; renderTabs(); renderChat(); return; }
      var img = e.target.closest('img[data-msg]'); if (img && img.src) BY.lightbox(img.src);
      if (e.target.closest('[data-clear-chat]')) { delete BY.state.messages[current]; BY.save(); renderChat(); }
    });
    BY.on('change', function (w) { if (w === 'settings' || w === 'init' || w === 'reset') { renderTabs(); renderChat(); } });
    BY.on('reset', function () { unread = {}; current = ''; pendingPreview = null; });
  }
  function resume() {
    /* ارسال‌های نیمه‌کاره پس از بارگذاری دوباره صفحه */
    BY.state.orders.forEach(function (o) {
      var d = o.delivery; if (!d || !d.routes || d.seeded) return;
      d.routes.forEach(function (r) { r.sending = false; });
      if (d.routes.some(function (r) { return r.next_at; })) tick();
      else if (!d.done && !d.paused) run(o);
    });
  }

  BY.notifications = { init: init, resume: resume, sendOrder: sendOrder, retry: retry, test: test, manage: manage, active: active, mode: mode, destination: destination, renderTabs: renderTabs, renderChat: renderChat, tick: tick,
    select: function (id) { current = BY.normalize(id); unread[current] = 0; renderTabs(); renderChat(); } };
})();
