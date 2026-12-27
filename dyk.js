/* Did You Know? 🐣 - screens, paging, read-aloud, streamer-mode hookup.
   Not a game: no scores, timers or winners. Stories come from dyk-data-*.js (see dyk-engine.js). */
(function () {
  'use strict';
  var App = window.App, D = window.DYK; if (!App || !D) return;
  var esc = App.esc, store = App.store, ART = window.DYK_ART || {};
  var DV = App.DVIEWS = { dykhome: 1, dykread: 1, dyklist: 1 };
  var SIZES = [0.82, 0.92, 1, 1.12, 1.26, 1.42, 1.62];

  /* ---------- saved on this device ---------- */
  var P = store.get('dykp', null) || {}; P.cats = P.cats || []; P.lens = P.lens || []; if (P.size == null) P.size = 3; if (P.rate == null) P.rate = 1; P.voice = P.voice || '';
  var seen = store.get('dykseen', {}), favs = store.get('dykfav', []), hist = store.get('dykhist', []), posMap = store.get('dykpos', {});
  function saveP() { store.set('dykp', P); }
  function saveAll() { store.set('dykseen', seen); store.set('dykfav', favs); store.set('dykhist', hist); store.set('dykpos', posMap); }
  hist = hist.filter(function (id) { return D.byId(id); });

  /* ---------- state ---------- */
  var V = { cur: null, hi: hist.length - 1, pos: 0, pages: null, pkey: '', page: 0, toks: null, sents: null, q: false, src: false, voiceBox: false, tab: 'fav' };
  if (hist.length) { V.cur = hist[hist.length - 1]; V.pos = posMap[V.cur] || 0; }
  var lockT = {};
  function once(k, ms) { var n = Date.now(); if (lockT[k] && n - lockT[k] < ms) return false; lockT[k] = n; return true; }
  function go(v) { if (v !== 'dykread') stopSpeech(true); App.view = v; App.resetScroll = true; App.render(); try { window.scrollTo(0, 0); } catch (e) {} }
  function story() { return V.cur ? D.byId(V.cur) : null; }
  function poolNow() { return D.pool(P.cats, P.lens); }
  function cat(id) { return D.CATBY[id] || { emoji: '🐣', name: id }; }
  function catLine(s) { return s.cats.map(function (c) { return cat(c).emoji + ' ' + cat(c).name; }).join(' · '); }

  /* ---------- opening stories ---------- */
  function openStory(id, fromHist) {
    var s = D.byId(id); if (!s) return;
    stopSpeech(true);
    V.cur = id; V.toks = D.tokenize(s); V.sents = D.sentenceRanges(V.toks); V.toksFor = id; V.pages = null; V.q = false; V.src = false;
    V.pos = Math.min(posMap[id] || 0, Math.max(0, V.toks.length - 1));
    seen[id] = seen[id] || Date.now();
    if (!fromHist) { if (hist[hist.length - 1] !== id) { hist.push(id); if (hist.length > 400) hist.shift(); } V.hi = hist.length - 1; }
    saveAll(); go('dykread');
  }
  function ensureTokens() { var s = story(); if (s && (!V.toks || V.toksFor !== s.id)) { V.toks = D.tokenize(s); V.sents = D.sentenceRanges(V.toks); V.toksFor = s.id; V.pages = null; } }
  function pickNew() {
    var list = poolNow();
    if (!list.length) { App.openModal('<h2>Nothing here yet</h2><p class="help">No stories match those categories and lengths yet. Try more categories or all lengths.</p><button class="btn primary" data-act="close-modal">OK</button>'); return null; }
    var s = D.pickUnseen(list, seen, null, V.cur);
    if (!s) { exhausted(); return null; }
    return s;
  }
  function exhausted() {
    App.openModal('<h2>🎉 You\'ve read them all!</h2><p>Every story in this selection has been seen, so nothing will repeat. Choose more categories or lengths, or reset your reading history to start again.</p><div class="row"><button class="btn grow" data-act="dyk-home-close">Change selection</button><button class="btn danger grow" data-act="dyk-reset">Reset history</button></div>');
  }

  /* ---------- text → page html ---------- */
  function htmlFor(toks, a, b) {
    var h = '', p = -1;
    for (var i = a; i <= b; i++) {
      var t = toks[i];
      if (t.p !== p) { if (p !== -1) h += '</p>'; h += '<p' + (t.b ? ' class="bn"' : '') + '>'; p = t.p; } else h += ' ';
      h += '<span class="w' + (t.b && i - firstOfPara(toks, i) < 2 ? ' bl' : '') + '" data-i="' + i + '" data-s="' + t.s + '">' + esc(t.t) + '</span>';
    }
    return h + (p !== -1 ? '</p>' : '');
  }
  function firstOfPara(toks, i) { var p = toks[i].p; while (i > 0 && toks[i - 1].p === p) i--; return i; }

  function layout() {
    var s = story(), body = document.querySelector('#app .dk-body'); if (!s || !body) return;
    ensureTokens();
    var w = body.clientWidth, h = body.clientHeight; if (!w || !h) return;
    var key = [s.id, P.size, w, h, V.q ? 1 : 0].join('|');
    if (V.pkey !== key || !V.pages) {
      var m = document.createElement('div'); m.className = 'dk-body dk-measure';
      m.style.cssText = 'position:absolute;left:0;top:0;width:' + w + 'px;height:' + h + 'px;visibility:hidden;pointer-events:none;overflow:hidden';
      m.innerHTML = '<div class="dk-text"></div>'; var tx = m.firstChild;
      body.parentNode.appendChild(m);
      V.pages = D.paginate(V.toks, function (a, b) { tx.innerHTML = htmlFor(V.toks, a, b); return m.scrollHeight <= m.clientHeight + 1; });
      m.remove(); V.pkey = key;
    }
    V.page = D.pageOf(V.pages, V.pos);
    drawPage(body);
  }
  function drawPage(body) {
    var pg = V.pages[V.page]; body = body || document.querySelector('#app .dk-body'); if (!body) return;
    body.querySelector('.dk-text').innerHTML = htmlFor(V.toks, pg[0], pg[1]);
    V.pos = pg[0]; posMap[V.cur] = pg[0]; store.set('dykpos', posMap);
    var lab = 'Page ' + (V.page + 1) + ' of ' + V.pages.length;
    [].forEach.call(document.querySelectorAll('#app .dk-pg'), function (e) { e.textContent = lab; });
    applyHighlight();
  }
  /* the controls are drawn before the page count is known, so their enabled state is fixed up here (and re-posted to the streamer panel) */
  function syncCtl() {
    if (!V.pages) return;
    var first = V.page <= 0, last = V.page >= V.pages.length - 1;
    var set = function (sel, dis) { [].forEach.call(document.querySelectorAll(sel), function (b) { b.disabled = dis; b.setAttribute('aria-disabled', dis ? 'true' : 'false'); }); };
    set('#app [data-act=dyk-pprev]', first); set('#app [data-act=dyk-pnext]', last);
    if (App.embed) App.embedPost(ctlHtml());
  }

  /* ---------- page + story controls ---------- */
  function turn(d) {
    if (!V.pages || !once('pg', 120)) return;
    var np = V.page + d; if (np < 0 || np >= V.pages.length) return;
    V.page = np; V.pos = V.pages[np][0]; posMap[V.cur] = V.pos; store.set('dykpos', posMap);
    var was = T.on; renderKeep();
    if (was) speakFrom(V.pos);
  }
  /* redraw without losing the computed pages */
  function renderKeep() {
    if (!App.embed && App.view === 'dykread' && V.pages && document.querySelector('#app .dk-body .dk-text')) { drawPage(); syncCtl(); }
    else App.render();
  }
  App.actions['dyk-pprev'] = function () { turn(-1); };
  App.actions['dyk-pnext'] = function () { turn(1); };
  App.actions['dyk-sprev'] = function () {
    if (!once('st', 450)) return;
    if (V.hi > 0) { V.hi--; openStory(hist[V.hi], true); } else App.toast('This is the first story you opened');
  };
  App.actions['dyk-snext'] = function () {
    if (!once('st', 450)) return;
    if (V.hi < hist.length - 1) { V.hi++; openStory(hist[V.hi], true); return; }
    var s = pickNew(); if (s) openStory(s.id);
  };
  App.actions['dyk-surprise'] = function () { if (!once('st', 450)) return; var s = pickNew(); if (s) openStory(s.id); };
  App.actions['dyk-surprise-all'] = function () { if (!once('st', 450)) return; P.cats = []; saveP(); var s = pickNew(); if (s) openStory(s.id); };
  App.actions['dyk-start'] = function () { var s = pickNew(); if (s) openStory(s.id); };
  App.actions['dyk-continue'] = function () { if (V.cur) openStory(V.cur, true); };
  App.actions['pick-dyk'] = function () { go('dykhome'); };
  App.actions['go-dyk'] = App.actions['pick-dyk'];
  App.actions['dyk-home'] = function () { go('dykhome'); };
  App.actions['dyk-home-close'] = function () { App.closeModal(); go('dykhome'); };
  function paintFav() {
    var on = favs.indexOf(V.cur) !== -1;
    [].forEach.call(document.querySelectorAll('#app [data-act="dyk-fav"]'), function (b) {
      var mini = b.classList.contains('dk-favbtn');
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? '⭐ Saved' : (mini ? '☆ Save' : '☆ Save favourite');
    });
  }
  App.actions['dyk-fav'] = function () {
    if (!V.cur || !once('fav', 250)) return;
    var i = favs.indexOf(V.cur); if (i === -1) favs.push(V.cur); else favs.splice(i, 1); saveAll();
    App.toast(i === -1 ? '⭐ Saved to favourites' : 'Removed from favourites');
    if (App.embed) App.render(); else paintFav();
  };
  App.actions['dyk-q'] = function () { V.q = !V.q; App.render(); };
  App.actions['dyk-src'] = function () { V.src = !V.src; App.render(); };
  App.actions['dyk-voicebox'] = function () { V.voiceBox = !V.voiceBox; App.render(); };
  App.actions['dyk-size'] = function (el) { var d = +el.dataset.d; var n = Math.max(0, Math.min(SIZES.length - 1, P.size + d)); if (n === P.size) { App.toast(d > 0 ? 'Biggest text size' : 'Smallest text size'); return; } P.size = n; saveP(); App.render(); };
  App.actions['dyk-copy-story'] = function () { var s = story(); if (s) App.copy(s.title + '\n\n' + s.text + (s.extra ? '\n\nBonus fact: ' + s.extra : ''), 'story'); };
  App.actions['dyk-copy-hook'] = function () { var s = story(); if (s) App.copy(s.hook, 'opening fact'); };
  App.actions['dyk-copy-q'] = function () { var s = story(); if (s) App.copy(s.question, 'question'); };
  App.actions['dyk-cat'] = function (el) { var id = el.dataset.id, i = P.cats.indexOf(id); if (i === -1) P.cats.push(id); else P.cats.splice(i, 1); saveP(); App.render(); };
  App.actions['dyk-allcats'] = function () { P.cats = []; saveP(); App.render(); };
  App.actions['dyk-len'] = function (el) { var id = el.dataset.id, i = P.lens.indexOf(id); if (i === -1) P.lens.push(id); else P.lens.splice(i, 1); saveP(); App.render(); };
  App.actions['dyk-alllens'] = function () { P.lens = []; saveP(); App.render(); };
  App.actions['dyk-list'] = function (el) { V.tab = el.dataset.tab || 'fav'; go('dyklist'); };
  App.actions['dyk-open'] = function (el) { openStory(el.dataset.id); };
  App.actions['dyk-reset'] = function () {
    if (!window.confirm('Reset reading history? Every story can appear again. (Favourites are kept.)')) return;
    seen = {}; hist = []; posMap = {}; V.hi = -1; V.cur = null; V.pages = null; saveAll(); App.closeModal(); App.toast('Reading history reset'); App.render();
  };
  App.actions['dyk-stats'] = function () {
    var c = D.counts(), tot = D.all().length, un = D.remaining(D.all(), seen);
    App.openModal('<h2>🐣 Did You Know? stories</h2><p><b>' + tot + '</b> verified stories · <b>' + un + '</b> unread · <b>' + favs.length + '</b> favourites</p><div class="dk-stl">' + D.CATS.map(function (x) { return '<div class="dk-sr"><span>' + x.emoji + ' ' + esc(x.name) + '</span><b>' + c[x.id] + '</b></div>'; }).join('') + '</div><p class="help">Stories in more than one category are counted once in the total. Only stories checked against at least two independent sources are included.</p><div class="row"><button class="btn primary grow" data-act="close-modal">Close</button></div>');
  };
  App.inputs = App.inputs || {};
  App.inputs['dyk-voice'] = function (el) { P.voice = el.value; saveP(); if (T.on) { var i = T.wi >= 0 ? T.wi : V.pos; speakFrom(i); } };
  App.inputs['dyk-rate'] = function (el) { P.rate = Math.max(0.6, Math.min(1.6, +el.value || 1)); saveP(); };

  /* ---------- read aloud (free: the browser's built-in speechSynthesis) ---------- */
  var T = { on: false, sess: 0, si: -1, wi: -1, u: null, inst: Math.random().toString(36).slice(2) }, voices = [], voicesReady = false;
  function ttsOK() { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); }
  function loadVoices() {
    if (!ttsOK()) return; var all = []; try { all = speechSynthesis.getVoices() || []; } catch (e) {}
    var en = all.filter(function (v) { return /^en/i.test(v.lang); });
    var gb = function (v) { return /en[-_]GB/i.test(v.lang) ? 0 : 1; };
    en.sort(function (a, b) { return gb(a) - gb(b) || (a.name > b.name ? 1 : -1); });
    voices = en; voicesReady = en.length > 0;
  }
  if (ttsOK()) { loadVoices(); try { speechSynthesis.addEventListener('voiceschanged', function () { var had = voicesReady; loadVoices(); if (!had && voicesReady && DV[App.view]) App.render(); }); } catch (e) {} }
  function pickVoice() {
    if (!voices.length) return null;
    var v = P.voice && voices.filter(function (x) { return x.voiceURI === P.voice; })[0]; if (v) return v;
    var pref = voices.filter(function (x) { return /en[-_]GB/i.test(x.lang) && /Daniel|Kate|Serena|Oliver|Arthur|Martha|Google UK English|British|Libby|Ryan|Sonia/i.test(x.name); })[0];
    return pref || voices.filter(function (x) { return /en[-_]GB/i.test(x.lang); })[0] || voices[0];
  }
  function claim() { try { localStorage.setItem('tl-dyk-audio', T.inst + ':' + Date.now()); } catch (e) {} }
  window.addEventListener('storage', function (e) { if (e.key === 'tl-dyk-audio' && T.on && e.newValue && e.newValue.indexOf(T.inst + ':') !== 0) stopSpeech(); });
  window.addEventListener('pagehide', function () { try { speechSynthesis.cancel(); } catch (e) {} });
  function stopSpeech(silent) {
    var was = T.on; T.sess++; T.on = false; T.si = T.wi = -1;
    if (ttsOK()) { try { speechSynthesis.cancel(); } catch (e) {} }
    clearHighlight();
    if (was && !silent && DV[App.view]) App.render();
  }
  function speakFrom(i) {
    if (!ttsOK() || !story()) return; ensureTokens();
    if (!V.toks.length) return;
    i = Math.max(0, Math.min(V.toks.length - 1, i));
    T.sess++; try { speechSynthesis.cancel(); } catch (e) {}
    var my = T.sess, wasOn = T.on; T.on = true; claim();
    var si = V.toks[i].s, start = i;
    setTimeout(function () { if (my !== T.sess) return; try { speechSynthesis.resume(); } catch (e) {} speakSent(my, si, start); }, 140);
    if (!wasOn && DV[App.view]) App.render();
  }
  function clean(w) { return w.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/\s+/g, ' '); }
  function sentRange(si) { for (var k = 0; k < V.sents.length; k++) if (V.toks[V.sents[k][0]].s === si) return V.sents[k]; return null; }
  function speakSent(my, si, startWord) {
    if (my !== T.sess || !T.on) return;
    var rng = sentRange(si); if (!rng) { finishSpeech(my); return; }
    var a = Math.max(startWord, rng[0]), b = rng[1], parts = [], offs = [], len = 0;
    for (var k = a; k <= b; k++) { offs.push(len); var w = clean(V.toks[k].t); parts.push(w); len += w.length + 1; }
    var u = new SpeechSynthesisUtterance(parts.join(' ')), v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    u.rate = P.rate || 1;
    u.onstart = function () { if (my !== T.sess) return; T.si = si; goWord(a); };
    u.onboundary = function (e) {
      if (my !== T.sess || (e.name && e.name !== 'word')) return;
      var ci = e.charIndex || 0, j = 0; for (var q = 0; q < offs.length; q++) if (offs[q] <= ci) j = q;
      goWord(a + j);
    };
    u.onend = function () {
      if (my !== T.sess) return;
      var next = V.sents[V.sents.findIndex(function (r) { return r === rng; }) + 1];
      if (next) speakSent(my, V.toks[next[0]].s, next[0]); else finishSpeech(my);   /* never moves on to another story */
    };
    u.onerror = function (e) { if (my !== T.sess) return; if (e && (e.error === 'interrupted' || e.error === 'canceled')) return; finishSpeech(my); };
    T.u = u;
    /* watchdog: if the browser never starts speaking (a known stall), reset it once instead of freezing */
    var started = false, ps = u.onstart; u.onstart = function () { started = true; if (ps) ps.apply(this, arguments); };
    setTimeout(function () {
      if (my !== T.sess || !T.on || started) return;
      try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) {}
      setTimeout(function () { if (my !== T.sess || !T.on || started) return; try { speechSynthesis.speak(u); } catch (e) { finishSpeech(my); } }, 120);
      setTimeout(function () { if (my === T.sess && T.on && !started) { App.toast('Read-aloud stalled, so it was stopped. Tap Read Aloud to try again.'); stopSpeech(); } }, 3500);
    }, 2500);
    try { speechSynthesis.speak(u); } catch (e) { finishSpeech(my); }
  }
  function finishSpeech(my) { if (my !== T.sess) return; T.on = false; T.si = T.wi = -1; clearHighlight(); try { localStorage.removeItem('tl-dyk-audio'); } catch (e) {} if (DV[App.view]) App.render(); }
  function goWord(i) {
    T.wi = i;
    if (V.pages) {
      var pg = V.pages[V.page];
      if (i < pg[0] || i > pg[1]) { V.page = D.pageOf(V.pages, i); V.pos = V.pages[V.page][0]; posMap[V.cur] = V.pos; store.set('dykpos', posMap); renderKeep(); return; }
    }
    applyHighlight();
  }
  function clearHighlight() { [].forEach.call(document.querySelectorAll('#app .sl, #app .wc'), function (e) { e.classList.remove('sl', 'wc'); }); }
  function applyHighlight() {
    clearHighlight(); if (!T.on || T.wi < 0 || !V.toks) return;
    var t = V.toks[T.wi]; if (!t) return;
    [].forEach.call(document.querySelectorAll('#app .dk-text .w[data-s="' + t.s + '"]'), function (e) { e.classList.add('sl'); });
    var c = document.querySelector('#app .dk-text .w[data-i="' + T.wi + '"]'); if (c) c.classList.add('wc');
  }
  App.actions['dyk-speak'] = function () { if (!once('sp', 300)) return; speakFrom(V.pages ? V.pages[V.page][0] : 0); };
  App.actions['dyk-stop'] = function () { stopSpeech(); };
  /* tap any word: reading starts (or jumps) to that exact word */
  document.addEventListener('click', function (ev) {
    var w = ev.target.closest && ev.target.closest('#app .dk-text .w'); if (!w || !ttsOK() || !voicesReady) return;
    if (!once('w', 120)) return; speakFrom(+w.dataset.i);
  });
  document.addEventListener('keydown', function (ev) {
    if (App.view !== 'dykread' || /INPUT|SELECT|TEXTAREA/.test((ev.target || {}).tagName || '')) return;
    if (ev.key === 'ArrowRight') turn(1); else if (ev.key === 'ArrowLeft') turn(-1);
  });
  var rz, lastWH = ''; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () {
    if (App.view !== 'dykread') return;
    var b = document.querySelector('#app .dk-body'); if (!b) return;
    var k = b.clientWidth + 'x' + b.clientHeight; if (k === lastWH) return; lastWH = k;
    V.pages = null; layout(); syncCtl();
  }, 220); });

  /* ---------- html pieces ---------- */
  function btn(act, label, extra, cls) { return '<button class="btn ' + (cls || '') + '" data-act="' + act + '"' + (extra || '') + '>' + label + '</button>'; }
  function chips() {
    var c = D.counts();
    var lens = '<div class="seg" role="group">' + D.LENS.map(function (l) { return '<button class="chip" data-act="dyk-len" data-id="' + l.id + '" aria-pressed="' + (P.lens.indexOf(l.id) !== -1) + '">' + l.emoji + ' ' + l.name + ' <small>' + l.note + '</small></button>'; }).join('') +
      '<button class="chip" data-act="dyk-alllens" aria-pressed="' + (P.lens.length === 0) + '">✨ All lengths</button></div>';
    var cats = '<div class="seg dk-cats" role="group"><button class="chip" data-act="dyk-allcats" aria-pressed="' + (P.cats.length === 0) + '">🎲 Surprise Me <small>(all categories)</small></button>' +
      D.CATS.map(function (x) { return '<button class="chip" data-act="dyk-cat" data-id="' + x.id + '" aria-pressed="' + (P.cats.indexOf(x.id) !== -1) + '"' + (c[x.id] ? '' : ' aria-disabled="true"') + '>' + x.emoji + ' ' + esc(x.name) + ' <small>' + c[x.id] + '</small></button>'; }).join('') + '</div>';
    return { lens: lens, cats: cats };
  }
  function selectionHtml() {
    var ch = chips(), list = poolNow(), left = D.remaining(list, seen), cs = story();
    return '<div class="dk-sec"><div class="dk-lbl">Reading length</div>' + ch.lens + '</div>' +
      '<div class="dk-sec"><div class="dk-lbl">Categories <small>pick one, several or everything · the number is how many stories are ready</small></div>' + ch.cats + '</div>' +
      '<div class="dk-sec dk-count"><b>' + list.length + '</b> stories match · <b>' + left + '</b> still unread' + (D.all().length ? '' : ' · <i>no stories are published yet</i>') + '</div>' +
      '<div class="dk-actions">' + btn('dyk-start', '▶️ Start reading', '', 'primary') + btn('dyk-surprise-all', '🎲 Surprise Me') +
      (cs ? btn('dyk-continue', '📖 Continue: ' + esc(cs.title.length > 28 ? cs.title.slice(0, 27) + '…' : cs.title)) : '') +
      btn('dyk-list', '⭐ Favourites (' + favs.length + ')', ' data-tab="fav"') + btn('dyk-list', '🕘 Previously viewed (' + hist.length + ')', ' data-tab="hist"') +
      btn('dyk-reset', '🔄 Reset reading history', '', 'danger') + (App.embed ? '' : btn('go-mode', '🎮 Back to games')) + '</div>';
  }
  function voiceHtml() {
    if (!ttsOK() || !voicesReady) return '<div class="dk-note">🔇 Read-aloud isn\'t available on this device or browser, so reading works manually as normal.</div>';
    var cur = pickVoice(), opts = voices.map(function (v) { return '<option value="' + esc(v.voiceURI) + '"' + (cur && cur.voiceURI === v.voiceURI ? ' selected' : '') + '>' + esc(v.name) + ' (' + esc(v.lang) + ')</option>'; }).join('');
    return '<label class="dk-lbl">Voice</label><select id="dk-voice" data-input="dyk-voice">' + opts + '</select><label class="dk-lbl">Speed <small>' + (+P.rate).toFixed(1) + '×</small></label><input type="range" id="dk-rate" data-input="dyk-rate" min="0.6" max="1.6" step="0.1" value="' + P.rate + '">';
  }
  function srcHtml(s) {
    return '<div class="dk-srcs"><div class="dk-lbl">Sources</div><ol>' + s.sources.map(function (r) { return '<li><a href="' + esc(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.title) + '</a> <small>' + esc(r.publisher) + '</small></li>'; }).join('') + '</ol>' +
      '<div class="dk-lbl">Verification</div><p class="dk-vn">' + esc(s.status) + ' · checked ' + esc(s.verified) + '</p>' + (s.notes ? '<div class="dk-lbl">Research notes (private)</div><p class="dk-vn">' + esc(s.notes) + '</p>' : '') + '</div>';
  }
  function pageBtns() {
    var first = !V.pages || V.page <= 0, last = !V.pages || V.page >= V.pages.length - 1;
    return '<div class="dk-grp dk-pages" aria-label="Page controls"><div class="dk-gl">Pages</div>' + btn('dyk-pprev', '⬅️ Previous Page', first ? ' disabled' : '', 'dk-nb') + btn('dyk-pnext', '➡️ Next Page', last ? ' disabled' : '', 'dk-nb') + '</div>';
  }
  function storyBtns() {
    return '<div class="dk-grp dk-stories" aria-label="Story controls"><div class="dk-gl">Stories</div>' + btn('dyk-sprev', '⏮️ Previous Story', V.hi <= 0 ? ' disabled' : '', 'dk-sb') + btn('dyk-snext', '⏭️ Next Story', '', 'dk-sb') + '</div>';
  }
  function favBtn(s) {
    var on = favs.indexOf(s.id) !== -1;
    return '<button class="dk-favbtn' + (on ? ' on' : '') + '" data-act="dyk-fav" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="Save this story to favourites">' + (on ? '⭐ Saved' : '☆ Save') + '</button>';
  }
  function toolBtns(s) {
    var tts = ttsOK() && voicesReady;
    return '<div class="dk-grp dk-tools">' +
      btn('dyk-fav', favs.indexOf(s.id) === -1 ? '☆ Save favourite' : '⭐ Saved', favs.indexOf(s.id) === -1 ? '' : ' aria-pressed="true"', favs.indexOf(s.id) === -1 ? '' : 'on') +
      (T.on ? btn('dyk-stop', '⏹️ Stop Reading', '', 'danger') : btn('dyk-speak', '🔊 Read Aloud', tts ? '' : ' disabled title="Read-aloud isn\'t available on this device"', 'primary')) +
      btn('dyk-q', V.q ? '💬 Hide discussion question' : '💬 Reveal discussion question') + btn('dyk-surprise', '🎲 Surprise Me') +
      btn('dyk-src', V.src ? '📚 Hide sources' : '📚 Sources') +
      btn('dyk-copy-story', '📋 Copy full story') + btn('dyk-copy-hook', '📋 Copy opening fact') + btn('dyk-copy-q', '📋 Copy discussion question') +
      btn('dyk-size', 'A−', ' data-d="-1" aria-label="Smaller text"', 'dk-mini') + btn('dyk-size', 'A+', ' data-d="1" aria-label="Bigger text"', 'dk-mini') + btn('dyk-voicebox', '🎙️ Voice & speed') + '</div>' +
      (V.voiceBox ? '<div class="dk-voice">' + voiceHtml() + '<p class="help">Tap any word in the story to start reading aloud from that word. Turning a page while reading carries on from the top of the new page.</p></div>' : '') +
      (V.src ? srcHtml(s) : '');
  }
  function meta(s) { return [s.location ? '📍 ' + esc(s.location) : '', s.date ? '🗓️ ' + esc(s.date) : '', '⏱️ ' + D.readTime(s)].filter(Boolean).join(' · '); }
  function ctlHtml() {
    var s = story(); if (!s) return '<div class="sctl dk-side"><div class="dk-sec">' + selectionHtml() + '</div></div>';
    return '<div class="sctl dk-side"><div class="dk-sh"><b>' + esc(s.title) + '</b><span class="dk-pg">' + (V.pages ? 'Page ' + (V.page + 1) + ' of ' + V.pages.length : '') + '</span></div>' + pageBtns() + storyBtns() + toolBtns(s) +
      '<div class="dk-grp"><button class="btn small" data-act="dyk-home">‹ Stories & categories</button></div></div>';
  }

  /* ---------- screens ---------- */
  App.renderDyk = function (app) {
    var v = App.view, art = ART.wide;
    document.body.classList.add('dyk');
    try { document.body.style.setProperty('--ttbg', "url('" + new URL(art, location.href).href + "')"); } catch (e) {}
    if (v === 'dykread' && !story()) v = App.view = 'dykhome';
    if (App.embed) { renderEmbed(app, v); return; }
    if (v === 'dykhome') { app.innerHTML = '<div class="dk-wrap dk-home">' + App.hud() + '<div class="dk-hero"><img src="' + ART.chick + '" alt=""><div><h1>Did You Know? 🐣</h1><p>Incredible true stories, bizarre history and “wait, WHAT?!” moments. Not a game: no scores, timers or winners.</p></div></div>' + selectionHtml() + '</div>'; return; }
    if (v === 'dyklist') { app.innerHTML = '<div class="dk-wrap dk-home"><div class="dk-top"><button class="btn small" data-act="dyk-home">‹ Back</button><b>' + (V.tab === 'fav' ? '⭐ Favourites' : '🕘 Previously viewed') + '</b></div>' + listHtml() + '</div>'; return; }
    var s = story(); ensureTokens();
    var fs = SIZES[P.size];
    app.innerHTML = '<div class="dk-wrap dk-read" style="--dks:' + fs + '">' +
      '<div class="dk-top"><button class="btn small" data-act="dyk-home">‹ Stories</button><span class="dk-cat">' + esc(catLine(s)) + '</span><button class="btn small" data-act="go-mode" aria-label="Back to games">🎮</button></div>' +
      '<div class="dk-card"><img class="dk-mascot" src="' + ART.chick + '" alt=""><div class="dk-in"><h2 class="dk-title">' + esc(s.title) + '</h2><div class="dk-meta">' + meta(s) + '</div>' +
      '<div class="dk-body"><div class="dk-text" aria-live="off"></div></div>' +
      '<div class="dk-pgrow"><span class="dk-pg">Page 1 of 1</span>' + (ttsOK() && voicesReady ? '<span class="dk-tip">tap a word to read aloud from it</span>' : '') + favBtn(s) + '</div>' +
      (V.q ? '<div class="dk-q"><b>💬 Discussion starter</b><div>' + esc(s.question) + '</div></div>' : '') + '</div></div>' +
      '<div class="dk-controls">' + pageBtns() + storyBtns() + toolBtns(s) + '</div></div>';
    layout(); syncCtl();
  };
  function renderEmbed(app, v) {
    var s = story();
    if (v !== 'dykread') {
      var side = '<div class="dk-side sctl-in"><h2>🐣 Did You Know?</h2>' + (v === 'dyklist' ? listHtml() : selectionHtml()) + '</div>';
      App.embedSetup(app, 'dykhome', '🐣 Did You Know?', 'Amazing true stories coming up!', side); return;
    }
    ensureTokens();
    var u = App.tallImg('dykread'), long = s.title.length > 44 ? ' lg' : '';
    var box = '<div class="sbox dk-sbox" id="sbox" style="--dks:' + SIZES[P.size] + (u ? ';background-image:url(\'' + u + '\')' : '') + '"><div class="dk-spanel"><div class="dk-stitle' + long + '">' + esc(s.title) + '</div>' +
      '<div class="dk-smeta">' + esc(cat(s.cats[0]).emoji + ' ' + cat(s.cats[0]).name) + (s.location ? ' · 📍 ' + esc(s.location) : '') + (s.date ? ' · 🗓️ ' + esc(s.date) : '') + '</div>' +
      '<div class="dk-body"><div class="dk-text"></div></div><div class="dk-sfoot"><span class="dk-pg">Page 1 of 1</span></div>' +
      (V.q ? '<div class="dk-q"><b>💬 Over to you</b><div>' + esc(s.question) + '</div></div>' : '') + '</div></div>';
    App.streamOut(app, box, ctlHtml());
    layout(); syncCtl();
  }
  function listHtml() {
    var ids = V.tab === 'fav' ? favs.slice() : hist.slice().reverse(), seenId = {}; ids = ids.filter(function (id) { if (seenId[id] || !D.byId(id)) return false; seenId[id] = 1; return true; });
    if (!ids.length) return '<p class="help">' + (V.tab === 'fav' ? 'No favourites yet. Tap ☆ Save favourite on any story.' : 'You haven\'t opened any stories yet.') + '</p>';
    return '<div class="dk-list">' + ids.map(function (id) { var s = D.byId(id); return '<button class="dk-li" data-act="dyk-open" data-id="' + esc(id) + '"><b>' + esc(s.title) + '</b><span>' + esc(cat(s.cats[0]).emoji + ' ' + cat(s.cats[0]).name) + ' · ' + D.readTime(s) + '</span></button>'; }).join('') + '</div>';
  }
  /* streamer shell asks the box for its private panel; keep it fresh when voices arrive late */
  App.dykVoicesRefresh = function () { if (App.embed && DV[App.view]) App.render(); };
  setTimeout(function () { if (ttsOK() && !voicesReady) { loadVoices(); if (voicesReady && DV[App.view]) App.render(); } }, 1200);

  /* ---------- main-menu tile: drawn over the painted artwork, wrapping the existing menu renderer ---------- */
  var baseMode = App.ttMode;
  if (baseMode) App.ttMode = function (app) {
    baseMode.apply(this, arguments);
    var inn = document.querySelector('#tta .tta-in'); if (!inn || inn.querySelector('.dyk-mbtn')) return;
    var b = document.createElement('button'); b.className = 'dyk-mbtn'; b.setAttribute('data-act', 'pick-dyk'); b.setAttribute('aria-label', 'Did You Know? Amazing true stories');
    b.style.backgroundImage = "url('" + ART.chick + "')"; b.style.backgroundPosition = '28% 10%';
    b.innerHTML = '<span class="dm-txt">Did You<br><i>Know?</i></span>'; inn.appendChild(b);
  };
})();
