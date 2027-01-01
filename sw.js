// Сохраняет приложение и озвучку на телефоне, чтобы всё работало без интернета.
// Номер версии вписывает build.mjs: так браузер не возьмёт прежний список файлов из своего кэша.
importScripts('data/files.js?v=83efdfac8e');
const CACHE = `yomimichi-${self.VERSION}`;

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Если загрузку прервали, она продолжится с того же места.
    const saved = new Set((await cache.keys()).map((r) => r.url));
    const left = self.FILES.filter((f) => !saved.has(new URL(f, self.location).href));
    // reload: GitHub Pages держит файлы в кэше 10 минут, а обновлению нужны свежие.
    // Имя звука зависит от текста и голоса, поэтому одинаковое имя значит ту же запись: берём её из прежней версии.
    const kept = async (f) => (f.startsWith('audio/') ? caches.match(new URL(f, self.location).href) : undefined);
    const next = async () => {
      for (let f; (f = left.shift());) {
        const same = await kept(f);
        if (same) await cache.put(f, same); else await cache.add(new Request(f, { cache: 'reload' }));
      }
    };
    await Promise.all(Array.from({ length: 12 }, next));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((key) => key.startsWith('yomimichi-') && key !== CACHE);
    await Promise.all(old.map((key) => caches.delete(key)));
    await self.clients.claim();
    // После обновления открытая старая страница ищет уже удалённые звуки, поэтому перезагружаем её. Место в книге сохранено.
    // Номер версии в адресе нужен, чтобы переход с «#» внутри книги был настоящей перезагрузкой.
    if (old.length) for (const page of await self.clients.matchAll({ type: 'window' })) {
      const url = new URL(page.url);
      url.search = `v=${self.VERSION}`;
      page.navigate(url.href).catch(() => {});
    }
  })());
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(answer(e.request));
});
async function answer(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request.mode === 'navigate' ? 'index.html' : request.url, { ignoreSearch: true });
  if (!hit) return fetch(request);
  // Safari запрашивает звук кусками и не принимает целый файл в ответ на Range.
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range) return hit;
  const body = await hit.arrayBuffer();
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : Infinity, body.byteLength - 1);
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': hit.headers.get('Content-Type') ?? 'audio/mp4', 'Content-Range': `bytes ${start}-${end}/${body.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' },
  });
}
