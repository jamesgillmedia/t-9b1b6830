/* SSIB Horizons Photo Lab · self-contained (horizons/horizons.js + horizons/horizons.css + horizons/data.js + horizons/img/).
   RECREATED, not copied: it is built on the idea of Gill's earlier photo lab (/workspace/gs-photo-lab/photo-lab/js/horizon.js, the "Horizon + contact sheet"):
   every photograph on one line of light, darkest to brightest (or round the colour wheel), measured from the pictures; the contact sheet is the same set,
   numbered, in the same order; the standing print has its reflection under the line; hearts are kept on this device.
   Media: ONLY the ISO project's own pictures (the site's room photographs, the film-chapter landscape, three stills from the art cuts). Nothing else.
   It is a layer ON the page (zooms up out of the horizon strip in the project sheet), like the reel. Config: window.HZ_PHOTOS (data.js). */
(function () {
  'use strict';
  var P = window.HZ_PHOTOS || [], mount = document.getElementById('hz-mount');
  if (!P.length || !mount) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, EASE = 'cubic-bezier(.2,.8,.2,1)';
  var KEY = 'ssib-hz-hearts', BASE = (function () { var s = document.currentScript; return s ? s.src.replace(/horizons\.js.*$/, '') : 'horizons/'; })();
  var mode = 'light', L = [], pos = 0, target = 0, raf = 0, opened = false, root, W = 0, H = 0, els = [], hearts = {}, favOnly = false, drag = null, lastFocus = null;
  try { hearts = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { hearts = {}; }
  function saveH() { try { localStorage.setItem(KEY, JSON.stringify(hearts)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return ('0' + n).slice(-2); }
  /* Room colour and brightness follow the standing print, as in
     /workspace/gs-photo-lab/photo-lab/js/horizon.js (paint(): mix/dark of p.top, p.bot, --skyg).
     Pictures keep their true colours; only the room wash changes. Never white. */
  /* The pictures form a ring: after the last comes the first and before the first comes the last. pos and target run unwrapped; picture lookups wrap with mod. */
  function mod(a, m) { return ((a % m) + m) % m; }
  function rn() { return L.length ? mod(Math.round(pos), L.length) : 0; }
  function nearI(i) { var n = L.length; return n > 1 ? i + n * Math.round((pos - i) / n) : i; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function toHex(r, g, b) {
    r = Math.round(clamp(r, 18, 200)); g = Math.round(clamp(g, 18, 200)); b = Math.round(clamp(b, 18, 200));
    return '#' + [r, g, b].map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  function hexRgb(h) {
    if (!h || h[0] !== '#' || h.length < 7) return [142, 142, 140];
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function mix(a, b, t) {
    a = hexRgb(a); b = hexRgb(b);
    return toHex(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
  }
  function dark(h, k) {
    var c = hexRgb(h);
    return toHex(c[0] * k, c[1] * k, c[2] * k);
  }
  function samplePhoto(p, img) {
    if (!p || p._sampled || !img || !img.naturalWidth) return;
    try {
      var c = document.createElement('canvas'); c.width = 24; c.height = 24;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0, 24, 24);
      var d = x.getImageData(0, 0, 24, 24).data;
      function band(y0, y1) {
        var R = 0, G = 0, B = 0, n = 0, y, i, xi;
        for (y = y0; y < y1; y++) for (xi = 0; xi < 24; xi++) {
          i = (y * 24 + xi) * 4; if (d[i + 3] < 8) continue;
          R += d[i]; G += d[i + 1]; B += d[i + 2]; n++;
        }
        if (!n) return { r: 142, g: 142, b: 140 };
        return { r: R / n, g: G / n, b: B / n };
      }
      var top = band(0, 8), mid = band(0, 24), bot = band(16, 24);
      p.top = toHex(top.r, top.g, top.b);
      p.bot = toHex(bot.r, bot.g, bot.b);
      p.avg = toHex(mid.r, mid.g, mid.b);
      p._sampled = true;
    } catch (e) {}
  }
  function applyRoom() {
    if (!root || !L.length) return;
    var n0 = L.length, fl = Math.floor(pos), i0 = mod(fl, n0), i1 = (i0 + 1) % n0, t = pos - fl;
    var a0 = L[i0], a1 = L[i1];
    if (!a0 || !a0.avg || !a1 || !a1.avg) return;
    var top = mix(dark(a0.top, .5), dark(a1.top, .5), t);
    var hor = mix(a0.bot, a1.bot, t);
    var wat = mix(dark(a0.bot, .3), dark(a1.bot, .3), t);
    root.style.setProperty('--skyg', 'linear-gradient(180deg,' + top + ' 0%,' + hor + ' 66%,' + wat + ' 67%,' + wat + ' 100%)');
    root.style.setProperty('--paper', hor);
    var rgb = hexRgb(hor);
    var lum = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
    var ink = lum < .42 ? '#E6E5DF' : '#2B2A28';
    var ir = lum < .42 ? '230,229,223' : '43,42,40';
    root.style.setProperty('--ink', ink);
    root.style.setProperty('--ink-rgb', ir);
    root.style.setProperty('--gridc', lum < .42 ? 'rgba(255,255,255,.085)' : 'rgba(60,60,58,.17)');
  }
  function order() {
    var cur = L[rn()];
    L = P.filter(function (p) { return !favOnly || hearts[p.f]; });
    if (mode === 'light') L.sort(function (a, b) { return a.lum - b.lum; });
    else L.sort(function (a, b) { var ga = a.sat < .06, gb = b.sat < .06; if (ga !== gb) return ga ? 1 : -1; if (ga) return a.lum - b.lum; return ((a.hue + .92) % 1) - ((b.hue + .92) % 1); });
    var k = cur ? L.indexOf(cur) : -1; pos = target = k < 0 ? Math.min(Math.max(0, rn()), Math.max(0, L.length - 1)) : k;
  }
  /* ---------- embedded horizon strip in the project sheet ---------- */
  var emb = document.createElement('div');
  emb.className = 'hze'; emb.tabIndex = 0; emb.setAttribute('role', 'button');
  emb.setAttribute('aria-label', 'Open the Horizons Photo Lab. Every picture stands on one line of light, darkest to lightest.');
  mount.appendChild(emb);
  function buildEmbed() {
    var h = emb.clientHeight || 120, w = emb.clientWidth || 300, S = P.slice().sort(function (a, b) { return a.lum - b.lum; }), n = S.length, html = '<i class="ln"></i>';
    var gap = Math.max(2, w * .01), pw = (w - 12 - gap * (n - 1)) / n, ph = h * .5, x = 6;
    S.forEach(function (p) {
      html += '<div class="pr" style="left:' + x + 'px;width:' + pw + 'px;height:' + ph + 'px;background-image:url(' + BASE + 'img/' + p.f + ')"></div>' +
        '<div class="rf" style="left:' + x + 'px;width:' + pw + 'px;height:' + ph + 'px;background-image:url(' + BASE + 'img/' + p.f + ')"></div>';
      x += pw + gap;
    });
    emb.innerHTML = html;
  }
  buildEmbed(); setTimeout(buildEmbed, 400); addEventListener('resize', buildEmbed);

  /* ---------- the layer ---------- */
  function ensure() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'hz'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Horizons Photo Lab');
    root.innerHTML =
      '<div class="hz-grid" aria-hidden="true"></div>' +
      '<div class="hz-top"><button class="hz-chip hz-caps" data-a="back" aria-label="Back to the page">‹ back</button><span class="hz-sp"></span>' +
        '<button class="hz-chip hz-caps" data-a="sort">by light</button><button class="hz-chip hz-caps" data-a="view" aria-pressed="false">sheet</button>' +
        '<button class="hz-chip hz-caps" data-a="favs" aria-pressed="false">♥ <span class="n">0</span></button><button class="hz-chip hz-caps" data-a="tune" aria-expanded="false" aria-controls="hz-tune">tune</button></div>' +
      '<div class="hz-tune" id="hz-tune" role="group" aria-label="Live tune"></div>' +
      '<div class="hz-pics">' +
      '<div class="hz-st" tabindex="0" aria-label="The horizon. Slide sideways to move along the line; tap a print to pick it; tap the standing print for the whole picture."><i class="hz-ln"></i><span class="hz-e hz-caps e0"></span><span class="hz-e hz-caps e1"></span></div>' +
      '<div class="hz-sheet"><div class="hz-gr"></div></div>' +
      '<div class="hz-bot"><div class="hz-info"><div class="hz-caps n"></div><div class="t"></div></div>' +
        '<button class="hz-heart" data-a="heart" aria-pressed="false" aria-label="Heart this picture"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C5 15.5 3 12 3 8.8 3 6.2 5 4.3 7.4 4.3c1.9 0 3.5 1 4.6 2.7 1.1-1.7 2.7-2.7 4.6-2.7C19 4.3 21 6.2 21 8.8 21 12 19 15.5 12 21z"/></svg></button></div>' +
      '<div class="hz-full" role="dialog" aria-label="The whole picture">' +
        '<div class="hz-full-top"><button class="hz-chip hz-caps" data-a="closefull" aria-label="Back to the horizon">‹ back</button></div>' +
        '<div class="hz-full-pic"><img alt=""></div>' +
        '<div class="hz-full-rail" aria-label="Pictures, along the bottom"></div></div></div>';
    document.body.appendChild(root);
    var tp = $('.hz-tune', root), th = '';
    [['t-dith', 'dither'], ['t-fleck', 'flecks'], ['t-grid', 'grid'], ['t-text', 'text']].forEach(function (p) {
      var s = document.getElementById(p[0]); if (!s) return;
      th += '<label><span>' + p[1] + '</span><input type="range" data-page="' + p[0] + '" min="' + s.min + '" max="' + s.max + '" value="' + s.value + '" aria-label="' + p[1] + '"></label>';
    });
    th += '<div class="sep"></div><label><span>exposure</span><input type="range" data-h="ex" min="-100" max="100" value="0" aria-label="Exposure of the prints, view only"></label>' +
      '<label><span>spread</span><input type="range" data-h="sp" min="60" max="160" value="100" aria-label="Spacing along the line"></label>' +
      '<div class="tn">Live. Nothing is saved. Exposure only changes the view; the pictures keep their own colours.</div>';
    tp.innerHTML = th;
    // prints
    var st = $('.hz-st', root);
    P.forEach(function (p) {
      var d = document.createElement('div'); d.className = 'hz-p'; d.setAttribute('data-f', p.f);
      d.innerHTML = '<img alt="' + esc(p.t) + '" src="' + BASE + 'img/' + p.f + '" draggable="false"><div class="rf"><img alt="" src="' + BASE + 'img/' + p.f + '"></div>';
      st.appendChild(d); els.push(d);
      (function (photo, im) {
        function go() { samplePhoto(photo, im); applyRoom(); }
        if (im.complete && im.naturalWidth) go(); else im.addEventListener('load', go);
      })(p, d.querySelector('img'));
    });
    var gr = $('.hz-gr', root);
    P.forEach(function (p) {
      var b = document.createElement('button'); b.className = 'hz-c'; b.setAttribute('data-f', p.f); b.setAttribute('aria-label', p.t);
      b.innerHTML = '<img alt="" loading="lazy" src="' + BASE + 'img/' + p.f + '"><b></b>';
      gr.appendChild(b);
    });
    wire();
  }
  var SP = 1;
  function geom() {
    var land = innerWidth >= innerHeight, st = document.getElementById('stage');
    root.classList.toggle('land', land);
    var r = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    root.style.left = r.left + 'px'; root.style.top = r.top + 'px'; root.style.width = r.width + 'px'; root.style.height = r.height + 'px';
    var s = $('.hz-st', root); W = s.clientWidth; H = s.clientHeight;
    var ln = $('.hz-ln', root); ln.style.top = Math.round(H * .66) + 'px';
    var e0 = $('.e0', root), e1 = $('.e1', root); e0.style.left = '12px'; e1.style.right = '12px'; e0.style.top = e1.style.top = Math.round(H * .66 + 8) + 'px';
  }
  function layout() {
    var HY = H * .66, Hs = Math.min(HY - 14, H * .5), cx = W / 2, n = L.length, gap = 12 * SP;
    var fi = {}; L.forEach(function (p, i) { fi[p.f] = i; });
    var D = L.map(function (p, i) { var dd = i - pos; return n > 1 ? dd - n * Math.round(dd / n) : dd; });   // signed distance round the ring
    var dims = L.map(function (p, i) {
      var ad = Math.abs(D[i]), asp = p.w / p.h, sc = 1 - Math.min(1, ad) * .62, ht = Hs * sc, wd = ht * asp, maxw = W * (ad < .5 ? .8 : .42);
      if (wd > maxw) { wd = maxw; ht = wd / asp; }
      return { w: wd, h: ht };
    });
    var ord = L.map(function (p, i) { return i; }).sort(function (a, b) { return D[a] - D[b]; });
    var S = [], acc = 0;                                  // slot centres: prints stand side by side, never overlapping
    ord.forEach(function (i) { S[i] = acc + dims[i].w / 2; acc += dims[i].w + gap; });
    var q = 0; while (q < n && D[ord[q]] <= 0) q++;
    var ia = ord[Math.max(0, q - 1)], ib = ord[q % Math.max(1, n)], fr = Math.max(0, Math.min(1, -D[ia]));
    var Sp = n ? S[ia] + (S[ib] - S[ia]) * fr : 0;
    els.forEach(function (el, k) {
      var f = el.getAttribute('data-f'), i = fi[f];
      if (i === undefined) { el.style.display = 'none'; return; }
      var d = D[i], ad = Math.abs(d);
      if (ad > 7.5) { el.style.display = 'none'; return; }
      var x = cx + (S[i] - Sp);
      var edge = n > 1 ? Math.max(0, Math.min(1, (n / 2 - ad) * 1.5)) : 1;   // fades out where the ring closes behind us, so nothing ever pops
      el.style.display = ''; el.style.width = dims[i].w + 'px'; el.style.height = dims[i].h + 'px';
      el.style.transform = 'translate3d(' + (x - dims[i].w / 2).toFixed(1) + 'px,' + (HY - dims[i].h).toFixed(1) + 'px,0)';
      el.style.opacity = (ad < 1 ? 1 - ad * .25 : Math.max(0, .75 - (ad - 1) * .12)) * edge;
      el.style.zIndex = 100 - Math.round(ad * 10);
      el.classList.toggle('fav', !!hearts[f]);
    });
    applyRoom();
  }
  function ui() {
    var p = L[rn()];
    $('.hz-bot .n', root).textContent = L.length ? pad(rn() + 1) + ' / ' + pad(L.length) : '';
    $('.hz-bot .t', root).textContent = p ? p.t : 'no hearts yet';
    var hb = $('.hz-heart', root); hb.setAttribute('aria-pressed', p ? !!hearts[p.f] : false); hb.disabled = !p;
    $('.hz-top .n', root).textContent = Object.keys(hearts).length;
    $('.e0', root).textContent = mode === 'light' ? 'darker' : 'warm'; $('.e1', root).textContent = mode === 'light' ? 'lighter' : 'greys';
    $('[data-a=sort]', root).textContent = mode === 'light' ? 'by light' : 'by colour';
    var fi = {}; L.forEach(function (q, i) { fi[q.f] = i; });
    root.querySelectorAll('.hz-c').forEach(function (b) {
      var f = b.getAttribute('data-f'), i = fi[f];
      b.style.display = i === undefined ? 'none' : ''; b.style.order = i === undefined ? 999 : i;
      if (i !== undefined) { $('b', b).textContent = pad(i + 1); b.classList.toggle('cur', i === rn()); b.classList.toggle('fav', !!hearts[f]); }
    });
  }
  function loop() {
    raf = 0; if (!opened) return;
    var d = target - pos;
    if (Math.abs(d) > .002) { pos += d * .16; if (Math.abs(target - pos) < .002) pos = target; }
    if (pos === target && L.length > 1 && (pos < 0 || pos >= L.length)) { var sh = L.length * Math.floor(pos / L.length); pos -= sh; target -= sh; }
    layout(); var r = rn(); if (r !== loop.r) { loop.r = r; ui(); }
    raf = requestAnimationFrame(loop);
  }
  function setTarget(v) { target = L.length > 1 ? v : 0; }
  function wire() {
    var st = $('.hz-st', root);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'), c = e.target.closest('.hz-c');
      if (c) { var i = L.findIndex(function (p) { return p.f === c.getAttribute('data-f'); }); if (i >= 0) { pos = target = i; root.classList.remove('sheetv'); $('[data-a=view]', root).setAttribute('aria-pressed', 'false'); $('[data-a=view]', root).textContent = 'sheet'; ui(); layout(); } return; }
      if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'back') close();
      else if (a === 'sort') { mode = mode === 'light' ? 'colour' : 'light'; order(); ui(); layout(); }
      else if (a === 'view') { var on = !root.classList.contains('sheetv'); root.classList.toggle('sheetv', on); b.setAttribute('aria-pressed', on); b.textContent = on ? 'horizon' : 'sheet'; ui(); }
      else if (a === 'favs') { favOnly = !favOnly; b.setAttribute('aria-pressed', favOnly); order(); ui(); layout(); }
      else if (a === 'heart') toggleHeart();
      else if (a === 'tune') { var o = !$('.hz-tune', root).classList.contains('open'); $('.hz-tune', root).classList.toggle('open', o); b.setAttribute('aria-expanded', o); }
      else if (a === 'closefull') $('.hz-full', root).classList.remove('on');
    });
    $('.hz-tune', root).addEventListener('input', function (e) {
      var inp = e.target, pg = inp.getAttribute('data-page'), h = inp.getAttribute('data-h');
      if (pg) { var s = document.getElementById(pg); s.value = inp.value; s.dispatchEvent(new Event('input', { bubbles: true })); if (pg === 't-grid') root.style.setProperty('--gk', (inp.value / 55).toFixed(2)); if (pg === 't-text') root.style.fontSize = (inp.value / 100) + 'em'; }
      else if (h === 'ex') { var box = root.querySelector('.hz-pics') || root; box.style.setProperty('--ex', (1 + inp.value / 160).toFixed(3)); }
      else if (h === 'sp') { SP = inp.value / 100; layout(); }
    });
    // slide along the line; tap a print to pick it, tap the standing print for the whole picture
    st.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, p0: target, moved: false, t: e.target }; });
    addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 7) drag.moved = true;
      if (drag.moved) { target = L.length > 1 ? drag.p0 - dx / (W * .22) : 0; }
    });
    addEventListener('pointerup', function (e) {
      if (!drag) return; var d = drag; drag = null;
      if (d.moved) { target = Math.round(target); return; }
      var el = document.elementFromPoint(e.clientX, e.clientY), pr = el && el.closest && el.closest('.hz-p');
      if (!pr) return; var f = pr.getAttribute('data-f'), i = L.findIndex(function (p) { return p.f === f; });
      if (i < 0) return;
      if (i === rn()) openFull(i);
      else target = nearI(i);
    });
    st.addEventListener('wheel', function (e) { e.preventDefault(); var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (e.deltaMode === 1) d *= 32; setTarget(target + d / 160); clearTimeout(wheel.t); wheel.t = setTimeout(function () { target = Math.round(target); }, 140); }, { passive: false });
    function wheel() {}
    document.addEventListener('keydown', function (e) {
      if (!opened || e.target.closest('input')) return;
      if (e.key === 'Escape') { e.preventDefault(); var fu = $('.hz-full', root); if (fu.classList.contains('on')) fu.classList.remove('on'); else close(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setTarget(Math.round(target) + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setTarget(Math.round(target) - 1); }
      else if ((e.key === 'h' || e.key === 'H') && !e.target.closest('button')) toggleHeart();
    });
    addEventListener('resize', function () { if (opened) { geom(); layout(); } });
  }

  function fillRail(curF) {
    var rail = $('.hz-full-rail', root); if (!rail) return;
    rail.innerHTML = '';
    L.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button'; if (p.f === curF) b.className = 'on';
      b.setAttribute('aria-label', p.t);
      b.innerHTML = '<img alt="" src="' + BASE + 'img/' + p.f + '">';
      b.addEventListener('click', function () { pos = target = i; ui(); layout(); openFull(i); });
      rail.appendChild(b);
    });
    var on = rail.querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function openFull(i) {
    var p = L[i]; if (!p) return;
    var tp = $('.hz-tune', root), tb = $('[data-a=tune]', root);
    if (tp) tp.classList.remove('open');
    if (tb) tb.setAttribute('aria-expanded', 'false');
    var fu = $('.hz-full', root);
    $('.hz-full-pic img', fu).src = BASE + 'img/' + p.f;
    $('.hz-full-pic img', fu).alt = p.t;
    fillRail(p.f);
    fu.classList.add('on');
  }
  function toggleHeart() {

    var p = L[rn()]; if (!p) return;
    if (hearts[p.f]) delete hearts[p.f]; else hearts[p.f] = 1;
    saveH(); ui(); layout();
  }
  function open(from, startAt) {
    ensure(); if (opened) return; lastFocus = document.activeElement; opened = true;
    root.hidden = false; geom(); order();
    if (startAt) { var k = L.findIndex(function (p) { return p.f === startAt; }); if (k >= 0) pos = target = k; }
    else { pos = target = Math.floor((L.length - 1) / 2); }
    if (from && root.animate) {
      var R = root.getBoundingClientRect();
      root.animate([{ clipPath: 'inset(' + Math.max(0, from.top - R.top) + 'px ' + Math.max(0, R.right - from.right) + 'px ' + Math.max(0, R.bottom - from.bottom) + 'px ' + Math.max(0, from.left - R.left) + 'px)' }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 560, easing: EASE });
    }
    loop.r = -1; ui(); layout(); if (!raf) raf = requestAnimationFrame(loop);
    try { $('.hz-st', root).focus({ preventScroll: true }); } catch (e) {}
  }
  function close() {
    if (!opened) return; var from = emb.getBoundingClientRect();
    var done = function () { opened = false; root.hidden = true; $('.hz-full', root).classList.remove('on'); if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {} };
    if (root.animate) {
      var R = root.getBoundingClientRect(), a = root.animate([{ clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: 'inset(' + Math.max(0, from.top - R.top) + 'px ' + Math.max(0, R.right - from.right) + 'px ' + Math.max(0, R.bottom - from.bottom) + 'px ' + Math.max(0, from.left - R.left) + 'px)' }], { duration: 420, easing: EASE });
      a.onfinish = done; a.oncancel = done;
    } else done();
  }
  emb.addEventListener('click', function () { open(emb.getBoundingClientRect()); });
  emb.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(emb.getBoundingClientRect()); } });
  window.SSIBHorizons = { open: function () { open(emb.getBoundingClientRect()); }, close: close, state: function () { return { open: opened, pos: pos, n: L.length, hearts: Object.keys(hearts).length, mode: mode }; } };
})();
