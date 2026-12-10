// Service worker do app da loja (PWA). Regras simples e seguras:
// - a página: busca sempre da internet (preço e horário frescos); sem internet abre a última salva;
// - fotos, ícones e recortes da vitrine: usa o salvo e atualiza por trás;
// - Supabase e qualquer outro site: nunca passa por aqui;
// - push / notificationclick: já prontos pras notificações (falta só o servidor que envia).
const V = 'dilshow-v1';
const BASE = ['/', '/vitrine.css', '/vitrine.js', '/app/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(BASE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    if (u.pathname !== '/' && u.pathname !== '/index.html') return;
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(V).then(x => x.put('/', c)); return res; })
      .catch(() => caches.match('/')));
    return;
  }
  if (/\.(webp|png|jpg|css|js)$/.test(u.pathname) && u.pathname !== '/sw.js' && !r.headers.has('range')) {
    e.respondWith(caches.open(V).then(c => c.match(r).then(hit => {
      const net = fetch(r).then(res => { if (res.ok && res.status === 200) c.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
});

// Notificações (futuro): o servidor manda {titulo, texto, link} e o celular mostra.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch { d = { texto: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Dilshowdechocolates', {
    body: d.texto || 'Tem novidade na loja!', icon: '/app/icon-192.png', badge: '/app/icon-192.png',
    data: { link: d.link || '/' }, tag: d.tag || 'loja'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || '/';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if ('focus' in w) { w.navigate(link).catch(() => {}); return w.focus(); }
    return clients.openWindow(link);
  }));
});
