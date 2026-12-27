/* Team Leyla Quiz Hub - app shell: state, persistence, backdrop, copy helper, setup screen, modals. */
(function () {
  'use strict';
  var Core = window.Core, THEMES = window.THEMES, ORDER = window.THEME_ORDER;
  var BANK = window.QUESTION_BANK || [];
  var BY_ID = {}; BANK.forEach(function (q) { BY_ID[q.id] = q; });

  var storage; try { storage = window.localStorage; storage.setItem('tlqh:t', '1'); storage.removeItem('tlqh:t'); } catch (e) { storage = Core.memoryStorage(); }
  var store = Core.makeStore(storage, 'tlqh:guest:');

  var DEFAULT_SETUP = { mode: 'solo', format: 'open', difficulty: ['easy', 'medium', 'hard'], pointsMode: 'diff', flatPts: 1, count: 20, custom: '', themes: [], subs: {}, timer: 0, hostPlay: 0 };
  var DEFAULT_SETTINGS = { calm: false, editBeforeCopy: false };

  var App = window.App = {
    Core: Core, THEMES: THEMES, ORDER: ORDER, BANK: BANK, BY_ID: BY_ID, store: store,
    view: 'setup',
    setup: Object.assign({}, DEFAULT_SETUP, store.get('setup', {})),
    settings: Object.assign({}, DEFAULT_SETTINGS, store.get('settings', {})),
    templates: store.get('templates', {}),
    used: store.get('used', []),
    flagged: store.get('flagged', []),
    game: store.get('game', null),
    actions: {}, inputs: {}
  };

  /* ---------- utils ---------- */
  var esc = App.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  App.save = function () {
    store.set('setup', App.setup); store.set('settings', App.settings); store.set('templates', App.templates);
    store.set('used', App.used); store.set('flagged', App.flagged);
    if (App.game) store.set('game', App.game); else store.del('game');
  };
  App.markUsed = function (id) { if (App.used.indexOf(id) === -1) App.used.push(id); };

  /* Streamer shell: stream.html shows this app in a 9:16 iframe (?embed=1) = the capture box; private controls live beside it */
  App.embed = /[?&]embed=1/.test(location.search);
  /* desktop artwork of the game being shown, so the streamer page can use it behind the capture box */
  App.deskArt = function () {
    var v = App.view;
    if (App.TVIEWS && App.TVIEWS[v]) { var ta = (window.TT_ART || {})[App.ttArtKey ? App.ttArtKey() : 'tthome']; return ta && ta.wide ? ta.wide : ''; }
    if (App.DVIEWS && App.DVIEWS[v]) return 'dyk-story.jpg';
    if (App.MVIEWS && App.MVIEWS[v]) return 'bg-ml-home.jpg';
    if (App.HVIEWS && App.HVIEWS[v]) return 'bg-hhome.jpg';
    if (v !== 'mode' && App.RVIEWS && App.RVIEWS[v]) return 'bg-rhome.jpg';
    return v === 'mode' ? 'bg-mode.jpg' : 'bg-home.jpg';
  };
  App.embedPost = function (ctl) { var x = App.embedExtra || {}; App.embedExtra = null; try { parent.postMessage({ t: 'ctl', html: ctl || '', cls: document.body.className, bg: App.deskArt(), clear: x.clear, focus: x.focus }, location.origin); } catch (e) {} };
  App.streamOut = function (app, box, ctl) {
    document.body.classList.add('streamer');
    if (App.embed) { document.body.classList.add('embedded'); app.innerHTML = '<div class="v-stream"><div class="sb-wrap">' + box + '</div></div>'; App.embedPost(ctl); return; }
    app.innerHTML = '<button class="icon-btn txt stream-fab" data-act="open-stream-shell" aria-label="Streamer mode: switch on">\uD83C\uDFA5 Streamer</button><div class="v-stream"><div class="sb-wrap">' + box + '<div class="sb-note">\uD83D\uDCFA Capture this box only. Everything else is private.</div></div>' + ctl + '</div>';
  };
  /* streamer capture box during game selection: a tidy card for viewers; every setting + the Start button sits in the host's private panel */
  App.embedSetup = function (app, key, title, sub, side) {
    var u = App.tallImg(key);
    var box = '<div class="sbox stgbox" id="sbox"' + (u ? ' style="background-image:url(\'' + u + '\')"' : '') + '><div class="stg-wait"><div class="stg-big">' + title + '</div><div class="stg-sm">' + sub + '</div></div></div>';
    App.streamOut(app, box, '<div class="sctl ml-sside">' + side + '</div>');
  };
  var toastT;
  App.toast = function (msg) {
    if (App.embed) { try { parent.postMessage({ t: 'toast', msg: msg }, location.origin); } catch (e) {} return; }
    var t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 1600);
  };

  /* ---------- clipboard (Clipboard API + iOS-safe fallback) ---------- */
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px;';
    document.body.appendChild(ta);
    ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta); return ok;
  }
  App.writeClipboard = function (text) {
    if (App.embed) { try { parent.postMessage({ t: 'copy', text: text }, location.origin); } catch (e) {} return Promise.resolve(true); }
    return new Promise(function (resolve) {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(fallbackCopy(text)); });
      } else resolve(fallbackCopy(text));
    });
  };
  App.copy = function (text, label) {
    if (!text) { App.toast('Nothing to copy'); return; }
    if (App.settings.editBeforeCopy) { App.openModal('<h2>Edit before copying</h2><textarea id="copy-edit" rows="4">' + esc(text) + '</textarea><div class="row" style="margin-top:10px"><button class="btn primary grow" data-act="copy-edited">Copy</button><button class="btn" data-act="close-modal">Cancel</button></div>'); return; }
    App.writeClipboard(text).then(function (ok) {
      if (ok) App.toast('Copied ✓ ' + (label || ''));
      else App.openModal('<h2>Copy this text</h2><p class="help">Automatic copy was blocked. Press and hold the text to copy it.</p><textarea rows="4" readonly onfocus="this.select()">' + esc(text) + '</textarea><button class="btn" data-act="close-modal">Done</button>');
    });
  };
  App.actions['copy-edited'] = function () {
    var v = document.getElementById('copy-edit').value.replace(/\s+/g, ' ').trim();
    App.writeClipboard(v).then(function (ok) { App.closeModal(); App.toast(ok ? 'Copied ✓' : 'Copy blocked - long-press to copy'); });
  };

  /* ---------- modal ---------- */
  App.openModal = function (html) {
    document.getElementById('modal-root').innerHTML = '<div class="modal-back" data-act="close-backdrop"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
  };
  App.closeModal = function () { document.getElementById('modal-root').innerHTML = ''; };
  App.actions['close-modal'] = App.closeModal;

  /* ---------- themed backdrop (your illustrated images) ---------- */
  var IMGDIR = '';
  App.imgUrl = function (n) { return IMGDIR + n; };
  var IMG = {
    home: ['bg-home.jpg'], setup: ['bg-setup.jpg'], leader: ['bg-leader.jpg'],
    general: ['bg-general.jpg'], football: ['bg-football.jpg'], sports: ['bg-sports.jpg'], geography: ['bg-geography.jpg'],
    nature: ['bg-nature.jpg'], science: ['bg-science.jpg'], history: ['bg-history.jpg'], movies: ['bg-movies.jpg'],
    tv: ['bg-tv.jpg', 'bg-tv2.jpg'], music: ['bg-music.jpg'], celebrities: ['bg-celebrities.jpg'], gaming: ['bg-gaming.jpg'],
    food: ['bg-food.jpg'], tech: ['bg-tech.jpg'], space: ['bg-space.jpg'],
    mode: ['bg-mode.jpg'], rhome: ['bg-rhome.jpg'], rsetup: ['bg-rsetup.jpg'], rleader: ['bg-rleader.jpg'], riddle: ['bg-riddle.jpg'], hangman: ['bg-hangman.jpg'], hhome: ['bg-hhome.jpg'], hsetup: ['bg-hangman.jpg'], hleader: ['bg-hangman.jpg']
  };
  /* Mad Libs Theatre artwork comes from data/madlibs-config.js (null = red-and-gold placeholder styling) */
  var MLK = window.ML_ART || {}; Object.keys(window.TT_ART || {}).forEach(function (k) { MLK[k] = window.TT_ART[k]; });
  Object.keys(MLK).forEach(function (k) { IMG[k] = [MLK[k].wide || '']; if (!THEMES[k]) THEMES[k] = /^tt/.test(k) ? { label: 'Top Ten', icon: '🔟', c1: (window.TT_THEME || {}).c1 || '#d96a00', c2: (window.TT_THEME || {}).c2 || '#3d1700', decor: ['🔟','⭐','🏆'] } : { label: 'Mad Libs Theatre', icon: '🎭', c1: (window.ML_THEME || {}).c1 || '#8f1230', c2: (window.ML_THEME || {}).c2 || '#2a0610', decor: ['🎭','⭐','🎤'] }; });
  function mlArt(key, tall) { return MLK[key] ? (tall ? MLK[key].tall : MLK[key].wide) ? IMGDIR + (tall ? MLK[key].tall : MLK[key].wide) : '' : null; }
  var BANNER = { hhome: 1, home: 1, setup: 1, leader: 1, mode: 1, rhome: 1, rsetup: 1, rleader: 1 };
  var bgOn = 'bgA', lastKey = null, preloaded = {};
  var portraitMQ = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null, lastArgs = null;
  function isPortrait() { return !!(portraitMQ && portraitMQ.matches); }
  /* portrait art, also used as the Streamer Mode capture-box backdrop */
  /* streamer box art: fetched once into memory (blob) so re-renders never re-download or flash a plain background */
  var artBlob = {};
  App.tallImg = function (key) { var ml = mlArt(key, true); if (ml !== null) return ml ? (artBlob[ml] || ml) : ''; var u = IMGDIR + 'bg-' + (IMG[key] ? key : 'general') + '-tall.jpg'; return artBlob[u] || u; };
  App.warmArt = function () {
    if (!window.fetch || !window.URL || !URL.createObjectURL) return;
    Object.keys(IMG).forEach(function (k) {
      if (mlArt(k, true) !== null) { var mu = mlArt(k, true); if (mu && !artBlob[mu]) fetch(mu).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) artBlob[mu] = URL.createObjectURL(b); }).catch(function () {}); return; }
      var u = IMGDIR + 'bg-' + k + '-tall.jpg'; if (artBlob[u]) return;
      fetch(u).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) { if (b) artBlob[u] = URL.createObjectURL(b); }).catch(function () {});
    });
  };
  if (App.embed) setTimeout(App.warmArt, 0);
  function imgUrl(key, variant) {
    var ml = mlArt(key, isPortrait()); if (ml !== null) return ml;
    var l = IMG[key] || IMG.general;
    if (isPortrait()) return IMGDIR + 'bg-' + (IMG[key] ? key : 'general') + '-tall.jpg';
    return IMGDIR + l[(variant || 0) % l.length];
  }
  function setArt() { var vw = window.innerWidth, vh = window.innerHeight, sc = Math.max(vw / 900, vh / 1599), W = 900 * sc, H = 1599 * sc, st = document.documentElement.style;
    st.setProperty('--ax', ((vw - W) / 2) + 'px'); st.setProperty('--ay', ((vh - H) / 2) + 'px'); st.setProperty('--aw', W + 'px'); st.setProperty('--ah', H + 'px'); }
  function setArt2() { var vw = window.innerWidth, vh = window.innerHeight, sc = Math.max(vw / 851, vh / 1848), W = 851 * sc, H = 1848 * sc, st = document.documentElement.style;
    st.setProperty('--bx', ((vw - W) / 2) + 'px'); st.setProperty('--by', ((vh - H) / 2) + 'px'); st.setProperty('--bw', W + 'px'); st.setProperty('--bh', H + 'px'); }
  setArt2(); window.addEventListener('resize', setArt2);
  setArt(); window.addEventListener('resize', setArt); window.addEventListener('orientationchange', setArt);
  if (portraitMQ) { var onOri = function () { if (lastArgs) { lastKey = null; App.setBackdrop(lastArgs[0], lastArgs[1]); } };
    if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', onOri); else if (portraitMQ.addListener) portraitMQ.addListener(onOri); }
  App.preload = function (key, variant) {
    var u = imgUrl(key, variant); if (!u || preloaded[u]) return; preloaded[u] = 1; var i = new Image(); i.src = u;
  };
  var bgToken = 0;
  App.setBackdrop = function (key, variant) {
    lastArgs = [key, variant];
    var th = THEMES[key] || THEMES.general, url = imgUrl(key, variant), sig = url;
    document.body.classList.toggle('pg-banner', !!BANNER[key]); document.body.setAttribute('data-theme', key);
    if (lastKey === sig) return; lastKey = sig;
    var token = ++bgToken;
    /* only swap once the picture has loaded, so you never see an empty background */
    var done = false;
    var show = function () {
      if (done || token !== bgToken) return; done = true;
      var next = bgOn === 'bgA' ? 'bgB' : 'bgA';
      var el = document.getElementById(next), old = document.getElementById(bgOn);
      el.style.backgroundImage = (url ? 'url(' + url + '), ' : '') + 'linear-gradient(160deg,' + th.c1 + ',' + th.c2 + ')';
      document.getElementById('bgblur').style.backgroundImage = url ? 'url(' + url + ')' : 'none';
      void el.offsetWidth; el.classList.add('on'); old.classList.remove('on'); bgOn = next;
    };
    if (!url) { show(); return; }
    var im = new Image(); im.onload = show; im.onerror = show; im.src = url;
    if (im.complete) show();
  };
  /* warm the cache with the page backgrounds so Home/Setup/Leaderboard appear instantly */
  setTimeout(function () { ['mode', 'home', 'rhome', 'hhome', 'setup', 'leader', 'rsetup', 'hangman', 'hsetup'].forEach(function (k) { App.preload(k); }); }, 1500);

  /* ---------- pools ---------- */
  App.poolBank = function (s) {
    var themes = s.themes.length ? s.themes : ORDER;
    return BANK.filter(function (q) {
      if (App.flagged.indexOf(q.id) !== -1) return false;
      if (themes.indexOf(q.theme) === -1) return false;
      var subs = s.subs[q.theme];
      if (subs && subs.length && subs.indexOf(q.subcategory) === -1) return false;
      return true;
    });
  };
  App.subcategories = function (theme) {
    var seen = {}; BANK.forEach(function (q) { if (q.theme === theme) seen[q.subcategory] = 1; }); return Object.keys(seen).sort();
  };

  /* ---------- shell ---------- */
  /* the four buttons painted on every game's home artwork (Play / Resume / Leaderboard / Switch game) */
  App.homeHits = function (o) {
    return '<button class="hit h-play" data-act="' + o.play + '" aria-label="Play"></button>' +
      '<button class="hit h-res" data-act="' + (o.has ? o.resume : 'no-resume') + '" aria-label="Resume"></button>' +
      '<button class="hit h-lb" data-act="' + o.board + '" aria-label="Leaderboard"></button>' +
      '<button class="hit h-sw" data-act="go-mode" aria-label="Switch game"></button>';
  };
  App.actions['no-resume'] = function () { App.toast('Nothing to resume yet – press Play to start!'); };
  App.hud = function (extra) {
    var v = App.view, rv = !!(App.RVIEWS && App.RVIEWS[v]), hv = !!(App.HVIEWS && App.HVIEWS[v]);
    var h = '';
    /* ‹ Back on a game's selection screen = that game's home; 🏠 elsewhere inside a game. (The main menu is reached with Switch game on each home screen.) */
    var tv = !!(App.TVIEWS && App.TVIEWS[v]), dv = !!(App.DVIEWS && App.DVIEWS[v]);
    var home = tv ? 'tt-home' : rv ? 'r-home' : (hv && /^h/.test(v)) ? 'h-home' : 'go-home';
    var isHome = v === 'mode' || v === 'home' || v === 'rhome' || v === 'hhome' || v === 'tthome' || v === 'dykhome' || /^ml/.test(v);
    if (!isHome) h += (v === 'setup' || v === 'rsetup' || v === 'hsetup' || v === 'ttsetup')
      ? '<button class="icon-btn txt" data-act="' + home + '" aria-label="Back to the game home">‹ Back</button>'
      : '<button class="icon-btn" data-act="' + home + '" aria-label="Game home">🏠</button>';
    if (!App.embed) h += '<button class="icon-btn txt" data-act="open-stream-shell" aria-label="Streamer mode: switch on">🎥 Streamer</button>';
    var stats = dv ? 'dyk-stats' : tv ? 'tt-stats' : (App.MVIEWS && App.MVIEWS[v]) ? 'ml-stats' : (rv && v !== 'mode') ? 'r-stats' : hv ? 'h-stats' : 'open-stats';
    return '<div class="hud">' + (extra || '') + h +
      '<button class="icon-btn" data-act="' + stats + '" aria-label="Statistics">📊</button>' +
      '<button class="icon-btn" data-act="open-settings" aria-label="Settings">⚙️</button></div>';
  };
  App.topbar = App.hud;

  var SCROLLERS = '.ml-scroll, .zone, .hm-tray, .sctl, .setup-grid .col, .drawer-in, .lb-scroll, .qcard, .modal, .tta-panel, .tt-dock';
  App.render = function () {
    var app = document.getElementById('app');
    /* keep scroll positions when a click only refreshes the same screen */
    var keep = null;
    if (!App.resetScroll && App._lastView === App.view) {
      keep = { y: window.pageYOffset, els: [].map.call(app.querySelectorAll(SCROLLERS), function (e) { return e.scrollTop; }) };
    }
    App.resetScroll = false; App._lastView = App.view;
    App._render();
    if (App.embed && !document.body.classList.contains('streamer')) App.embedPost('');
    if (keep) {
      [].forEach.call(app.querySelectorAll(SCROLLERS), function (e, i) { if (keep.els[i]) e.scrollTop = keep.els[i]; });
      if (keep.y) window.scrollTo(0, keep.y);
    }
  };
  App._render = function () {
    var app = document.getElementById('app');
    document.body.classList.toggle('calm', !!App.settings.calm);
    var v = App.view;
    document.body.classList.remove('streamer');
    var isH = !!(App.HVIEWS && App.HVIEWS[v] && App.renderRiddle);
    var isR = isH || !!(App.RVIEWS && App.RVIEWS[v] && App.renderRiddle);
    document.body.classList.toggle('riddle', isR && !isH && v !== 'mode');
    var isM = !!(App.MVIEWS && App.MVIEWS[v]);
    var isT = !!(App.TVIEWS && App.TVIEWS[v]);
    var isD = !!(App.DVIEWS && App.DVIEWS[v] && App.renderDyk);
    document.body.classList.toggle('topten', isT);
    document.body.classList.toggle('dyk', isD);
    document.body.classList.toggle('ttstage', isT || isD || v === 'mode');
    document.body.classList.toggle('hangman', isH && !isM && !isT);
    document.body.classList.toggle('madlibs', isM && !isT);
    if ((v === 'play' || v === 'results') && !App.game) v = App.view = 'home';
    if (isD) App.renderDyk(app);
    else if (isR) App.renderRiddle(v, app);
    else if (v === 'play') App.renderPlay(app);
    else if (v === 'results') App.renderResults(app);
    else if (v === 'tiebreak') App.renderTiebreak(app);
    else if (v === 'setup') { App.setBackdrop('setup'); renderSetup(app); }
    else if (v === 'leader') { App.setBackdrop('leader'); renderLeader(app); }
    else { App.view = 'home'; App.setBackdrop('home'); renderHome(app); }
  };

  /* ---------- home ---------- */
  function renderHome(app) {
    app.innerHTML = '<div class="v-mode v-home">' + App.hud() + App.homeHits({ play: 'go-setup', resume: 'resume', has: !!App.game, board: 'go-leader' }) + '</div>';
  }

  /* ---------- game selection ---------- */
  function seg(name, opts, cur) {
    return '<div class="seg" role="group">' + opts.map(function (o) {
      return '<button class="chip ' + (o.cls || '') + '" data-act="set" data-k="' + name + '" data-v="' + o.v + '" aria-pressed="' + (String(cur) === String(o.v)) + '">' + o.l + '</button>';
    }).join('') + '</div>';
  }
  /* difficulty is a list of the levels to include (older saves stored one word) */
  App.diffList = function (s) {
    var d = s.difficulty;
    if (Array.isArray(d)) return d.length ? d : ['easy', 'medium', 'hard'];
    return (!d || d === 'mixed') ? ['easy', 'medium', 'hard'] : [d];
  };
  function multi(opts, curList, act) {
    return '<div class="seg" role="group">' + opts.map(function (o) {
      return '<button class="chip ' + (o.cls || '') + '" data-act="' + act + '" data-v="' + o.v + '" aria-pressed="' + o.on + '">' + o.l + '</button>';
    }).join('') + '</div>';
  }
  function renderSetup(app) {
    var s = App.setup; s.difficulty = App.diffList(s); if (!s.pointsMode) s.pointsMode = 'diff'; if (!s.flatPts) s.flatPts = 1;
    var dl = s.difficulty, flat = s.pointsMode === 'flat', pool = App.poolBank(s);
    var avail = Core.availableQuestions(pool, { themes: [], difficulty: s.difficulty }, App.used).length;
    var want = s.count === 'custom' ? Math.max(1, parseInt(s.custom, 10) || 0) : s.count;
    var themeChips = ORDER.map(function (k) {
      return '<button class="chip" data-act="theme" data-v="' + k + '" aria-pressed="' + (s.themes.indexOf(k) !== -1) + '">' + THEMES[k].icon + ' ' + THEMES[k].label + '</button>';
    }).join('');
    var subHtml = s.themes.map(function (k) {
      var subs = App.subcategories(k), cur = s.subs[k] || [];
      return '<div class="help"><b>' + THEMES[k].label + '</b></div><div class="seg">' + subs.map(function (sc) {
        return '<button class="chip" data-act="sub" data-t="' + k + '" data-v="' + esc(sc) + '" aria-pressed="' + (cur.indexOf(sc) !== -1) + '">' + esc(sc) + '</button>';
      }).join('') + '</div>';
    }).join('');
    var countOpts = [10, 20, 30, 50, 100].map(function (n) { return { v: n, l: n }; }).concat([{ v: 'custom', l: 'Custom' }]);
    var msg = '';
    if (avail === 0) msg = '<span class="notice warn">No unused questions left for these settings.</span>';
    else if (avail < want) msg = '<span class="notice">Only ' + avail + ' unused questions match.</span>';
    else msg = '<span class="help">' + avail + ' questions available</span>';
    var cols = '<div class="col">' + (App.embed ? '' : '<label class="lbl">Game mode</label>' + seg('mode', [{ v: 'solo', l: '👤 Solo' }, { v: 'host', l: '👥 Host (multiplayer)' }, { v: 'stream', l: '🎥 Streamer (TikTok LIVE)' }], s.mode)) +
      (s.mode !== 'solo' || App.embed ? '<label class="lbl">Host plays along?</label>' + seg('hostPlay', [{ v: 0, l: 'No – host sees answers' }, { v: 1, l: '🙈 Yes – host can’t see answers' }], s.hostPlay ? 1 : 0) + (s.hostPlay ? '<p class="help">The answer stays hidden from you. Type viewers’ answers in the <b>Check an answer</b> box, or tap <b>Reveal answer</b>.</p>' : '') : '') +
      '<label class="lbl">Answer format</label>' + seg('format', [{ v: 'open', l: 'Open answer' }, { v: 'mc', l: 'Multiple choice' }], s.format) +
      '<label class="lbl">Difficulty <span class="help">(pick one or more)</span></label>' + multi([
        { v: 'easy', l: 'Easy' + (flat ? '' : ' 1pt'), cls: 'easy', on: dl.indexOf('easy') !== -1 },
        { v: 'medium', l: 'Medium' + (flat ? '' : ' 2pts'), cls: 'medium', on: dl.indexOf('medium') !== -1 },
        { v: 'hard', l: 'Hard' + (flat ? '' : ' 3pts'), cls: 'hard', on: dl.indexOf('hard') !== -1 },
        { v: 'all', l: 'Mixed (all)', cls: 'mixed', on: dl.length === 3 }], dl, 'diff') +
      '<label class="lbl">Points</label>' + seg('pointsMode', [{ v: 'diff', l: 'Harder = more points' }, { v: 'flat', l: 'Same for every question (1 pt)' }], s.pointsMode) +
      '<label class="lbl">Number of questions</label>' + seg('count', countOpts, s.count) +
      (s.count === 'custom' ? '<input type="number" min="1" max="500" inputmode="numeric" placeholder="How many?" value="' + esc(s.custom) + '" data-input="custom" style="margin-top:.4em">' : '') +
      (s.mode === 'solo' && !App.embed ? '<label class="lbl">Timer per question</label>' + seg('timer', [{ v: 0, l: 'Off' }, { v: 15, l: '15s' }, { v: 30, l: '30s' }, { v: 60, l: '60s' }], s.timer) : '') +
      '</div><div class="col"><label class="lbl">Themes <span class="help">(pick several, or none for all)</span></label><div class="seg">' + themeChips + '</div>' +
      (subHtml ? '<details style="margin-top:.5em"><summary class="help">Narrow by subcategory (optional)</summary>' + subHtml + '</details>' : '') + '</div></div>';
    var startBtn = '<button class="btn primary" data-act="start"' + (avail === 0 ? ' disabled' : '') + '>Start quiz 🐣</button>';
    if (s.mode === 'stream' && !App.embed) { App.renderStreamLobby(app, s, cols, msg, startBtn, dl, want); return; }
    if (App.embed) { App.embedSetup(app, 'setup', '🎮 Getting ready…', 'Team Leyla Quiz is about to begin!', '<div class="ml-sf">' + startBtn + msg + '</div><div class="ml-su"><div class="ml-sh"><button class="btn small" data-act="go-home">‹ Back</button><h2>🎮 Game selection</h2></div><div class="setup-grid">' + cols + '</div></div>'); return; }
    app.innerHTML = '<div class="v-setup">' + App.hud() + '<div class="zone"><section class="glass" aria-label="Game selection"><div class="setup-grid">' + cols +
      '</section></div><div class="setup-actions">' + msg + startBtn + '</div></div>';
  }

  /* ---------- leaderboard page ---------- */
  App.store = store; App.hist = store.get('hist', []); App.alltime = store.get('alltime', {}); App.lbTab = 'recent';
  App.recordGame = function (g) {
    if (g.recorded) return; g.recorded = true;
    var entry = { t: Date.now(), mode: g.mode, total: g.total, themes: (g.setup.themes.length ? g.setup.themes : ORDER).map(function (k) { return THEMES[k].label; }) };
    if (g.mode === 'host') {
      entry.players = Core.rankPlayers(g.host.players).map(function (p) { return { name: p.name, score: p.score, rank: p.rank }; });
      entry.players.forEach(function (p) {
        var k = Core.normalizeText(p.name), a = App.alltime[k] = App.alltime[k] || { name: p.name, points: 0, games: 0, wins: 0 };
        a.points += p.score; a.games++; if (p.rank === 1 && p.score > 0) a.wins++;
      });
    } else entry.solo = { score: g.solo.score, correct: g.solo.correct };
    g.recEntry = entry; App.hist.unshift(entry); App.hist = App.hist.slice(0, 30);
    store.set('hist', App.hist); store.set('alltime', App.alltime);
  };
  /* undo a recorded result (used when the host goes back from the final screen to fix a name) */
  App.unrecordGame = function (g) {
    if (!g.recorded) return; var e = g.recEntry; g.recorded = false;
    if (!e) return;
    App.hist = App.hist.filter(function (x) { return x.t !== e.t; });
    (e.players || []).forEach(function (p) {
      var k = Core.normalizeText(p.name), a = App.alltime[k]; if (!a) return;
      a.points -= p.score; a.games--; if (p.rank === 1 && p.score > 0) a.wins--;
      if (a.games <= 0) delete App.alltime[k];
    });
    g.recEntry = null; store.set('hist', App.hist); store.set('alltime', App.alltime);
  };
  function renderLeader(app) {
    var body;
    if (App.lbTab === 'alltime') {
      var list = Object.keys(App.alltime).map(function (k) { var a = App.alltime[k]; return { id: k, name: a.name, score: a.points, games: a.games, wins: a.wins }; });
      var ranked = Core.rankPlayers(list), by = {}; list.forEach(function (x) { by[x.id] = x; });
      body = ranked.length ? '<div class="lb-scroll">' + ranked.slice(0, 50).map(function (p) {
        return '<div class="lb-item"><span class="lb-rank">' + p.rank + '</span><span class="lb-name">' + esc(p.name) + '</span><span class="help" style="margin:0">' + by[p.id].games + ' games · ' + by[p.id].wins + ' wins</span><span class="lb-score">' + p.score + '</span></div>';
      }).join('') + '</div><div class="row" style="margin-top:.5em"><button class="btn small primary" data-act="copy-alltime">📋 Copy all-time top three</button><button class="btn small danger" data-act="clear-lb">Clear</button></div>'
        : '<p class="help">No host games finished yet. Players you award points to appear here after a quiz ends.</p>';
    } else {
      body = App.hist.length ? '<div class="lb-scroll">' + App.hist.map(function (h, hi) {
        var d = new Date(h.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
        var inner = h.players ? (h.players.slice(0, 3).map(function (p) { return p.rank + '. ' + esc(p.name) + ' (' + p.score + ')'; }).join(' · ') || 'No points awarded') : 'Solo: ' + h.solo.score + ' pts, ' + h.solo.correct + '/' + h.total + ' correct';
        return '<div class="lb-item" style="display:block"><b>' + d + ' · ' + (h.mode === 'host' ? 'Host' : 'Solo') + ' · ' + h.total + ' questions</b><div class="help">' + inner + '</div>' + (h.players && h.players.length ? '<button class="btn small primary" style="margin-top:.4em" data-act="copy-game" data-i="' + hi + '">\uD83D\uDCCB Copy top three</button>' : '') + '</div>';
      }).join('') + '</div>' : '<p class="help">No finished quizzes yet - play one and it appears here.</p>';
    }
    app.innerHTML = '<div class="v-leader">' + App.hud() + '<div class="zone"><section class="glass"><div class="tabs">' +
      '<button class="chip" data-act="lbtab" data-v="recent" aria-pressed="' + (App.lbTab === 'recent') + '">Recent games</button>' +
      '<button class="chip" data-act="lbtab" data-v="alltime" aria-pressed="' + (App.lbTab === 'alltime') + '">All-time (this device)</button></div>' + body +
      '</section></div></div>';
  }
  App.actions.lbtab = function (el) { App.lbTab = el.dataset.v; App.render(); };
  App.actions['copy-alltime'] = function () {
    var list = Object.keys(App.alltime).map(function (k) { return { id: k, name: App.alltime[k].name, score: App.alltime[k].points }; });
    App.copy(Core.leaderboardCopy(list, App.templates), 'leaderboard');
  };
  App.actions['copy-game'] = function (el) {
    var h = App.hist[+el.dataset.i]; if (!h || !h.players) return;
    App.copy(Core.leaderboardCopy(h.players.map(function (p, i) { return { id: 'h' + i, name: p.name, score: p.score }; }), App.templates), 'leaderboard');
  };
  App.actions['clear-lb'] = function () { if (window.confirm('Clear saved leaderboards on this device?')) { App.hist = []; App.alltime = {}; store.set('hist', []); store.set('alltime', {}); App.render(); } };
  App.actions['open-stream-shell'] = function () { try { sessionStorage.setItem('tl-switch', App.view || '1'); } catch (e) {} location.href = 'stream.html'; };
  App.actions['go-home'] = function () { App.view = 'home'; App.render(); window.scrollTo(0, 0); };
  App.actions['go-setup'] = function () { App.view = 'setup'; App.render(); window.scrollTo(0, 0); };
  App.actions['go-leader'] = function () { App.view = 'leader'; App.render(); window.scrollTo(0, 0); };

  App.actions.set = function (el) {
    var k = el.dataset.k, v = el.dataset.v;
    App.setup[k] = (k === 'count' && v !== 'custom') || k === 'timer' || k === 'flatPts' || k === 'hostPlay' ? parseInt(v, 10) : v;
    App.save(); App.render();
  };
  App.actions.diff = function (el) {
    var v = el.dataset.v, d = App.diffList(App.setup).slice(), ALL = ['easy', 'medium', 'hard'];
    if (v === 'all') d = ALL.slice();
    else { var i = d.indexOf(v); if (i === -1) d.push(v); else if (d.length > 1) d.splice(i, 1); }
    App.setup.difficulty = ALL.filter(function (x) { return d.indexOf(x) !== -1; });
    App.save(); App.render();
  };
  App.actions.theme = function (el) {
    var v = el.dataset.v, i = App.setup.themes.indexOf(v);
    if (i === -1) App.setup.themes.push(v); else { App.setup.themes.splice(i, 1); delete App.setup.subs[v]; }
    App.save(); App.render();
  };
  App.actions.sub = function (el) {
    var t = el.dataset.t, v = el.dataset.v, a = App.setup.subs[t] = App.setup.subs[t] || [], i = a.indexOf(v);
    if (i === -1) a.push(v); else a.splice(i, 1);
    App.save(); App.render();
  };
  App.inputs.custom = function (el) { App.setup.custom = el.value; App.save(); };
  App.actions.resume = function () { App.view = App.game.finished ? 'results' : 'play'; App.render(); };

  /* ---------- stats & settings ---------- */
  App.actions['open-stats'] = function () {
    var st = Core.bankStats(BANK, App.used);
    var rows = ORDER.filter(function (k) { return st.byTheme[k]; }).map(function (k) {
      return '<tr><td>' + THEMES[k].icon + ' ' + THEMES[k].label + '</td><td>' + st.byTheme[k].total + '</td><td>' + st.byTheme[k].remaining + '</td></tr>';
    }).join('');
    var ver = BANK.filter(function (q) { return q.status === 'verified'; }).length;
    App.openModal('<h2>Question bank</h2><p><b>' + st.total + '</b> total · <b>' + st.played + '</b> played · <b>' + st.remaining + '</b> remaining</p>' +
      '<p class="help">Difficulty: ' + st.byDifficulty.easy + ' easy, ' + st.byDifficulty.medium + ' medium, ' + st.byDifficulty.hard + ' hard</p>' +
      '<div class="notice">Verification: ' + ver + ' of ' + st.total + ' questions are marked verified. The rest are <b>unreviewed</b> starter questions - please check anything you are unsure of and use the flag button.</div>' +
      '<table class="stats"><tr><th>Theme</th><th>Total</th><th>Left</th></tr>' + rows + '</table>' +
      '<p class="help">Played history is saved on this device only (guest mode). Clearing browser data or using another device starts fresh. Accounts are planned for Phase 2.</p>' +
      '<div class="row"><button class="btn danger" data-act="reset-history">Reset played history</button><button class="btn grow" data-act="close-modal">Close</button></div>');
  };
  App.actions['reset-history'] = function () {
    if (!window.confirm('Reset played history? Questions you have played can appear again.')) return;
    App.used = []; App.flagged = []; App.save(); App.closeModal(); App.toast('History reset'); App.render();
  };
  App.actions['open-settings'] = function () {
    var T = Object.assign({}, Core.DEFAULT_TEMPLATES, App.templates);
    function f(k, l) { return '<label class="help">' + l + '</label><input type="text" data-tpl="' + k + '" value="' + esc(T[k]) + '">'; }
    App.openModal('<h2>Settings</h2>' +
      '<label class="row"><input type="checkbox" id="s-calm"' + (App.settings.calm ? ' checked' : '') + ' style="width:22px;height:22px"> Calm mode (reduce motion)</label>' +
      '<label class="row" style="margin-top:8px"><input type="checkbox" id="s-edit"' + (App.settings.editBeforeCopy ? ' checked' : '') + ' style="width:22px;height:22px"> Show an edit box before copying</label>' +
      '<h3 style="margin-top:16px">Copy templates</h3><p class="help">Questions always read “Question X: …” and answers “CORRECT! The answer is … Onto question X”. Comments are kept within TikTok’s 150-character limit.</p>' +
      f('hint', 'Hint') + f('leadIntro', 'Leaderboard intro') +
      '<p class="help" style="margin-top:14px">Credits: many questions come from Open Trivia DB (opentdb.com) and OpenTriviaQA (github.com/uberspot/OpenTriviaQA), both CC BY-SA 4.0, and The Trivia API (the-trivia-api.com), CC BY-NC 4.0. Wording and difficulty may have been adjusted.</p>' +
      '<div class="row" style="margin-top:12px"><button class="btn primary grow" data-act="save-settings">Save</button><button class="btn" data-act="reset-templates">Reset templates</button></div>');
  };
  App.actions['save-settings'] = function () {
    App.settings.calm = document.getElementById('s-calm').checked;
    App.settings.editBeforeCopy = document.getElementById('s-edit').checked;
    var t = {};
    Array.prototype.forEach.call(document.querySelectorAll('[data-tpl]'), function (i) {
      if (i.value.trim() && i.value !== Core.DEFAULT_TEMPLATES[i.dataset.tpl]) t[i.dataset.tpl] = i.value;
    });
    App.templates = t; App.save(); App.closeModal(); App.toast('Saved'); App.render();
  };
  App.actions['reset-templates'] = function () { App.templates = {}; App.save(); App.closeModal(); App.toast('Templates reset'); };
  App.actions['close-backdrop'] = function (el, ev) { if (ev.target === el) App.closeModal(); };

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]'); if (!el) return;
    var fn = App.actions[el.dataset.act]; if (fn) fn(el, ev);
  });
  document.addEventListener('input', function (ev) {
    var k = ev.target.dataset && ev.target.dataset.input; if (k && App.inputs[k]) App.inputs[k](ev.target);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.enter) {
      ev.preventDefault(); var fn = App.actions[ev.target.dataset.enter]; if (fn) fn(ev.target, ev);
    }
  });

  window.addEventListener('message', function (ev) {
    if (App.embed && ev.origin === location.origin && ev.data && ev.data.t === 'inp') { var fi = App.inputs[ev.data.input]; if (fi) fi({ dataset: ev.data.dataset || {}, value: ev.data.value || '' }); return; }
    if (!App.embed || ev.origin !== location.origin || !ev.data || ev.data.t !== 'act') return;
    var m = ev.data, holder = document.createElement('div'); holder.style.display = 'none';
    Object.keys(m.values || {}).forEach(function (id) { var i = document.createElement('input'); i.id = id; i.value = m.values[id]; holder.appendChild(i); });
    document.body.appendChild(holder);
    try { var fn = App.actions[m.act]; if (fn) fn({ dataset: m.dataset || {}, value: '' }, {}); } finally { holder.remove(); }
  });
  document.addEventListener('DOMContentLoaded', function () {
    if (App.game && !BY_ID[App.game.ids[App.game.index]]) App.game = null;
    App.view = 'mode';
    App.render();
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () {});
  });
})();
