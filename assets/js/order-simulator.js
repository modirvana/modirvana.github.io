/* شبیه‌ساز سفارش ووکامرس: ساخت سفارش ساختگی، محاسبه مبالغ و ساخت جزئیات فاکتور مطابق ساختار افزونه */
(function () {
  'use strict';
  var BY = window.BY;
  var STATUS = { processing: 'در حال انجام', completed: 'تکمیل شده', 'on-hold': 'در انتظار بررسی', pending: 'در انتظار پرداخت', cancelled: 'لغو شده', refunded: 'مسترد شده' };
  BY.statusName = function (s) { return STATUS[s] || s; };

  function product(state, id) { for (var i = 0; i < state.products.length; i++) if (state.products[i].id === +id) return state.products[i]; return null; }
  function find(list, key, val) { for (var i = 0; i < list.length; i++) if (list[i][key] === val) return list[i]; return list[0]; }

  /* محاسبه: قیمت واحد پیش از تخفیف، مبلغ ردیف پس از تخفیف، هر دو بدون مالیات */
  function calc(spec, state) {
    var d = BY.data, lines = [], subtotal = 0, discount = 0;
    var coupon = find(d.coupons, 'code', spec.coupon || '');
    spec.items.forEach(function (it) {
      var p = product(state, it.pid); if (!p || it.qty < 1) return;
      var gross = p.price * it.qty;
      var off = Math.round(gross * coupon.pct / 100);
      subtotal += gross; discount += off;
      lines.push({ pid: p.id, name: p.name, sku: p.sku, extra: p.extra, color: p.color, qty: it.qty, unit: p.price, amount: gross - off });
    });
    var ship = find(d.shipping, 'key', spec.shipping);
    var shipping = lines.length ? ship.cost : 0;
    var tax = spec.tax ? Math.round((subtotal - discount + shipping) * 0.1) : 0;
    return { lines: lines, subtotal: subtotal, discount: discount, shipping: shipping, shipName: ship.name, tax: tax, total: subtotal - discount + shipping + tax, coupon: coupon };
  }

  function build(spec, state) {
    state = state || BY.state;
    var c = calc(spec, state), d = BY.data;
    var pay = find(d.payments, 'key', spec.payment);
    var created = spec.created || Date.now();
    return {
      id: state.nextOrder, number: state.nextOrder++, created: created, modified: created,
      paid: pay.key === 'online' ? created : 0,
      status: spec.status || pay.status, payment: pay.key, payName: pay.name, cod: !!pay.cod,
      customer: spec.customer, note: spec.note || '', shipName: c.shipName,
      lines: c.lines, subtotal: c.subtotal, discount: c.discount, shipping: c.shipping, tax: c.tax, total: c.total,
      coupon: c.coupon.code, seeded: !!spec.seeded, refund: 0, delivery: null
    };
  }

  function rows(obj) { var out = []; Object.keys(obj).forEach(function (k) { if (obj[k] !== '' && obj[k] != null) out.push(k ? k + ': ' + obj[k] : obj[k]); }); return out; }
  function productLines(products) {
    var l = [];
    products.forEach(function (it) {
      l.push('• ' + it.name); l.push('تعداد: ' + it.qty);
      if (it.unit !== '') l.push('قیمت واحد پیش از تخفیف (بدون مالیات): ' + it.unit);
      l.push('مبلغ قلم پس از تخفیف (بدون مالیات): ' + it.amount);
      (it.extras || []).forEach(function (x) { l.push(x); });
    });
    return l;
  }

  /* ساخت جزئیات سفارش؛ معادل from_order و for_bale در افزونه */
  function details(o, opt) {
    opt = opt || {};
    var st = BY.state.settings, cu = BY.data.customers[o.customer] || BY.data.customers[0];
    var products = o.lines.map(function (it) {
      return { name: it.name, qty: BY.num(it.qty), unit: BY.money(it.unit), amount: BY.money(it.amount), extras: ['کد کالا: ' + it.sku, it.extra], color: it.color };
    });
    var info = { 'وضعیت': BY.statusName(o.status), 'تاریخ ثبت': BY.date(o.created, true), 'روش پرداخت': o.payName, 'روش ارسال': o.shipName, 'تاریخ پرداخت': o.paid ? BY.date(o.paid, true) : '' };
    var s = {};
    s['اطلاعات سفارش'] = rows(info);
    s['مشتری و نشانی صورتحساب'] = rows({ 'نام و نام خانوادگی': cu.name, 'شماره تماس': cu.phone, 'استان': cu.state, 'شهر': cu.city, 'نشانی': cu.address, 'کد پستی': cu.postcode });
    s['گیرنده و نشانی ارسال'] = ['نشانی جداگانه برای ارسال ثبت نشده است.'];
    s['اقلام سفارش'] = productLines(products);
    if (o.lines.length) s['جزئیات ارسال'] = [o.shipName + ' — ' + BY.money(o.shipping)];
    if (o.coupon) s['کوپن‌های تخفیف'] = [o.coupon + ' — ' + BY.money(o.discount)];
    if (o.tax) s['جزئیات مالیات'] = ['مالیات بر ارزش افزوده — ' + BY.money(o.tax)];
    s['خلاصه مالی'] = rows({
      'جمع کالاها پیش از تخفیف (بدون مالیات)': BY.money(o.subtotal), 'تخفیف کالاها (بدون مالیات)': BY.money(o.discount),
      'هزینه ارسال (بدون مالیات)': BY.money(o.shipping), 'کل مالیات': BY.money(o.tax), 'مبلغ نهایی سفارش': BY.money(o.total),
      'مبلغ بازپرداخت‌شده': o.refund ? BY.money(o.refund) : '', 'مانده پس از بازپرداخت': o.refund ? BY.money(o.total - o.refund) : ''
    });
    if (o.refund) s['بازپرداخت‌ها'] = [BY.money(o.refund) + ' — ' + BY.date(o.refundAt || o.created)];
    if (o.note) s['یادداشت مشتری'] = [o.note];
    var det = {
      store: BY.data.store, number: opt.sample ? 'آزمایشی ' + BY.fa(o.number) : BY.fa(o.number), total: BY.money(o.total),
      products: products, sections: s, url: 'https://shop.example.com/wp-admin/admin.php?page=wc-orders&action=edit&id=' + o.id,
      style: { theme: st.theme, accent: st.accent, footer: st.footer, stamp: st.stamp, signature: st.signature, logo: st.logo, thumbs: st.thumbs }
    };
    return forBale(det, opt.summary, opt.filter);
  }

  function forBale(det, summary, filter) {
    var c = BY.state.settings;
    if (filter) {
      if (!c.link) delete det.url;
      if (!c.notes) delete det.sections['یادداشت مشتری'];
      if (!c.contact || !c.address) {
        ['مشتری و نشانی صورتحساب', 'گیرنده و نشانی ارسال'].forEach(function (t) {
          det.sections[t] = (det.sections[t] || []).filter(function (line) {
            return /^(نام و نام خانوادگی|شرکت|شماره تماس|ایمیل):/.test(line) ? c.contact : c.address;
          });
          if (!det.sections[t].length) delete det.sections[t];
        });
      }
    }
    if (!summary) return det;
    delete det.url; det.style = Object.assign({}, det.style, { stamp: '', signature: '' });
    det.products = det.products.map(function (p) { return Object.assign({}, p, { extras: [], thumb: false }); });
    det.sections = { 'اطلاعات سفارش': det.sections['اطلاعات سفارش'] || [], 'اقلام سفارش': productLines(det.products), 'خلاصه مالی': det.sections['خلاصه مالی'] || [] };
    det.summary = true;
    return det;
  }

  function message(det) {
    var t = 'فاکتور سفارش ' + det.number + ' | ' + det.store + '\nمبلغ نهایی: ' + det.total;
    Object.keys(det.sections).forEach(function (n) { if (det.sections[n].length) t += '\n\n' + n + '\n' + det.sections[n].join('\n'); });
    if (det.url) t += '\n\nمشاهده سفارش در پیشخوان\n' + det.url;
    return t;
  }

  /* آیا این وضعیت باعث ارسال می‌شود؟ (اولین وضعیت انتخاب‌شده) */
  function triggers(o) {
    var c = BY.state.settings;
    if (o.status === 'processing') return c.processing;
    if (o.status === 'completed') return c.completed;
    if (o.status === 'on-hold') return (o.cod && c.cod) || c.include_on_hold;
    return false;
  }

  function place(spec) {
    var o = build(spec);
    if (!o.lines.length) { BY.toast('حداقل یک کالا انتخاب کنید.', true); return null; }
    BY.state.orders.push(o);
    /* کاهش موجودی مثل ووکامرس برای سفارش‌های پرداخت‌شده یا در انتظار بررسی */
    if (['processing', 'completed', 'on-hold'].indexOf(o.status) > -1) {
      o.lines.forEach(function (l) { var p = product(BY.state, l.pid); if (p) BY.inventory.setStock(p, Math.max(0, p.stock - l.qty), true); });
    }
    if (triggers(o)) BY.notifications.sendOrder(o, true);
    BY.change('order');
    return o;
  }

  function setStatus(o, status) {
    if (o.status === status) return;
    o.status = status; o.modified = Date.now();
    if ((status === 'processing' || status === 'completed') && !o.paid) o.paid = Date.now();
    if (!o.delivery && triggers(o)) BY.notifications.sendOrder(o);
    else if (o.delivery) BY.toast('تغییر وضعیت فاکتور تکراری نمی‌فرستد.');
    BY.change('order');
  }

  /* ---------- UI ---------- */
  var dlg;
  function readForm() {
    var items = BY.$$('[data-line]', dlg).map(function (inp) { return { pid: +inp.getAttribute('data-line'), qty: +BY.en(inp.value) || 0 }; }).filter(function (i) { return i.qty > 0; });
    return {
      items: items, customer: +BY.$('#os-customer', dlg).value, shipping: BY.$('#os-ship', dlg).value, payment: BY.$('#os-pay', dlg).value,
      coupon: BY.$('#os-coupon', dlg).value, note: BY.$('#os-note', dlg).value, tax: BY.$('#os-tax', dlg).checked
    };
  }
  function updateCalc() {
    var spec = readForm(), c = calc(spec, BY.state), box = BY.$('.by-calc', dlg);
    var warn = spec.items.filter(function (i) { var p = product(BY.state, i.pid); return p && i.qty > p.stock; }).length;
    box.innerHTML = '<div><span>جمع کالاها پیش از تخفیف</span><b>' + BY.money(c.subtotal) + '</b></div>' +
      '<div><span>تخفیف کالاها' + (c.coupon.code ? ' (' + c.coupon.code + ')' : '') + '</span><b>' + BY.money(c.discount) + '</b></div>' +
      '<div><span>هزینه ارسال • ' + BY.esc(c.shipName) + '</span><b>' + BY.money(c.shipping) + '</b></div>' +
      '<div><span>کل مالیات</span><b>' + BY.money(c.tax) + '</b></div>' +
      '<div class="tot"><span>مبلغ نهایی سفارش</span><b data-total>' + BY.money(c.total) + '</b></div>' +
      (warn ? '<small>تعداد بیشتر از موجودی است؛ موجودی کالا صفر می‌شود.</small>' : '');
    var pay = find(BY.data.payments, 'key', spec.payment), st = pay.status;
    var will = triggers({ status: st, cod: !!pay.cod });
    BY.$('[data-will]', dlg).textContent = 'وضعیت سفارش: ' + BY.statusName(st) + ' • ' + (will ? 'طبق تنظیمات «زمان ارسال سفارش» به بله فرستاده می‌شود.' : 'با تنظیمات فعلی «زمان ارسال سفارش» اعلانی ارسال نمی‌شود.');
  }
  function open(preset) {
    var d = BY.data;
    var firstAvailable = BY.state.products.find(function (p) { return p.stock > 0; });
    BY.$('.by-lines', dlg).innerHTML = BY.state.products.map(function (p) {
      var q = preset ? (preset[p.id] || 0) : (p === firstAvailable ? 1 : 0);
      return '<label class="by-line"><span>' + BY.esc(p.name) + ' <span class="chip">' + BY.money(p.price) + '</span> <span class="chip">موجودی ' + BY.num(p.stock) + '</span></span>' +
        '<input type="number" min="0" max="99" inputmode="numeric" value="' + q + '" data-line="' + p.id + '" aria-label="تعداد ' + BY.esc(p.name) + '"></label>';
    }).join('');
    updateCalc();
    dlg.showModal();
  }
  function random() {
    var ps = BY.state.products.filter(function (p) { return p.stock > 0; });
    if (!ps.length) ps = BY.state.products;
    var p = ps[Math.floor(Math.random() * ps.length)], items = [{ pid: p.id, qty: 1 + Math.floor(Math.random() * 2) }];
    var q = ps[Math.floor(Math.random() * ps.length)]; if (q !== p && Math.random() > .4) items.push({ pid: q.id, qty: 1 });
    var d = BY.data;
    return place({ items: items, customer: Math.floor(Math.random() * d.customers.length), shipping: d.shipping[Math.floor(Math.random() * 3)].key,
      payment: Math.random() > .25 ? 'online' : 'cod', coupon: Math.random() > .6 ? 'DEMO10' : '', note: d.notes[Math.floor(Math.random() * d.notes.length)], tax: false });
  }

  function init() {
    dlg = BY.$('#by-order');
    var d = BY.data;
    BY.$('#os-customer', dlg).innerHTML = d.customers.map(function (c, i) { return '<option value="' + i + '">' + BY.esc(c.name + ' • ' + c.city) + '</option>'; }).join('');
    BY.$('#os-ship', dlg).innerHTML = d.shipping.map(function (s) { return '<option value="' + s.key + '">' + BY.esc(s.name + ' • ' + BY.money(s.cost)) + '</option>'; }).join('');
    BY.$('#os-pay', dlg).innerHTML = d.payments.map(function (s) { return '<option value="' + s.key + '">' + BY.esc(s.name) + '</option>'; }).join('');
    BY.$('#os-coupon', dlg).innerHTML = d.coupons.map(function (s) { return '<option value="' + s.code + '">' + BY.esc(s.label) + '</option>'; }).join('');
    BY.$('#os-note', dlg).innerHTML = d.notes.map(function (s) { return '<option value="' + BY.esc(s) + '">' + BY.esc(s || 'بدون یادداشت') + '</option>'; }).join('');
    dlg.addEventListener('input', updateCalc);
    dlg.addEventListener('change', updateCalc);
    dlg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.value === 'place') { var o = place(readForm()); if (o) { dlg.close(); BY.toast('سفارش آزمایشی #' + BY.fa(o.number) + ' ثبت شد.'); } }
      if (b.value === 'cancel') dlg.close();
    });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sim]'); if (!b) return;
      var k = b.getAttribute('data-sim');
      if (k === 'order') open();
      if (k === 'random') { var o = random(); if (o) BY.toast('سفارش آزمایشی #' + BY.fa(o.number) + ' ثبت شد.'); }
      if (k === 'status') { var ord = BY.orders.byId(+b.getAttribute('data-id')); if (ord) setStatus(ord, b.getAttribute('data-to')); }
    });
  }

  BY.orders = { build: build, calc: calc, details: details, message: message, place: place, setStatus: setStatus, triggers: triggers, random: random,
    byId: function (id) { for (var i = 0; i < BY.state.orders.length; i++) if (BY.state.orders[i].id === id) return BY.state.orders[i]; return null; },
    sample: function () {
      var o = build({ items: [{ pid: 1, qty: 2 }, { pid: 2, qty: 1 }], customer: 0, shipping: 'post', payment: 'online', coupon: '', note: '', tax: false, created: Date.now() }, JSON.parse(JSON.stringify(BY.state)));
      o.status = 'processing'; o.id = o.number = 1024;
      return o;
    } };
  BY.orderSim = { init: init, open: open };
})();
