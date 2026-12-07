/* SSIB reels player · self-contained (reels/reels.js + reels/reels.css). Built from our own Portfolio reel code
   (gill-sky u4-m4 js/reelview.js, itself the site-v3-pro2 Demo Reel, in the style of Amy Currell's drifting filmstrip):
   a filmstrip of every second drifts right to left under a centre line, the shot under the line is the picture, tap = pause / play,
   drag the picture, the rail or the scrub bar to scrub.
   Reel structure (Gill's): every clip opens with the mark glitch intro, then 1 the real film cut, 2 and 3 two supporting abstract clips.
   It is a layer ON the page: it zooms up out of the filmstrip embedded in the project sheet and zooms back into it. No page, no navigation.
   Vertical (phone / portrait): the layer takes the 9:16 stage, full-screen post, scrub bar and thumb rail along the bottom.
   Landscape / desktop: the layer takes the window, the 9:16 post stands in the middle, the filmstrip drifts along the bottom.
   Config: window.SITE_CLIPS = [{label, note, url, poster, thumbs, dur}, ...]  (see MERGE.md). */
(function () {
  'use strict';
  var CLIPS = (window.SITE_CLIPS || []).filter(function (c) { return c && c.url && c.thumbs; });
  var mount = document.getElementById('reel-mount');
  if (!CLIPS.length || !mount) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var N = CLIPS.length, GAP = 10, EASE = 'cubic-bezier(.2,.8,.2,1)';
  var DRIFT = 1, RAILK = 1, FITK = 'reel-fit';
  var T = 0, OFF = [];
  CLIPS.forEach(function (c) { c.dur = c.dur || 15; OFF.push(T); T += c.dur; });
  function fmt(s) { s = Math.max(0, Math.floor(s)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- embedded drifting filmstrip (inside the project sheet) ---------- */
  var emb = document.createElement('div');
  emb.className = 'rle'; emb.tabIndex = 0; emb.setAttribute('role', 'button');
  emb.setAttribute('aria-label', 'Open the reel. A filmstrip of the clips drifts past; tap to open it.');
  emb.innerHTML = '<div class="rle-tr"></div><i class="rle-ln"></i>';
  mount.appendChild(emb);
  var etr = $('.rle-tr', emb), esp = 0, eW = 0, ex = 0, eLast = 0, eraf = 0;
  function buildEmbed() {
    var h = emb.clientHeight || 90, tw = h * 54 / 96, html = '';
    for (var r = 0; r < 3; r++) CLIPS.forEach(function (c, i) {
      var n = Math.ceil(c.dur);
      html += '<div class="rle-sg" data-i="' + i + '" style="width:' + (c.dur * tw) + 'px;background-image:url(' + esc(c.thumbs) + ');background-size:' + (n * tw) + 'px 100%"></div>';
    });
    etr.innerHTML = html; esp = tw;
    var w = 0; CLIPS.forEach(function (c) { w += c.dur * tw; });
    var gap = parseFloat(getComputedStyle(etr.firstChild).marginRight) || 0;
    eW = w + gap * N;
  }
  function eframe(t) {
    eraf = requestAnimationFrame(eframe);
    if (!eLast) eLast = t;
    var dt = Math.min(.1, (t - eLast) / 1000); eLast = t;
    if (!eW) return;
    ex = (ex + dt * esp * 1.1 * DRIFT) % eW;           // about 1.1 seconds of film a second, as the Demo Reel does
    etr.style.transform = 'translate3d(' + (-ex).toFixed(2) + 'px,0,0)';
  }
  function embStart() { if (!eraf && !document.hidden) { eLast = 0; eraf = requestAnimationFrame(eframe); } }
  function embStop() { if (eraf) cancelAnimationFrame(eraf); eraf = 0; }
  document.addEventListener('visibilitychange', function () { document.hidden ? embStop() : embStart(); });
  addEventListener('resize', function () { buildEmbed(); });
  buildEmbed(); embStart();
  setTimeout(buildEmbed, 400);

  /* ---------- the player layer ---------- */
  var root = null, vids = [], cur = 0, t = 0, playing = true, opened = false, raf = 0, scrub = null, lastFocus = null, tw = 29, railW = 0, seeking = 0, dragMoved = false;
  function ensure() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'rl'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Reel');
    root.innerHTML =
      '<div class="rl-grid" aria-hidden="true"></div>' +
      '<div class="rl-pic" id="rl-pic"></div>' +
      '<div class="rl-top"><button class="rl-chip rl-caps" data-a="back" aria-label="Back to the page">‹ back</button><span class="rl-sp"></span>' +
        '<span class="rl-count rl-caps" aria-live="off"></span>' +
        '<button class="rl-chip rl-caps" data-a="sound" aria-pressed="false">sound</button>' +
        '<button class="rl-chip rl-caps" data-a="tune" aria-expanded="false" aria-controls="rl-tune">tune</button></div>' +
      '<div class="rl-tune" id="rl-tune" role="group" aria-label="Live tune"></div>' +
      '<div class="rl-cap rl-caps"></div>' +
      '<div class="rl-pause" aria-hidden="true"><i></i></div>' +
      '<div class="rl-bottom"><div class="rl-bar" role="slider" tabindex="0" aria-label="Scrub the reel" aria-valuemin="0" aria-valuemax="' + Math.round(T) + '" aria-valuenow="0"><i class="ln"></i><i class="fl"></i><i class="kn"></i></div>' +
        '<button class="rl-play" data-a="play" aria-label="Play or pause"><i></i></button>' +
        '<div class="rl-rail" aria-hidden="true"><div class="tr"></div><i class="ph"></i></div></div>';
    document.body.appendChild(root);
    var pic = $('#rl-pic', root);
    CLIPS.forEach(function (c, i) {
      var v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = i === 0 ? 'auto' : 'metadata'; v.poster = c.poster || '';
      ['muted', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture'].forEach(function (a) { v.setAttribute(a, ''); });
      v.setAttribute('aria-hidden', 'true'); v.src = c.url; v.addEventListener('ended', function () { if (i === cur && !scrub) go((cur + 1) % N, 0); });
      v.addEventListener('seeked', function () { if (v._want != null) { var w = v._want; v._want = null; try { v.currentTime = w; } catch (e) {} } });
      v.addEventListener('error', function () { console.warn('reel clip failed', c.url); });
      pic.appendChild(v); vids.push(v);
    });
    // rail + bar ticks
    var tr = $('.rl-rail .tr', root), h = '';
    CLIPS.forEach(function (c, i) { h += '<div class="sg" data-i="' + i + '" style="background-image:url(' + esc(c.thumbs) + ')"></div>'; });
    tr.innerHTML = h;
    var bar = $('.rl-bar', root);
    CLIPS.forEach(function (c, i) { if (i) { var k = document.createElement('i'); k.className = 'tk'; k.style.left = (OFF[i] / T * 100) + '%'; bar.appendChild(k); } });
    // tune panel: mirrors the page's own live-tune sliders, plus the reel's own
    var tp = $('.rl-tune', root), th = '';
    [['t-dith', 'dither'], ['t-fleck', 'flecks'], ['t-grid', 'grid'], ['t-text', 'text']].forEach(function (p) {
      var s = document.getElementById(p[0]); if (!s) return;
      th += '<label><span>' + p[1] + '</span><input type="range" data-page="' + p[0] + '" min="' + s.min + '" max="' + s.max + '" value="' + s.value + '" aria-label="' + p[1] + '"></label>';
    });
    th += '<div class="sep"></div><label><span>drift</span><input type="range" data-r="drift" min="0" max="200" value="100" aria-label="Filmstrip drift speed"></label>' +
      '<label><span>rail</span><input type="range" data-r="rail" min="70" max="150" value="100" aria-label="Thumb rail size"></label>' +
      '<label><span>picture</span><input type="range" data-r="fit" min="0" max="1" step="1" value="' + (fitPref() === 'fit' ? 1 : 0) + '" aria-label="Fill or fit"></label>' +
      '<div class="tn">Live. Nothing is saved. Picture: left fills, right fits.</div>';
    tp.innerHTML = th;
    wire();
  }
  function fitPref() { try { return sessionStorage.getItem(FITK) || ''; } catch (e) { return ''; } }
  function geom() {
    var land = innerWidth >= innerHeight, st = document.getElementById('stage');
    root.classList.toggle('land', land);
    var r = { left: 0, top: 0, width: innerWidth, height: innerHeight };
    root.style.left = r.left + 'px'; root.style.top = r.top + 'px'; root.style.width = r.width + 'px'; root.style.height = r.height + 'px';
    var rail = $('.rl-rail', root); tw = rail.clientHeight * 54 / 96 || 29; railW = rail.clientWidth;
    $('.rl-rail .tr', root).querySelectorAll('.sg').forEach(function (s, i) {
      var n = Math.ceil(CLIPS[i].dur); s.style.width = (CLIPS[i].dur * tw) + 'px'; s.style.backgroundSize = (n * tw) + 'px 100%';
    });
    var f = fitPref(); root.classList.toggle('fit', f === 'fit'); root.classList.toggle('fill', f === 'fill');
  }
  function xOf(i, tt) { return OFF[i] * tw + i * GAP + tt * tw; }
  function fromX(x) {                                // strip coordinate -> clip index + time
    var best = 0;
    for (var i = 0; i < N; i++) if (x >= OFF[i] * tw + i * GAP - GAP / 2) best = i;
    var tt = (x - (OFF[best] * tw + best * GAP)) / tw;
    return { i: best, t: Math.min(CLIPS[best].dur - 0.05, Math.max(0, tt)) };
  }
  function activate(i) {
    cur = i;
    vids.forEach(function (v, k) { v.classList.toggle('on', k === i); if (k !== i && !v.paused) v.pause(); });
    var nx = vids[(i + 1) % N]; if (nx && nx.preload !== 'auto') { nx.preload = 'auto'; try { nx.load(); } catch (e) {} }
    var cap = $('.rl-cap', root);
    cap.innerHTML = '<span>' + esc(CLIPS[i].label) + '</span>' + (CLIPS[i].note ? '<span>' + esc(CLIPS[i].note) + '</span>' : '');
  }
  function go(i, tt, keepPlay) {
    if (i !== cur || !vids[i].classList.contains('on')) activate(i);
    var v = vids[i]; try { v.currentTime = tt; } catch (e) {}
    t = tt;
    if (playing && !scrub) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
  }
  function setPlay(on) {
    playing = on; root.classList.toggle('paused', !on);
    var v = vids[cur];
    if (on) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
  }
  function render() {
    var v = vids[cur];
    if (!scrub && v.readyState > 1 && !v.seeking && v._want == null) t = v.currentTime;
    var tx = railW / 2 - xOf(cur, t);
    $('.rl-rail .tr', root).style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0)';
    var g = OFF[cur] + t, pct = Math.min(100, g / T * 100);
    $('.rl-bar .fl', root).style.width = pct + '%'; $('.rl-bar .kn', root).style.left = pct + '%';
    $('.rl-bar', root).setAttribute('aria-valuenow', Math.round(g));
    $('.rl-count', root).textContent = (cur + 1) + ' / ' + N + ' · ' + fmt(t) + ' / ' + fmt(CLIPS[cur].dur);
  }
  function loop() { raf = 0; if (!opened) return; render(); raf = requestAnimationFrame(loop); }

  function wire() {
    var bar = $('.rl-bar', root), rail = $('.rl-rail', root), pic = $('#rl-pic', root);
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'back') close();
      else if (a === 'play') setPlay(!playing);
      else if (a === 'sound') { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); vids.forEach(function (v) { v.muted = !on; }); }
      else if (a === 'tune') { var o = !$('.rl-tune', root).classList.contains('open'); $('.rl-tune', root).classList.toggle('open', o); b.setAttribute('aria-expanded', o); }
    });
    // tune
    $('.rl-tune', root).addEventListener('input', function (e) {
      var inp = e.target, pg = inp.getAttribute('data-page'), r = inp.getAttribute('data-r');
      if (pg) { var s = document.getElementById(pg); s.value = inp.value; s.dispatchEvent(new Event('input', { bubbles: true })); if (pg === 't-grid') root.style.setProperty('--gk', (inp.value / 55).toFixed(2)); if (pg === 't-text') root.style.fontSize = (inp.value / 100) + 'em'; }
      else if (r === 'drift') DRIFT = inp.value / 100;
      else if (r === 'rail') { RAILK = inp.value / 100; root.style.setProperty('--rh', Math.round((root.classList.contains('land') ? 108 : 92) * RAILK) + 'px'); geom(); }
      else if (r === 'fit') { var f = inp.value === '1' ? 'fit' : 'fill'; try { sessionStorage.setItem(FITK, f); } catch (e2) {} geom(); }
    });
    // tap the picture = pause / play; drag the picture sideways = scrub
    function startScrub(e, kind) {
      if (e.button) return;
      scrub = { kind: kind, x: e.clientX, y: e.clientY, g0: OFF[cur] + t, moved: false, id: e.pointerId };
      dragMoved = false;
    }
    function seekV(v, tt) { if (v.seeking) v._want = tt; else { try { v.currentTime = tt; } catch (e) {} } }
    function applyG(g) {
      g = ((g % T) + T) % T; var i = N - 1; for (var k = 0; k < N; k++) if (g < OFF[k] + CLIPS[k].dur) { i = k; break; }
      var tt = g - OFF[i];
      if (i !== cur) { activate(i); }
      t = tt; seekV(vids[i], tt);
    }
    pic.addEventListener('pointerdown', function (e) { startScrub(e, 'pic'); });
    rail.addEventListener('pointerdown', function (e) { startScrub(e, 'rail'); try { rail.setPointerCapture(e.pointerId); } catch (x) {} });
    bar.addEventListener('pointerdown', function (e) {
      startScrub(e, 'bar'); scrub.moved = true; dragMoved = true; root.classList.add('scrub'); vids[cur].pause();
      try { bar.setPointerCapture(e.pointerId); } catch (x) {}
      var r = bar.getBoundingClientRect(); applyG((e.clientX - r.left) / r.width * T);
    });
    addEventListener('pointermove', function (e) {
      if (!scrub) return;
      var dx = e.clientX - scrub.x, dy = e.clientY - scrub.y;
      if (!scrub.moved && Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy)) { scrub.moved = true; dragMoved = true; root.classList.add('scrub'); vids[cur].pause(); }
      if (!scrub.moved) return;
      if (scrub.kind === 'bar') { var r = bar.getBoundingClientRect(); applyG(Math.min(T - .05, Math.max(0, (e.clientX - r.left) / r.width * T))); }
      else if (scrub.kind === 'rail') applyG(scrub.g0 - dx / tw);
      else applyG(scrub.g0 - dx / (root.clientWidth / 28));           // the picture: a full-width swipe is about 28 seconds
    });
    function end(e) {
      if (!scrub) return;
      var s = scrub; scrub = null; root.classList.remove('scrub');
      if (s.moved) { if (playing) { var pr = vids[cur].play(); if (pr && pr.catch) pr.catch(function () {}); } return; }
      if (e.type === 'pointercancel') return;
      if (s.kind === 'rail') {                                          // a tap on the rail jumps to that frame
        var r = rail.getBoundingClientRect(), p = fromX(xOf(cur, t) + (e.clientX - (r.left + r.width / 2)));
        go(p.i, p.t);
      } else if (s.kind === 'pic') setPlay(!playing);
    }
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    document.addEventListener('keydown', function (e) {
      if (!opened) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === ' ' && !e.target.closest('input,button')) { e.preventDefault(); setPlay(!playing); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (e.target.closest('input')) return;
        e.preventDefault(); var g = OFF[cur] + t + (e.key === 'ArrowRight' ? 2 : -2); applyG(g);
      }
    });
    addEventListener('resize', function () { if (opened) geom(); });
    document.addEventListener('visibilitychange', function () { if (opened && document.hidden) vids[cur].pause(); else if (opened && playing) { var p = vids[cur].play(); if (p && p.catch) p.catch(function () {}); } });
  }

  function open(i, from) {
    ensure(); if (opened) return;
    lastFocus = document.activeElement; opened = true;
    root.hidden = false; geom();
    // zoom up out of the filmstrip (the clip-path grows from where the strip sits)
    if (from && root.animate) {
      var R = root.getBoundingClientRect(), t0 = Math.max(0, from.top - R.top), l0 = Math.max(0, from.left - R.left), b0 = Math.max(0, R.bottom - from.bottom), r0 = Math.max(0, R.right - from.right);
      root.animate([{ clipPath: 'inset(' + t0 + 'px ' + r0 + 'px ' + b0 + 'px ' + l0 + 'px)' }, { clipPath: 'inset(0px 0px 0px 0px)' }], { duration: 560, easing: EASE });
    }
    playing = true; root.classList.remove('paused');
    activate(i); go(i, 0);
    if (!raf) raf = requestAnimationFrame(loop);
    var b = $('.rl-bar', root); try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  function close() {
    if (!opened) return;
    var from = emb.getBoundingClientRect(), done = function () {
      opened = false; root.hidden = true; vids.forEach(function (v) { v.pause(); });
      if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    };
    if (root.animate) {
      var R = root.getBoundingClientRect(), a = root.animate([{ clipPath: 'inset(0px 0px 0px 0px)' }, { clipPath: 'inset(' + Math.max(0, from.top - R.top) + 'px ' + Math.max(0, R.right - from.right) + 'px ' + Math.max(0, R.bottom - from.bottom) + 'px ' + Math.max(0, from.left - R.left) + 'px)' }], { duration: 420, easing: EASE });
      vids.forEach(function (v) { v.pause(); });
      a.onfinish = done; a.oncancel = done;
    } else done();
  }
  function openAt(clientX) {
    var i = 0, el = document.elementFromPoint(clientX, emb.getBoundingClientRect().top + emb.clientHeight / 2);
    var sg = el && el.closest && el.closest('.rle-sg'); if (sg) i = +sg.getAttribute('data-i') || 0;
    open(i, emb.getBoundingClientRect());
  }
  var down = null;
  emb.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY }; });
  emb.addEventListener('click', function (e) { openAt(e.clientX); });
  emb.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(0, emb.getBoundingClientRect()); } });
  // the clip links in the sheet's list open the player at that clip instead of leaving the page
  var list = document.getElementById('cliplist');
  if (list) list.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    var idx = Array.prototype.indexOf.call(list.children, a.parentNode);
    var map = CLIPS.map(function (c) { return c.url; }), k = map.indexOf(a.getAttribute('href'));
    if (k < 0) return;
    e.preventDefault(); open(k, a.getBoundingClientRect());
  });
  window.SSIBReels = { open: function (i) { open(i || 0, emb.getBoundingClientRect()); }, close: close, state: function () { return { open: opened, cur: cur, t: t, playing: playing, g: OFF[cur] + t, total: T, ex: ex }; } };
})();
