/* In-app Vimeo: plays in a dedicated overlay that uses the existing reel frame (.rl) style. Never leaves the page. */
(function () {
  'use strict';

  /* One config spot for the star clip. Leave id empty to keep the hero hidden. */
  var SITE_STAR = {
    id: '1252817707',
    hash: '63971791e8',
    title: 'Lost in Time white noise',
    still: 'reels/media/vimeo-star.jpg'
  };

  var sheet = document.getElementById('sheet-body') || document.getElementById('sheet');
  var savedPage = 0, savedScroll = 0, frame = null, pic = null, opener = null, soundBtn = null;
  var player = null, hideTimer = null, apiReady = null;
  var IDLE = 2500;

  function mountStar() {
    ['vv-star-front', 'vv-star'] /* vv-star-front only exists if the front column is added */.forEach(function (id) { mountStarIn(document.getElementById(id)); });
  }
  function mountStarIn(slot) {
    if (!slot) return;
    if (!SITE_STAR.id) {
      slot.hidden = true;
      slot.innerHTML = '';
      return;
    }
    var title = SITE_STAR.title || 'Watch';
    var hash = SITE_STAR.hash || '';
    slot.innerHTML =
      '<button type="button" class="vv-card vv-card-star" data-vv-id="' + SITE_STAR.id +
      '" data-vv-hash="' + hash +
      '" data-vv-title="' + String(title).replace(/"/g, '&quot;') + '">' +
      '<img src="' + SITE_STAR.still + '" alt="' + String(title).replace(/"/g, '&quot;') + '">' +
      '<span class="vv-watch">▶ watch</span>' +
      '<span class="vv-name">' + String(title).replace(/</g, '') + '</span>' +
      '</button>';
    slot.hidden = false;
  }

  function loadApi(cb) {
    if (window.Vimeo && window.Vimeo.Player) { cb(); return; }
    if (!apiReady) {
      apiReady = new Promise(function (resolve) {
        var s = document.createElement('script');
        s.src = 'https://player.vimeo.com/api/player.js';
        s.onload = resolve;
        s.onerror = resolve;
        document.head.appendChild(s);
      });
    }
    apiReady.then(cb);
  }

  function embedUrl(id, hash) {
    var u = 'https://player.vimeo.com/video/' + id +
      '?autoplay=1&muted=1&playsinline=1&controls=0&loop=1&title=0&byline=0&portrait=0&dnt=1';
    if (hash) u += '&h=' + hash;
    return u;
  }

  function armHide() {
    if (!frame) return;
    frame.classList.remove('vv-idle');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      if (frame && !frame.hidden) frame.classList.add('vv-idle');
    }, IDLE);
  }

  function ensure() {
    if (frame) return;
    frame = document.createElement('div');
    frame.id = 'vv-frame';
    frame.className = 'rl vv-on';
    frame.hidden = true;
    frame.setAttribute('role', 'dialog');
    frame.setAttribute('aria-modal', 'true');
    frame.setAttribute('aria-label', 'Watch');
    frame.innerHTML =
      '<div class="rl-grid" aria-hidden="true"></div>' +
      '<div class="rl-top">' +
        '<button class="rl-chip rl-caps" type="button" data-vv="back">‹ back</button>' +
        '<button class="rl-chip rl-caps" type="button" data-vv="sound" aria-pressed="false">sound</button>' +
        '<span class="rl-sp"></span>' +
        '<button class="rl-chip rl-caps" type="button" data-vv="full">full screen</button>' +
      '</div>' +
      '<div class="rl-pic" id="vv-pic"></div>' +
      '<div class="vv-hit" data-vv="hit" hidden></div>';
    document.body.appendChild(frame);
    frame.style.left = '0';
    frame.style.top = '0';
    frame.style.width = '100vw';
    frame.style.height = '100dvh';
    pic = document.getElementById('vv-pic');
    soundBtn = frame.querySelector('[data-vv="sound"]');
    frame.querySelector('.rl-top').addEventListener('click', function (e) {
      var b = e.target.closest('[data-vv]'); if (!b) return;
      var act = b.getAttribute('data-vv');
      if (act === 'back') close();
      else if (act === 'full') goFull();
      else if (act === 'sound') toggleSound();
      armHide();
    });
    frame.addEventListener('pointerdown', function (e) {
      if (frame.hidden) return;
      if (frame.classList.contains('vv-idle')) {
        e.preventDefault();
        e.stopPropagation();
        armHide();
        return;
      }
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-vv') === 'hit') {
        armHide();
      }
    }, true);
  }

  function bindPlayer(iframe) {
    if (!(window.Vimeo && window.Vimeo.Player)) return;
    try {
      player = new Vimeo.Player(iframe);
    } catch (err) {
      player = null;
      return;
    }
    player.setLoop(true).catch(function () {});
    player.setMuted(true).catch(function () {});
    player.setVolume(0).catch(function () {});
    player.on('ended', function () {
      if (!player) return;
      player.setCurrentTime(0).then(function () { return player.play(); }).catch(function () {});
    });
  }

  function toggleSound() {
    if (!soundBtn) return;
    var on = soundBtn.getAttribute('aria-pressed') !== 'true';
    soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!player) return;
    if (on) {
      player.setMuted(false).catch(function () {});
      player.setVolume(1).catch(function () {});
    } else {
      player.setMuted(true).catch(function () {});
      player.setVolume(0).catch(function () {});
    }
  }

  function open(card) {
    ensure();
    opener = card;
    savedScroll = sheet ? sheet.scrollTop : 0;
    savedPage = window.scrollY || 0;
    var id = card.getAttribute('data-vv-id');
    var hash = card.getAttribute('data-vv-hash');
    var title = card.getAttribute('data-vv-title') || 'Watch';
    frame.setAttribute('aria-label', title);
    if (soundBtn) soundBtn.setAttribute('aria-pressed', 'false');
    player = null;
    pic.innerHTML = '<iframe src="' + embedUrl(id, hash) +
      '" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen playsinline title="' +
      String(title).replace(/"/g, '') + '"></iframe>';
    var still = card.querySelector('img');
    pic.style.backgroundImage = still ? 'url("' + still.getAttribute('src') + '")' : '';
    var hit = frame.querySelector('.vv-hit');
    if (hit) hit.hidden = false;
    frame.hidden = false;
    frame.classList.remove('vv-idle');
    document.documentElement.classList.add('vvopen');
    armHide();
    try { frame.querySelector('[data-vv=back]').focus({ preventScroll: true }); } catch (e) {}
    loadApi(function () {
      var iframe = pic && pic.querySelector('iframe');
      if (iframe) bindPlayer(iframe);
    });
  }

  function close() {
    if (!frame || frame.hidden) return;
    clearTimeout(hideTimer);
    if (fsNow()) fsExit();
    if (player && player.exitFullscreen) { try { player.exitFullscreen().catch(function () {}); } catch (e) {} }
    if (player && player.unload) { try { player.unload(); } catch (e) {} }
    player = null;
    pic.innerHTML = '';
    pic.style.backgroundImage = '';
    frame.hidden = true;
    frame.classList.remove('vv-idle');
    document.documentElement.classList.remove('vvopen');
    if (sheet) sheet.scrollTop = savedScroll;
    window.scrollTo(0, savedPage); requestAnimationFrame(function () { window.scrollTo(0, savedPage); });
    if (opener) { try { opener.focus({ preventScroll: true }); } catch (e) {} }
  }

  function fsNow() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function fsExit() {
    var ex = document.exitFullscreen || document.webkitExitFullscreen;
    if (ex) { try { var p = ex.call(document); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
  }
  /* Where the frame itself cannot go full screen (a phone), the player's own full screen is used. */
  function playerFull() {
    if (player && player.requestFullscreen) { try { player.requestFullscreen().catch(function () {}); } catch (e) {} }
  }
  function goFull() {
    var el = frame;
    if (!el) return;
    if (fsNow()) { fsExit(); return; }
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) { playerFull(); return; }
    try { var p2 = req.call(el); if (p2 && p2.catch) p2.catch(playerFull); } catch (e) { playerFull(); }
  }

  function bindCards() {
    document.querySelectorAll('.vv-card').forEach(function (c) {
      if (c.getAttribute('data-vv-bound')) return;
      c.setAttribute('data-vv-bound', '1');
      c.addEventListener('click', function () { open(c); });
    });
  }

  mountStar();
  bindCards();
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && frame && !frame.hidden) { close(); e.preventDefault(); }
  });
})();
