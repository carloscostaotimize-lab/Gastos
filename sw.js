// Service worker do Controle de Gastos
// Estratégia: tenta a internet primeiro (para pegar sempre a versão mais nova)
// e, se estiver sem conexão, usa a cópia guardada no aparelho.

const CACHE = "gastos-v1";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./style.css",
    "./script.js",
    "./extras.js",
    "./manifest.json",
    "./icon-192.png",
    "./icon-512.png"
];

self.addEventListener("install", (e) => {
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)));
    self.skipWaiting();
});

self.addEventListener("activate", (e) => {
    e.waitUntil(
        caches.keys().then((chaves) =>
            Promise.all(
                chaves.filter((k) => k !== CACHE).map((k) => caches.delete(k))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (e) => {
    if (e.request.method !== "GET") return;

    e.respondWith(
        fetch(e.request)
            .then((resposta) => {
                if (resposta && resposta.ok) {
                    const copia = resposta.clone();
                    caches.open(CACHE).then((c) => c.put(e.request, copia));
                }
                return resposta;
            })
            .catch(() =>
                caches.match(e.request).then((r) => r || caches.match("./index.html"))
            )
    );
});
