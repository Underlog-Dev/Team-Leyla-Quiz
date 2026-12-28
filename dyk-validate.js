/* Did You Know? - data validator. Run:  node dyk-validate.js   (checks every dyk-data-*.js in this folder)
   A story is only allowed on the public site when it passes ALL of these. */
const fs = require('fs'), path = require('path'), D = require('./dyk-engine.js');
const files = fs.readdirSync(__dirname).filter(f => /^dyk-data-.*\.js$/.test(f)), errs = [], warns = [], all = [];
global.DYK = { add: l => all.push(...l) };
files.forEach(f => { try { eval(fs.readFileSync(path.join(__dirname, f), 'utf8')); } catch (e) { errs.push(f + ': cannot load - ' + e.message); } });
const catIds = D.CATS.map(c => c.id), ids = {}, topics = {};
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return null; } };
const rootDom = h => { if (!h) return h; const p = h.split('.'); const n = (/^(co|org|ac|gov)\.uk$|^govt\.nz$|^(com|org|gov|edu|net)\.(au|nz)$/.test(p.slice(-2).join('.'))) ? 3 : 2; return p.slice(-n).join('.'); };
all.forEach(s => {
  const w = n => errs.push((s.id || '?') + ': ' + n);
  ['id', 'title', 'cats', 'len', 'text', 'hook', 'question', 'sources', 'verified', 'status', 'topic', 'notes'].forEach(k => { if (!s[k] || (Array.isArray(s[k]) && !s[k].length)) w('missing ' + k); });
  if (ids[s.id]) w('duplicate id'); ids[s.id] = 1;
  if (!/^dyk-\d{4,}$/.test(s.id || '')) w('id must look like dyk-0001');
  if (topics[s.topic]) w('duplicate topic ' + s.topic); topics[s.topic] = s.id;
  (s.cats || []).forEach(c => { if (catIds.indexOf(c) === -1) w('unknown category ' + c); });
  if (s.status !== 'verified') w('status must be "verified" to be published');
  if (s.text && s.hook && s.text.indexOf(s.hook) !== 0) w('text must begin with the hook');
  const n = D.countWords(s.text) + D.countWords(s.extra || ''), secs = n / D.WPS, L = D.LENBY[s.len];
  if (!L) w('bad len'); else if (secs < L.min * 0.85 || secs > L.max * 1.15) w('length ' + Math.round(secs) + 's does not fit ' + s.len + ' (' + L.min + '-' + L.max + 's)');
  const srcs = s.sources || [], doms = {};
  if (srcs.length < 2) w('needs at least 2 sources');
  srcs.forEach(r => { if (!/^https:\/\//.test(r.url || '') || !r.title || !r.publisher) w('source needs https url, title, publisher'); doms[rootDom(host(r.url))] = 1; if (/wikipedia\.|reddit\.|facebook\.|tiktok\.|youtube\.|twitter\.|x\.com|quora\./.test(r.url || '')) w('source not allowed: ' + r.url); });
  if (Object.keys(doms).length < 2) w('sources must come from at least 2 different organisations');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s.verified || '')) w('verified must be YYYY-MM-DD');
  if (/\b(color|favorite|organize|recognize|neighbor|center|theater)\b/i.test(s.text || '')) warns.push(s.id + ': check British spelling');
  if (/\b(he|she) (thought|felt|wondered)\b/i.test(s.text || '')) warns.push(s.id + ': check no invented thoughts/feelings');
});
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (D.similarity(all[i].title, all[j].title) >= 0.8) errs.push('near-duplicate titles: ' + all[i].id + ' / ' + all[j].id);
const perCat = D.CATS.map(c => c.emoji + ' ' + c.name + ': ' + all.filter(s => s.cats.indexOf(c.id) !== -1).length);
console.log(all.length + ' stories in ' + files.length + ' file(s).'); console.log(perCat.join('\n'));
warns.forEach(x => console.log('WARN', x)); errs.forEach(x => console.log('ERROR', x));
process.exit(errs.length ? 1 : 0);
