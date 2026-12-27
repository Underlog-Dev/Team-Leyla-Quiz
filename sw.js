/* Offline cache. Bump VERSION whenever you change any file so phones pick up updates. */
const VERSION = 'tlqh-v61';
const FILES = ['./', 'index.html', 'stream.html', 'style.css', 'topten.css', 'topten-engine.js', 'topten.js', 'topten-config.js', 'dyk.css', 'dyk.js', 'dyk-engine.js', 'dyk-config.js', 'dyk-data-001.js', 'dyk-story.jpg', 'dyk-story-tall.jpg', 'dyk-chick.jpg', /*TT*/ 'tt-games.js', 'tt-geography.js', 'tt-history.js', 'tt-movies.js', 'tt-music.js', 'tt-science.js', 'tt-sports.js', /*/TT*/ 'core.js', 'themes.js', 'app.js', 'play.js', 'riddle.js', 'riddles.js', 'hangman.js', 'hangman-words.js', 'madlibs-engine.js', 'madlibs.js', 'madlibs-banks.js', 'madlibs-scripts.js', 'madlibs-pos.js', 'madlibs-config.js', 'questions.js', 'questions-ext.js', 'tiebreakers.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'bg-home.jpg', 'bg-setup.jpg', 'bg-home-tall.jpg', 'bg-setup-tall.jpg', 'bg-mode-tall.jpg', 'bg-mode.jpg', 'bg-hhome.jpg', 'bg-hhome-tall.jpg', 'bg-ml-home.jpg', 'bg-ml-home-tall.jpg', 'bg-ml-setup.jpg', 'bg-ml-setup-tall.jpg', 'bg-ml-collect.jpg', 'bg-ml-collect-tall.jpg', 'bg-ml-ready-tall.jpg', 'bg-ml-story.jpg', 'bg-ml-story-tall.jpg', 'bg-rsetup-tall.jpg', 'bg-rsetup.jpg', 'bg-hangman-tall.jpg', 'bg-hangman.jpg', 'hm0.jpg', 'hm1.jpg', 'hm2.jpg', 'hm3.jpg', 'hm4.jpg', 'hm5.jpg', 'bg-hsetup-tall.jpg', 'bg-hleader-tall.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.destination === 'image') { /* artwork: show the cached copy at once, refresh it quietly for next time */
    e.respondWith(caches.match(e.request).then(hit => { const net = fetch(e.request).then(r => { if (r && r.ok) { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); } return r; }).catch(() => hit); return hit || net; })); return;
  }
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
