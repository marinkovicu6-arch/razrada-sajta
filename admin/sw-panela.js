/*
 * RAZRADA — uslužni radnik admin panela (INFRA-11, 19.12.2026).
 * Služi SAMO ekran Biblioteke (putanje `ekran/…`) iz skladišta pregledača koje je panel napunio posle ulaza admina
 * (`biblioteka-panela.js`). Na javnom sajtu tih fajlova nema; bez ulaza nema ni ekrana. Sve ostalo ide na mrežu kao
 * da radnika nema. Odjava briše skladište.
 * SLIKE TEK KAD SE VIDE (24.12.2026): sliku koje nema u skladištu radnik traži od otvorenog panela; panel je preuzme
 * svojom prijavom i ostavi u skladištu. Radnik nema ni prijavu ni ključ: u poruci je samo putanja slike, a nazad da ili ne.
 * MALE SLIČICE (25.12.2026): adresa sa `?m` je slika u spisku; panel tada odmah vraća bajtove sličice (WebP), a ako je nema,
 * odgovor je isti kao za punu sliku.
 */
"use strict";
var SKLADISTE = "razrada-panel-ekran";
var SLIKA = /^(?:biblioteka\/(?:dekori|okov|materijali|uredjaji)|dizajn-krila|teksture)\/[^/]+$/;
var CEKA_MS = 20000; // posle toga 404; slika koja stigne kasnije ostaje u skladištu za sledeći put

self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });

function nema() { return new Response("Ekran Biblioteke nije učitan — otvori Biblioteku iz panela.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } }); }
function izSkladista(kljuc) { return caches.open(SKLADISTE).then(function (c) { return c.match(kljuc); }); }
/** pita otvorene kartice panela (ne okvir ekrana ni druge strane sajta) → true čim je jedna ostavila sliku u skladištu */
function traziOdPanela(put, koren, mala) {
  return self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (l) {
    var paneli = l.filter(function (k) { return k.url.indexOf(self.registration.scope) === 0 && k.url.indexOf(koren.href) !== 0; });
    return new Promise(function (ok) {
      var ostalo = paneli.length;
      if (!ostalo) return ok(false);
      setTimeout(ok, CEKA_MS, false);
      paneli.forEach(function (k) {
        var veza = new MessageChannel();
        veza.port1.onmessage = function (o) { if (o.data === true || o.data instanceof ArrayBuffer) ok(o.data); else if (!--ostalo) ok(false); };
        k.postMessage(mala ? { "slika-ekrana": put, mala: true } : { "slika-ekrana": put }, [veza.port2]);
      });
    });
  });
}

self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  var koren = new URL("ekran/", self.registration.scope);
  if (url.origin !== koren.origin || url.pathname.indexOf(koren.pathname) !== 0 || e.request.method !== "GET") return;
  var kljuc = url.origin + url.pathname, put = url.pathname.slice(koren.pathname.length);
  e.respondWith(izSkladista(kljuc).then(function (r) {
    if (r || !SLIKA.test(put)) return r || nema();
    return traziOdPanela(put, koren, url.search === "?m").then(function (ok) {
      if (ok instanceof ArrayBuffer) return new Response(ok, { headers: { "content-type": "image/webp", "cache-control": "max-age=3600" } });
      return ok ? izSkladista(kljuc) : null;
    }).then(function (s) { return s || nema(); });
  }).catch(nema));
});
