/* Drip Dash: pantalla "sin conexión".
   Solo hace una cosa: si el juego no se puede abrir por falta de internet, enseña sin-conexion.html.
   NO guarda el juego ni toca ningún otro archivo, para que las actualizaciones lleguen igual que siempre.
   Al cambiar sin-conexion.html hay que subir el número de CAJA. */
const CAJA = "dd-sin-conexion-2", LUGAR = CAJA + "|" + self.registration.scope, PAG = "sin-conexion.html";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(LUGAR).then(c => c.add(new Request(PAG, { cache: "reload" }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  // borra solo las cajas viejas de este mismo juego (la versión de prueba tiene la suya)
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith("dd-sin-conexion-") && n.endsWith("|" + self.registration.scope) && n !== LUGAR).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(async err => {
    const c = await caches.open(LUGAR), r = await c.match(PAG);
    if (r) return r;
    throw err;
  }));
});
