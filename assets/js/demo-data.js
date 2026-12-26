/* داده‌های کاملاً ساختگی دمو. هیچ داده یا توکن واقعی در این فایل نیست. */
(function () {
  'use strict';
  window.BY = window.BY || {};
  BY.demoData = function () {
    return {
      store: 'فروشگاه نمونه',
      bot: { username: '@DemoShopBot', name: 'فروشگاه نمونه' },
      chats: [
        { id: '100000001', type: 'private', title: 'مدیر فروشگاه' },
        { id: '100000002', type: 'private', title: 'مسئول بسته‌بندی' },
        { id: '-1000000001', type: 'group', title: 'گروه کارکنان فروش' },
        { id: '-1000000002', type: 'group', title: 'گروه پشتیبانی' },
        { id: '@demo_shop_news', type: 'channel', title: 'کانال اطلاع‌رسانی فروشگاه' },
        { id: '-1000000003', type: 'channel', title: 'کانال خصوصی سفارش‌ها' }
      ],
      products: [
        { id: 1, name: 'دفتر برنامه‌ریزی روزانه', sku: 'DM-101', price: 390000, stock: 12, low: '', color: '#6b8f71', extra: 'رنگ: سبز زیتونی' },
        { id: 2, name: 'خودکار فلزی مدل مات', sku: 'DM-102', price: 280000, stock: 4, low: '', color: '#2e3a46', extra: 'رنگ: مشکی' },
        { id: 3, name: 'ماگ سرامیکی طرح سنتی', sku: 'DM-103', price: 450000, stock: 6, low: 3, color: '#2f6f9f', extra: 'طرح: کاشی آبی' },
        { id: 4, name: 'کیف چرمی دست‌دوز', sku: 'DM-104', price: 1850000, stock: 2, low: '', color: '#8a5a3b', extra: 'رنگ: عسلی' },
        { id: 5, name: 'چراغ مطالعه رومیزی', sku: 'DM-105', price: 1250000, stock: 0, low: '', color: '#c9a227', extra: 'نور: گرم' },
        { id: 6, name: 'جاکلیدی چوبی حکاکی‌شده', sku: 'DM-106', price: 120000, stock: 25, low: '', color: '#a0703f', extra: 'جنس: گردو' }
      ],
      customers: [
        { name: 'مریم نمونه', phone: '۰۹۱۲۰۰۰۰۰۰۱', city: 'تهران', state: 'تهران', address: 'خیابان نمونه، کوچه سرو، پلاک ۱۲، واحد ۳', postcode: '۱۲۳۴۵۶۷۸۹۰' },
        { name: 'علی آزمایشی', phone: '۰۹۱۲۰۰۰۰۰۰۲', city: 'اصفهان', state: 'اصفهان', address: 'خیابان فرضی، بن‌بست یاس، پلاک ۸', postcode: '۸۱۰۰۰۰۰۰۰۰' },
        { name: 'نگار مثال', phone: '۰۹۱۲۰۰۰۰۰۰۳', city: 'شیراز', state: 'فارس', address: 'بلوار نمونه، کوچه ۴، پلاک ۲۱', postcode: '۷۱۰۰۰۰۰۰۰۰' },
        { name: 'رضا ساختگی', phone: '۰۹۱۲۰۰۰۰۰۰۴', city: 'مشهد', state: 'خراسان رضوی', address: 'خیابان تست، نبش کوچه ۷، پلاک ۵', postcode: '۹۱۰۰۰۰۰۰۰۰' }
      ],
      shipping: [
        { key: 'post', name: 'پست پیشتاز', cost: 60000 },
        { key: 'courier', name: 'پیک شهری', cost: 85000 },
        { key: 'free', name: 'ارسال رایگان', cost: 0 },
        { key: 'pickup', name: 'تحویل حضوری', cost: 0 }
      ],
      payments: [
        { key: 'online', name: 'پرداخت آنلاین', status: 'processing' },
        { key: 'cod', name: 'پرداخت در محل', status: 'on-hold', cod: true },
        { key: 'bacs', name: 'کارت به کارت', status: 'on-hold' }
      ],
      coupons: [
        { code: '', label: 'بدون کوپن', pct: 0 },
        { code: 'DEMO10', label: 'DEMO10 • ده درصد', pct: 10 },
        { code: 'WELCOME5', label: 'WELCOME5 • پنج درصد', pct: 5 }
      ],
      notes: ['', 'لطفاً بسته‌بندی کادویی شود.', 'قبل از ارسال تماس بگیرید.', 'زنگ واحد خراب است؛ تماس بگیرید.']
    };
  };
  BY.defaultState = function () {
    var d = BY.demoData();
    return {
      v: 1,
      bot: { verified: true, at: Date.now() - 3600 * 1000 * 5 },
      token: true,
      settings: {
        on: true, chat_id: '100000001', send_invoice: true, summary: '0', group_approval: '', include_on_hold: false,
        processing: true, completed: true, cod: true, contact: true, address: true, notes: true, link: true,
        extra_fields: '',
        routes: [
          { name: 'گروه کارکنان فروش', id: '-1000000001', active: true, full: true, stock: false },
          { name: 'کانال اطلاع‌رسانی', id: '@demo_shop_news', active: true, full: false, stock: false },
          { name: 'مسئول بسته‌بندی', id: '100000002', active: false, full: false, stock: true }
        ],
        management: '100000001', inventory: '', sales: '', reuse: false, approved: [],
        stock: true, low: true, out: true, restock: true, limit: '',
        daily: true, weekly: true, monthly: false, stalled: true, time: '08:00', stalled_hours: 24,
        theme: 'ocean', accent: '', logo: '', stamp: '', signature: '', thumbs: false, jalali: true,
        footer: 'از خرید شما سپاسگزاریم', intro: ''
      },
      products: d.products.map(function (p) { return Object.assign({ level: null }, p); }),
      orders: [],
      nextOrder: 1024,
      messages: {},
      failNext: false,
      stockResult: '', digestResult: '',
      tab: 'home'
    };
  };
})();
