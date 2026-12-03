/*
 * Service worker do PWA Myelin.fy: o app abre sem internet depois da primeira visita.
 * - Página (navegação): rede primeiro; sem rede, a última versão guardada.
 * - Código e arquivos com hash no nome (_expo/static, assets): cache primeiro, porque nunca mudam.
 * As respostas da pessoa ficam no aparelho (AsyncStorage), não aqui.
 *
 * O build (scripts/build-pages.mjs) troca a versão do cache pela do app e preenche BUILD com o código e as
 * fontes: assim tudo fica guardado já na primeira visita, e cada versão nova apaga o cache da anterior.
 */
const CACHE = 'myelinfy-247a3ca3d284';
const SHELL = ['/', '/manifest.webmanifest', '/icons/pwa-192.png', '/icons/pwa-512.png'];
const BUILD = ["/_expo/static/js/web/entry-be1f140b3f05a468d4096732a1e47985.js","/assets/assets/fonts/Inter_400Regular.023610b9a691801643c471dcb24a96eb.woff2","/assets/assets/fonts/Inter_600SemiBold.a3155f5fc5e1b350eb006cbb26e46196.woff2","/assets/assets/fonts/Inter_700Bold.a3350054d7f878e10b892ae9269e687b.woff2","/assets/assets/fonts/Nunito_700Bold.3def5a661177279360fce7f9a88d5ff5.woff2","/assets/assets/fonts/Nunito_800ExtraBold.2e17003b70d20c0b6c03470e9e92e8cf.woff2"];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // Um a um: se um arquivo falhar, os outros ficam guardados mesmo assim.
      .then((c) => Promise.all(SHELL.concat(BUILD).map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/')),
    );
    return;
  }

  // A checagem de versão nova sempre vai à rede (nunca ao cache).
  if (url.searchParams.has('versao')) return;

  const immutable = url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/');
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && (immutable || url.pathname.startsWith('/icons/'))) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
