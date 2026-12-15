// Guarda a aplicação no telemóvel para funcionar sem Internet.
// Ao mudar algum ficheiro da aplicação, aumente a VERSAO para os telemóveis receberem a versão nova.
const VERSAO = "fichas-socios-v21";
// Ficheiro partilhado para a aplicação (por exemplo, o anexo de um e-mail no Gmail → Partilhar → Gestão de Sócios da Banda).
// Fica guardado aqui só até a página o abrir.
const PARTILHA = "fichas-socios-partilha";
const FICHEIROS = ["./", "index.html", "jsQR.js", "manifest.webmanifest", "icone-192.png", "icone-512.png", "sem-foto.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(FICHEIROS.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(nomes => Promise.all(nomes.filter(n => n !== VERSAO && n !== PARTILHA).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  // Partilha do Android (manifest.webmanifest → share_target): guarda o ficheiro e abre a aplicação para o importar.
  if (e.request.method === "POST" && url.origin === location.origin && url.pathname.endsWith("/partilha")) {
    e.respondWith((async () => {
      let destino = "./index.html?partilha=1";
      try {
        const dados = await e.request.formData();
        const ficheiro = dados.getAll("ficheiro").find(f => f && typeof f !== "string");
        const cache = await caches.open(PARTILHA);
        if (ficheiro && ficheiro.size <= 5 * 1024 * 1024) {
          await cache.put("ficheiro", new Response(ficheiro, { headers: { "X-Nome": encodeURIComponent(ficheiro.name || "") } }));
        } else destino = "./index.html?partilha=" + (ficheiro ? "grande" : "vazia");
      } catch { destino = "./index.html?partilha=erro"; }
      return Response.redirect(destino, 303);
    })());
    return;
  }
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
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
