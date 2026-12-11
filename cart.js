/* سلة الطلب — سكربت مشترك لكل النسخ التجريبية */
(function () {
  'use strict';
  var CFG = window.CART_CFG || {};
  var KEY = 'cart:' + (CFG.store || 'demo');
  var site = CFG.site || '';

  var state = { items: [], branch: (CFG.branches && CFG.branches.length) ? CFG.branches[0] : '' };

  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var p = JSON.parse(raw);
      if (p && Array.isArray(p.items)) {
        state.items = p.items.filter(function (i) {
          return i && typeof i.name === 'string' && i.name && i.qty > 0;
        }).map(function (i) {
          return {
            name: i.name,
            price: (typeof i.price === 'number' && isFinite(i.price)) ? i.price : null,
            qty: Math.max(1, Math.min(99, i.qty | 0))
          };
        });
      }
      if (p && typeof p.branch === 'string' && p.branch) state.branch = p.branch;
    }
  } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  function qty() { return state.items.reduce(function (a, i) { return a + i.qty; }, 0); }
  function sum() { return state.items.reduce(function (a, i) { return a + (i.price == null ? 0 : i.price * i.qty); }, 0); }
  function hasUnpriced() { return state.items.some(function (i) { return i.price == null; }); }
  function fmt(n) {
    var r = Math.round(n * 100) / 100;
    var s = (r % 1 === 0) ? String(r) : r.toFixed(2);
    if (CFG.digits === 'ar') s = s.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); });
    return s;
  }
  function ltr(n) { return '<span dir="ltr">' + fmt(n) + '</span>'; }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function orderText() {
    var out = [];
    out.push('السلام عليكم، أبغى أطلب من ' + site + ':');
    state.items.forEach(function (i) {
      out.push('- ' + i.qty + ' × ' + i.name + ' — ' + (i.price == null ? 'السعر من الفرع' : fmt(i.price * i.qty) + ' ر.س'));
    });
    if (state.branch) out.push('الفرع: ' + state.branch);
    else if (CFG.place) out.push('الموقع: ' + CFG.place);
    if (sum() > 0) out.push('الإجمالي: ' + fmt(sum()) + ' ر.س');
    if (hasUnpriced()) out.push('ملاحظة: المنتجات المعلّمة «السعر من الفرع» يُحدَّد سعرها من الفرع.');
    return out.join('\n');
  }

  /* ---------- UI ---------- */
  var bar = document.createElement('div');
  bar.className = 'cart-bar';
  bar.innerHTML = '<button type="button" class="cart-open" id="cartOpen" aria-haspopup="dialog">'
    + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1.2 11.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7Z"/><path d="M9 7V5.6A3 3 0 0 1 12 3a3 3 0 0 1 3 2.6V7"/></svg>'
    + '<span class="c-lbl">السلة</span>'
    + '<span class="c-n" id="cartCount">0</span>'
    + '<span class="c-t" id="cartSum"></span></button>';

  var sheet = document.createElement('div');
  sheet.className = 'cart-sheet';
  sheet.innerHTML = '<div class="cart-scrim" data-close></div>'
    + '<div class="cart-panel" role="dialog" aria-modal="true" aria-label="سلة الطلب">'
    + '<div class="cart-head"><h2>سلة الطلب</h2><button type="button" class="cart-x" data-close aria-label="إغلاق">إغلاق ✕</button></div>'
    + '<ul class="cart-lines" id="cartLines"></ul>'
    + '<div class="cart-foot">'
    + ((CFG.branches && CFG.branches.length) ? '<label class="cart-branch"><span>الفرع</span><select id="cartBranch"></select></label>' : '')
    + '<div class="cart-total"><span>الإجمالي</span><b id="cartTotal"></b></div>'
    + '<p class="cart-hint" id="cartHint"></p>'
    + '<div class="cart-actions" id="cartActions"></div>'
    + '</div></div>';

  var toastEl = document.createElement('div');
  toastEl.className = 'cart-toast';
  toastEl.setAttribute('role', 'status');

  document.body.appendChild(bar);
  document.body.appendChild(sheet);
  document.body.appendChild(toastEl);

  var elOpen = document.getElementById('cartOpen');
  var elCount = document.getElementById('cartCount');
  var elSum = document.getElementById('cartSum');
  var elLines = document.getElementById('cartLines');
  var elTotal = document.getElementById('cartTotal');
  var elHint = document.getElementById('cartHint');
  var elActions = document.getElementById('cartActions');
  var elBranch = document.getElementById('cartBranch');
  var toastTimer = null;

  if (elBranch) {
    CFG.branches.forEach(function (b) {
      var o = document.createElement('option');
      o.value = b; o.textContent = b;
      elBranch.appendChild(o);
    });
    if (state.branch) elBranch.value = state.branch;
    elBranch.addEventListener('change', function () {
      state.branch = elBranch.value; save(); render();
    });
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1700);
  }

  function add(name, price) {
    var hit = null;
    state.items.forEach(function (i) { if (i.name === name && i.price === price) hit = i; });
    if (hit) hit.qty = Math.min(99, hit.qty + 1);
    else state.items.push({ name: name, price: price, qty: 1 });
    save(); render();
    toast('أُضيف للسلة: ' + name);
  }

  function step(idx, d) {
    var it = state.items[idx];
    if (!it) return;
    it.qty += d;
    if (it.qty < 1) state.items.splice(idx, 1);
    save(); render();
  }

  function drop(idx) {
    state.items.splice(idx, 1);
    save(); render();
  }

  function render() {
    var n = qty(), t = sum();
    elCount.innerHTML = fmt(n);
    elSum.innerHTML = t > 0 ? ltr(t) + ' ر.س' : '';

    if (!state.items.length) {
      elLines.innerHTML = '<li class="cart-empty">السلة فاضية — أضف اللي تبغاه من المنيو.</li>';
      elTotal.innerHTML = '—';
      elHint.textContent = '';
      elActions.innerHTML = '';
      return;
    }

    var rows = '';
    state.items.forEach(function (i, idx) {
      rows += '<li class="cart-line">'
        + '<div class="cl-top"><span class="cl-name">' + esc(i.name) + '</span>'
        + '<span class="cl-price">' + (i.price == null ? 'السعر من الفرع' : ltr(i.price * i.qty) + ' ر.س') + '</span></div>'
        + '<div class="cl-bot"><div class="cl-qty">'
        + '<button type="button" class="q" data-act="dec" data-idx="' + idx + '" aria-label="أنقص كمية ' + esc(i.name) + '">−</button>'
        + '<b>' + fmt(i.qty) + '</b>'
        + '<button type="button" class="q" data-act="inc" data-idx="' + idx + '" aria-label="زد كمية ' + esc(i.name) + '">+</button>'
        + '</div>'
        + '<button type="button" class="cl-del" data-act="del" data-idx="' + idx + '">حذف</button></div></li>';
    });
    elLines.innerHTML = rows;

    elTotal.innerHTML = t > 0 ? ltr(t) + ' ر.س' : '<span class="cart-tbd">يُحدَّد من الفرع</span>';
    elHint.textContent = hasUnpriced()
      ? (t > 0 ? 'الأسعار المعلّمة «السعر من الفرع» ما تنحسب في الإجمالي، ويحددها الفرع.'
               : 'الأسعار تُحدَّد من الفرع.')
      : 'الإجمالي شامل كل المنتجات في السلة.';

    var acts = '';
    acts += '<button type="button" class="cart-send" id="cartPreview">اعرض الملخص</button>';
    acts += '<div class="cart-preview" id="cartPreviewBox" hidden>'
      + '<p class="cart-preview-title">دي الرسالة اللي كانت هتتبعت للمطعم لو كان ده الموقع الرسمي — معاينة بس، مفيش أي رسالة بتتبعت من هنا.</p>'
      + '<pre class="cart-preview-text" id="cartPreviewText"></pre>'
      + '<button type="button" class="cart-copy" id="cartCopy">انسخ الملخص</button></div>';
    acts += '<p class="cart-note-preview">معاينة تصميم: مفيش أي رسالة بتتبعت من الموقع، ومفيش طلب بيوصل للمطعم. للتواصل معاهم استخدم لينك واتساب أو إنستقرام اللي في الصفحة.</p>';
    acts += '<button type="button" class="cart-clear" id="cartClear">امسح السلة</button>';
    elActions.innerHTML = acts;
  }

  function openSheet() {
    sheet.classList.add('is-open');
    document.documentElement.classList.add('cart-lock');
    render();
    elOpen.setAttribute('aria-expanded', 'true');
  }
  function closeSheet() {
    sheet.classList.remove('is-open');
    document.documentElement.classList.remove('cart-lock');
    elOpen.setAttribute('aria-expanded', 'false');
  }

  elOpen.addEventListener('click', openSheet);
  sheet.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('[data-close]')) { closeSheet(); return; }
    var act = t.closest('[data-act]');
    if (act) {
      var idx = parseInt(act.getAttribute('data-idx'), 10);
      var a = act.getAttribute('data-act');
      if (a === 'inc') step(idx, 1);
      else if (a === 'dec') step(idx, -1);
      else if (a === 'del') drop(idx);
      return;
    }
    if (t.closest('#cartClear')) {
      state.items = [];
      save(); render(); closeSheet();
      return;
    }
    if (t.closest('#cartPreview')) {
      var box = document.getElementById('cartPreviewBox');
      var pre = document.getElementById('cartPreviewText');
      if (box) {
        box.hidden = !box.hidden;
        if (!box.hidden && pre) pre.textContent = orderText();
        t.textContent = box.hidden ? 'اعرض الملخص' : 'اخفي الملخص';
      }
      return;
    }
    if (t.closest('#cartCopy')) {
      var txt = orderText();
      var done = function () { t.textContent = 'تم النسخ ✓'; setTimeout(function () { t.textContent = 'انسخ الملخص'; }, 1900); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
      } else { fallbackCopy(txt); done(); }
    }
  });

  function fallbackCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet.classList.contains('is-open')) closeSheet();
  });

  /* أزرار الإضافة على كل عنصر في المنيو */
  var nodes = document.querySelectorAll('[data-item]');
  Array.prototype.forEach.call(nodes, function (el) {
    var name = el.getAttribute('data-item');
    var pa = el.getAttribute('data-price');
    var price = (pa === null || pa === '') ? null : Number(pa);
    if (price !== null && !isFinite(price)) price = null;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'add';
    b.setAttribute('aria-label', 'أضف ' + name + ' إلى السلة');
    b.innerHTML = '<span aria-hidden="true">+</span>';
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      add(name, price);
    });
    var host = el.querySelector('.card-in') || el;
    host.appendChild(b);
  });

  render();
})();

