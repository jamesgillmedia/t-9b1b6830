/* Silent autoplay for the clip cards in the About drawer: a small local MP4, muted, looping, inline, no controls.
   It starts when the card scrolls into view and pauses when it leaves or the tab is hidden. The real poster stays under the
   video until its first frame is playing, so there is never a black box. Tapping a card still opens the clip in the full-screen frame.
   r17d: all three trio cards autoplay, including the 19s reel (1252152824). play() is staggered and retried on canplay for iOS. */
(function () {
  'use strict';
  var SRC = {
    '1252817707': 'reels/media/vimeo-star.mp4',          /* Lost in Time white noise */
    '1252153232': 'reels/media/vimeo-constellation.mp4', /* Constellation */
    '1252152824': 'reels/media/vimeo-reel.mp4'           /* the 19-second reel */
  };
  var made = new WeakSet(), seen = new WeakSet(), vids = [];
  var playQ = 0;
  function place(card, v) {
    var img = card.querySelector('img'); if (!img) return;
    v.style.left = img.offsetLeft + 'px'; v.style.top = img.offsetTop + 'px';
    v.style.width = img.offsetWidth + 'px'; v.style.height = img.offsetHeight + 'px';
  }
  function kick(v, attempt) {
    if (!v) return;
    v.muted = true; v.defaultMuted = true; v.volume = 0;
    var p;
    try { p = v.play(); } catch (e) { p = null; }
    if (p && p.catch) p.catch(function () {
      if ((attempt || 0) < 6) setTimeout(function () { kick(v, (attempt || 0) + 1); }, 180 * ((attempt || 0) + 1));
    });
  }
  function kickStaggered(v) {
    var n = playQ++;
    setTimeout(function () { kick(v, 0); }, n * 90);
  }
  function build(card) {
    var id = card.getAttribute('data-vv-id');
    var src = SRC[id]; if (!src || made.has(card)) return null; made.add(card);
    var img = card.querySelector('img');
    var v = document.createElement('video');
    v.className = 'vv-live'; v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1');
    v.muted = true; v.defaultMuted = true; v.loop = true; v.autoplay = true; v.playsInline = true; v.controls = false;
    ['muted', 'loop', 'autoplay', 'playsinline', 'webkit-playsinline', 'disablepictureinpicture', 'disableremoteplayback'].forEach(function (a) { v.setAttribute(a, ''); });
    v.preload = 'auto'; if (img) v.poster = img.getAttribute('src');
    v.addEventListener('playing', function () { v.classList.add('on'); });
    v.addEventListener('canplay', function () {
      var c = v.parentNode;
      if (v.paused && c && c._vis !== false && !document.hidden) kick(v, 0);
    });
    v.src = src;
    card.appendChild(v); place(card, v); vids.push(v); card._vv = v;
    window.addEventListener('resize', function () { place(card, v); });
    return v;
  }
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var c = e.target; c._vis = e.isIntersecting;
      var v = c._vv || (e.isIntersecting ? build(c) : null); if (!v) return;
      place(c, v);
      if (e.isIntersecting && !document.hidden) kickStaggered(v); else v.pause();
    });
  }, { threshold: 0.1 }) : null;
  function scan() {
    [].forEach.call(document.querySelectorAll('.vv-card[data-vv-id]'), function (c) {
      if (seen.has(c)) return; seen.add(c);
      if (io) io.observe(c); else { var v = build(c); if (v) kickStaggered(v); }
    });
  }
  /* iPhone Low Power Mode and some settings hold back autoplay until the first touch: any touch starts the ones on screen. */
  function wake() {
    playQ = 0;
    vids.forEach(function (v) { var c = v.parentNode; if (v.paused && c && c._vis !== false && !document.hidden) kickStaggered(v); });
  }
  ['touchstart', 'pointerdown', 'click', 'scroll'].forEach(function (t) { document.addEventListener(t, wake, { passive: true, capture: true }); });
  document.addEventListener('visibilitychange', function () { vids.forEach(function (v) { if (document.hidden) v.pause(); else wake(); }); });
  ['aboutbtn', 'markbtn', 'abouttitle', 'aboutttl'].forEach(function (id) { var b = document.getElementById(id); if (b) b.addEventListener('click', function () { setTimeout(scan, 150); setTimeout(scan, 900); setTimeout(wake, 1200); }); });
  scan(); setTimeout(scan, 600);
})();
