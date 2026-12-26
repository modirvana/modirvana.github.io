/* پنل هفت‌بخشی مدیروانا: تب‌ها، فرم تنظیمات، اتصال، آیدی‌یابی، پیشخوان و گیرندگان دیگر */
(function () {
  'use strict';
  var BY = window.BY, root, tab = 'home';
  var FORM_TABS = ['connect', 'orders', 'manage', 'design'];
  function S() { return BY.state.settings; }
  var ICON = { orders: 'M4 3h16v19l-4-2-4 2-4-2-4 2z M8 8h8M8 12h8M8 16h4', report: 'M3 3v18h18M8 16v-5M13 16V4M18 16V8', ok: 'M12 22a10 10 0 1 1 .01 0M7 12l3 3 7-7', error: 'M12 22a10 10 0 1 1 .01 0M12 7v6M12 17h.01', manage: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 4.5l9 5', clock: 'M12 22a10 10 0 1 1 .01 0M12 6v6l4 2', connect: 'M8 8V3m8 5V3M5 8h14v3a7 7 0 0 1-14 0zM12 18v4', arrow: 'M20 12H4m6-6-6 6 6 6' };
  function icon(k) { return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + ICON[k] + '"/></svg>'; }

  function go(t) {
    tab = t; BY.state.tab = t; BY.save();
    BY.$$('nav a[data-tab]', root).forEach(function (a) { if (a.getAttribute('data-tab') === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    BY.$$('[data-page]', root).forEach(function (el) { el.hidden = el.getAttribute('data-page').split(' ').indexOf(t) < 0; });
    BY.$('.by-save', root).hidden = FORM_TABS.indexOf(t) < 0;
    if (t === 'report') BY.reports.render();
    if (t === 'design') BY.invoice.preview();
  }

  /* ---------- binding ---------- */
  function fill() {
    var s = S();
    BY.$$('[data-k]', root).forEach(function (el) {
      var k = el.getAttribute('data-k'), v = s[k];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'radio') el.checked = el.value === v;
      else if (el.type === 'color') el.value = s.accent || BY.invoice.THEMES[s.theme][1];
      else if (document.activeElement !== el) el.value = v == null ? '' : v;
    });
    var g = BY.$('[data-group-approval]', root); if (g) g.checked = !!s.chat_id && s.group_approval === BY.normalize(s.chat_id);
    BY.$$('[data-key]', root).forEach(function (row) { var k = row.getAttribute('data-key'), img = BY.$('img', row); if (s[k]) { img.src = s[k]; img.hidden = false; } else { img.removeAttribute('src'); img.hidden = true; } });
    BY.$$('[data-place]', root).forEach(function (b) { var d = BY.notifications.destination(b.getAttribute('data-place')); b.textContent = d || 'تعیین نشده'; });
    var mg = BY.$('[data-id="management"] input', root); if (mg) { mg.disabled = !!s.reuse; }
    BY.$('[data-routes-count]', root).textContent = BY.fa(s.routes.filter(function (r) { return r.id; }).length);
    renderRoutes();
  }
  function renderRoutes() {
    var box = BY.$('#by-routes', root), s = S();
    var ae = document.activeElement, focus = box.contains(ae) ? { r: ae.getAttribute('data-route'), k: ae.getAttribute('data-rk'), d: ae.getAttribute('data-do'), s: ae.selectionStart } : null;
    var rows = s.routes.slice(); if (rows.length < 10) rows.push({ name: '', id: '', active: false, full: false, stock: false, blank: true });
    box.innerHTML = rows.map(function (r, i) {
      var tg = function (k, t) { return '<label class="by-switch"><span>' + t + '</span><input type="checkbox" role="switch" data-route="' + i + '" data-rk="' + k + '"' + (r[k] ? ' checked' : '') + '></label>'; };
      return '<fieldset><label>عنوان <input data-route="' + i + '" data-rk="name" value="' + BY.esc(r.name) + '"' + (r.blank ? ' placeholder="مثلاً مسئول ارسال"' : '') + '></label>' +
        '<div class="by-chat" data-id="extra' + i + '"><div class="by-row"><label for="by-extra' + i + '">آیدی گیرنده</label><a href="#help" data-help>@ShowChatdBot ↗</a></div>' +
        '<div class="by-actions"><input dir="ltr" type="text" id="by-extra' + i + '" data-route="' + i + '" data-rk="id" value="' + BY.esc(r.id) + '" placeholder="123456789"><button type="button" data-do="find">یافتن آیدی</button><button type="button" data-do="verify">بررسی مقصد</button></div><select aria-label="گفتگوهای پیدا شده" hidden></select><output></output></div>' +
        tg('active', 'فعال') + tg('full', 'اجازه ارسال کامل') + tg('stock', 'رونوشت هشدار انبار به شخص') +
        '<div class="by-actions"><button type="button" data-do="message" data-target="extra' + i + '">پیام آزمایشی</button><button type="button" data-do="invoice" data-target="extra' + i + '">فاکتور آزمایشی</button>' + (r.blank ? '' : '<button type="button" class="danger" data-route-del="' + i + '">حذف گیرنده</button>') + '</div></fieldset>';
    }).join('') + '<p>حداکثر ۱۰ گیرنده دیگر به‌علاوه مقصد اصلی، یعنی ۱۱ مقصد برای هر سفارش.</p>';
    if (focus && focus.r != null) { var el = BY.$('[data-route="' + focus.r + '"][data-rk="' + focus.k + '"]', box); if (el) { el.focus(); try { if (focus.s != null) el.setSelectionRange(focus.s, focus.s); } catch (e) {} } }
  }
  function setKey(el) {
    var k = el.getAttribute('data-k'), s = S(), v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.type === 'radio') { if (!el.checked) return; v = el.value; }
    else if (el.type === 'color') { s.accent = el.value; return BY.change('settings'); }
    else v = el.value;
    if (['management', 'inventory', 'sales'].indexOf(k) > -1 && v) {
      var n = BY.normalize(v);
      if (!/^-?[1-9][0-9]*$/.test(n)) { out(el, 'برای مدیریت آیدی عددی معتبر وارد کنید.', true); return; }
      v = n;
    }
    if (k === 'chat_id') v = BY.normalize(v) || v.trim();
    if (k === 'stalled_hours') v = Math.min(8760, Math.max(1, +BY.en(v) || 24));
    if (k === 'limit') v = v === '' ? '' : Math.max(0, +BY.en(v) || 0);
    s[k] = v;
    if (k === 'limit') BY.state.products.forEach(function (p) { BY.inventory.setStock(p, p.stock, true); });
    BY.change('settings');
  }
  function out(el, text, bad) { var o = BY.$('output', el.closest('.by-chat') || el.closest('section')); if (o) { o.textContent = text; o.style.color = bad ? '#982f43' : ''; } else BY.toast(text, bad); }

  /* ---------- chat helpers: find & verify ---------- */
  function chatInput(btn) { return BY.$('input[type=text]', btn.closest('.by-chat')); }
  function find(btn) {
    if (!(BY.state.token && BY.state.bot.verified)) return BY.toast('ابتدا اتصال آزمایشی را فعال کنید.', true);
    var box = btn.closest('.by-chat'), sel = BY.$('select', box);
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    setTimeout(function () {
      btn.removeAttribute('aria-busy'); btn.disabled = false;
      sel.innerHTML = '<option value="">گفتگوهای پیدا شده (ساختگی) را انتخاب کنید</option>' + BY.data.chats.filter(function (c) { return c.id[0] !== '@'; }).map(function (c) { return '<option value="' + c.id + '">' + BY.esc(c.title) + ' • ' + BY.typeName[c.type] + ' • ' + c.id + '</option>'; }).join('');
      sel.hidden = false; sel.focus();
      BY.$('output', box).textContent = 'فهرست از گفتگوهای اخیر ربات ساخته شد. نام خودتان یا گروه را انتخاب کنید.';
    }, 600);
  }
  function verify(btn) {
    var box = btn.closest('.by-chat'), key = box.getAttribute('data-id'), input = chatInput(btn), o = BY.$('output', box);
    var id = BY.normalize(input.value); o.style.color = '';
    if (!(BY.state.token && BY.state.bot.verified)) { o.textContent = 'ابتدا اتصال آزمایشی را فعال کنید.'; o.style.color = '#982f43'; return; }
    if (!id) { o.textContent = 'آیدی عددی یا ‎@username معتبر وارد کنید.'; o.style.color = '#982f43'; return; }
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
    setTimeout(function () {
      btn.removeAttribute('aria-busy'); btn.disabled = false;
      var c = BY.chat(id);
      if (!c) { o.textContent = 'گفتگو پیدا نشد. ربات باید عضو گروه یا کانال باشد یا کاربر به ربات پیام داده باشد.'; o.style.color = '#982f43'; return; }
      var t = BY.typeName[c.type] + ' • ' + c.title;
      if (['management', 'inventory', 'sales'].indexOf(key) > -1) {
        if (c.type === 'channel') { o.textContent = t + ' • گزارش مدیریتی و هشدار انبار به کانال ارسال نمی‌شود.'; o.style.color = '#982f43'; return; }
        if (c.type === 'group') {
          if (S().approved.indexOf(c.id) > -1) { o.textContent = t + ' • این گروه برای پیام مدیریتی تأیید شده است.'; return; }
          BY.confirm('گروه «' + c.title + '» برای دریافت گزارش فروش و هشدار انبار تأیید شود؟ همه اعضای گروه این پیام‌ها را می‌بینند.').then(function (yes) {
            if (yes) { S().approved.push(c.id); BY.change('settings'); o.textContent = t + ' • گروه تأیید شد.'; } else o.textContent = t + ' • گروه تأیید نشد و پیام مدیریتی دریافت نمی‌کند.';
          });
          return;
        }
        o.textContent = t + ' • آماده دریافت پیام مدیریتی.'; return;
      }
      var row = key === 'orders' ? { id: c.id, full: S().summary !== '1', primary: true } : (function () { var r = S().routes[+key.replace('extra', '')] || {}; return { id: c.id, full: !!r.full, primary: false }; })();
      var m = BY.notifications.mode(row, c);
      o.textContent = t + ' • ' + ({ full: 'فاکتور کامل ارسال می‌شود.', summary: c.type === 'group' ? 'گروه بدون تأیید فقط خلاصه می‌گیرد.' : 'خلاصه سفارش ارسال می‌شود.', channel: 'برای کانال فقط ثبت سفارش اعلام می‌شود.' })[m];
    }, 500);
  }

  /* ---------- connect ---------- */
  function connect(btn) {
    var state = BY.state;
    var finish = function () {
      btn.setAttribute('aria-busy', 'true'); btn.disabled = true;
      setTimeout(function () {
        btn.removeAttribute('aria-busy'); btn.disabled = false;
        if (BY.state !== state) return;
        BY.state.token = true; BY.state.bot.verified = true; BY.state.bot.at = Date.now();
        BY.change('settings'); BY.toast('اتصال ربات ' + BY.data.bot.username + ' تأیید شد (شبیه‌سازی).');
      }, 700);
    };
    finish();

  }

  /* ---------- home ---------- */
  function renderHome() {
    var today = BY.startOfDay(Date.now()), orders = BY.state.orders.filter(function (o) { return o.created >= today; });
    var sales = BY.state.orders.filter(function (o) { return o.paid >= today && o.status !== 'cancelled'; }).reduce(function (a, o) { return a + o.total; }, 0);
    var ok = 0, bad = 0, queue = 0;
    orders.forEach(function (o) { (o.delivery && o.delivery.routes || []).forEach(function (r) { if (r.done) ok++; else if (r.reason) bad++; else queue++; }); });
    var vals = [BY.fa(orders.length), BY.num(sales) + ' تومان', BY.fa(ok), BY.fa(bad), BY.fa(BY.reports.lowCount()), BY.fa(queue)];
    BY.$$('.by-stats strong', root).forEach(function (el, i) { if (el.textContent !== vals[i]) { el.textContent = vals[i]; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } });
    BY.$('[data-today]', root).textContent = BY.date(Date.now());
    var s = S(), v = BY.state.token && BY.state.bot.verified;
    var routes = BY.notifications.active();
    var inv = BY.notifications.destination('inventory'), mg = BY.notifications.destination('sales');
    var enabled = s.daily || s.weekly || s.monthly || s.stalled, valid = function (x) { return x && x[0] !== '@'; };
    var cards = {
      connect: [v, v ? BY.data.bot.username + ' ' + BY.data.bot.name : 'اتصال آزمایشی را فعال کنید.'],
      orders: [s.on && BY.state.token && routes.length, s.chat_id ? 'مقصد اصلی • ' + s.chat_id : (s.routes.some(function (r) { return r.id; }) ? 'گیرندگان دیگر' : 'مقصدی انتخاب نشده است.')],
      manage: [BY.state.token && ((enabled && valid(mg)) || (s.stock && valid(inv))), 'انبار • ' + (inv || 'تعیین نشده') + ' | فروش • ' + (mg || 'تعیین نشده')]
    };
    Object.keys(cards).forEach(function (k) {
      var sec = BY.$('[data-card="' + k + '"]', root), c = cards[k], tag = BY.$('.by-tag', sec);
      tag.classList.toggle('yes', !!c[0]); tag.textContent = c[0] ? (k === 'connect' ? 'تأیید شده' : 'فعال') : 'نیاز به تنظیم';
      BY.$('p', sec).innerHTML = BY.esc(c[1]).replace(/(@[a-zA-Z0-9_]+|-?[0-9]{2,})/g, '<bdi dir="ltr">$1</bdi>');
    });
    var st = BY.$('[data-status]', root); st.classList.toggle('yes', v); st.textContent = v ? 'اتصال تأیید شده' : 'اتصال تأیید نشده';
    var bn = BY.$('[data-bot]', root); bn.innerHTML = v ? '<bdi dir="ltr">' + BY.esc(BY.data.bot.username) + '</bdi> ' + BY.esc(BY.data.bot.name) : 'اتصال به بله';
    BY.$('#by-token', root).placeholder = BY.state.token ? 'DEMO •••••••••••••' : 'DEMO';
    BY.$('[data-do="bot"]', root).textContent = BY.state.token ? 'اتصال مجدد' : 'اتصال آزمایشی';
    var at = BY.$('[data-bot-at]', root); at.hidden = !v; at.textContent = 'آخرین تأیید ربات • ' + BY.date(BY.state.bot.at, true);
    var fail = BY.$('[data-fail-toggle]'); if (fail) fail.setAttribute('aria-pressed', !!BY.state.failNext);
  }

  function init() {
    root = BY.$('.by');
    BY.$$('nav a[data-tab]', root).forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); go(a.getAttribute('data-tab')); }); });
    root.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (a && !a.hasAttribute('data-tab')) { var t = a.getAttribute('href').slice(1); if (['home', 'connect', 'orders', 'manage', 'design', 'report', 'help'].indexOf(t) > -1) { e.preventDefault(); go(t); } }
      if (a && a.hasAttribute('data-help')) { e.preventDefault(); go('help'); }
      var b = e.target.closest('button'); if (!b) return;
      var d = b.getAttribute('data-do');
      if (d === 'bot') connect(b);
      else if (d === 'find') find(b);
      else if (d === 'verify') verify(b);
      else if (d === 'message' || d === 'invoice') {
        var tg = b.getAttribute('data-target'), id;
        if (tg === 'orders') id = S().chat_id;
        else if (tg === 'inventory' || tg === 'sales') id = BY.notifications.destination(tg);
        else id = (S().routes[+tg.replace('extra', '')] || {}).id;
        BY.notifications.test(id || '', d, tg);
        var nid = BY.normalize(id || ''); if (nid && BY.chat(nid)) BY.notifications.select(nid);
      } else if (d === 'report') BY.$('[data-digest="now"]') && BY.reports && document.querySelector('[data-digest="now"]').click();
      if (b.hasAttribute('data-route-del')) { S().routes.splice(+b.getAttribute('data-route-del'), 1); BY.change('settings'); BY.toast('گیرنده حذف شد (فقط در دمو).'); }
      if (b.type === 'submit') { e.preventDefault(); if (S().clear_token) { BY.state.token = false; BY.state.bot.verified = false; S().clear_token = false; } BY.change('settings'); BY.toast('تنظیمات در مرورگر شما ذخیره شد (نسخه نمایشی).'); }
    });
    root.addEventListener('change', function (e) {
      var el = e.target;
      if (el.hasAttribute('data-k') && ['footer', 'intro'].indexOf(el.getAttribute('data-k')) < 0) setKey(el);
      if (el.hasAttribute('data-group-approval')) { S().group_approval = el.checked ? BY.normalize(S().chat_id) : ''; BY.change('settings'); if (el.checked && (BY.chat(S().chat_id) || {}).type !== 'group') BY.toast('این گزینه فقط برای مقصد گروه کاربرد دارد.'); }
      if (el.hasAttribute('data-route')) {
        var i = +el.getAttribute('data-route'), k = el.getAttribute('data-rk'), s = S();
        if (!s.routes[i]) s.routes[i] = { name: '', id: '', active: true, full: false, stock: false };
        s.routes[i][k] = el.type === 'checkbox' ? el.checked : (k === 'id' ? (BY.normalize(el.value) || el.value.trim()) : el.value);
        if (k === 'id' && !el.value.trim()) s.routes.splice(i, 1);
        BY.change('settings');
      }
      if (el.tagName === 'SELECT' && el.closest('.by-chat')) { var inp = chatInput(el); if (el.value) { inp.value = el.value; inp.dispatchEvent(new Event('change', { bubbles: true })); el.hidden = true; } }
    });
    root.addEventListener('input', function (e) { var el = e.target; if (el.hasAttribute('data-k') && (['footer', 'intro'].indexOf(el.getAttribute('data-k')) > -1)) setKey(el); });
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-fail-toggle]')) { BY.state.failNext = !BY.state.failNext; BY.change('fail'); BY.toast(BY.state.failNext ? 'سفارش بعدی با خطای محدودیت ارسال شبیه‌سازی می‌شود.' : 'شبیه‌سازی خطا خاموش شد.'); }
      if (e.target.closest('[data-reset]')) BY.confirm('همه سفارش‌ها، پیام‌ها و تنظیمات دمو به حالت اول برمی‌گردند.').then(function (y) { if (y) { BY.reset(); go('home'); BY.toast('دمو بازنشانی شد.'); } });
    });
    BY.on('change', function (w) { if (w !== 'tick') { fill(); renderHome(); } });
    go(BY.state.tab || 'home');
  }
  BY.dashboard = { init: init, go: go };
})();
