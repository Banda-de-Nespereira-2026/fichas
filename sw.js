// Guarda a aplicação no telemóvel para funcionar sem Internet.
// Ao mudar algum ficheiro da aplicação, aumente a VERSAO para os telemóveis receberem a versão nova.
const VERSAO = "fichas-socios-v10";
const FICHEIROS = ["./", "index.html", "jsQR.js", "manifest.webmanifest", "icone-192.png", "icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(FICHEIROS.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // A página: primeiro a da Internet (versão mais recente), se responder em 4 segundos; senão a guardada.
  if (e.request.mode === "navigate") {
    e.respondWith(caches.open(VERSAO).then(async cache => {
      const guardada = await cache.match(e.request, { ignoreSearch: true }) || await cache.match("index.html");
      const daRede = fetch(e.request, { cache: "no-store" }).then(r => {
        if (r && r.ok) cache.put(e.request, r.clone());
        return r;
      });
      const limite = new Promise(ok => setTimeout(() => ok(null), 4000));
      try {
        const r = await Promise.race([daRede, limite]);
        if (r && r.ok) return r;
      } catch { }
      return guardada || daRede;
    }));
    return;
  }
  // O resto: o que está guardado (funciona sem rede); em segundo plano, se houver rede, atualiza a cópia.
  e.respondWith(caches.open(VERSAO).then(async cache => {
    const guardado = await cache.match(e.request, { ignoreSearch: true });
    const daRede = fetch(e.request).then(r => {
      if (r && r.ok) cache.put(e.request, r.clone());
      return r;
    }).catch(() => guardado);
    return guardado || daRede;
  }));
});