/* demo-notice */
(function(){
  var MSG='\u062f\u0647 \u0646\u0645\u0648\u0630\u062c \u0639\u0631\u0636 \u062a\u062c\u0631\u064a\u0628\u064a\u060c \u0648\u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0647\u064a\u0648\u0635\u0644 \u0644\u0644\u0645\u0637\u0639\u0645.';
  var TXT='\u0646\u0645\u0648\u0630\u062c \u0639\u0631\u0636 \u062a\u062c\u0631\u064a\u0628\u064a\u060c \u0627\u0644\u0637\u0644\u0628 \u0645\u0634 \u0647\u064a\u0648\u0635\u0644 \u0644\u0644\u0645\u0637\u0639\u0645.';
  var noticeShown = false;
  function showNotice(){
    if (noticeShown) return;
    noticeShown = true;
    var d = document.createElement('div');
    d.setAttribute('role','status');
    d.textContent = TXT;
    d.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));z-index:200;max-width:320px;width:calc(100% - 32px);background:#111;color:#fff;font:600 12.5px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;padding:10px 14px;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.28);opacity:0;transform:translateX(-50%) translateY(8px);transition:opacity .25s ease,transform .25s ease;pointer-events:none';
    document.body.appendChild(d);
    requestAnimationFrame(function(){ d.style.opacity = '1'; d.style.transform = 'translateX(-50%) translateY(0)'; });
    setTimeout(function(){
      d.style.opacity = '0'; d.style.transform = 'translateX(-50%) translateY(8px)';
      setTimeout(function(){ if (d.parentNode) d.parentNode.removeChild(d); }, 350);
    }, 4200);
  }
  document.addEventListener('click', function(e){
    var t = e.target;
    var a = t.closest ? t.closest('a[href*="wa.me"],a[href*="instagram.com"],a[href*="ig.me"]') : null;
    if (a) { showNotice(); return; }
    var b = t.closest ? t.closest('.cart-btn,button.cart-copy,.cart-copy,button.cart-send') : null;
    if (b && /انسخ|واتساب|إنستقرام/.test(b.textContent)) { showNotice(); }
  }, true);
  function addNote(){
    var sheets = document.querySelectorAll('.cart-sheet,.cart-panel,#cartSheet');
    for (var i=0;i<sheets.length;i++){
      var s = sheets[i];
      if (s.querySelector('.demo-note')) continue;
      var p = document.createElement('p');
      p.className = 'demo-note';
      p.textContent = TXT;
      p.style.cssText = 'margin:10px 0 0;padding:9px 12px;border-radius:10px;background:rgba(0,0,0,.06);font-size:11.5px;line-height:1.6;text-align:center;font-weight:600';
      s.appendChild(p);
    }
  }
  function shift(){
    var bar = document.querySelector('.demo-bar');
    if (!bar) return;
    var h = bar.offsetHeight;
    document.documentElement.style.setProperty('--demo-h', h + 'px');
    var all = document.body.querySelectorAll('header,.head,.topbar,.bar,nav');
    for (var i=0;i<all.length;i++){
      var e = all[i], cs = getComputedStyle(e);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        e.style.top = h + 'px';
      }
    }
    var skip = document.querySelectorAll('.skip,a[href^="#top"]');
    for (var j=0;j<skip.length;j++){ if (skip[j].textContent.trim().length<3) skip[j].style.display='none'; }
  }
  document.addEventListener('DOMContentLoaded', function(){ shift(); setTimeout(shift, 300); setTimeout(shift, 1200); });
  setInterval(addNote, 400);
})();
