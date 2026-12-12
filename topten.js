/* Team Leyla Game Night - Top Ten UI. Every screen is YOUR artwork (data/topten-config.js) with invisible hit areas and live text / shapes laid on top.
   Rules, scoring and matching live in js/topten-engine.js. Streamer Mode always uses the MOBILE portrait pictures (the 9:16 capture box), even on a desktop. */
(function () {
  'use strict';
  var App = window.App, TT = window.TopTen, esc = App.esc, store = App.store;
  var TV = App.TVIEWS = { tthome: 1, ttsetup: 1, ttplay: 1, ttleader: 1 };
  App.HVIEWS.tthome = 1; App.HVIEWS.ttsetup = 1; App.HVIEWS.ttplay = 1; App.HVIEWS.ttleader = 1;
  var ART = window.TT_ART || {}, LAY = window.TT_LAYOUT || {};
  var DIFFS = [['mixed', 'Mixed'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']];

  App.ttsetup = Object.assign(TT.defaults(), { off: [], dmode: 'mixed' }, store.get('ttsetup', {}));
  if (App.ttsetup.rounds === 'custom') App.ttsetup.rounds = Math.max(1, Math.min(100, parseInt(App.ttsetup.custom, 10) || 5));
  App.ttgame = store.get('ttgame', null);
  App.tthist = store.get('tthist', null) || TT.newHistory();
  App.ttall = store.get('ttall', []);
  App.ttmute = !!store.get('ttmute', false);
  if (App.ttgame && ((App.ttgame.r && !TT.get(App.ttgame.r.qid)) || (!App.ttgame.r && App.ttgame.stage === 'play'))) App.ttgame = null;
  function save() { store.set('ttsetup', App.ttsetup); store.set('ttgame', App.ttgame); store.set('tthist', App.tthist); store.set('ttall', App.ttall); }

  var IN = { name: '', text: '' }, PEND = null, FB = null, FX = {}, tick = null, POP = null, DOCK = null;
  function go(v) { App.view = v; App.resetScroll = true; PEND = null; FB = null; POP = null; App.render(); window.scrollTo(0, 0); }
  function G() { return App.ttgame; }
  /* which picture is showing (also tells the Streamer page which desktop art to put behind the capture box) */
  App.ttArtKey = function () {
    var g = G(), v = App.view;
    if (v === 'ttplay') return !g ? 'ttplay' : (g.stage === 'final' || g.showLb) ? 'ttleader' : (g.stage === 'bonuspick' || (g.r && g.r.bonus)) ? 'ttbonus' : 'ttplay';
    return v === 'ttleader' ? 'ttleader' : v;
  };
  function selThemes() { var s = App.ttsetup; return TT.themes().map(function (t) { return t.id; }).filter(function (id) { return s.off.indexOf(id) === -1; }); }
  function engSettings() {
    var s = App.ttsetup;
    return { rounds: s.rounds, custom: s.custom, bonus: s.bonus, themes: selThemes(), diff: s.dmode === 'mixed' ? ['easy', 'medium', 'hard'] : [s.dmode], elim: !!s.elim };
  }

  /* ---------- sound (tiny original synth sounds, no files) ---------- */
  var ac = null;
  function tone(f, d, type, at, vol) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      var o = ac.createOscillator(), gn = ac.createGain(), t0 = ac.currentTime + (at || 0);
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.02); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(gn); gn.connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.05);
    } catch (e) {}
  }
  function sfx(n) {
    if (App.ttmute) return;
    if (n === 'ok') { tone(660, 0.14, 'triangle'); tone(880, 0.22, 'triangle', 0.1); }
    else if (n === 'bad') { tone(180, 0.35, 'sawtooth', 0, 0.1); tone(130, 0.35, 'sawtooth', 0.12, 0.1); }
    else if (n === 'win') [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0.28, 'triangle', i * 0.1); });
    else if (n === 'fail') [330, 262, 196].forEach(function (f, i) { tone(f, 0.4, 'sawtooth', i * 0.16, 0.09); });
    else if (n === 'bonus') [392, 523, 659, 784, 988, 1175].forEach(function (f, i) { tone(f, 0.3, 'square', i * 0.09, 0.07); });
    else if (n === 'tick') tone(520, 0.08, 'sine', 0, 0.06);
  }
  App.actions['tt-mute'] = function () { App.ttmute = !App.ttmute; store.set('ttmute', App.ttmute); if (!App.ttmute) sfx('tick'); rerender(); };

  /* ---------- helpers ---------- */
  function rerender(focus, clear) {
    if (App.embed) App.embedExtra = { focus: focus || '', clear: clear || [] };
    App.render();
    if (!App.embed && focus) setTimeout(function () { var e = document.getElementById(focus); if (e) { try { e.focus({ preventScroll: true }); } catch (x) {} } }, 30);
  }
  function chip(act, k, v, label, on, extra) { return '<button class="chip' + (extra ? ' ' + extra : '') + '" data-act="' + act + '" data-k="' + k + '" data-v="' + esc(v) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>'; }
  function names(list) { return list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' & ' + list[list.length - 1]; }
  function pname(g, key) { return g.players[key] ? g.players[key].name : key; }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function fit(el, max, min) {
    if (!el) return; var fs = max, n = 0; el.style.fontSize = fs + 'px';
    while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && fs > min && n++ < 60) { fs -= Math.max(0.4, fs * 0.05); el.style.fontSize = fs + 'px'; }
  }
  function fitAll() {
    var root = document.getElementById('sbox') || document.getElementById('tta'); if (!root) return;
    [].forEach.call(root.querySelectorAll('[data-fit]'), function (e) {
      var k = e.getAttribute('data-fit'), h = e.clientHeight;
      if (k === 'fixed') { e.style.fontSize = Math.max(8, h * 0.6) + 'px'; return; }
      if (k === 'ans') { var sp = e.firstChild, fs = Math.max(8, h * 0.6), n = 0; e.style.fontSize = fs + 'px';
        while (sp && (sp.scrollWidth > sp.clientWidth + 1 || sp.offsetHeight > e.clientHeight + 1) && fs > 5 && n++ < 60) { fs -= Math.max(0.4, fs * 0.05); e.style.fontSize = fs + 'px'; } return; }
      fit(e, Math.max(8, h * (k === 'q' ? 0.44 : k === 'xn' ? 0.66 : k === 'more' ? 0.1 : 0.6)), k === 'q' ? 7 : 6);
    });
  }
  window.addEventListener('resize', function () { setTimeout(fitAll, 30); });

  /* ---------- art stage: the picture is shown whole; overlays are placed by artwork pixels -> percentages ---------- */
  var portraitMQ = window.matchMedia ? window.matchMedia('(orientation: portrait)') : null;
  var ALIGN = store.get('ttalign', {}) || {}, SEL = null;
  var ALIGN_ON = /[?&]align=1/.test(location.search) ? true : /[?&]align=0/.test(location.search) ? false : !!store.get('ttalignon', false);
  if (/[?&]align=/.test(location.search)) store.set('ttalignon', ALIGN_ON);
  function ori() { return (App.embed || (portraitMQ && portraitMQ.matches)) ? 'm' : 'd'; }
  function lay(screen) { return (LAY[screen] || {})[ori()] || null; }
  function adj(k, r) { var a = ALIGN[k]; return a ? [r[0] + a[0], r[1] + a[1], r[2] + a[2], r[3] + a[3]] : r; }
  function pct(d, r) { return 'left:' + (r[0] / d.W * 100).toFixed(3) + '%;top:' + (r[1] / d.H * 100).toFixed(3) + '%;width:' + (r[2] / d.W * 100).toFixed(3) + '%;height:' + (r[3] / d.H * 100).toFixed(3) + '%'; }
  function akey(screen, name) { return screen + '.' + ori() + '.' + name; }
  function akAttr(k) { return ' data-ak="' + k + '"' + (ALIGN_ON && SEL === k ? ' data-sel="1"' : ''); }
  /* a text / panel overlay on a named rectangle */
  function ov(screen, d, name, r, cls, inner, extra, fitKind) {
    var k = akey(screen, name);
    return '<div class="' + cls + '"' + akAttr(k) + (fitKind ? ' data-fit="' + fitKind + '"' : '') + ' style="' + pct(d, adj(k, r)) + (extra ? ';' + extra : '') + '">' + (inner || '') + '</div>';
  }
  /* an invisible button on top of an illustrated button */
  function hit(screen, d, name, act, label, attrs) {
    var k = akey(screen, 'hits.' + name);
    return '<button class="tta-hit' + (screen === 'mode' ? ' hit-' + name : '') + (ori() === 'd' && screen === 'mode' ? ' sq' : '') + '"' + akAttr(k) + ' data-act="' + act + '" aria-label="' + label + '"' + (attrs || '') + ' style="' + pct(d, adj(k, d.hits[name])) + '"></button>';
  }
  function union(rs) { var x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0; rs.forEach(function (r) { x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[0] + r[2]); y1 = Math.max(y1, r[1] + r[3]); }); return [x0, y0, x1 - x0, y1 - y0]; }
  function groupBox(screen, d, name, r) { return ALIGN_ON ? ov(screen, d, name, r, 'alg') : ''; }
  function artUrl(key, o) { var a = ART[key] || {}; return o === 'm' ? App.tallImg(key) : (a.wide ? App.imgUrl(a.wide) : ''); }
  function setBg(key) { try { var u = artUrl(key, ori()); if (u) u = new URL(u, location.href).href; document.body.style.setProperty('--ttbg', u ? "url('" + u + "')" : 'none'); } catch (e) {} }
  /* the picture + its overlays, shown whole on desktop / phones */
  function stage(screen, key, inner, cls) {
    var d = lay(screen); if (!d) return '';
    return '<div class="tt-host"><div class="tta ttv-' + ori() + (cls ? ' ' + cls : '') + '" id="tta" data-screen="' + screen + '" style="--ar:' + (d.W / d.H).toFixed(5) + '"><img class="tta-img" src="' + artUrl(key, ori()) + '" alt="" draggable="false"><div class="tta-in">' + inner + '</div></div></div>';
  }
  /* the 9:16 capture box (Streamer Mode): same overlays on the portrait picture */
  function sbox(key, inner, cls) {
    var u = App.tallImg(key);
    return '<div class="sbox tt ' + (cls || '') + '" id="sbox"' + (u ? ' style="background-image:url(\'' + u + '\')"' : '') + '><div class="tta-in ttv-m">' + inner + '</div></div>';
  }
  function capture(screen, key, inner, cls) { return App.embed ? sbox(key, inner, cls) : stage(screen, key, inner, cls); }
  function confetti(n) { var h = '', cols = ['#ffc83d', '#ff8a00', '#fff2c2', '#ff5a1f', '#ffffff', '#c86bff']; for (var i = 0; i < n; i++) h += '<i style="left:' + Math.round(Math.random() * 100) + '%;animation-delay:' + (Math.random() * 1.6).toFixed(2) + 's;background:' + cols[i % 6] + ';--r:' + Math.round(Math.random() * 360) + 'deg"></i>'; return '<div class="tt-confetti" aria-hidden="true">' + h + '</div>'; }
  function flash(c) { return '<div class="tta-flash ' + c + '"></div>'; }
  if (portraitMQ) { var onOri = function () { if ((App.TVIEWS[App.view] || App.view === 'mode') && !App.embed) App.render(); }; if (portraitMQ.addEventListener) portraitMQ.addEventListener('change', onOri); else if (portraitMQ.addListener) portraitMQ.addListener(onOri); }
  setTimeout(function () { ['ttmode', 'tthome', 'ttsetup', 'ttplay', 'ttbonus', 'ttleader'].forEach(function (k) { var u = artUrl(k, ori()); if (u) { var i = new Image(); i.src = u; } }); }, 2500);

  /* ---------- main menu (5 games) ---------- */
  App.ttMode = function (app) {
    var d = lay('mode'); App.setBackdrop('ttmode'); setBg('ttmode');
    var G5 = [['quiz', 'pick-quiz', 'Play Quiz'], ['riddles', 'pick-riddles', 'Play Riddles'], ['hangman', 'pick-hangman', 'Play Hangman'], ['madlibs', 'pick-madlibs', 'Play Mad Libs Theatre'], ['topten', 'pick-topten', 'Play Top Ten']];
    app.innerHTML = '<div class="v-ttm">' + App.hud() + stage('mode', 'ttmode', G5.map(function (g) { return hit('mode', d, g[0], g[1], g[2]); }).join('')) + '</div>';
  };

  /* ---------- home ---------- */
  App.actions['pick-topten'] = function () { go('tthome'); };
  App.actions['go-topten'] = App.actions['pick-topten'];
  App.actions['tt-home'] = function () { go('tthome'); };
  App.actions['tt-go-setup'] = function () { go('ttsetup'); };
  App.actions['tt-go-leader'] = function () { go('ttleader'); };
  App.actions['tt-resume'] = function () { go('ttplay'); };
  function renderHome(app) {
    var d = lay('home'), has = !!App.ttgame; App.setBackdrop('tthome'); setBg('tthome');
    var inner = hit('home', d, 'play', 'tt-go-setup', 'Play') + hit('home', d, 'resume', has ? 'tt-resume' : 'no-resume', 'Resume', has ? '' : ' aria-disabled="true"') +
      hit('home', d, 'lb', 'tt-go-leader', 'Leaderboard') + hit('home', d, 'sw', 'go-mode', 'Switch game');
    app.innerHTML = '<div class="v-ttm">' + App.hud() + stage('home', 'tthome', inner) + '</div>';
  }

  /* ---------- setup: the settings live inside the artwork's blank white panel (it scrolls inside itself) ---------- */
  function renderSetup(app) {
    App.setBackdrop('ttsetup'); setBg('ttsetup');
    if (App.embed) {
      var d0 = lay('setup');
      var wait = ov('setup', d0, 'panel', d0.panel, 'tta-panel', '<div class="tt-wait"><b>Getting the next game ready…</b><span>Top Ten is about to begin!</span></div>', '--rad:' + (40 / d0.W * 100).toFixed(2) + 'cqw');
      var side = '<h2>🔟 Top Ten setup</h2>' + setupFoot() + setupBody();
      App.streamOut(app, sbox('ttsetup', wait), '<div class="sctl ml-sside">' + side + '</div>'); return;
    }
    var d = lay('setup');
    var inner = ov('setup', d, 'panel', d.panel, 'tta-panel', setupBody() + setupFoot(true), '--rad:' + (40 / d.W * 100).toFixed(2) + 'cqw') +
      hit('setup', d, 'start', 'tt-start', 'Start game') + hit('setup', d, 'back', 'tt-home', 'Back');
    app.innerHTML = '<div class="v-ttm">' + App.hud() + stage('setup', 'ttsetup', inner) + '</div>';
  }

  /* ---------- setup ---------- */
  function setupBody() {
    var s = App.ttsetup, sel = selThemes(), av = TT.availability(App.tthist, null), left = 0, tot = 0, rounds = TT.roundCount(engSettings());
    var th = TT.themes().map(function (t) {
      var a = av[t.id] || { left: 0, total: 0 }, on = s.off.indexOf(t.id) === -1; if (on) { left += a.left; tot += a.total; }
      return '<button class="chip tt-theme" data-act="tt-theme" data-id="' + esc(t.id) + '" aria-pressed="' + on + '">' + t.icon + ' ' + esc(t.label) + ' <small>' + a.left + '</small></button>';
    }).join('');
    var RP = [3, 5, 7, 10], BP = [0, 1, 2, 3], rn = rounds, bn = Number(s.bonus) || 0;
    var rc = RP.map(function (n) { return chip('tt-set', 'rounds', n, n, rn === n); }).join('') + '<input class="tt-num tt-numi" type="number" min="1" max="100" inputmode="numeric" placeholder="Custom" value="' + (RP.indexOf(rn) === -1 ? rn : '') + '" data-input="ttrounds" aria-label="Custom number of normal rounds">';
    var bc = BP.map(function (n) { return chip('tt-set', 'bonus', n, n ? n : 'None', bn === n); }).join('') + '<input class="tt-num tt-numi" type="number" min="1" max="50" inputmode="numeric" placeholder="Custom" value="' + (BP.indexOf(bn) === -1 ? bn : '') + '" data-input="ttbonus" aria-label="Custom number of bonus rounds">';
    var warn = !sel.length ? '<div class="tt-warn">Pick at least one theme.</div>' : left < rounds ? '<div class="tt-warn">Only ' + left + ' unused question' + (left === 1 ? '' : 's') + ' left in these themes – the game will stop early. Reset the history below, or add themes.</div>' : '';
    return '<div class="tt-setup"><div class="lbl">Normal rounds</div><div class="seg">' + rc + '</div>' +
      '<div class="lbl">Bonus rounds (double points, played after the normal rounds)</div><div class="seg">' + bc + '</div>' +
      '<div class="lbl">Difficulty</div><div class="seg">' + DIFFS.map(function (d) { return chip('tt-set', 'dmode', d[0], d[1], s.dmode === d[0]); }).join('') + '</div>' +
      '<div class="lbl">Themes for the normal rounds <small>(bonus rounds can pick from every theme)</small></div>' +
      '<div class="seg"><button class="chip" data-act="tt-themes-all">Select all</button><button class="chip" data-act="tt-themes-none">Deselect all</button><button class="chip" data-act="tt-themes-all">🎲 Mixed</button></div>' +
      '<div class="seg tt-themes">' + th + '</div>' +
      '<div class="lbl">Host plays along? <small>(answers hidden from the host – type name + answer to find out)</small></div><div class="seg">' + chip('tt-set', 'hostPlay', s.hostPlay ? 0 : 1, 'Hide the answers from the host', !!s.hostPlay) + '</div>' +
      '<div class="lbl">Rules</div><div class="seg">' + chip('tt-set', 'elim', s.elim ? 0 : 1, 'Eliminate players from the round after an incorrect answer', !!s.elim) + '</div>' +
      warn + '<div class="tt-hint">' + left + ' of ' + tot + ' questions unused in the chosen themes · ' + rounds + ' round' + (rounds === 1 ? '' : 's') + (Number(s.bonus) ? ' + ' + s.bonus + ' bonus' : '') + '</div>' +
      '<div class="seg"><button class="chip" data-act="tt-reset-sel">♻ Reset history: chosen themes</button><button class="chip" data-act="tt-reset-all">♻ Reset ALL history</button></div></div>';
  }
  function setupFoot(inPanel) {
    var g = G(), ok = selThemes().length > 0;
    return '<div class="tt-sf">' + (g && !g.finished ? '<div class="tt-warn">You have an unfinished game – starting a new one replaces it.</div>' : '') +
      (inPanel ? '' : '<button class="btn primary big" data-act="tt-start"' + (ok ? '' : ' disabled') + '>🔟 Start game</button>') + '</div>';
  }
  App.actions['tt-set'] = function (el) {
    var s = App.ttsetup, k = el.dataset.k, v = el.dataset.v;
    s[k] = (k === 'bonus' || k === 'rounds') ? parseInt(v, 10) : (k === 'elim' || k === 'hostPlay') ? !!parseInt(v, 10) : v;
    save(); App.render();
  };
  /* typed round counts: update the settings and the chip highlights in place (no re-render, so the keyboard stays open) */
  function typedCount(k, el, max, presets) {
    var n = parseInt(el.value, 10); if (!(n >= (k === 'bonus' ? 0 : 1))) return;
    n = Math.min(n, max); App.ttsetup[k] = n; save();
    var q = document.querySelectorAll('[data-act="tt-set"][data-k="' + k + '"]'); for (var i = 0; i < q.length; i++) q[i].setAttribute('aria-pressed', String(Number(q[i].dataset.v) === n && presets.indexOf(n) !== -1));
    var h = document.querySelector('.tt-hint'); if (h) h.textContent = h.textContent.replace(/· \d+ round(s?)( \+ \d+ bonus)?/, '· ' + (k === 'rounds' ? n : TT.roundCount(engSettings())) + ' round' + ((k === 'rounds' ? n : TT.roundCount(engSettings())) === 1 ? '' : 's') + (Number(App.ttsetup.bonus) ? ' + ' + App.ttsetup.bonus + ' bonus' : ''));
  }
  App.inputs.ttrounds = function (el) { typedCount('rounds', el, 100, [3, 5, 7, 10]); };
  App.inputs.ttbonus = function (el) { typedCount('bonus', el, 50, [0, 1, 2, 3]); };
  App.actions['tt-theme'] = function (el) { var s = App.ttsetup, id = el.dataset.id, i = s.off.indexOf(id); if (i === -1) s.off.push(id); else s.off.splice(i, 1); save(); App.render(); };
  App.actions['tt-themes-all'] = function () { App.ttsetup.off = []; App.ttsetup.dmode = App.ttsetup.dmode; save(); App.render(); };
  App.actions['tt-themes-none'] = function () { App.ttsetup.off = TT.themes().map(function (t) { return t.id; }); save(); App.render(); };
  App.actions['tt-reset-all'] = function () { if (!window.confirm('Reset the question history for ALL Top Ten themes? Every question can appear again.')) return; TT.resetHistory(App.tthist); save(); App.toast('Top Ten history reset'); App.render(); };
  App.actions['tt-reset-sel'] = function () { if (!window.confirm('Reset the question history for the chosen themes only?')) return; selThemes().forEach(function (t) { TT.resetHistory(App.tthist, t); }); save(); App.toast('History reset for the chosen themes'); App.render(); };
  App.actions['tt-reset-theme'] = function (el) { TT.resetHistory(App.tthist, el.dataset.id); save(); App.closeModal(); App.toast('History reset'); App.actions['tt-stats'](); };
  App.actions['tt-start'] = function () {
    if (!selThemes().length) { App.toast('Pick at least one theme'); return; }
    var g = TT.start(engSettings(), App.tthist);
    if (!g) { App.toast('No unused questions for these settings – reset the history or change themes'); return; }
    g.hostPlay = !!App.ttsetup.hostPlay; App.ttgame = g; IN = { name: '', text: '' }; FB = null; PEND = null; FX = {}; save(); go('ttplay');
  };

  /* ---------- play: the public picture ---------- */
  function roundLabel(g) { var r = g.r; return r.bonus ? 'BONUS ' + (g.bonusDone + 1) + '/' + g.totalBonus + ' · x2' : 'ROUND ' + (g.roundNo + 1) + '/' + g.totalNormal; }
  function themeHtml(g, d, screen) {
    var r = g.r, t = TT.theme(r.theme);
    return ov(screen, d, 'theme', d.theme, 'tta-th' + (r.bonus ? ' bonus' : ''), '<b>' + t.icon + ' ' + esc(t.label) + '</b><i>' + roundLabel(g) + '</i>', '', 'fixed');
  }
  function summaryText(g) {
    var r = g.r, by = {}; Object.keys(r.found).forEach(function (i) { var f = r.found[i]; by[f.by] = (by[f.by] || 0) + f.pts; });
    var rows = Object.keys(by).map(function (k) { return [pname(g, k), by[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var title = r.ended === 'complete' ? '🎉 BOARD COMPLETE!' : r.ended === 'strikes' ? '❌ THREE STRIKES' : '👁 ANSWERS REVEALED';
    var line = rows.length ? rows.slice(0, 3).map(function (x) { return esc(x[0]) + ' +' + x[1]; }).join(' · ') + (rows.length > 3 ? ' · +' + (rows.length - 3) + ' more' : '') : 'No points this round';
    return '<div><b>' + title + '</b><br><small>' + line + '</small></div>';
  }
  function playInner(g, q) {
    var r = g.r, screen = r.bonus ? 'bonus' : 'play', d = lay(screen), a = ALIGN[akey(screen, 'rows')] || [0, 0], ax = ALIGN[akey(screen, 'xs')] || [0, 0];
    var svg = '<svg class="tta-svg" viewBox="0 0 ' + d.W + ' ' + d.H + '" preserveAspectRatio="none"><g transform="translate(' + a[0] + ' ' + a[1] + ')">', txt = '', fly = '';
    q.answers.forEach(function (ans, i) {
      var row = d.rows[i], f = r.found[i], au = r.auto.indexOf(i) !== -1, isNew = FX.found === i, t = row.t, pts = TT.points(i, r.bonus);
      svg += '<path class="rf' + (f ? ' found' : au ? ' auto' : '') + (isNew ? ' new' : '') + '" d="' + row.p + '"/>';
      if (f || au) {
        var narrow = t[2] < 230, z = [t[0] + row.r[3] * (narrow ? 0.16 : 0.34) + a[0], t[1] + a[1], t[2] - row.r[3] * (narrow ? 0.4 : 0.62), t[3]];
        txt += '<div class="tta-ans ' + (f ? 'found' : 'auto') + (isNew ? ' new' : '') + (narrow ? ' narrow' : '') + '" data-fit="ans" style="' + pct(d, z) + '"><span>' + esc(ans.name) + '</span>' + (f && !narrow ? '<em>+' + pts + '</em>' : '') + '</div>';
        if (isNew) fly = '<div class="tta-fly" style="' + pct(d, [z[0], z[1] - z[3] * 0.2, z[2], z[3] * 1.2]) + ';font-size:' + (z[3] / d.H * 100 * 1.1).toFixed(2) + 'cqh">+' + pts + '</div>';
      }
    });
    svg += '</g><g transform="translate(' + ax[0] + ' ' + ax[1] + ')">';
    var xn = '';
    d.xs.forEach(function (x, i) {
      var s = r.strikes[i];
      svg += '<path class="xm' + (s ? ' on' : '') + (s && FX.strike === i ? ' pop' : '') + '" d="' + x.p + '"/>';
      xn += ov(screen, d, 'xn.' + i, x.n, 'tta-xn' + (s ? ' on' : ''), s ? esc(pname(g, s.by)) : '', '', 'xn');
    });
    svg += '</g></svg>';
    var qtxt = r.ended ? summaryText(g) : esc(q.q);
    var h = ov(screen, d, 'banner', d.banner, 'tta-q' + (r.ended ? ' end ' + r.ended + ' pop' : ''), qtxt, '', 'q') + themeHtml(g, d, screen) + svg + txt + xn + fly +
      groupBox(screen, d, 'rows', union(d.rows.map(function (x) { return x.r; }))) + groupBox(screen, d, 'xs', union(d.xs.map(function (x) { return x.r; })));
    if (FX.found !== undefined) h += flash('g');
    if (FX.fail) h += flash('r');
    if (FX.complete) h += flash('g') + confetti(46);
    return h;
  }
  function playBox(g) {
    var r = g.r, q = TT.q(g), screen = r.bonus ? 'bonus' : 'play', key = r.bonus ? 'ttbonus' : 'ttplay';
    return capture(screen, key, playInner(g, q), (FX.fail ? 'shake' : ''));
  }
  /* bonus category choice: the original golden tiles laid on the art's empty ladder */
  function bonusBox(g) {
    var d = lay('bonus'), zone = union([d.rows[1].r, d.rows[8].r]); zone = [d.rows[2].r[0] + 12, d.rows[1].r[1] + 6, d.rows[2].r[2] - 24, zone[3] - 12];
    var tiles = g.offer.map(function (id) { var t = TT.theme(id); return '<div class="tt-tile"><i>' + t.icon + '</i><b>' + esc(t.label) + '</b></div>'; }).join('');
    var inner = ov('bonus', d, 'banner', d.banner, 'tta-q pop', 'Chat – pick the category!', '', 'q') +
      ov('bonus', d, 'theme', d.theme, 'tta-th bonus', '<b>⭐ Bonus ' + (g.bonusDone + 1) + ' of ' + g.totalBonus + '</b><i>x2 points</i>', '', 'fixed') +
      ov('bonus', d, 'pick', zone, 'tt-bonus', '<div class="tt-bpick">⭐ Choose one ⭐</div><div class="tt-tiles">' + tiles + '</div>') + (FX.bonus ? flash('y') + confetti(30) : '');
    return capture('bonus', 'ttbonus', inner, '');
  }

  /* ---------- leaderboard picture: 10 rows, names left (white), points right (gold); medals / numbers are in the art ---------- */
  function lbRows(g) { return TT.leaderboard(g).map(function (r) { return { rank: r.rank, tied: r.tied, name: r.name, pts: r.pts }; }); }
  function leaderInner(rows, hits) {
    var d = lay('leader'), a = ALIGN[akey('leader', 'rows')] || [0, 0], h = '';
    if (!rows.length) h += ov('leader', d, 'empty', union(d.rows.map(function (x) { return x.r; })), 'tta-empty', 'No results yet', '', 'fixed');
    for (var i = 0; i < 10 && i < rows.length; i++) {
      var r = rows[i], row = d.rows[i].r, z = [row[0] + row[3] * 0.5 + a[0], row[1] + a[1], row[2] - row[3] * 1.0, row[3]];
      h += '<div class="tta-ln' + (r.rank === 1 ? ' first' : '') + '" data-fit="fixed" style="' + pct(d, z) + '"><span>' + esc(r.name) + (r.tied ? '<small>joint ' + ord(r.rank) + '</small>' : '') + '</span><em>' + r.pts + '</em></div>';
    }
    h += groupBox('leader', d, 'rows', union(d.rows.map(function (x) { return x.r; })));
    if (hits) h += hit('leader', d, 'again', hits.again, 'Play again') + hit('leader', d, 'back', hits.back, 'Back');
    return h;
  }
  function moreOverlay(g, rows) {
    var d = lay('leader'), per = 10, pages = Math.max(1, Math.ceil(rows.length / per)), p = (g.allPage || 0) % pages, z = union(d.rows.map(function (x) { return x.r; }));
    var list = rows.slice(p * per, p * per + per).map(function (r) { return '<div class="tt-lr' + (r.rank === 1 ? ' first' : '') + '"><b>' + (r.tied ? '=' : '') + r.rank + '</b><span>' + esc(r.name) + '</span><em>' + r.pts + '</em></div>'; }).join('');
    return ov('leader', d, 'full', z, 'tta-more', '<h3>🏆 FULL RESULTS · page ' + (p + 1) + '/' + pages + '</h3>' + list, 'font-size:' + (ori() === 'm' ? '3.3cqw' : '1.5cqw'));
  }
  function leaderBox(g, hits) {
    var rows = lbRows(g), inner = leaderInner(rows, hits);
    if (g.showAll && g.stage === 'final') inner += moreOverlay(g, rows);
    if (FX.final) inner += flash('y') + confetti(70);
    return capture('leader', 'ttleader', inner, '');
  }

  function lbList(g, max) {
    var rows = TT.leaderboard(g);
    if (!rows.length) return '<div class="more">No players yet – type a name and answer!</div>';
    return rows.slice(0, max).map(function (r) { return '<div class="tt-lr' + (r.rank === 1 ? ' first' : '') + '"><b>' + (r.tied ? '=' : '') + r.rank + '</b><span>' + esc(r.name) + '</span><em>' + r.pts + '</em><small>✓' + r.ok + ' ✗' + r.bad + '</small></div>'; }).join('');
  }

  /* ---------- play: host panel (private) ---------- */
  function ctlChips(g) {
    var r = g.r, q = TT.q(g); if (!q) return '';
    return '<div class="tt-chips"><span class="tt-c">' + (r.bonus ? '⭐ Bonus ' + (g.bonusDone + 1) + '/' + g.totalBonus : 'Round ' + (g.roundNo + 1) + '/' + g.totalNormal) + '</span><span class="tt-c">' + TT.theme(q.theme).icon + ' ' + esc(TT.theme(q.theme).label) + '</span><span class="tt-c">' + esc(q.diff) + '</span><span class="tt-c' + (r.strikes.length ? ' red' : '') + '">❌ ' + r.strikes.length + '/' + TT.MAX_STRIKES + '</span></div>';
  }
  function fbHtml() { return FB ? '<div class="tt-fb ' + FB.cls + '">' + FB.html + '</div>' : ''; }
  function pendHtml(g) {
    if (!PEND || g.r.ended) return '';
    var q = TT.q(g), who = esc(PEND.name), txt = esc(PEND.text);
    if (PEND.kind === 'maybe' && g.hostPlay) return '<div class="tt-pend"><b>⚠ ' + who + ' typed “' + txt + '”</b> – very close to an answer. Count it?<div class="tt-row"><button class="btn primary small" data-act="tt-accept" data-i="' + PEND.idx + '">✅ Yes, accept (Enter)</button><button class="btn small" data-act="tt-wrong">❌ No – wrong</button><button class="btn small" data-act="tt-cancel">Cancel</button></div></div>';
    if (PEND.kind === 'ambiguous' && g.hostPlay) return '<div class="tt-pend"><b>⚠ ' + who + ' typed “' + txt + '”</b> – could match more than one answer.<div class="tt-row"><button class="btn primary small" data-act="tt-accept" data-i="' + PEND.idxs[0] + '">✅ Accept</button><button class="btn small" data-act="tt-wrong">❌ Wrong</button><button class="btn small" data-act="tt-cancel">Cancel</button></div></div>';
    if (PEND.kind === 'maybe') { var a = q.answers[PEND.idx]; return '<div class="tt-pend"><b>⚠ ' + who + ' typed “' + txt + '”</b> – did they mean <b>' + esc(a.name) + '</b> (#' + (PEND.idx + 1) + ', +' + TT.points(PEND.idx, g.r.bonus) + ')?<div class="tt-row"><button class="btn primary small" data-act="tt-accept" data-i="' + PEND.idx + '">✅ Yes, accept (Enter)</button><button class="btn small" data-act="tt-wrong">❌ No – wrong</button><button class="btn small" data-act="tt-cancel">Cancel</button></div></div>'; }
    if (PEND.kind === 'ambiguous') return '<div class="tt-pend"><b>⚠ ' + who + ' typed “' + txt + '”</b> – could be several. Which one?<div class="tt-row">' + PEND.idxs.map(function (i) { return '<button class="btn small primary" data-act="tt-accept" data-i="' + i + '">' + esc(q.answers[i].name) + '</button>'; }).join('') + '<button class="btn small" data-act="tt-wrong">❌ Wrong</button><button class="btn small" data-act="tt-cancel">Cancel</button></div></div>';
    return '<div class="tt-pend bad"><b>No match:</b> ' + who + ' – “' + txt + '”<div class="tt-row"><button class="btn primary small" data-act="tt-wrong">❌ Confirm wrong answer (Enter)</button><button class="btn small" data-act="tt-cancel">Cancel</button></div>' + (g.hostPlay ? '' : '<small>Spelt oddly? Use an Award button below to give it to the right answer.</small>') + '</div>';
  }
  function keyHtml(g) {
    if (g.hostPlay) return '<div class="tt-key"><b>🙈 Host plays along – answers are hidden.</b> Type the name and answer to find out if it is right.</div>';
    var r = g.r, q = TT.q(g);
    return '<details class="tt-key" open><summary>🔒 Answer key (private)</summary>' + q.answers.map(function (a, i) {
      var f = r.found[i];
      return '<div class="tt-kr' + (f ? ' got' : '') + '"><b>' + (i + 1) + '</b><span>' + esc(a.name) + (a.alts.length ? ' <small>' + esc(a.alts.slice(0, 3).join(', ')) + '</small>' : '') + '</span><em>' + TT.points(i, r.bonus) + '</em>' +
        (f ? '<small>✓ ' + esc(pname(g, f.by)) + '</small>' : (r.ended ? '' : '<button class="btn small" data-act="tt-award" data-i="' + i + '">Award</button>')) + '</div>';
    }).join('') + '<div class="tt-src">' + (q.src ? 'Source: ' + esc(q.src) : '') + (q.date ? ' · ' + esc(q.date) : '') + (q.note ? '<br>' + esc(q.note) : '') + '</div></details>';
  }
  function formHtml(g) {
    var keys = g.order.slice().reverse(), dl = keys.map(function (k) { return '<option value="' + esc(pname(g, k)) + '">'; }).join('');
    var chips = keys.slice(0, 14).map(function (k) {
      var out = TT.isEliminated(g, pname(g, k));
      return '<button class="chip tt-pc' + (out ? ' out' : '') + '" data-fill="' + esc(pname(g, k)) + '" data-fill-to="tt-name" data-focus="tt-ans">' + esc(pname(g, k)) + (out ? ' 🚫' : '') + '</button>';
    }).join('');
    return '<datalist id="tt-players">' + dl + '</datalist><div class="tt-form"><input id="tt-name" list="tt-players" placeholder="Player name" autocomplete="off" autocapitalize="words" value="' + esc(IN.name) + '" data-input="ttname" data-enter-focus="tt-ans">' +
      '<input id="tt-ans" placeholder="Their answer – Enter" autocomplete="off" value="' + esc(IN.text) + '" data-input="ttans" data-enter="tt-submit"><button class="btn primary" data-act="tt-submit">Submit answer</button>' + (g.hostPlay ? '' : '<button class="btn" data-act="tt-wrongnow">❌ Wrong answer (name + what they said)</button>') + '</div>' +
      (chips ? '<div class="tt-quick">' + chips + '</div>' : '');
  }
  App.inputs.ttname = function (el) { IN.name = el.value; };
  App.inputs.ttans = function (el) { IN.text = el.value; };
  function ctlPlay(g) {
    var r = g.r, h = popHtml() + ctlChips(g);
    if (!r.ended) h += formHtml(g) + fbHtml() + pendHtml(g);
    else h += fbHtml();
    var nxt = !r.ended ? '' : !r.bonus ? (g.roundNo + 1 < g.totalNormal ? 'Next round \u2192' : g.totalBonus > 0 ? '\u2B50 Bonus round \u2192' : '\uD83C\uDFC6 Final results \u2192') : (g.bonusDone + 1 < g.totalBonus ? 'Next bonus round \u2192' : '\uD83C\uDFC6 Final results \u2192');
    h += '<div class="tt-ctrl">' + (r.ended ? '<button class="btn primary big" data-act="tt-next">' + nxt + '</button>' : '') +
      '<button class="btn small" data-act="tt-undo"' + (TT.canUndo(g) ? '' : ' disabled') + '>↩ Undo</button>' +
      (r.ended ? '' : '<button class="btn small" data-act="tt-skip">⏭ Skip question</button><button class="btn small" data-act="tt-reveal">👁 Reveal all</button>') +
      '<button class="btn small" data-act="tt-lb">' + (g.showLb ? '🔙 Back to board' : '🏆 Show leaderboard') + '</button>' +
      '<button class="btn small" data-act="tt-players">👥 Players</button>' +
      '<button class="btn small" data-act="tt-mute">' + (App.ttmute ? '🔇 Sound off' : '🔊 Sound on') + '</button>' +
      '<button class="btn small" data-act="tt-home">✕ Quit to menu</button></div>';
    h += keyHtml(g) + '<details class="tt-key"><summary>🏆 Leaderboard (private)</summary><div class="tt-mini">' + lbList(g, 20) + '</div></details>';
    return h;
  }
  function ctlBonus(g) {
    return '<div class="tt-chips"><span class="tt-c">⭐ Bonus ' + (g.bonusDone + 1) + '/' + g.totalBonus + '</span></div><div class="tt-pend"><b>Chat picks a category – tap it here:</b><div class="tt-row tt-choices">' +
      g.offer.map(function (id) { var t = TT.theme(id); return '<button class="btn primary big" data-act="tt-bonus-pick" data-t="' + esc(id) + '">' + t.icon + ' ' + esc(t.label) + '</button>'; }).join('') + '</div></div>' +
      '<div class="tt-ctrl"><button class="btn small" data-act="tt-bonus-shuffle">🔀 Different choices</button><button class="btn small" data-act="tt-lb">' + (g.showLb ? '🔙 Back' : '🏆 Show leaderboard') + '</button><button class="btn small" data-act="tt-players">👥 Players</button><button class="btn small" data-act="tt-mute">' + (App.ttmute ? '🔇 Sound off' : '🔊 Sound on') + '</button><button class="btn small" data-act="tt-home">✕ Quit to menu</button></div>' +
      '<details class="tt-key"><summary>🏆 Leaderboard (private)</summary><div class="tt-mini">' + lbList(g, 20) + '</div></details>';
  }
  function popHtml() {
    return POP ? '<div class="tt-popup" role="alertdialog"><b>🚫 ' + esc(POP.name) + '</b><span>This player is excluded from answering for the rest of this round.</span><button class="btn small primary" data-act="tt-pop-ok">OK</button></div>' : '';
  }
  function ctlFinal(g) {
    var n = TT.leaderboard(g).length;
    return '<div class="tt-chips"><span class="tt-c">🏆 Game finished</span><span class="tt-c">' + n + ' player' + (n === 1 ? '' : 's') + '</span></div><div class="tt-ctrl"><button class="btn primary big" data-act="tt-again">🔁 Play again</button>' +
      (n > 10 ? '<button class="btn big" data-act="tt-all">' + (g.showAll ? '🔙 Hide full results' : '📋 Show full results to viewers') + '</button>' + (g.showAll ? '<button class="btn big" data-act="tt-allpage">▶ Next page of results</button>' : '') : '') +
      '<button class="btn big" data-act="tt-go-leader">🏆 View leaderboard</button><button class="btn big" data-act="tt-home">🔟 Back to Top Ten menu</button><button class="btn big" data-act="go-mode">🎮 Switch game</button><button class="btn small" data-act="tt-mute">' + (App.ttmute ? '🔇 Sound off' : '🔊 Sound on') + '</button></div>' +
      '<details class="tt-key" open><summary>🏆 All players (private)</summary><div class="tt-mini">' + lbList(g, 200) + '</div></details>';
  }


  /* ---------- play: render (public picture + private host panel) ---------- */
  App.actions['tt-dock'] = function () { DOCK = !dockOpen(); App.render(); };
  function dockOpen() { return DOCK === null ? !(portraitMQ && portraitMQ.matches) : DOCK; }
  function renderPlay(app) {
    var g = G(); if (!g) { go('ttsetup'); return; }
    clearInterval(tick);
    var bx, ctl, key, fx = FX; FX = {};
    var lbView = g.stage === 'final' || g.showLb;
    FX = fx;   /* the box builders read FX */
    if (g.stage === 'final') { key = 'ttleader'; bx = leaderBox(g, App.embed ? null : { again: 'tt-again', back: 'tt-home' }); ctl = ctlFinal(g); }
    else if (g.stage === 'bonuspick') { key = g.showLb ? 'ttleader' : 'ttbonus'; bx = g.showLb ? leaderBox(g, App.embed ? null : { again: 'tt-lb-note', back: 'tt-lb' }) : bonusBox(g); ctl = ctlBonus(g); }
    else { key = g.showLb ? 'ttleader' : g.r.bonus ? 'ttbonus' : 'ttplay'; bx = g.showLb ? leaderBox(g, App.embed ? null : { again: 'tt-lb-note', back: 'tt-lb' }) : playBox(g); ctl = ctlPlay(g); }
    FX = {};
    App.setBackdrop(key); setBg(key);
    if (App.embed) App.streamOut(app, bx, '<div class="sctl tt-ctl">' + ctl + '</div>');
    else {
      var open = dockOpen();
      app.innerHTML = '<div class="tt-play">' + App.hud() + '<div class="tt-artarea">' + bx + '</div><aside class="tt-dock' + (open ? ' open' : '') + '" id="tt-dock"><button class="tt-dock-h" data-act="tt-dock">' + (open ? '▼ Hide' : '🎛 Host controls ▲') + '</button><div class="tt-ctl">' + ctl + '</div></aside></div>';
    }
    fitAll(); setTimeout(fitAll, 120);
    if (fx.sound) sfx(fx.sound);
  }
  App.actions['tt-lb-note'] = function () { App.toast('Press Back to return to the board'); };
  App.actions['tt-pop-ok'] = function () { POP = null; rerender('tt-name'); };
  App.actions['tt-all'] = function () { var g = G(); if (!g) return; g.showAll = !g.showAll; g.allPage = 0; save(); rerender(); };
  App.actions['tt-allpage'] = function () { var g = G(); if (!g) return; g.allPage = (g.allPage || 0) + 1; save(); rerender(); };

  /* ---------- play: actions ---------- */
  function readIn() { var n = document.getElementById('tt-name'), a = document.getElementById('tt-ans'); return { name: n ? n.value : IN.name, text: a ? a.value : IN.text }; }
  function sig(i) { return TT.playerKey(i.name) + '|' + TT.norm(i.text); }
  function fbSet(cls, html) { FB = { cls: cls, html: html }; }
  function clearIn() { IN = { name: '', text: '' }; PEND = null; }
  function afterEnd(res) {
    var g = G();
    if (res && res.end === 'complete') { FX.complete = true; FX.sound = 'win'; }
    else if (res && res.end === 'strikes') { FX.fail = true; FX.sound = 'fail'; }
  }
  function doAward(inp, idx, fuzzy) {
    var g = G(), q = TT.q(g), res = TT.award(g, inp.name, idx);
    if (!res) { fbSet('warn', 'Could not award that.'); rerender('tt-name'); return; }
    FX.found = idx; FX.sound = 'ok'; afterEnd(res);
    fbSet('ok', '✅ <b>' + esc(pname(g, TT.playerKey(inp.name))) + '</b>: ' + esc(q.answers[idx].name) + ' (#' + (idx + 1) + ') <b>+' + res.pts + '</b>' + (fuzzy ? ' <small>(spelling accepted)</small>' : ''));
    clearIn(); save(); rerender('tt-name', ['tt-name', 'tt-ans']);
  }
  function doWrong(inp) {
    var g = G(), res = TT.strike(g, inp.name, inp.text);
    if (!res) { fbSet('warn', 'Could not add a strike.'); rerender('tt-name'); return; }
    FX.strike = res.strikes - 1; FX.sound = 'bad'; afterEnd(res);
    fbSet('bad', '❌ <b>' + esc(pname(g, TT.playerKey(inp.name))) + '</b>: “' + esc(inp.text) + '” is wrong' + (g.settings.elim ? ' – out for this round' : '') + ' (' + res.strikes + '/3)');
    clearIn(); save(); rerender('tt-name', ['tt-name', 'tt-ans']);
  }
  App.actions['tt-submit'] = function () {
    var g = G(); if (!g || !g.r) return;
    var inp = readIn(); IN = { name: inp.name, text: inp.text }; POP = null;
    if (g.r.ended) { App.toast('Round is over – press Next'); return; }
    if (PEND && PEND.sig === sig(inp)) { if (PEND.kind === 'wrong') return doWrong(inp); if (PEND.kind === 'maybe') return doAward(inp, PEND.idx, true); }
    var c = TT.check(g, inp.name, inp.text), who = esc(inp.name.trim());
    PEND = null;
    if (c.kind === 'empty') { App.toast('Type an answer first'); rerender('tt-ans'); return; }
    if (c.kind === 'noname') { fbSet('warn', 'Type the player’s name first.'); rerender('tt-name'); return; }
    if (c.kind === 'eliminated') { POP = { name: inp.name.trim() }; FB = null; clearIn(); rerender('tt-name', ['tt-name', 'tt-ans']); return; }
    if (c.kind === 'dup') { fbSet('warn', '♻ Already found: <b>' + esc(TT.q(g).answers[c.idx].name) + '</b> (#' + (c.idx + 1) + ') – no points, no strike.'); clearIn(); rerender('tt-name', ['tt-name', 'tt-ans']); return; }
    if (c.kind === 'correct') return doAward(inp, c.idx, false);
    if (c.kind === 'maybe') PEND = { kind: 'maybe', idx: c.idx, name: inp.name, text: inp.text, sig: sig(inp) };
    else if (c.kind === 'ambiguous') PEND = { kind: 'ambiguous', idxs: c.idxs, name: inp.name, text: inp.text, sig: sig(inp) };
    else PEND = { kind: 'wrong', name: inp.name, text: inp.text, sig: sig(inp) };
    FB = null; rerender('tt-ans');
  };
  App.actions['tt-accept'] = function (el) { var inp = readIn(); if (!PEND) return; doAward({ name: PEND.name, text: PEND.text }, parseInt(el.dataset.i, 10), true); };
  App.actions['tt-wrongnow'] = function () {
    var g = G(); if (!g || !g.r || g.r.ended) return; var inp = readIn();
    if (!TT.playerKey(inp.name)) { App.toast('Type the player’s name first'); rerender('tt-name'); return; }
    if (TT.isEliminated(g, inp.name)) { POP = { name: inp.name.trim() }; rerender('tt-name'); return; }
    doWrong({ name: inp.name, text: inp.text.trim() || '(wrong answer)' });
  };
  App.actions['tt-wrong'] = function () { if (!PEND) return; doWrong({ name: PEND.name, text: PEND.text }); };
  App.actions['tt-cancel'] = function () { PEND = null; rerender('tt-ans'); };
  App.actions['tt-award'] = function (el) {
    var g = G(), inp = readIn(); if (!g || !g.r || g.r.ended) return;
    if (!TT.playerKey(inp.name)) { App.toast('Type the player’s name first'); rerender('tt-name'); return; }
    if (TT.isEliminated(g, inp.name)) { POP = { name: inp.name.trim() }; FB = null; rerender('tt-name'); return; }
    doAward(inp, parseInt(el.dataset.i, 10), false);
  };
  App.actions['tt-undo'] = function () { var g = G(); if (g && TT.undo(g)) { FB = { cls: 'warn', html: '↩ Last action undone.' }; PEND = null; POP = null; save(); rerender('tt-name'); } };
  App.actions['tt-reveal'] = function () {
    var g = G(); if (!g || !g.r || g.r.ended) return;
    if (!window.confirm('Reveal all the remaining answers and finish this round? Points already earned are kept.')) return;
    TT.revealAll(g); FX.sound = 'fail'; PEND = null; FB = null; save(); rerender();
  };
  App.actions['tt-skip'] = function () {
    var g = G(); if (!g || !g.r) return;
    var act = TT.roundHasActivity(g);
    if (!window.confirm(act ? 'Skip this question? Points and strikes from THIS round will be taken back and a new question starts. It does not count as a round.' : 'Skip this question and get a new one? It does not count as a round.')) return;
    if (!TT.skip(g, App.tthist)) { App.toast('No other unused question available'); return; }
    PEND = null; FB = { cls: 'warn', html: '⏭ Question skipped – new question loaded.' }; save(); rerender('tt-name');
  };
  App.actions['tt-next'] = function () {
    var g = G(); if (!g || !g.r || !g.r.ended) return;
    var was = g.stage, st = TT.advance(g, App.tthist);
    PEND = null; FB = null; POP = null; g.showLb = false; g.showAll = false;
    if (st === 'final') { DOCK = false; finishGame(g); FX.final = true; FX.sound = 'win'; }
    else if (st === 'bonuspick') { FX.bonus = true; FX.sound = 'bonus'; }
    save(); rerender('tt-name');
  };
  function finishGame(g) {
    if (g.saved) return; g.saved = 1;
    App.ttall.unshift(TT.result(g)); App.ttall = App.ttall.slice(0, 60);
  }
  App.actions['tt-lb'] = function () { var g = G(); if (!g) return; POP = null; g.showLb = !g.showLb; save(); rerender(); };
  App.actions['tt-bonus-pick'] = function (el) {
    var g = G(); if (!g) return;
    if (!TT.chooseBonus(g, App.tthist, el.dataset.t)) { App.toast('No unused questions in that theme'); return; }
    g.showLb = false; FX.sound = 'bonus'; save(); rerender('tt-name');
  };
  App.actions['tt-bonus-shuffle'] = function () { var g = G(); if (g && TT.offerThemes(g, App.tthist)) { save(); rerender(); } };
  App.actions['tt-again'] = function () { go('ttsetup'); };

  /* players: rename / merge duplicates */
  App.actions['tt-players'] = function () {
    var g = G(); if (!g) return; var keys = g.order;
    var opts = function (ex) { return keys.filter(function (k) { return k !== ex; }).map(function (k) { return '<option value="' + esc(k) + '">' + esc(pname(g, k)) + '</option>'; }).join(''); };
    App.openModal('<h2>👥 Players</h2>' + (keys.length ? keys.map(function (k) {
      var p = g.players[k]; return '<div class="tt-prow"><b>' + esc(p.name) + '</b> <small>' + p.pts + ' pts · ✓' + p.ok + ' ✗' + p.bad + '</small><div class="tt-row"><input id="tt-rn-' + esc(k) + '" placeholder="Correct the name" value="' + esc(p.name) + '"><button class="btn small" data-act="tt-rename" data-k="' + esc(k) + '">Rename</button>' +
        (keys.length > 1 ? '<select id="tt-mg-' + esc(k) + '"><option value="">Merge into…</option>' + opts(k) + '</select><button class="btn small" data-act="tt-merge" data-k="' + esc(k) + '">Merge</button>' : '') + '</div></div>';
    }).join('') : '<p>No players yet.</p>') + '<p><small>Names are matched ignoring capital letters. Merging adds all of a player’s points and answers to another player.</small></p><div class="row"><button class="btn primary grow" data-act="close-modal">Done</button></div>');
  };
  App.actions['tt-rename'] = function (el) { var g = G(), k = el.dataset.k, i = document.getElementById('tt-rn-' + k); if (g && i && TT.rename(g, k, i.value)) { save(); App.closeModal(); App.render(); App.toast('Name updated'); } };
  App.actions['tt-merge'] = function (el) { var g = G(), k = el.dataset.k, s = document.getElementById('tt-mg-' + k); if (g && s && s.value && TT.merge(g, k, s.value)) { save(); App.closeModal(); App.render(); App.toast('Players merged'); } };

  /* non-shell chips (autofill name) and name->answer Enter */
  document.addEventListener('click', function (ev) {
    var fl = ev.target.closest && ev.target.closest('[data-fill]'); if (!fl || App.embed) return;
    var t = document.getElementById(fl.dataset.fillTo); if (t) { t.value = fl.dataset.fill; IN.name = t.value; var n = document.getElementById(fl.dataset.focus); try { (n || t).focus(); } catch (e) {} }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.enterFocus) { ev.preventDefault(); var n = document.getElementById(ev.target.dataset.enterFocus); if (n) n.focus(); }
  });

  function allTime() {
    var by = {};
    App.ttall.forEach(function (gm) { gm.rows.forEach(function (r) {
      var k = r.key || r.name.toLowerCase(), a = by[k] || (by[k] = { name: r.name, games: 0, wins: 0, pts: 0, ok: 0 });
      a.games++; a.pts += r.pts; a.ok += r.ok; if (r.rank === 1 && r.pts > 0) a.wins++; }); });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) { return b.pts - a.pts; });
  }

  /* ---------- leaderboard screen (last game / all-time), top 10 on the art + a full list ---------- */
  function rankRows(list) {
    var out = [], prev = null, rank = 0;
    list.forEach(function (r, i) { if (r.pts !== prev) { rank = i + 1; prev = r.pts; } out.push({ name: r.name, pts: r.pts, rank: rank }); });
    out.forEach(function (r) { r.tied = out.filter(function (x) { return x.rank === r.rank; }).length > 1; });
    return out;
  }
  function lbScopeRows() {
    if ((App.ttlbScope || 'last') === 'all') return rankRows(allTime().map(function (p) { return { name: p.name, pts: p.pts }; }));
    var gm = App.ttall[0]; return gm ? gm.rows.map(function (r) { return { rank: r.rank, tied: !!r.tied, name: r.name, pts: r.pts }; }) : [];
  }
  function renderLeader(app) {
    App.setBackdrop('ttleader'); setBg('ttleader');
    var rows = lbScopeRows(), sc = App.ttlbScope || 'last', n = rows.length;
    var bx = capture('leader', 'ttleader', leaderInner(rows, App.embed ? null : { again: 'tt-again', back: 'tt-home' }), '');
    if (App.embed) {
      var ctl = '<div class="sctl tt-ctl"><div class="tt-chips"><span class="tt-c">🏆 ' + (sc === 'all' ? 'All-time players' : 'Last game') + '</span><span class="tt-c">' + n + ' player' + (n === 1 ? '' : 's') + '</span></div><div class="tt-ctrl">' +
        '<button class="btn big" data-act="tt-scope" data-v="last">🕒 Last game</button><button class="btn big" data-act="tt-scope" data-v="all">🏆 All-time players</button><button class="btn big" data-act="tt-full">📋 Full list (private)</button>' +
        '<button class="btn primary big" data-act="tt-again">🔁 Play again</button><button class="btn big" data-act="tt-home">🔟 Back to Top Ten menu</button></div></div>';
      App.streamOut(app, bx, ctl); fitAll(); setTimeout(fitAll, 120); return;
    }
    var bar = '<div class="tt-lbbar"><button class="icon-btn" data-act="tt-scope" data-v="last" aria-pressed="' + (sc === 'last') + '">🕒 Last game</button><button class="icon-btn" data-act="tt-scope" data-v="all" aria-pressed="' + (sc === 'all') + '">🏆 All-time</button><button class="icon-btn" data-act="tt-full">📋 Full list</button></div>';
    app.innerHTML = '<div class="v-ttm">' + App.hud() + bar + bx + '</div>';
    fitAll(); setTimeout(fitAll, 120);
  }
  App.actions['tt-scope'] = function (el) { App.ttlbScope = el.dataset.v; App.render(); };
  App.actions['tt-full'] = function () {
    var rows = lbScopeRows(), sc = App.ttlbScope || 'last', gm = App.ttall[0];
    App.openModal('<h2>🏆 ' + (sc === 'all' ? 'All-time players' : 'Last game – full results') + '</h2>' + (sc === 'last' && gm ? '<p><small>' + new Date(gm.at).toLocaleString() + ' · ' + gm.normal + (gm.bonus ? '+' + gm.bonus : '') + ' rounds · ' + gm.boards + ' boards</small></p>' : '') +
      '<div class="tt-stl">' + (rows.length ? rows.map(function (r) { return '<div class="tt-lr' + (r.rank === 1 ? ' first' : '') + '"><b>' + (r.tied ? '=' : '') + r.rank + '</b><span>' + esc(r.name) + '</span><em>' + r.pts + '</em></div>'; }).join('') : '<p>No results yet – finish a game first.</p>') + '</div><div class="row"><button class="btn primary grow" data-act="close-modal">Close</button></div>');
  };

  /* ---------- hidden alignment mode: add ?align=1 to the address (?align=0 switches it off). Tap an outlined area, nudge it, copy the numbers. ---------- */
  var STEP = 2;
  function alBar() {
    var b = document.getElementById('tt-alignbar');
    if (!ALIGN_ON) { if (b) b.remove(); document.body.classList.remove('tt-align'); return; }
    document.body.classList.add('tt-align');
    if (!b) { b = document.createElement('div'); b.id = 'tt-alignbar'; document.body.appendChild(b); }
    var a = (SEL && ALIGN[SEL]) || [0, 0, 0, 0];
    b.innerHTML = '<b>ALIGN</b> ' + (SEL ? esc(SEL) + ' Δ' + a.join(',') : 'tap an outlined area') + ' <button data-al="l">◀</button><button data-al="r">▶</button><button data-al="u">▲</button><button data-al="d">▼</button><button data-al="w-">W−</button><button data-al="w+">W+</button><button data-al="h-">H−</button><button data-al="h+">H+</button><button data-al="st">step ' + STEP + '</button><button data-al="reset">reset</button><button data-al="copy">copy</button><button data-al="off">exit</button>';
  }
  function alAct(k) {
    if (k === 'st') { STEP = STEP === 1 ? 2 : STEP === 2 ? 5 : STEP === 5 ? 10 : 1; alBar(); return; }
    if (k === 'off') { ALIGN_ON = false; store.set('ttalignon', false); alBar(); App.render(); return; }
    if (k === 'copy') { App.openModal('<h2>Alignment numbers</h2><p><small>Each value is [dx, dy, dWidth, dHeight] in artwork pixels, added to the generated layout.</small></p><textarea rows="10" style="width:100%;font:12px monospace" readonly>' + esc(JSON.stringify(ALIGN)) + '</textarea><div class="row"><button class="btn primary grow" data-act="close-modal">Close</button></div>'); return; }
    if (!SEL) return;
    var a = ALIGN[SEL] || [0, 0, 0, 0], s = STEP;
    if (k === 'reset') { delete ALIGN[SEL]; }
    else { if (k === 'l') a[0] -= s; if (k === 'r') a[0] += s; if (k === 'u') a[1] -= s; if (k === 'd') a[1] += s; if (k === 'w-') a[2] -= s; if (k === 'w+') a[2] += s; if (k === 'h-') a[3] -= s; if (k === 'h+') a[3] += s; ALIGN[SEL] = a; }
    store.set('ttalign', ALIGN); App.render(); alBar();
  }
  document.addEventListener('click', function (ev) {
    if (!ALIGN_ON) return;
    var t = ev.target, al = t.closest && t.closest('[data-al]');
    if (al) { ev.preventDefault(); ev.stopPropagation(); alAct(al.getAttribute('data-al')); return; }
    var ak = t.closest && t.closest('[data-ak]');
    if (ak) { ev.preventDefault(); ev.stopPropagation(); SEL = ak.getAttribute('data-ak'); App.render(); alBar(); }
  }, true);
  alBar();

  App.actions['tt-stats'] = function () {
    var av = TT.availability(App.tthist, null);
    App.openModal('<h2>🔟 Top Ten questions</h2><p><b>' + TT.bank().length + '</b> questions · <b>' + App.tthist.ids.length + '</b> played</p><div class="tt-stl">' + TT.themes().map(function (t) {
      var a = av[t.id] || { left: 0, total: 0 };
      return '<div class="tt-sr"><span>' + t.icon + ' ' + esc(t.label) + '</span><em>' + a.left + ' / ' + a.total + ' unused</em><button class="btn small" data-act="tt-reset-theme" data-id="' + esc(t.id) + '">Reset</button></div>';
    }).join('') + '</div><div class="row"><button class="btn grow" data-act="tt-reset-all">Reset ALL history</button><button class="btn primary grow" data-act="close-modal">Close</button></div>');
  };


  /* ---------- router ---------- */
  var prev = App.renderRiddle;
  App.renderRiddle = function (v, app) {
    if (v === 'mode') { App.ttMode(app); return; }
    if (!TV[v]) { prev(v, app); return; }
    if (v === 'tthome') renderHome(app); else if (v === 'ttsetup') renderSetup(app); else if (v === 'ttleader') renderLeader(app); else renderPlay(app);
  };
  /* No blank flash: when a redraw shows the SAME artwork as before, keep the picture that is already loaded and decoded
     instead of letting the browser fetch and decode a brand-new <img> (that gap was the "background goes blank" bug). */
  var baseRender = App.render;
  App.render = function () {
    var old = document.querySelector('.tta-img'), src = old && old.src;
    var r = baseRender.apply(this, arguments);
    try { var nu = src && document.querySelector('.tta-img'); if (nu && nu !== old && nu.src === src && old.complete && old.naturalWidth) nu.parentNode.replaceChild(old, nu); } catch (e) {}
    return r;
  };
})();
