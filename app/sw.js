/* Service worker do app Mais Team.
   - Casca do app (HTML/CSS/JS/ícones) fica em cache: abre rápido e funciona offline.
   - A API nunca é cacheada aqui: o app guarda a última resposta por conta própria.
   Os caminhos são relativos a este arquivo, então funciona tanto em /app/ quanto em /maisteam/app/. */
const VERSION = 'mais-app-v1';
const at = (p) => new URL(p, self.location).href;
const HOME = at('./');
const SHELL = [
    './', 'app.css', 'app.js', 'manifest.webmanifest',
    'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', '../img/logo.png', '../vendor/qrcode.js',
].map(at);

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin || url.pathname.includes('/api/')) return;

    // Navegação: rede primeiro (pega a versão nova), cache se estiver offline
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(VERSION).then((c) => c.put(HOME, copy));
                    return res;
                })
                .catch(() => caches.match(HOME)),
        );
        return;
    }

    // Arquivos estáticos: responde do cache e atualiza em segundo plano
    event.respondWith(
        caches.match(req).then((cached) => {
            const network = fetch(req)
                .then((res) => {
                    if (res.ok) {
                        const copy = res.clone();
                        caches.open(VERSION).then((c) => c.put(req, copy));
                    }
                    return res;
                })
                .catch(() => cached);
            return cached || network;
        }),
    );
});
