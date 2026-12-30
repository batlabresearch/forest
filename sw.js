// Keeps the whole app on the device so it opens without internet. Written by tools/pages.py; V changes whenever a file changes.
const V = 'forest-helper-bc890533c9';
const FILES = ["./", "fonts/en.ttf", "fonts/fonts.css", "fonts/ko.ttf", "fonts/say-ko.woff", "fonts/say-zh.woff", "fonts/zh.ttf", "icon-192.png", "icon-512.png", "index.html", "js/critters.js", "js/data.js", "js/day.js", "js/games/gift.js", "js/games/heart.js", "js/games/map.js", "js/games/nest.js", "js/games/nuts.js", "js/guide.js", "js/homes.js", "js/hub.js", "js/kit.js", "js/lang.js", "js/main.js", "js/offline.js", "js/parent.js", "js/pics.js", "js/plants.js", "js/press.js", "js/props.js", "js/roam.js", "js/sculpt.js", "js/sound.js", "js/stages.js", "js/store.js", "js/ui.js", "js/vendor/post.js", "js/vendor/three.js", "js/vendor/utils.js", "js/voice.js", "js/voices.js", "js/words.js", "js/world.js", "manifest.json", "pics/acorn.webp", "pics/basket.webp", "pics/bee.webp", "pics/bird.webp", "pics/butterfly.webp", "pics/f-happy.webp", "pics/f-sad.webp", "pics/f-scared.webp", "pics/f-surprised.webp", "pics/flower.webp", "pics/h-berry.webp", "pics/h-cloud.webp", "pics/h-flower.webp", "pics/h-leaf.webp", "pics/h-momo.webp", "pics/h-play.webp", "pics/hedgehog.webp", "pics/leaves.webp", "pics/mushroom.webp", "pics/pot.webp", "pics/squirrel.webp", "style.css", "voice/all.mp3", "voice/index.json"];
// A Korean or Chinese guide is a big file: it is kept from the first time somebody uses it, and fetched again with a new version only where it was kept.
const TALK = /\/voice\/(ko|zh)(-more)?\.(json|mp3)$/;
self.addEventListener('install', e => e.waitUntil((async () => {
  const had = new Set(); for (const n of await caches.keys()) if (n.startsWith('forest-helper-') && n !== V) for (const r of await (await caches.open(n)).keys()) if (TALK.test(new URL(r.url).pathname)) had.add(new URL(r.url).pathname);
  const c = await caches.open(V); await c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))); await Promise.all([...had].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { }))); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('forest-helper-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(V), talk = TALK.test(new URL(e.request.url).pathname), again = talk && e.request.cache === 'reload', r = !again && (await c.match(e.request, { ignoreSearch: true }) ?? (talk ? null : await caches.match(e.request))); if (r) return r;
    if (!talk) return fetch(e.request); const n = await fetch(new Request(e.request.url, { cache: 'no-cache' })); if (n.ok) e.waitUntil(c.put(e.request.url, n.clone()).catch(() => { })); return n;
  })());
});
