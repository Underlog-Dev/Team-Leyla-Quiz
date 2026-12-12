/* Team Leyla Game Night - Top Ten engine (pure logic, no DOM). Works in the browser (window.TopTen) and in node tests.
   A question has exactly ten ranked answers; the host types "player + answer" and this module decides what happens.
   All state lives in plain JSON so it can be saved, resumed and undone. */
(function (root) {
  'use strict';
  var TT = {};
  var MAX_STRIKES = 3;
  TT.MAX_STRIKES = MAX_STRIKES;

  /* ---------- text helpers ---------- */
  TT.norm = function (s) {
    s = String(s == null ? '' : s).toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    s = s.replace(/&/g, ' and ').replace(/['’‘`]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s.replace(/^the /, '');
  };
  TT.playerKey = function (n) { return String(n == null ? '' : n).replace(/\s+/g, ' ').trim().toLowerCase(); };
  /* Damerau-Levenshtein (optimal string alignment) - a swapped pair of letters counts as one slip */
  function lev(a, b) {
    var la = a.length, lb = b.length, d = [], i, j;
    for (i = 0; i <= la; i++) { d[i] = [i]; }
    for (j = 1; j <= lb; j++) d[0][j] = j;
    for (i = 1; i <= la; i++) for (j = 1; j <= lb; j++) {
      var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[la][lb];
  }
  TT.lev = lev;
  function allowed(len) { return len <= 4 ? 0 : len <= 8 ? 1 : 2; }

  /* ---------- question bank ---------- */
  var BANK = [], BY = {}, THEMES = {}, THEME_ORDER = [];
  /* a theme pack: TT.addPack({theme:{id,label,icon,order?}, questions:[...]}) */
  TT.addPack = function (pack) {
    if (pack.theme && pack.theme.id) {
      if (!THEMES[pack.theme.id]) THEME_ORDER.push(pack.theme.id);
      THEMES[pack.theme.id] = Object.assign({ icon: '🔟', label: pack.theme.id }, THEMES[pack.theme.id] || {}, pack.theme);
    }
    (pack.questions || []).forEach(function (q) {
      var e = TT.expand(q, pack.theme && pack.theme.id);
      if (BY[e.id]) return;
      BANK.push(e); BY[e.id] = e;
    });
  };
  TT.expand = function (q, themeId) {
    var answers = (q.a || []).map(function (x) {
      var arr = Array.isArray(x) ? x : [x], name = arr[0], keys = {};
      arr.forEach(function (v) { var k = TT.norm(v); if (k) keys[k] = 1; var p = TT.norm(String(v).replace(/\(.*?\)/g, '')); if (p) keys[p] = 1; });
      return { name: name, alts: arr.slice(1), keys: Object.keys(keys) };
    });
    return { id: q.id, theme: q.theme || themeId, sub: q.sub || 'General', diff: q.diff || 'medium', q: q.q, answers: answers,
      src: q.src || '', date: q.date || '', note: q.note || '', nq: TT.norm(q.q) };
  };
  TT.bank = function () { return BANK; };
  TT.get = function (id) { return BY[id] || null; };
  TT.themes = function () { return THEME_ORDER.map(function (id) { return THEMES[id]; }); };
  TT.theme = function (id) { return THEMES[id] || { id: id, label: id, icon: '🔟' }; };
  TT.reset = function () { BANK = []; BY = {}; THEMES = {}; THEME_ORDER = []; };

  /* ---------- answer matching ---------- */
  /* -> {kind:'empty'} | {kind:'exact', idx} | {kind:'maybe', idx, via} | {kind:'ambiguous', idxs} | {kind:'none'} */
  TT.match = function (q, text) {
    var k = TT.norm(text);
    if (!k) return { kind: 'empty' };
    var ks = k.replace(/ /g, ''), i, j, a;
    for (i = 0; i < q.answers.length; i++) { a = q.answers[i];
      for (j = 0; j < a.keys.length; j++) if (a.keys[j] === k || a.keys[j].replace(/ /g, '') === ks) return { kind: 'exact', idx: i }; }
    var best = 99, hits = {}, via = {};
    for (i = 0; i < q.answers.length; i++) { a = q.answers[i];
      for (j = 0; j < a.keys.length; j++) {
        var key = a.keys[j], lim = allowed(Math.min(key.length, k.length));
        if (!lim || Math.abs(key.length - k.length) > lim) continue;
        var d = lev(k, key);
        if (d <= lim) { if (d < best) { best = d; hits = {}; via = {}; } if (d === best) { hits[i] = 1; via[i] = a.keys[j]; } }
      } }
    var idxs = Object.keys(hits).map(Number);
    if (idxs.length === 1) return { kind: 'maybe', idx: idxs[0], via: via[idxs[0]] };
    if (idxs.length > 1) return { kind: 'ambiguous', idxs: idxs };
    return { kind: 'none' };
  };

  /* ---------- scoring ---------- */
  TT.points = function (idx, bonus) { return (10 - idx) * (bonus ? 2 : 1); };
  TT.maxPoints = function (bonus) { return 55 * (bonus ? 2 : 1); };

  /* ---------- randomness ---------- */
  function rnd(rng) { return (rng || Math.random)(); }
  function pickOne(arr, rng) { return arr.length ? arr[Math.floor(rnd(rng) * arr.length)] : null; }
  function shuffle(arr, rng) { arr = arr.slice(); for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(rnd(rng) * (i + 1)), t = arr[i]; arr[i] = arr[j]; arr[j] = t; } return arr; }
  TT.shuffle = shuffle;

  /* ---------- persistent history (question ids + normalised text) ---------- */
  TT.newHistory = function () { return { ids: [], norm: [] }; };
  TT.markUsed = function (hist, q) {
    if (!q) return;
    if (hist.ids.indexOf(q.id) === -1) hist.ids.push(q.id);
    if (hist.norm.indexOf(q.nq) === -1) hist.norm.push(q.nq);
  };
  TT.resetHistory = function (hist, theme) {
    if (!theme) { hist.ids = []; hist.norm = []; return; }
    var drop = {}; BANK.forEach(function (q) { if (q.theme === theme) drop[q.id] = q.nq; });
    var dn = {}; Object.keys(drop).forEach(function (id) { dn[drop[id]] = 1; });
    hist.ids = hist.ids.filter(function (id) { return !drop[id]; });
    hist.norm = hist.norm.filter(function (n) { return !dn[n]; });
  };
  function isUsed(hist, g, q) {
    return hist.ids.indexOf(q.id) !== -1 || hist.norm.indexOf(q.nq) !== -1 || (g && (g.skipped.indexOf(q.id) !== -1 || g.played.indexOf(q.id) !== -1));
  }
  /* unused question counts per theme (for the setup screen) */
  TT.availability = function (hist, g) {
    var out = {}; BANK.forEach(function (q) { var o = out[q.theme] || (out[q.theme] = { total: 0, left: 0 }); o.total++; if (!isUsed(hist, g, q)) o.left++; });
    return out;
  };
  function diffOk(settings, q) { var d = settings.diff && settings.diff.length ? settings.diff : ['easy', 'medium', 'hard']; return d.indexOf(q.diff) !== -1; }

  /* pick a fresh question: balanced across the allowed themes, avoiding the same sub-category twice running */
  TT.pickQuestion = function (g, hist, themes, rng) {
    var th = themes && themes.length ? themes : THEME_ORDER;
    var base = BANK.filter(function (q) { return th.indexOf(q.theme) !== -1 && !isUsed(hist, g, q); });
    var cand = base.filter(function (q) { return diffOk(g.settings, q); });
    if (!cand.length) cand = base;   /* the chosen difficulty ran dry: use any difficulty rather than stall */
    if (!cand.length) return null;
    var by = {}; cand.forEach(function (q) { (by[q.theme] = by[q.theme] || []).push(q); });
    var themeIds = Object.keys(by), least = Math.min.apply(null, themeIds.map(function (t) { return g.themeCount[t] || 0; }));
    var pool = themeIds.filter(function (t) { return (g.themeCount[t] || 0) === least && t !== g.lastTheme; });
    if (!pool.length) pool = themeIds.filter(function (t) { return (g.themeCount[t] || 0) === least; });
    var theme = pickOne(pool, rng), qs = by[theme];
    var fresh = qs.filter(function (q) { return q.sub !== g.lastSub; });
    return pickOne(fresh.length ? fresh : qs, rng);
  };

  /* ---------- game state ---------- */
  var DEFAULTS = { rounds: 5, custom: '', bonus: 0, themes: [], diff: ['easy', 'medium', 'hard'], elim: true };
  TT.defaults = function () { return JSON.parse(JSON.stringify(DEFAULTS)); };
  TT.roundCount = function (s) { return s.rounds === 'custom' ? Math.max(1, Math.min(100, parseInt(s.custom, 10) || 1)) : Number(s.rounds) || 5; };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  TT.start = function (settings, hist, rng) {
    var g = { v: 1, id: 'g' + Date.now().toString(36), started: Date.now(), settings: clone(settings), players: {}, order: [],
      roundNo: 0, bonusDone: 0, totalNormal: TT.roundCount(settings), totalBonus: Number(settings.bonus) || 0,
      stage: 'play', r: null, played: [], skipped: [], themeCount: {}, lastTheme: '', lastSub: '', offer: [], offered: [], boards: 0, undo: [], finished: false };
    if (!TT.nextRound(g, hist, rng, null)) return null;
    return g;
  };
  function newRound(q, bonus) { return { qid: q.id, theme: q.theme, bonus: !!bonus, found: {}, strikes: [], elim: [], ended: null, auto: [], seq: 0 }; }
  /* start the next normal round (theme === null) or a chosen bonus theme */
  TT.nextRound = function (g, hist, rng, bonusTheme) {
    var q = TT.pickQuestion(g, hist, bonusTheme ? [bonusTheme] : g.settings.themes, rng);
    if (!q) return false;
    g.r = newRound(q, !!bonusTheme); g.stage = 'play'; g.undo = [];
    return true;
  };
  TT.q = function (g) { return g && g.r ? BY[g.r.qid] : null; };

  function snap(g) { var u = g.undo; g.undo = []; var s = JSON.stringify(g); g.undo = u; u.push(s); if (u.length > 40) u.shift(); }
  TT.canUndo = function (g) { return !!g.undo.length; };
  TT.undo = function (g) {
    if (!g.undo.length) return false;
    var u = g.undo, s = JSON.parse(u.pop()); Object.keys(g).forEach(function (k) { delete g[k]; }); Object.assign(g, s); g.undo = u; return true;
  };

  function player(g, name) {
    var key = TT.playerKey(name), p = g.players[key];
    if (!p) { p = g.players[key] = { name: String(name).replace(/\s+/g, ' ').trim(), pts: 0, nPts: 0, bPts: 0, ok: 0, bad: 0 }; g.order.push(key); }
    return p;
  }
  TT.playerList = function (g) { return g.order.map(function (k) { return { key: k, name: g.players[k].name }; }); };
  TT.isEliminated = function (g, name) { return !!g.r && g.settings.elim && g.r.elim.indexOf(TT.playerKey(name)) !== -1; };

  /* what would happen if this player typed this? (no changes made) */
  TT.check = function (g, name, text) {
    var r = g.r; if (!r || r.ended) return { kind: 'ended' };
    if (!TT.playerKey(name)) return { kind: 'noname' };
    if (TT.isEliminated(g, name)) return { kind: 'eliminated' };
    var m = TT.match(TT.q(g), text);
    if (m.kind === 'empty') return { kind: 'empty' };
    if (m.kind === 'exact') return r.found[m.idx] ? { kind: 'dup', idx: m.idx } : { kind: 'correct', idx: m.idx };
    if (m.kind === 'maybe') return r.found[m.idx] ? { kind: 'dup', idx: m.idx, fuzzy: true } : { kind: 'maybe', idx: m.idx, via: m.via };
    if (m.kind === 'ambiguous') return { kind: 'ambiguous', idxs: m.idxs };
    return { kind: 'wrong' };
  };

  /* mark a round finished if all ten found or three strikes; returns 'complete' | 'strikes' | null */
  function checkEnd(g) {
    var r = g.r, n = Object.keys(r.found).length;
    if (n >= 10) { r.ended = 'complete'; return 'complete'; }
    if (r.strikes.length >= MAX_STRIKES) { endReveal(g, 'strikes'); return 'strikes'; }
    return null;
  }
  function endReveal(g, how) { var r = g.r; r.ended = how; r.auto = []; for (var i = 0; i < 10; i++) if (!r.found[i]) r.auto.push(i); }

  /* give a correct answer to a player (also used by the host's manual "award" button) */
  TT.award = function (g, name, idx) {
    var r = g.r; if (!r || r.ended || r.found[idx] || !TT.playerKey(name) || TT.isEliminated(g, name)) return null;
    snap(g);
    var p = player(g, name), pts = TT.points(idx, r.bonus);
    p.pts += pts; p.ok++; if (r.bonus) p.bPts += pts; else p.nPts += pts;
    r.found[idx] = { by: TT.playerKey(name), pts: pts, seq: ++r.seq };
    return { kind: 'correct', idx: idx, pts: pts, end: checkEnd(g) };
  };
  /* a confirmed wrong answer: strike, X, and (if enabled) the player is out for the round */
  TT.strike = function (g, name, text) {
    var r = g.r; if (!r || r.ended || !TT.playerKey(name) || TT.isEliminated(g, name)) return null;
    snap(g);
    var p = player(g, name); p.bad++;
    var key = TT.playerKey(name);
    r.strikes.push({ by: key, text: String(text || '').slice(0, 60) });
    if (g.settings.elim && r.elim.indexOf(key) === -1) r.elim.push(key);
    return { kind: 'wrong', strikes: r.strikes.length, end: checkEnd(g) };
  };
  /* host gives up: reveal everything left, no points, previously earned points stay */
  TT.revealAll = function (g) {
    var r = g.r; if (!r || r.ended) return false; snap(g); endReveal(g, 'revealed'); return true;
  };
  TT.roundHasActivity = function (g) { return !!g.r && (Object.keys(g.r.found).length > 0 || g.r.strikes.length > 0); };

  /* discard the question and take another; this round's points and strikes are rolled back; not counted as a round */
  TT.skip = function (g, hist, rng) {
    var r = g.r; if (!r) return false;
    var bonus = r.bonus, theme = r.theme;
    g.skipped.push(r.qid);
    var q = TT.pickQuestion(g, hist, bonus ? [theme] : g.settings.themes, rng);
    if (!q) { g.skipped.pop(); return false; }
    Object.keys(r.found).forEach(function (i) {
      var f = r.found[i], p = g.players[f.by]; if (!p) return;
      p.pts -= f.pts; p.ok--; if (r.bonus) p.bPts -= f.pts; else p.nPts -= f.pts;
    });
    r.strikes.forEach(function (s) { var p = g.players[s.by]; if (p) p.bad--; });
    g.r = newRound(q, bonus); g.stage = 'play'; g.undo = [];
    return true;
  };

  /* ---------- advancing between rounds ---------- */
  /* call once the round has ended: files the question as played, then moves on. Returns the new stage. */
  TT.advance = function (g, hist, rng) {
    var r = g.r; if (!r || !r.ended) return g.stage;
    var q = TT.q(g); TT.markUsed(hist, q); g.played.push(r.qid);
    g.themeCount[r.theme] = (g.themeCount[r.theme] || 0) + 1; g.lastTheme = r.theme; g.lastSub = q ? q.sub : '';
    if (r.ended === 'complete') g.boards++;
    if (r.bonus) g.bonusDone++; else g.roundNo++;
    g.r = null; g.undo = [];
    if (g.roundNo < g.totalNormal) { if (TT.nextRound(g, hist, rng, null)) return g.stage; }
    else if (g.bonusDone < g.totalBonus) { if (TT.offerThemes(g, hist, rng)) { g.stage = 'bonuspick'; return g.stage; } }
    g.stage = 'final'; g.finished = true; g.finishedAt = Date.now(); return g.stage;
  };
  /* four different themes from the WHOLE bank that still have unused questions; avoid repeating the same set */
  TT.offerThemes = function (g, hist, rng) {
    var avail = TT.availability(hist, g), ids = THEME_ORDER.filter(function (t) { return avail[t] && avail[t].left > 0; });
    if (!ids.length) return false;
    var n = Math.min(4, ids.length), set = null, tries = 0;
    do { set = shuffle(ids, rng).slice(0, n); tries++; } while (tries < 25 && g.offered.indexOf(set.slice().sort().join('|')) !== -1);
    g.offered.push(set.slice().sort().join('|')); g.offer = set; g.stage = 'bonuspick'; g.r = null;
    return true;
  };
  TT.chooseBonus = function (g, hist, theme, rng) { if (g.offer.indexOf(theme) === -1) return false; return TT.nextRound(g, hist, rng, theme); };

  /* ---------- players: merge / rename ---------- */
  TT.merge = function (g, fromKey, toKey) {
    var a = g.players[fromKey], b = g.players[toKey]; if (!a || !b || fromKey === toKey) return false;
    snap(g);
    ['pts', 'nPts', 'bPts', 'ok', 'bad'].forEach(function (k) { b[k] += a[k]; });
    delete g.players[fromKey]; g.order = g.order.filter(function (k) { return k !== fromKey; });
    if (g.r) {
      Object.keys(g.r.found).forEach(function (i) { if (g.r.found[i].by === fromKey) g.r.found[i].by = toKey; });
      g.r.strikes.forEach(function (s) { if (s.by === fromKey) s.by = toKey; });
      if (g.r.elim.indexOf(fromKey) !== -1) { g.r.elim = g.r.elim.filter(function (k) { return k !== fromKey; }); if (g.r.elim.indexOf(toKey) === -1) g.r.elim.push(toKey); }
    }
    return true;
  };
  TT.rename = function (g, key, newName) {
    var nk = TT.playerKey(newName); if (!g.players[key] || !nk) return false;
    if (nk === key) { snap(g); g.players[key].name = String(newName).replace(/\s+/g, ' ').trim(); return true; }
    if (g.players[nk]) return TT.merge(g, key, nk);
    snap(g);
    var p = g.players[key]; p.name = String(newName).replace(/\s+/g, ' ').trim(); g.players[nk] = p; delete g.players[key];
    g.order = g.order.map(function (k) { return k === key ? nk : k; });
    if (g.r) {
      Object.keys(g.r.found).forEach(function (i) { if (g.r.found[i].by === key) g.r.found[i].by = nk; });
      g.r.strikes.forEach(function (s) { if (s.by === key) s.by = nk; });
      g.r.elim = g.r.elim.map(function (k) { return k === key ? nk : k; });
    }
    return true;
  };

  /* ---------- leaderboard (ties share a position: 1,1,3) ---------- */
  TT.leaderboard = function (g) {
    var rows = g.order.map(function (k) { var p = g.players[k]; return { key: k, name: p.name, pts: p.pts, nPts: p.nPts, bPts: p.bPts, ok: p.ok, bad: p.bad }; });
    rows.sort(function (a, b) { return b.pts - a.pts || b.ok - a.ok || a.bad - b.bad || (a.name < b.name ? -1 : 1); });
    rows.forEach(function (r, i) {
      var prev = rows[i - 1];
      r.rank = prev && prev.pts === r.pts ? prev.rank : i + 1;
    });
    rows.forEach(function (r) { r.tied = rows.filter(function (x) { return x.rank === r.rank; }).length > 1; });
    return rows;
  };
  /* what is saved in the long-term leaderboard when a game finishes */
  TT.result = function (g) {
    var rows = TT.leaderboard(g);
    return { id: g.id, at: g.finishedAt || Date.now(), normal: g.roundNo, bonus: g.bonusDone, boards: g.boards, rows: rows,
      winners: rows.filter(function (r) { return r.rank === 1; }).map(function (r) { return r.name; }) };
  };

  root.TopTen = TT;
  if (typeof module !== 'undefined' && module.exports) module.exports = TT;
})(typeof window !== 'undefined' ? window : globalThis);
