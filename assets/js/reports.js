/* گزارش فروش، یادآوری سفارش بدون تغییر و گزارش وضعیت ارسال؛ مطابق WCBN_Metrics و WCBN_Digest */
(function () {
  'use strict';
  var BY = window.BY;
  var view = 'report', days = 7;
  function S() { return BY.state.settings; }
  var DAY = 864e5;

  function aggregate(start, end) {
    var a = { paid: 0, cancelled: 0, new: 0, gross: 0, refund: 0, products: {} }, seen = {};
    BY.state.orders.forEach(function (o) {
      if (o.status === 'cancelled' && o.created >= start && o.created < end) a.cancelled++;
      if (o.paid && o.paid >= start && o.paid < end && o.status !== 'cancelled') {
        a.paid++; a.gross += o.total;
        o.lines.forEach(function (l) { a.products[l.name] = (a.products[l.name] || 0) + l.qty; });
      }
      if (o.refund && o.refundAt >= start && o.refundAt < end) a.refund += o.refund;
      if (o.created >= start && o.created < end && !seen[o.customer]) {
        var first = BY.state.orders.filter(function (x) { return x.customer === o.customer; }).sort(function (x, y) { return x.created - y.created; })[0];
        if (first === o) a.new++;
        seen[o.customer] = 1;
      }
    });
    return a;
  }
  function lowCount() { return BY.state.products.filter(function (p) { return BY.inventory.level(p) !== 'ok'; }).length; }
  function report(start, end, prev) {
    var a = aggregate(start, end), b = aggregate(prev, start);
    var lines = ['گزارش فروش • ' + BY.date(start) + ' تا ' + BY.date(end - DAY), 'پرداخت‌شده ' + BY.fa(a.paid) + ' | دوره قبل ' + BY.fa(b.paid), 'لغوشده ' + BY.fa(a.cancelled) + ' | مشتری جدید ' + BY.fa(a.new)];
    if (a.gross || a.refund || b.gross || b.refund) {
      lines.push('فروش ' + BY.money(a.gross) + ' | بازپرداخت ' + BY.money(a.refund));
      lines.push('خالص ' + BY.money(a.gross - a.refund) + ' | خالص قبلی ' + BY.money(b.gross - b.refund));
    }
    if (!a.gross && !a.refund) lines.push('در این دوره تراکنشی ثبت نشد.');
    lines.push('در انتظار پرداخت ' + BY.fa(BY.state.orders.filter(function (o) { return o.status === 'pending'; }).length) + ' | موجودی کم ' + BY.fa(lowCount()));
    Object.keys(a.products).sort(function (x, y) { return a.products[y] - a.products[x]; }).slice(0, 5).forEach(function (n) { lines.push('پرفروش • ' + n + ' × ' + BY.fa(a.products[n])); });
    return lines.join('\n');
  }
  function stalled() {
    var h = +S().stalled_hours || 24, lim = Date.now() - h * 36e5;
    var list = BY.state.orders.filter(function (o) { return (o.status === 'processing' || o.status === 'on-hold') && o.modified < lim; }).sort(function (x, y) { return x.modified - y.modified; });
    if (!list.length) return [];
    var out = ['بدون تغییر بیش از ' + BY.fa(h) + ' ساعت'];
    list.slice(0, 10).forEach(function (o) { out.push('#' + BY.fa(o.number) + ' • ' + BY.statusName(o.status)); });
    if (list.length > 10) out.push('سایر سفارش‌ها را در پیشخوان ببینید.');
    return out;
  }
  /* now=true: گزارش فوری امروز. kind: daily/weekly/monthly برای شبیه‌سازی اجرای زمان‌بندی‌شده */
  function digestText(now, kind) {
    var today = BY.startOfDay(Date.now()), lines = [];
    if (now) lines.push(report(today, today + DAY, today - DAY));
    else {
      var span = { daily: 1, weekly: 7, monthly: 30 };
      (kind ? [kind] : ['daily', 'weekly', 'monthly'].filter(function (k) { return S()[k]; })).forEach(function (k) {
        if (k === 'stalled') return;
        var st = today - span[k] * DAY; lines.push(report(st, today, st - span[k] * DAY));
      });
    }
    if (S().stalled && (!kind || kind === 'stalled')) lines = lines.concat(stalled().length ? [stalled().join('\n')] : []);
    return lines.join('\n\n');
  }
  function sendDigest(kind) {
    var c = S();
    if (kind && kind !== 'now' && !c[kind]) { BY.toast('این گزارش در تنظیمات خاموش است.', true); return; }
    var text = kind === 'now' ? digestText(true) : digestText(false, kind);
    if (!text) { BY.toast(kind === 'stalled' ? 'سفارشی بدون تغییر بیش از مهلت تعیین‌شده پیدا نشد.' : 'گزارشی برای ارسال نیست.'); return; }
    var res = BY.notifications.manage(BY.notifications.destination('sales'), text, 'report');
    c = BY.state; c.digestResult = BY.date(Date.now(), true) + ' • ' + (res === true ? 'بله گزارش را پذیرفت (شبیه‌سازی).' : res);
    BY.toast(res === true ? 'گزارش در پنل «گفتگوهای بله» شبیه‌سازی شد.' : res, res !== true);
    BY.change('report');
  }

  /* ---------- وضعیت ارسال (report.php) ---------- */
  function statusOf(o) {
    var d = o.delivery, status = 'بدون سابقه ارسال', cls = '', note = '—';
    if (!d) return [status, cls, note];
    if (d.done) {
      status = 'ارسال شده'; cls = 'ok';
      var r0 = d.routes && d.routes.filter(function (r) { return r.done; })[0];
      if (d.at || (r0 && r0.at)) { note = BY.date(d.at || r0.at, true) + (r0 && r0.mode === 'summary' ? ' • خلاصه' : ' • کامل') + (r0 && r0.images ? ' • ' + BY.fa(r0.images) + ' تصویر' : ' • متنی'); }
    } else if (d.paused) { status = 'متوقف شده'; cls = 'bad'; note = d.reason || 'یادداشت سفارش را بررسی کنید.'; }
    else if (d.waiting) { status = 'در انتظار تلاش مجدد'; cls = 'wait'; note = ''; }
    else if (d.progress) { status = 'ارسال در جریان'; cls = 'q'; note = ''; }
    else if (d.queued) { status = 'در صف'; cls = 'q'; note = ''; }
    (d.routes || []).forEach(function (r) {
      if (d.seeded) return;
      note += ' • ' + r.name + ' — ' + (r.done ? 'پذیرفته شد' : (r.sending ? 'در حال ارسال' : (r.reason || 'در صف'))) + ' (' + r.id + ')';
      if (r.done) note += ' • ' + BY.fa(r.images || 0) + ' تصویر و ' + BY.fa(r.messages || 0) + ' پیام';
      if (r.done && r.mode && r.mode !== 'full') note += ' • ' + (r.mode === 'channel' ? 'فقط اعلام ثبت سفارش' : 'خلاصه');
      if (r.next_at) { status = 'در انتظار تلاش مجدد'; cls = 'wait'; note += ' • تلاش بعدی تا ' + BY.fa(Math.max(0, Math.ceil((r.next_at - Date.now()) / 1000))) + ' ثانیه دیگر'; }
      (r.attempts || []).forEach(function (a) { note += ' • محدودیت ارسال ' + BY.date(a[0], true); });
    });
    return [status, cls, note.replace(/^— • /, '')];
  }
  function renderReport() {
    var box = BY.$('#by-report-view'); if (!box) return;
    BY.$$('[data-view]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === view); });
    if (view === 'report') {
      var list = BY.state.orders.slice().sort(function (a, b) { return b.created - a.created; }).slice(0, 15);
      box.innerHTML = '<div class="wcbn-report"><h2>وضعیت ارسال سفارش‌ها</h2><p>برای بررسی خطا یادداشت‌ها را بخوانید. «ارسال شده» یعنی بله درخواست را پذیرفته است. در این دمو، همه ارسال‌ها شبیه‌سازی هستند.</p>' +
        '<div class="wcbn-scroll"><table class="by-history"><thead><tr><th>سفارش</th><th>وضعیت سفارش</th><th>ارسال به بله</th><th>جزئیات</th><th>عملیات</th></tr></thead><tbody>' +
        list.map(function (o) {
          var s = statusOf(o), d = o.delivery, acts = '';
          if (d && (d.waiting || d.paused)) acts += '<button type="button" class="by-mini" data-retry="' + o.id + '">تلاش مجدد اکنون</button> ';
          if (o.status === 'on-hold' || o.status === 'pending') acts += '<button type="button" class="by-mini" data-sim="status" data-id="' + o.id + '" data-to="processing">در حال انجام</button> ';
          if (o.status === 'processing') acts += '<button type="button" class="by-mini" data-sim="status" data-id="' + o.id + '" data-to="completed">تکمیل</button> ';
          acts += '<button type="button" class="by-mini" data-inv="' + o.id + '">فاکتور</button>';
          return '<tr><td>#' + BY.fa(o.number) + (o.seeded ? ' <span class="chip">نمونه</span>' : '') + '</td><td>' + BY.statusName(o.status) + '</td><td><strong class="st ' + s[1] + '">' + s[0] + '</strong></td><td>' + BY.esc(s[2]) + '</td><td>' + acts + '</td></tr>';
        }).join('') + (list.length ? '' : '<tr><td colspan="5">سفارشی برای نمایش وجود ندارد.</td></tr>') + '</tbody></table></div></div>';
    } else if (view === 'sales') {
      var end = BY.startOfDay(Date.now()) + DAY, start = end - days * DAY, prev = start - days * DAY, html = '<h2>فروش و بازپرداخت</h2><div class="by-seg">' +
        [1, 7, 30].map(function (n) { return '<button type="button" class="by-mini" data-days="' + n + '" aria-pressed="' + (n === days) + '">' + BY.fa(n) + ' روز</button>'; }).join('') +
        '</div><p>دوره جاری شامل امروز است. فروش بر اساس تاریخ پرداخت و بازپرداخت بر اساس تاریخ ثبت آن محاسبه می‌شود. مبالغ شامل مالیات و ارسال هستند.</p>';
      [[start, end], [prev, start]].forEach(function (w) {
        var a = aggregate(w[0], w[1]), daily = {};
        BY.state.orders.forEach(function (o) { if (o.paid && o.paid >= w[0] && o.paid < w[1] && o.status !== 'cancelled') { var k = BY.startOfDay(o.paid); daily[k] = (daily[k] || 0) + 1; } });
        html += '<h3>' + BY.date(w[0]) + ' تا ' + BY.date(w[1] - DAY) + '</h3>';
        if (!a.paid && !a.refund) html += '<p>پرداخت یا بازپرداختی ثبت نشده است.</p>';
        else html += '<p>' + BY.fa(a.paid) + ' سفارش پرداخت‌شده • فروش ' + BY.money(a.gross) + ' • بازپرداخت ' + BY.money(a.refund) + ' • خالص ' + BY.money(a.gross - a.refund) + '</p>';
        var keys = Object.keys(daily).sort(), max = Math.max.apply(null, keys.map(function (k) { return daily[k]; }).concat([1]));
        if (keys.length) html += '<div class="by-chart">' + keys.map(function (k) { return '<div><span>' + BY.date(+k) + '</span><b style="width:' + (daily[k] / max * 100).toFixed(0) + '%"></b><span>' + BY.fa(daily[k]) + ' سفارش</span></div>'; }).join('') + '</div>';
      });
      box.innerHTML = html;
    } else {
      var outs = BY.state.products.filter(function (p) { return p.stock <= 0; });
      box.innerHTML = '<h2>کالاهای ناموجود</h2>' + (outs.length ? outs.map(function (p) { return '<p>' + BY.esc(p.name + ' • ' + p.sku) + '</p>'; }).join('') : '<p>کالای ناموجودی پیدا نشد.</p>');
    }
  }
  function renderManage() {
    var r = BY.$('[data-digest-result]'); if (r) r.textContent = BY.state.digestResult || '';
    var p = BY.$('#by-digest-preview'); if (p) p.textContent = digestText(true);
  }
  function init() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]'); if (b) { view = b.getAttribute('data-view'); renderReport(); return; }
      b = e.target.closest('[data-days]'); if (b) { days = +b.getAttribute('data-days'); renderReport(); return; }
      b = e.target.closest('[data-retry]'); if (b) { BY.notifications.retry(BY.orders.byId(+b.getAttribute('data-retry')), true); BY.toast('تلاش مجدد شبیه‌سازی شد.'); return; }
      b = e.target.closest('[data-inv]'); if (b) { var o = BY.orders.byId(+b.getAttribute('data-inv')); if (o) BY.invoice.toDataURL(BY.orders.details(o, {}), 1, 0.9).then(function (u) { BY.lightbox(u, 'فاکتور سفارش ' + BY.fa(o.number)); }); return; }
      b = e.target.closest('[data-digest]'); if (b) { sendDigest(b.getAttribute('data-digest')); }
    });
    BY.on('change', function () { renderReport(); renderManage(); });
    BY.on('tick', function () { if (view === 'report') renderReport(); });
  }
  BY.reports = { init: init, digestText: digestText, aggregate: aggregate, statusOf: statusOf, render: renderReport, lowCount: lowCount };
})();
