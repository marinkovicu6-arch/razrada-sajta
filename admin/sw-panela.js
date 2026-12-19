/*
 * RAZRADA — uslužni radnik admin panela (INFRA-11, 19.12.2026).
 * Služi SAMO ekran Biblioteke (putanje `ekran/…`) iz skladišta pregledača koje je panel napunio posle ulaza admina
 * (`biblioteka-panela.js`). Na javnom sajtu tih fajlova nema; bez ulaza nema ni ekrana. Sve ostalo ide na mrežu kao
 * da radnika nema. Odjava briše skladište.
 */
"use strict";
var SKLADISTE = "razrada-panel-ekran";

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  var koren = new URL("ekran/", self.registration.scope);
  if (url.origin !== koren.origin || url.pathname.indexOf(koren.pathname) !== 0 || e.request.method !== "GET") return;
  e.respondWith(caches.open(SKLADISTE).then(function (c) {
    return c.match(url.origin + url.pathname).then(function (r) {
      return r || new Response("Ekran Biblioteke nije učitan — otvori Biblioteku iz panela.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    });
  }));
});
