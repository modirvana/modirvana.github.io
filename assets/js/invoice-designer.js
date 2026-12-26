/* طراحی و ساخت تصویر فاکتور در مرورگر؛ برگردان چیدمان layout_jpeg افزونه (عرض ۱۲۰۰ پیکسل) روی Canvas */
(function () {
  'use strict';
  var BY = window.BY;
  var THEMES = {
    ocean: ['#103850', '#007b78', '#e4f6f2', '#97f0d7', '#205065'],
    paper: ['#303030', '#333333', '#eeeeee', '#ffffff', '#303030'],
    forest: ['#103f29', '#13613e', '#e6f7dd', '#ffdc86', '#317252'],
    iris: ['#292050', '#6944bf', '#f0ebff', '#d7c8ff', '#463871'],
    clay: ['#4c2631', '#a64032', '#ffefe8', '#ffbe94', '#743c42']
  };
  BY.THEME_NAMES = { ocean: 'دریایی', iris: 'زنبق', clay: 'مسی', paper: 'کاغذی', forest: 'جنگلی' };
  var PT = 4 / 3; /* GD point size to CSS pixels */
  var INK = '#172b3b', GRAY = '#536779', RULE = '#dce6eb';
  var scratch = document.createElement('canvas').getContext('2d');
  var imgCache = {};
  var fontsReady = null;

  function fonts() {
    if (!fontsReady) {
      fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 32px ByVazir', 'فاکتور'), document.fonts.load('500 32px ByVazir', 'فاکتور')]).catch(function () {}) : Promise.resolve();
    }
    return fontsReady;
  }
  function font(ctx, size, bold) { ctx.font = (bold ? 800 : 500) + ' ' + (size * PT).toFixed(1) + 'px ByVazir, Tahoma, sans-serif'; }
  function extent(text, size, bold) { font(scratch, size, bold); scratch.direction = 'rtl'; return Math.ceil(scratch.measureText(text).width); }
  function lines(text, width, size, bold) {
    var out = [], cur = '';
    String(text).split(/\s+/).filter(Boolean).forEach(function (w) {
      var next = (cur + ' ' + w).trim();
      if (extent(next, size, bold) <= width) { cur = next; return; }
      if (cur) out.push(cur);
      cur = w;
      if (extent(w, size, bold) <= width) return;
      cur = '';
      Array.from(w).forEach(function (ch) { if (extent(cur + ch, size, bold) > width) { out.push(cur); cur = ''; } cur += ch; });
    });
    if (cur) out.push(cur);
    return out;
  }
  function label(ctx, text, x, y, width, size, color, bold, align) {
    text = String(text || ''); if (!text) return;
    var len = extent(text, size, bold);
    while (len > width && size > 11) len = extent(text, --size, bold);
    if (len > width) {
      var chars = Array.from(text).slice(-160);
      do { chars.shift(); text = '…' + chars.join(''); len = extent(text, size, bold); } while (chars.length && len > width);
    }
    if (!align || align === 'right') x += width - len; else if (align === 'center') x += Math.floor((width - len) / 2);
    font(ctx, size, bold); ctx.fillStyle = color; ctx.direction = 'rtl'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, x, y);
  }
  function rounded(ctx, x1, y1, x2, y2, r, color) {
    ctx.fillStyle = color; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x1, y1, x2 - x1, y2 - y1, r); else ctx.rect(x1, y1, x2 - x1, y2 - y1);
    ctx.fill();
  }
  function rect(ctx, x1, y1, x2, y2, color) { ctx.fillStyle = color; ctx.fillRect(x1, y1, x2 - x1 + 1, y2 - y1 + 1); }
  function contactLines(rows) {
    var name = [], address = [], contact = [], extra = [];
    rows.forEach(function (row) {
      var i = row.indexOf(': '), key = i > -1 ? row.slice(0, i) : row, val = i > -1 ? row.slice(i + 2) : '';
      if (['نام و نام خانوادگی', 'شرکت'].indexOf(key) > -1) name.push(val);
      else if (['کشور', 'استان', 'شهر', 'نشانی', 'ادامه نشانی'].indexOf(key) > -1) address.push(val);
      else if (['شماره تماس', 'کد پستی'].indexOf(key) > -1) contact.push(row);
      else extra.push(i > -1 ? row : row);
    });
    return [name.join('   |   '), address.filter(function (v, i, a) { return a.indexOf(v) === i; }).join('، '), contact.join('     |     ')].filter(Boolean).concat(extra);
  }

  /* layout_pages */
  function pages(det) {
    var sections = JSON.parse(JSON.stringify(det.sections)), rows = [], info = {}, meta = [];
    (sections['اطلاعات سفارش'] || []).forEach(function (f) { var i = f.indexOf(': '); info[f.slice(0, i)] = f.slice(i + 2); });
    delete sections['اطلاعات سفارش']; delete sections['اقلام سفارش'];
    ['روش پرداخت', 'روش ارسال', 'تاریخ پرداخت'].forEach(function (k) { if (info[k]) meta.push(k + ': ' + info[k]); });
    lines(meta.join('    |    '), 1040, 20).forEach(function (l) { rows.push(['meta', 54, l]); });
    ['مشتری و نشانی صورتحساب', 'گیرنده و نشانی ارسال'].forEach(function (k) {
      if (sections[k] && sections[k].length) {
        rows.push(['title', 67, k]);
        contactLines(sections[k]).forEach(function (v) { lines(v, 1030, 22).forEach(function (l) { rows.push(['contact', 48, l]); }); });
      }
      delete sections[k];
    });
    var thumbs = det.style.thumbs && !det.summary;
    if (det.products.length) {
      rows.push(['columns', 98]);
      det.products.forEach(function (it, idx) {
        var names = lines(it.name, thumbs ? 370 : 435, 22, true); if (!names.length) names = ['—'];
        var extras = lines((it.extras || []).join('   |   '), 1020, 18);
        rows.push(['item', 61, names.shift(), [it.qty, it.unit, it.amount], idx + 1, thumbs ? it : null]);
        names.forEach(function (l) { rows.push(['name', 45, l]); });
        extras.forEach(function (l) { rows.push(['extra', 41, l]); });
      });
      rows.push(['hint', 50, 'قیمت واحد پیش از تخفیف و مبلغ ردیف پس از تخفیف، هر دو بدون مالیات هستند.']);
    }
    var summary = sections['خلاصه مالی'] || []; delete sections['خلاصه مالی'];
    Object.keys(sections).forEach(function (n) {
      if (sections[n] && sections[n].length) {
        rows.push(['title', 67, n]);
        sections[n].forEach(function (t) { lines(t, 1030, 21).forEach(function (l) { rows.push(['contact', 48, l]); }); });
      }
    });
    rows.push(['divider', 32]);
    summary.forEach(function (f) { var i = f.indexOf(': '); if (f.slice(0, i) !== 'مبلغ نهایی سفارش') rows.push(['money', 49, f.slice(0, i), f.slice(i + 2)]); });
    rows.push(['total', 130, det.total]);
    if (det.style.stamp || det.style.signature) rows.push(['marks', 120, '']);
    var out = [], page = [], used = 0;
    rows.forEach(function (row, i) {
      var need = row[1];
      if (['title', 'columns', 'item', 'divider'].indexOf(row[0]) > -1 || (rows[i + 1] && rows[i + 1][0] === 'total')) need += rows[i + 1] ? rows[i + 1][1] : 0;
      if (row[0] === 'money' && rows[i + 2] && rows[i + 2][0] === 'total') need += rows[i + 1][1] + rows[i + 2][1];
      if (page.length && used + need > 1410) {
        out.push(page); page = []; used = 0;
        if (['item', 'extra', 'name'].indexOf(row[0]) > -1) { page.push(['columns', 98]); used = 98; }
      }
      page.push(row); used += row[1];
    });
    out.push(page);
    return out.map(function (body) { return { info: info, body: body }; });
  }

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; });
    return imgCache[src];
  }
  function darkPlate(img) {
    try {
      var c = document.createElement('canvas'), w = c.width = 40, h = c.height = 40, x = c.getContext('2d');
      x.drawImage(img, 0, 0, w, h); var d = x.getImageData(0, 0, w, h).data, sum = 0, n = 0;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 40) { sum += (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000; n++; }
      return n && sum / n > 215;
    } catch (e) { return false; }
  }
  function fit(ctx, img, x, y, w, h) { if (!img) return; var s = Math.min(w / img.width, h / img.height); ctx.drawImage(img, x, y, Math.max(1, img.width * s), Math.max(1, img.height * s)); }

  /* layout_jpeg */
  function draw(det, rows, page, count, imgs) {
    var theme = det.style.theme || 'ocean', t = THEMES[theme] || THEMES.ocean;
    var navy = t[0], accent = det.style.accent || t[1], pale = t[2], bright = t[3], wave = t[4];
    var height = 417 + rows.body.reduce(function (a, r) { return a + r[1]; }, 0);
    var cv = document.createElement('canvas'); cv.width = 1200; cv.height = height;
    var ctx = cv.getContext('2d');
    rect(ctx, 0, 0, 1199, height, '#ffffff');
    rect(ctx, 0, 0, 1199, 195, navy);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1200, 196); ctx.clip(); ctx.strokeStyle = wave; ctx.lineWidth = 1;
    for (var i = 0; i < 25; i++) {
      ctx.beginPath();
      if (theme === 'forest') { ctx.moveTo(320 + i * 13, 0); ctx.lineTo(480 + i * 13, 195); }
      else { ctx.ellipse(377 + i * 3, -120, (330 + 20 * i) / 2, (383 + 20 * i) / 2, 0, 27 * Math.PI / 180, 154 * Math.PI / 180); }
      ctx.stroke();
    }
    ctx.restore();
    rect(ctx, 0, 196, 1199, 320, '#ffffff');
    var titleColor = '#ffffff', left = 625, align = 'right';
    if (theme === 'paper') { rect(ctx, 0, 0, 1199, 195, '#ffffff'); rect(ctx, 64, 188, 1136, 188, INK); titleColor = navy; bright = INK; left = 365; align = 'center'; }
    else if (theme === 'iris') { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1200, 196); ctx.clip(); ctx.fillStyle = accent; ctx.beginPath(); ctx.ellipse(395, -290, 705, 402.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); left = 425; align = 'center'; }
    else if (theme === 'clay') { rect(ctx, 0, 0, 363, 195, pale); rect(ctx, 0, 0, 23, height, accent); rect(ctx, 363, 0, 382, 195, accent); }
    else if (theme === 'forest') { rect(ctx, 1160, 0, 1199, height, navy); rect(ctx, 0, 0, 340, 195, wave); left = 510; }
    rect(ctx, 1128, 47, 1136, 149, bright);
    label(ctx, 'فاکتور فروش', left, 96, 470, 43, titleColor, true, align);
    label(ctx, det.store, left - 62, 151, 595, 23, bright, true, align);
    if (imgs.logo) {
      var lg = imgs.logo, s = Math.min(207 / lg.width, 78 / lg.height), w = Math.max(1, Math.round(lg.width * s)), h = Math.max(1, Math.round(lg.height * s));
      rounded(ctx, 61, 43, 314, 153, 19, darkPlate(lg) ? navy : '#ffffff');
      ctx.drawImage(lg, 61 + Math.floor((253 - w) / 2), 43 + Math.floor((110 - h) / 2), w, h);
    } else {
      rounded(ctx, 66, 54, 154, 142, 20, navy);
      ctx.strokeStyle = bright; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(110, 93, 15, 20, 0, Math.PI, Math.PI * 2); ctx.stroke();
      rounded(ctx, 80, 90, 140, 134, 6, bright);
      ctx.strokeStyle = navy; ctx.beginPath(); ctx.ellipse(110, 106, 10, 9.5, 0, 0, Math.PI); ctx.stroke(); ctx.lineWidth = 1;
    }
    var info = rows.info, stats = [['شماره سفارش', det.number], ['تاریخ ثبت', info['تاریخ ثبت'] || '—'], ['وضعیت سفارش', info['وضعیت'] || '—']];
    var x = 788;
    stats.forEach(function (kv) {
      label(ctx, kv[0], x + 52, 243, 293, 19, GRAY);
      label(ctx, kv[1], x + 52, 292, 293, 25, x === 68 ? accent : INK, true);
      if (x > 68) rect(ctx, x + 38, 230, x + 38, 293, RULE);
      x -= 360;
    });
    var y = 316;
    rows.body.forEach(function (row) {
      var type = row[0], text = row[2] || '';
      switch (type) {
        case 'meta': rounded(ctx, 62, y, 1138, y + 53, 10, '#f3f7fa'); label(ctx, text, 80, y + 36, 1040, 20, GRAY); break;
        case 'title':
          if (theme === 'iris') rounded(ctx, 62, y + 13, 1138, y + 64, 20, pale);
          if (theme === 'paper') rect(ctx, 62, y + 61, 1138, y + 61, INK);
          if (theme === 'forest') rect(ctx, 854, y + 14, 1138, y + 64, pale);
          rect(ctx, 1126, y + 27, 1135, y + 56, accent);
          label(ctx, text, 68, y + 52, 1038, 23, accent, true); break;
        case 'contact': label(ctx, text, 68, y + 35, 1065, 22, INK); break;
        case 'columns':
          rounded(ctx, 62, y + 28, 1138, y + 97, 13, navy);
          [['شرح کالا', 616, 488], ['تعداد', 501, 98], ['قیمت واحد', 274, 213], ['مبلغ ردیف', 78, 181]].forEach(function (c) { label(ctx, c[0], c[1], y + 74, c[2], 21, '#ffffff', true, c[1] > 600 ? 'right' : 'center'); });
          break;
        case 'item':
          if (row[4] > 1) rect(ctx, 68, y + 6, 1132, y + 6, RULE);
          rounded(ctx, 1085, y + 18, 1130, y + 59, 9, pale);
          label(ctx, BY.fa(row[4]), 1085, y + 47, 45, 18, accent, true, 'center');
          if (row[5]) { rounded(ctx, 617, y + 6, 665, y + 54, 10, row[5].color || pale); label(ctx, Array.from(row[5].name)[0], 617, y + 40, 48, 20, '#ffffff', true, 'center'); }
          label(ctx, text, row[5] ? 675 : 615, y + 49, row[5] ? 389 : 449, 22, INK, true);
          [[501, 98], [274, 213], [68, 196]].forEach(function (c, i) { label(ctx, row[3][i], c[0], y + 49, c[1], 20, INK, i !== 1, 'center'); });
          break;
        case 'name': label(ctx, text, 615, y + 32, 449, 22, INK, true); break;
        case 'extra': label(ctx, text, 65, y + 25, 1062, 18, GRAY); break;
        case 'hint': label(ctx, text, 68, y + 34, 1064, 17, GRAY); break;
        case 'divider': for (var dx = 65; dx < 1130; dx += 17) rect(ctx, dx, y + 14, dx + 8, y + 15, '#b9cbd3'); break;
        case 'money': label(ctx, text, 415, y + 34, 716, 21, GRAY); label(ctx, row[3], 70, y + 34, 332, 22, INK, true, 'left'); break;
        case 'marks': fit(ctx, imgs.stamp, 160, y + 8, 205, 105); fit(ctx, imgs.signature, 520, y + 8, 205, 105); break;
        case 'total':
          rounded(ctx, 61, y + 17, 1139, y + 124, 17, pale);
          label(ctx, 'مبلغ نهایی سفارش', 710, y + 83, 389, 26, navy, true);
          label(ctx, text, 100, y + 88, 600, 36, accent, true, 'left'); break;
      }
      y += row[1];
    });
    label(ctx, det.style.footer || '', 310, height - 43, 820, 18, GRAY);
    label(ctx, 'صفحه ' + BY.fa(page) + ' از ' + BY.fa(count), 68, height - 43, 215, 18, GRAY, false, 'left');
    rect(ctx, 0, height - 8, 1199, height, accent);
    return cv;
  }

  function render(det) {
    return fonts().then(function () {
      return Promise.all([loadImg(det.style.logo), loadImg(det.style.stamp), loadImg(det.style.signature)]);
    }).then(function (im) {
      var imgs = { logo: im[0], stamp: im[1], signature: im[2] }, ps = pages(det);
      return ps.map(function (rows, i) { return draw(det, rows, i + 1, ps.length, imgs); });
    });
  }
  function toDataURL(det, page, q) {
    return render(det).then(function (cvs) { var c = cvs[(page || 1) - 1] || cvs[0]; return q ? c.toDataURL('image/jpeg', q) : c.toDataURL('image/png'); });
  }

  /* ---------- exports ---------- */
  function sampleDet() { return BY.orders.details(BY.orders.sample(), { sample: true }); }
  function loadJsPDF() {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    return new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = 'assets/vendor/jspdf.umd.min.js';
      s.onload = function () { res(window.jspdf); }; s.onerror = rej; document.head.appendChild(s);
    });
  }
  function exportPNG(det, name) {
    return render(det).then(function (cvs) {
      cvs.forEach(function (c, i) { BY.download(c.toDataURL('image/png'), (name || 'invoice') + (cvs.length > 1 ? '-' + (i + 1) : '') + '.png'); });
      BY.toast('فایل PNG فاکتور ساخته شد.');
    });
  }
  function exportPDF(det, name) {
    return Promise.all([loadJsPDF(), render(det)]).then(function (r) {
      var pdf = new r[0].jsPDF({ unit: 'mm', format: 'a4', compress: true });
      r[1].forEach(function (c, i) {
        if (i) pdf.addPage();
        var sc = Math.min(190 / c.width, 270 / c.height), w = c.width * sc;
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', (210 - w) / 2, 8, w, c.height * sc);
      });
      pdf.save((name || 'invoice') + '.pdf');
      BY.toast('فایل PDF فاکتور ساخته شد.');
    }).catch(function () { BY.toast('ساخت فایل ممکن نشد. از ذخیره PDF در پنجره چاپ استفاده کنید.', true); });
  }
  function print(det, a5) {
    return render(det).then(function (cvs) {
      var area = BY.$('.print-area'); area.innerHTML = '';
      var st = BY.$('#print-size'); st.textContent = a5 ? '@page{size:A5;margin:6mm}@media print{.print-area img{max-height:196mm}}' : '@page{size:A4;margin:9mm}';
      var loads = cvs.map(function (c) { var i = new Image(); i.alt = 'فاکتور'; i.src = c.toDataURL('image/jpeg', 0.92); area.appendChild(i); return i.decode ? i.decode().catch(function () {}) : Promise.resolve(); });
      return Promise.all(loads).then(function () { window.print(); });
    });
  }
  BY.exportInvoice = function (kind, det, name) {
    det = det || sampleDet(); name = name || 'modirvana-invoice';
    if (kind === 'png') return exportPNG(det, name);
    if (kind === 'pdf') return exportPDF(det, name);
    if (kind === 'a4') return print(det, false);
    if (kind === 'a5') return print(det, true);
  };

  /* ---------- design tab ---------- */
  var pending = 0;
  function preview() {
    var pg = BY.$('[data-page="design"]'); if (pg && pg.hidden) return;
    clearTimeout(pending);
    pending = setTimeout(function () {
      var img = BY.$('#by-invoice'); if (!img) return;
      var det = sampleDet();
      render(det).then(function (cvs) {
        img.src = cvs[0].toDataURL('image/jpeg', 0.9);
        var pc = BY.$('[data-pagecount]'); if (pc) pc.textContent = cvs.length > 1 ? BY.fa(cvs.length) + ' صفحه' : '';
      });
      var out = BY.$('#by-intro');
      if (out) {
        var o = BY.orders.sample(), tpl = BY.state.settings.intro;
        out.textContent = tpl ? 'نمونه • ' + tpl.replace(/\{number\}/g, det.number).replace(/\{total\}/g, det.total).replace(/\{name\}/g, BY.state.settings.contact ? 'مریم نمونه' : '').replace(/\{phone\}/g, BY.state.settings.contact ? '۰۹۱۲۰۰۰۰۰۰۱' : '').replace(/\{address\}/g, BY.state.settings.address ? 'خیابان نمونه' : '').replace(/\{products\}/g, o.lines.map(function (l) { return l.name; }).join('، ')).replace(/\{payment\}/g, o.payName).replace(/\{delivery\}/g, o.shipName).replace(/\{tracking\}/g, '').replace(/\{date\}/g, BY.date(o.created)) : '';
      }
    }, 120);
  }
  function shrink(file) {
    return new Promise(function (res, rej) {
      if (!/^image\//.test(file.type)) return rej(new Error('type'));
      var fr = new FileReader();
      fr.onload = function () {
        var i = new Image();
        i.onload = function () {
          var m = 600, s = Math.min(1, m / Math.max(i.width, i.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(i.width * s)); c.height = Math.max(1, Math.round(i.height * s));
          c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/png'));
        };
        i.onerror = rej; i.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }
  function init() {
    var page = BY.$('[data-page="design"]'), file = BY.$('#by-file'), target = '';
    page.addEventListener('click', function (e) {
      var b = e.target.closest('[data-media]'); if (b) {
        target = b.closest('[data-key]').getAttribute('data-key');
        if (b.getAttribute('data-media') === 'choose') { file.value = ''; file.click(); }
        else { BY.state.settings[target] = ''; BY.change('settings'); BY.toast('تصویر حذف شد.'); }
      }
      if (e.target.closest('#by-reset')) { BY.state.settings.accent = ''; BY.change('settings'); }
      var ex = e.target.closest('[data-export]'); if (ex) BY.exportInvoice(ex.getAttribute('data-export'));
      if (e.target.closest('#by-invoice')) BY.lightbox(BY.$('#by-invoice').src, 'پیش‌نمایش فاکتور');
    });
    file.addEventListener('change', function () {
      var f = file.files[0]; if (!f || !target) return;
      if (f.size > 5 * 1024 * 1024) return BY.toast('حجم تصویر زیاد است. تصویر کوچک‌تر انتخاب کنید.', true);
      shrink(f).then(function (url) { BY.state.settings[target] = url; BY.change('settings'); BY.toast('تصویر در مرورگر شما قرار گرفت و جایی بارگذاری نشد.'); })
        .catch(function () { BY.toast('این فایل تصویر معتبر نیست.', true); });
    });
    BY.on('change', function (w) { if (w === 'settings' || w === 'init' || w === 'reset') preview(); });
  }
  function renderShowcase() {
    var strip = BY.$('.themes-strip');
    var base = BY.orders.sample();
    var det0 = BY.orders.details(base, { sample: true });
    var one = function (k) {
      var det = JSON.parse(JSON.stringify(det0)); det.style = { theme: k, accent: '', footer: 'از خرید شما سپاسگزاریم' };
      return render(det).then(function (c) {
        var url = c[0].toDataURL('image/jpeg', 0.8);
        var img = strip && BY.$('img[data-theme="' + k + '"]', strip); if (img) img.src = url;
        if (k === 'ocean' && !heroDone) { heroDone = true; var h = BY.$('#hero-invoice'); if (h) h.src = url; var p = BY.$('#hero-phone-img'); if (p) p.src = url; var cap = BY.$('#hero-phone-cap'); if (cap) cap.innerHTML = BY.esc('فاکتور سفارش ' + det.number + ' | ' + det.store) + '<br>' + BY.esc('مبلغ نهایی: ' + det.total); }
      });
    };
    var heroDone = true; /* تصویر بالای صفحه از پیش با همین موتور ساخته شده است */
    var rest = function () { var ks = Object.keys(BY.THEME_NAMES), i = 0; (function next() { if (i < ks.length) one(ks[i++]).then(function () { setTimeout(next, 30); }); })(); };
    if (strip && 'IntersectionObserver' in window) { var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); rest(); } }, { rootMargin: '400px' }); io.observe(strip); } else rest();
    if (strip) strip.addEventListener('click', function (e) {
      var c = e.target.closest('[data-pick]'); if (!c) return;
      BY.state.settings.theme = c.getAttribute('data-pick'); BY.state.settings.accent = ''; BY.change('settings');
      BY.dashboard.go('design'); BY.$('#demo').scrollIntoView({ behavior: 'smooth' });
    });
  }

  BY.invoice = { init: init, render: render, pages: pages, pageCount: function (det) { return pages(det).length; }, toDataURL: toDataURL, preview: preview, renderShowcase: renderShowcase, THEMES: THEMES };
})();
