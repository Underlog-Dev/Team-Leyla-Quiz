/* Did You Know? - pure logic (no DOM). Works in the browser (window.DYK) and in Node (tests).
   Stories live in separate data files (dyk-data-*.js) that call DYK.add([...]). Nothing here knows about the screens. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.DYK = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var CATS = [
    ['history', '🏛️', 'Hidden History'], ['words', '🗣️', 'Origins of Words & Phrases'], ['inventions', '💡', 'Inventions & Discoveries'],
    ['coincidences', '🤯', 'Incredible Coincidences'], ['butterfly', '🦋', 'The Butterfly Effect'], ['mysteries', '🕵️', 'Unsolved Mysteries'],
    ['war', '⚔️', 'Wars & Military History'], ['rulers', '👑', 'Royals, Rulers & Dictators'], ['psychology', '🧠', 'Psychology & Human Behaviour'],
    ['cultures', '🌍', 'Countries, Cultures & Traditions'], ['animals', '🐙', 'Animals & Nature'], ['space', '🚀', 'Space & The Universe'],
    ['food', '🍕', 'Food & Drink Origins'], ['deaths', '💀', 'Bizarre & Unusual Deaths'], ['screen', '🎬', 'Movies, TV & Behind the Scenes'],
    ['music', '🎵', 'Music & Famous Musicians'], ['sport', '⚽', 'Football & Sporting History'], ['ancient', '🏺', 'Ancient Civilisations'],
    ['body', '🧬', 'The Human Body'], ['business', '💰', 'Money, Business & Famous Brands'], ['survival', '🚢', 'Disasters & Incredible Survival Stories'],
    ['crime', '🏴‍☠️', 'Pirates, Criminals & Heists'], ['legends', '👻', 'Real Events Behind Famous Legends'], ['everyday', '📅', 'The Origins of Everyday Things'],
    ['british', '🇬🇧', 'Weird British History'], ['science', '🔬', 'Science That Sounds Fake'], ['love', '❤️', 'Extraordinary Love & Friendship Stories'],
    ['ridiculous', '😂', 'Ridiculous Real-Life Events']
  ].map(function (c) { return { id: c[0], emoji: c[1], name: c[2] }; });
  var CATBY = {}; CATS.forEach(function (c) { CATBY[c.id] = c; });

  /* reading lengths: seconds of speech at ~2.6 words a second (a relaxed read-aloud pace) */
  var WPS = 2.6;
  var LENS = [
    { id: 'quick', emoji: '⚡', name: 'Quick Facts', note: '10-20 sec', min: 10, max: 20 },
    { id: 'short', emoji: '📖', name: 'Short Stories', note: '30-60 sec', min: 30, max: 60 },
    { id: 'deep', emoji: '📚', name: 'Deep Dives', note: '1-3 min', min: 60, max: 180 }
  ];
  var LENBY = {}; LENS.forEach(function (l) { LENBY[l.id] = l; });

  var STORIES = [], BYID = {};
  function add(list) {
    (list || []).forEach(function (s) {
      if (!s || !s.id || BYID[s.id]) return;
      if (s.status !== 'verified') return;            /* only verified entries ever reach the public site */
      s._words = countWords(s.text) + countWords(s.extra || '');
      s.secs = Math.round(s._words / WPS);
      BYID[s.id] = s; STORIES.push(s);
    });
  }
  function all() { return STORIES; }
  function byId(id) { return BYID[id] || null; }
  function countWords(t) { var m = String(t || '').trim().match(/\S+/g); return m ? m.length : 0; }
  function readTime(s) { var n = s.secs || Math.round(countWords(s.text) / WPS); return n < 60 ? '~' + (Math.round(n / 5) * 5 || 5) + ' sec' : '~' + Math.max(1, Math.round(n / 30) / 2) + ' min'; }

  /* ---------- tokens: words, paragraphs, sentences ---------- */
  var ABBR = /^(mr|mrs|ms|dr|st|no|vs|etc|jr|sr|prof|capt|col|gen|lt|sgt|cmdr|adm|rev|hon|fig|approx|c|ca|u\.s|a\.m|p\.m|e\.g|i\.e|b|d|j|h|w|r|s|t|g|f|l|m|k|p|n|o|e|a)\.?$/i;
  function endsSentence(w, next) {
    if (!/[.!?…]["'”’)\]]*$/.test(w)) return false;
    var core = w.replace(/["'”’)\]]+$/, '');
    if (/[.]$/.test(core) && ABBR.test(core.replace(/^[("'“‘]+/, '')) && core.replace(/[^A-Za-z.]/g, '').length <= 4) {
      /* "Dr." "St." and single initials do not end a sentence unless the next word is clearly a new one */
      return false;
    }
    if (next == null) return true;
    return /^["'“‘(]?[A-Z0-9]/.test(next);
  }
  /* text: paragraphs separated by a blank line. extra: optional bonus detail, tokenised as its own last paragraph. */
  function tokenize(s) {
    var toks = [], paras = String(s.text || '').split(/\n\s*\n/).map(function (p) { return p.trim(); }).filter(Boolean), pi = 0, si = 0;
    function run(ptxt, bonus) {
      var ws = ptxt.split(/\s+/).filter(Boolean);
      ws.forEach(function (w, i) {
        toks.push({ t: w, p: pi, s: si, b: bonus ? 1 : 0 });
        if (endsSentence(w, ws[i + 1])) si++;
      });
      if (ws.length && toks[toks.length - 1].s === si) si++;   /* paragraphs always close a sentence */
      pi++;
    }
    paras.forEach(function (p) { run(p, false); });
    if (s.extra) run('Bonus fact: ' + String(s.extra).trim(), true);
    return toks;
  }
  function sentenceRanges(toks) {
    var out = [], cur = -1;
    toks.forEach(function (t, i) { if (t.s !== cur) { out.push([i, i]); cur = t.s; } else out[out.length - 1][1] = i; });
    return out;   /* inclusive [first,last] word index of each sentence */
  }

  /* ---------- pagination ----------
     fits(a, b) -> true when words a..b (inclusive) fit on one page. Pure: the caller supplies the measuring.
     Whole sentences are kept together wherever they can be; a sentence longer than a page is split between words. */
  function paginate(toks, fits) {
    var n = toks.length, pages = [];
    if (!n) return [[0, -1]];
    var sents = sentenceRanges(toks), si = 0, start = 0;
    while (start < n) {
      while (si < sents.length && sents[si][1] < start) si++;
      /* furthest sentence end that still fits, found by doubling then bisecting */
      var best = -1, lo = si, hi = sents.length - 1;
      if (fits(start, sents[si][1])) {
        var step = 1, good = si, bad = -1;
        while (good + step <= hi && fits(start, sents[good + step][1])) { good += step; step *= 2; }
        bad = Math.min(hi + 1, good + step);
        while (bad - good > 1) { var mid = (good + bad) >> 1; if (fits(start, sents[mid][1])) good = mid; else bad = mid; }
        best = sents[good][1];
      } else {
        /* the first sentence alone is too long: cut it between words */
        var a = start, b = sents[si][1];
        while (b - a > 0) { var m = (a + b + 1) >> 1; if (fits(start, m)) a = m; else b = m - 1; }
        best = Math.max(start, a);
      }
      pages.push([start, best]); start = best + 1;
    }
    return mergeOrphans(pages, toks, fits);
  }
  /* a last page holding only a few words is pulled back onto the page before when it fits */
  function mergeOrphans(pages, toks, fits) {
    var L = pages.length;
    if (L > 1) { var last = pages[L - 1]; if (last[1] - last[0] < 4 && fits(pages[L - 2][0], last[1])) { pages[L - 2][1] = last[1]; pages.pop(); } }
    return pages;
  }
  function pageOf(pages, pos) { for (var i = pages.length - 1; i >= 0; i--) if (pages[i][0] <= pos) return i; return 0; }

  /* ---------- choosing stories ---------- */
  function pool(cats, lens) {
    var cs = cats && cats.length ? cats : null, ls = lens && lens.length ? lens : null;
    return STORIES.filter(function (s) {
      if (ls && ls.indexOf(s.len) === -1) return false;
      if (!cs) return true;
      return s.cats.some(function (c) { return cs.indexOf(c) !== -1; });
    });
  }
  function counts() {
    var c = {}; CATS.forEach(function (x) { c[x.id] = 0; });
    STORIES.forEach(function (s) { s.cats.forEach(function (id) { if (c[id] != null) c[id]++; }); });
    return c;
  }
  /* seen: {id:1}. Returns a random unseen story from the pool (never the one in `not`), or null when the pool is used up. */
  function pickUnseen(list, seen, rnd, not) {
    var open = list.filter(function (s) { return !seen[s.id] && s.id !== not; });
    if (!open.length) return null;
    return open[Math.floor((rnd || Math.random)() * open.length)];
  }
  function remaining(list, seen) { return list.filter(function (s) { return !seen[s.id]; }).length; }

  /* ---------- checks used by the validator and the tests ---------- */
  function normTitle(t) { return String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(the|a|an|of|and|in|on|to|how|why|what|who|that)\b/g, ' ').replace(/\s+/g, ' ').trim(); }
  function similarity(a, b) {
    var A = {}, B = {}; normTitle(a).split(' ').forEach(function (w) { if (w.length > 2) A[w] = 1; }); normTitle(b).split(' ').forEach(function (w) { if (w.length > 2) B[w] = 1; });
    var ka = Object.keys(A), kb = Object.keys(B); if (!ka.length || !kb.length) return 0;
    var inter = ka.filter(function (w) { return B[w]; }).length; return inter / Math.min(ka.length, kb.length);
  }

  return { CATS: CATS, CATBY: CATBY, LENS: LENS, LENBY: LENBY, WPS: WPS, add: add, all: all, byId: byId, countWords: countWords, readTime: readTime,
    tokenize: tokenize, sentenceRanges: sentenceRanges, paginate: paginate, pageOf: pageOf, pool: pool, counts: counts, pickUnseen: pickUnseen,
    remaining: remaining, normTitle: normTitle, similarity: similarity };
});
