/* Shared helpers for all Letter Pops playground pages.
   Exposes a single global: LP */
'use strict';

const LP = (function () {

  const PARTY = ['🎉','🎊','🌟','✨','🎈','🥳','🌈','💫','🎵','🎶','🍭','🧁','🎠','🪅','😄','🐣','🦄','💖','🍬','🎪'];

  const PRAISES = [
    'Great job, {name}! 🌟',
    'Wow, {name}! 🎉',
    'Amazing, {name}! 🥳',
    'Super star, {name}! ⭐',
    'You did it, {name}! 🌈',
    'Fantastic, {name}! 🎊'
  ];

  const playerName = localStorage.getItem('lp_name') || 'Superstar';
  let soundOn = localStorage.getItem('lp_sound') !== 'off';
  let lastSpeakTime = 0;
  let lastKeyTime = 0;
  let count = 0;
  let praiseIndex = 0;
  let hue = 200;
  let milestoneEvery = 25;

  const MAX_FLYS = 80;
  const KEY_THROTTLE_MS = 90;
  const SPEAK_THROTTLE_MS = 500;

  let fxLayer = null;
  let starEls = null;
  let hueShift = true;

  const HOLD_MS = 1200;

  const STAR_POINTS = '12 2.5 14.9 8.6 21.5 9.3 16.6 13.8 18 20.3 12 17 6 20.3 7.4 13.8 2.5 9.3 9.1 8.6';
  const STROKE = ' fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';

  const icons = {
    home: '<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"' + STROKE +
      '><path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"' + STROKE +
      '><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"' + STROKE +
      '><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"' + STROKE +
      '><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"' + STROKE +
      '><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + STAR_POINTS + '"/></svg>'
  };

  function isDark() { return document.documentElement.dataset.theme === 'dark'; }

  function toggleTheme() {
    const dark = isDark();
    if (dark) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = 'dark';
    localStorage.setItem('lp_theme', dark ? 'light' : 'dark');
    return !dark;
  }

  // onDone fires after holdMs of continuous press; ringEl gets .holding meanwhile so CSS can animate the fill
  function holdToActivate(target, ringEl, holdMs, onDone, onShortTap) {
    let timer = null;
    let startedAt = 0;
    ringEl.style.setProperty('--hold-ms', holdMs + 'ms');

    function cancel() {
      if (!timer) return;
      clearTimeout(timer);
      timer = null;
      ringEl.classList.remove('holding');
      if (onShortTap && Date.now() - startedAt < holdMs) onShortTap();
    }

    target.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      if (timer) return;
      startedAt = Date.now();
      ringEl.classList.add('holding');
      timer = setTimeout(function () {
        timer = null;
        onDone();
      }, holdMs);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) {
      target.addEventListener(ev, cancel);
    });
    target.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // keyboard activation (Enter/Space on a focused button) is a deliberate adult action
    target.addEventListener('click', function (e) { if (e.detail === 0) onDone(); });
  }

  function gameTitle(opts) {
    if (opts.title) return opts.title;
    return document.title.split(' · ')[0]
      .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '').trim();
  }

  function rand(min, max) { return Math.random() * (max - min) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Chrome-for-iOS speech notice ---------- */
  // Chrome on iPhone/iPad (CriOS) has a long-standing unfixed bug: it must
  // run on Apple's WebKit engine (App Store rule), but Google never wired
  // speechSynthesis through it — speak() succeeds silently, no events ever
  // fire, no audio plays. Nothing fixable from page code; tell the user.
  const IS_CRIOS = /CriOS/i.test(navigator.userAgent);

  function showCriosNotice() {
    if (!IS_CRIOS || sessionStorage.getItem('lp_crios_notice_shown')) return;
    sessionStorage.setItem('lp_crios_notice_shown', '1');
    const el = document.createElement('div');
    el.id = 'criosNotice';
    el.innerHTML =
      '<span>🔈 Chrome on iPhone can\'t play spoken words in these games — ' +
      'it\'s a Chrome/Apple limitation. Open this page in <b>Safari</b> to hear voices!</span>' +
      '<button type="button" id="criosNoticeClose" aria-label="Dismiss">✕</button>';
    document.body.appendChild(el);
    document.getElementById('criosNoticeClose').addEventListener('click', function () { el.remove(); });
    setTimeout(function () { if (el.parentNode) el.remove(); }, 10000);
  }

  /* ---------- Top bar + fx layer ---------- */
  function initPage(opts) {
    opts = opts || {};
    milestoneEvery = opts.milestone || 25;
    hueShift = opts.hueShift !== false;

    const bar = document.createElement('header');
    bar.id = 'topBar';
    bar.innerHTML =
      '<div class="tb-left">' +
        '<div class="hold-ring" id="homeHold">' +
          '<svg class="ring" viewBox="0 0 88 88" aria-hidden="true">' +
            '<circle class="ring-track" cx="44" cy="44" r="40"/>' +
            '<circle class="ring-fill" cx="44" cy="44" r="40"/></svg>' +
          '<button id="homeBtn" class="chunky round" type="button" aria-label="Hold to go home">' + icons.home + '</button>' +
        '</div>' +
        '<span class="tb-label">Hold to go home</span>' +
      '</div>' +
      '<span class="tb-title">' + escapeHtml(gameTitle(opts)) + '</span>' +
      '<div class="tb-right">' +
        (opts.showCounter === false ? ''
          : '<div id="starMeter" role="img" aria-label="0 of 5 stars">' + icons.star.repeat(5) + '</div>') +
        '<button id="themeBtn" class="chunky round" type="button" aria-label="Day or night mode"></button>' +
        '<button id="soundBtn" class="chunky round" type="button" aria-label="Sound on or off"></button>' +
      '</div>';
    document.body.prepend(bar);

    holdToActivate(document.getElementById('homeBtn'), document.getElementById('homeHold'),
      HOLD_MS, function () { location.href = 'index.html'; });

    const themeBtn = document.getElementById('themeBtn');
    function paintThemeBtn() { themeBtn.innerHTML = isDark() ? icons.sun : icons.moon; }
    paintThemeBtn();
    themeBtn.addEventListener('click', function () {
      toggleTheme();
      paintThemeBtn();
      themeBtn.blur();
    });

    fxLayer = document.createElement('div');
    fxLayer.id = 'fxLayer';
    document.body.appendChild(fxLayer);

    showCriosNotice();

    const starsEl = document.getElementById('starMeter');
    starEls = starsEl ? Array.from(starsEl.children) : null;

    const soundBtn = document.getElementById('soundBtn');
    function paintSoundBtn() { soundBtn.innerHTML = soundOn ? icons.soundOn : icons.soundOff; }
    paintSoundBtn();
    soundBtn.addEventListener('click', function () {
      soundOn = !soundOn;
      localStorage.setItem('lp_sound', soundOn ? 'on' : 'off');
      if (!soundOn && 'speechSynthesis' in globalThis) speechSynthesis.cancel();
      paintSoundBtn();
      soundBtn.blur();
    });
  }

  function paintStars(filled) {
    if (!starEls) return;
    starEls.forEach(function (s, i) {
      const on = i < filled;
      if (on && !s.classList.contains('on')) {
        s.classList.remove('pop');
        void s.getBoundingClientRect();
        s.classList.add('pop');
      }
      s.classList.toggle('on', on);
    });
    starEls[0].parentNode.setAttribute('aria-label', filled + ' of 5 stars');
  }

  /* ---------- Debug overlay: add ?debug=1 to any game URL to see it ---------- */
  const DEBUG = /[?&]debug=1\b/.test(location.search);
  let dbgEl = null;
  function dbg(msg) {
    if (!DEBUG) return;
    if (!dbgEl) {
      dbgEl = document.createElement('div');
      dbgEl.id = 'lpDebug';
      dbgEl.style.cssText = 'position:fixed;left:0;right:0;bottom:0;max-height:42vh;' +
        'overflow:auto;background:rgba(0,0,0,.88);color:#7CFC7C;font:11px/1.4 monospace;' +
        'padding:6px 8px;z-index:99999;white-space:pre-wrap;pointer-events:auto;';
      document.body.appendChild(dbgEl);
    }
    const line = document.createElement('div');
    const t = new Date();
    line.textContent = t.toISOString().slice(11, 19) + '.' + String(t.getMilliseconds()).padStart(3, '0') + '  ' + msg;
    dbgEl.appendChild(line);
    dbgEl.scrollTop = dbgEl.scrollHeight;
  }
  if (DEBUG) {
    dbg('speechSynthesis in window: ' + ('speechSynthesis' in globalThis));
    dbg('userAgent: ' + navigator.userAgent);
    if ('speechSynthesis' in globalThis) {
      dbg('voices at load: ' + speechSynthesis.getVoices().length);
      speechSynthesis.addEventListener('voiceschanged', function () {
        dbg('voiceschanged fired, voices now: ' + speechSynthesis.getVoices().length);
      });
    }
  }

  /* ---------- Speech ---------- */
  // iOS/WebKit rule: speechSynthesis.speak() only produces audio when called
  // SYNCHRONOUSLY inside a real user-gesture event handler — no setTimeout,
  // no Promise .then(), no delay of any kind, or it silently does nothing.
  let speechUnlocked = false;
  let pendingSpeech = null; // greeting spoken on load waits for the first gesture

  function unlockSpeech() {
    if (speechUnlocked || !('speechSynthesis' in globalThis)) return;
    speechUnlocked = true;
    dbg('unlockSpeech: first gesture seen');
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      speechSynthesis.speak(u);
    } catch (e) { dbg('unlock speak() threw: ' + e.message); }
    if (pendingSpeech) {
      const t = pendingSpeech;
      pendingSpeech = null;
      speak(t, true);
    }
  }
  document.addEventListener('pointerdown', unlockSpeech, true);
  document.addEventListener('keydown', unlockSpeech, true);

  function speak(text, force) {
    if (!soundOn || !('speechSynthesis' in globalThis)) {
      dbg('speak("' + text + '") skipped: soundOn=' + soundOn + ' hasAPI=' + ('speechSynthesis' in globalThis));
      return;
    }
    if (!speechUnlocked) {
      dbg('speak("' + text + '") deferred: not yet unlocked');
      pendingSpeech = text;
      return;
    }
    const now = Date.now();
    if (!force && now - lastSpeakTime < SPEAK_THROTTLE_MS) {
      dbg('speak("' + text + '") throttled');
      return;
    }
    lastSpeakTime = now;
    if (speechSynthesis.speaking) speechSynthesis.cancel();

    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US';
    u.rate = 0.85;
    u.pitch = 1.2;
    u.volume = 1;
    if (DEBUG) {
      u.addEventListener('start', function () { dbg('EVENT start: "' + text + '"'); });
      u.addEventListener('end', function () { dbg('EVENT end: "' + text + '"'); });
      u.addEventListener('error', function (e) { dbg('EVENT error: "' + text + '" -> ' + e.error); });
    }
    dbg('speak("' + text + '") -> speechSynthesis.speak() called synchronously');
    speechSynthesis.speak(u);
  }

  /* ---------- Floating emoji effects ---------- */
  const ANIMS = ['floatUp', 'driftSpin', 'wobbleFloat'];

  function spawnFly(char, x, y, sizeRem) {
    while (fxLayer.children.length >= MAX_FLYS) fxLayer.firstElementChild.remove();
    const el = document.createElement('span');
    el.className = 'fly';
    el.textContent = char;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    el.style.setProperty('--size', (sizeRem || rand(3, 5.5)) + 'rem');
    el.style.setProperty('--dx', rand(-160, 160) + 'px');
    el.style.setProperty('--dy', rand(-innerHeight * 0.5, -60) + 'px');
    el.style.animation = pick(ANIMS) + ' ' + rand(3, 4.5) + 's ease forwards';
    el.addEventListener('pointerdown', function () {
      if (el.classList.contains('popped')) return;
      el.classList.add('popped');
      setTimeout(function () { el.remove(); }, 380);
    });
    el.addEventListener('animationend', function () { el.remove(); });
    fxLayer.appendChild(el);
    return el;
  }

  function burstAt(x, y, chars, big) {
    chars.forEach(function (c, i) {
      setTimeout(function () {
        spawnFly(c, x + rand(-70, 70), y + rand(-50, 50), big ? rand(4, 6.5) : undefined);
      }, i * 70);
    });
  }

  function randomSpot() {
    return {
      x: rand(innerWidth * 0.15, innerWidth * 0.85),
      y: rand(innerHeight * 0.3, innerHeight * 0.75)
    };
  }

  function partyBurst(times) {
    for (let i = 0; i < (times || 3); i++) {
      const spot = randomSpot();
      burstAt(spot.x, spot.y, [pick(PARTY), pick(PARTY), pick(PARTY), pick(PARTY), pick(PARTY)]);
    }
  }

  /* ---------- Big letter / word label ---------- */
  function showBigLetter(letter) {
    const old = document.querySelector('.big-letter');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'big-letter';
    el.style.color = 'hsl(' + Math.floor(rand(0, 360)) + ', 85%, 45%)';
    el.innerHTML = escapeHtml(letter) + '<small>' + escapeHtml(letter.toLowerCase()) + '</small>';
    document.body.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); });
  }

  function showWordLabel(word) {
    const old = document.querySelector('.word-label');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'word-label';
    el.textContent = word;
    el.style.background = 'hsl(' + Math.floor(rand(0, 360)) + ', 70%, 40%)';
    document.body.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); });
  }

  /* ---------- Counter + celebration ---------- */
  function bumpCounter() {
    count++;
    const step = count % milestoneEvery;
    paintStars(step === 0 ? 5 : Math.floor(step * 5 / milestoneEvery));
    if (hueShift) {
      hue = (hue + 14) % 360;
      document.body.style.setProperty('--h', hue);
      document.body.style.setProperty('--h2', (hue + 40) % 360);
    }
    if (step === 0) {
      celebrate();
      setTimeout(function () {
        if (count % milestoneEvery === 0) paintStars(0);
      }, 1600);
    }
    return count;
  }

  function celebrate(customText) {
    const praise = customText ||
      PRAISES[praiseIndex++ % PRAISES.length].replace('{name}', playerName);
    const el = document.createElement('div');
    el.className = 'praise';
    el.textContent = praise;
    document.body.appendChild(el);
    el.addEventListener('animationend', function () { el.remove(); });
    partyBurst(4);
    speak(praise.replace(/[^\w\s,!']/g, ''), true);
  }

  /* ---------- Listen-and-pick rounds ---------- */
  // opts.next(roundNo) returns { text, say, hero?, heroLabel?, options:[{emoji, label, correct, cls?, scale?}],
  //   yes?, no?(option), delay? }; correct picks bump the stars and load the next round.
  function quiz(opts) {
    const wrap = document.createElement('main');
    wrap.id = 'quiz';
    wrap.innerHTML =
      '<button class="q-prompt chunky" type="button" aria-label="Hear it again">' +
        '<span class="q-say">' + icons.soundOn + '</span><span class="q-text"></span></button>' +
      '<div class="q-hero"></div>' +
      '<div class="q-choices"></div>';
    document.body.appendChild(wrap);

    const promptBtn = wrap.querySelector('.q-prompt');
    const textEl = wrap.querySelector('.q-text');
    const heroEl = wrap.querySelector('.q-hero');
    const choicesEl = wrap.querySelector('.q-choices');
    let round = null;
    let roundNo = 0;
    let locked = false;

    function emojiSpan(ch, cls) {
      const s = document.createElement('span');
      s.className = 'em' + (cls ? ' ' + cls : '');
      s.textContent = ch;
      return s;
    }

    function render(announce) {
      locked = false;
      round = opts.next(roundNo);
      textEl.textContent = round.text;

      heroEl.textContent = '';
      heroEl.classList.toggle('hidden', !round.hero);
      if (round.heroLabel) heroEl.setAttribute('aria-label', round.heroLabel);
      (round.hero || []).forEach(function (h) {
        const slot = document.createElement('span');
        slot.className = 'slot' + (h === '?' ? ' empty' : '');
        slot.textContent = h === '?' ? '?' : h;
        heroEl.appendChild(slot);
      });

      choicesEl.textContent = '';
      choicesEl.classList.toggle('many', round.options.length > 3);
      round.options.forEach(function (o) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'q-card';
        btn.setAttribute('aria-label', o.label);
        const em = emojiSpan(o.emoji, o.cls);
        if (o.scale) em.style.fontSize = o.scale + 'em';
        btn.appendChild(em);
        btn.addEventListener('pointerdown', function (e) { e.preventDefault(); choose(btn, o); });
        choicesEl.appendChild(btn);
      });

      if (announce !== false) speak(round.say || round.text, true);
    }

    function choose(btn, o) {
      if (locked) return;
      if (o.correct) {
        locked = true;
        btn.classList.add('right');
        Array.prototype.forEach.call(choicesEl.children, function (b) { if (b !== btn) b.classList.add('dim'); });
        const r = btn.getBoundingClientRect();
        burstAt(r.left + r.width / 2, r.top + r.height / 3, ['🎉', '⭐', '✨']);
        speak(round.yes || ('Yes! ' + o.label + '!'), true);
        bumpCounter();
        roundNo++;
        setTimeout(render, round.delay || 1700);
      } else {
        btn.classList.remove('wrong');
        void btn.offsetWidth;
        btn.classList.add('wrong');
        speak(round.no ? round.no(o) : ('That is ' + o.label + '. Try again!'), true);
      }
    }

    promptBtn.addEventListener('click', function () { speak(round.say || round.text, true); });

    document.addEventListener('keydown', function (e) {
      const key = guardKey(e);
      if (key === null) return;
      const n = Number.parseInt(key, 10);
      if (n >= 1 && n <= choicesEl.children.length) choose(choicesEl.children[n - 1], round.options[n - 1]);
      else if (key === ' ' || key === 'Enter') speak(round.say || round.text, true);
    });

    render(false);
    // greeting/first prompt waits for the first tap (iOS speech rule), so queue it
    speak(round.say || round.text);
  }

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------- Keyboard guard (mash-proofing) ---------- */
  function guardKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return null;
    if (e.key === 'F11') return null;
    e.preventDefault();
    const now = Date.now();
    if (now - lastKeyTime < KEY_THROTTLE_MS) return null;
    lastKeyTime = now;
    return e.key;
  }

  return {
    icons: icons,
    isDark: isDark,
    toggleTheme: toggleTheme,
    holdToActivate: holdToActivate,
    quiz: quiz,
    shuffled: shuffled,
    playerName: playerName,
    PARTY: PARTY,
    rand: rand,
    pick: pick,
    escapeHtml: escapeHtml,
    initPage: initPage,
    speak: speak,
    spawnFly: spawnFly,
    burstAt: burstAt,
    randomSpot: randomSpot,
    partyBurst: partyBurst,
    showBigLetter: showBigLetter,
    showWordLabel: showWordLabel,
    bumpCounter: bumpCounter,
    celebrate: celebrate,
    guardKey: guardKey,
    isSoundOn: function () { return soundOn; },
    showCriosNotice: showCriosNotice
  };
})();
