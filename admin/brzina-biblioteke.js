/*
 * RAZRADA — ADMIN PANEL: BRZO OTVARANJE BIBLIOTEKE (25.12.2026).
 * Uroš: „ubrzaj otvaranje biblioteke… mnogo mi se kilavo otvaraju stavke dok ih sve učita".
 *
 *   SPISAK: `A.sveStavke()` umesto `admin_bib_sve`. Kad server ima `admin_bib_spisak`, vuče se mali spisak i samo sadržaj
 *      stavki koje pregledač nema (oznaka verzije sa servera). Bez te funkcije radi po starom. Dva traženja u isto vreme
 *      ne idu zajedno: drugo čeka prvo, jer je pet takvih danas palo na vremenskom ograničenju baze.
 */
"use strict";
(function () {
  var A = window.ADMIN;
  if (!A) return;

  /* ——— spisak stavki ——— */
  var PO = 400, NAJVISE_ZAJEDNO = 3;
  var ima = {}, bezNovog = false, uToku = null, sledeci = null; // ima: id → { z: oznaka verzije, p: podaci }
  function nemaFunkcije(g) { return /PGRST202|could not find the function|schema cache/i.test(String((g && (g.kod || "")) + " " + (g && g.message))); }
  /* sadržaj ostaje u istom skladištu pregledača kao ekran (odjava ga briše), pa sledeće otvaranje vuče samo izmene */
  var SKLADISTE = "razrada-panel-ekran", procitano = null, pisanje = 0;
  function kljuc() { return new URL("ekran/_spisak", location.href).href; }
  function izPregledaca() {
    if (procitano) return procitano;
    return (procitano = !window.caches ? Promise.resolve() : Promise.resolve().then(function () { return caches.open(SKLADISTE); }).then(function (c) { return c.match(kljuc()); })
      .then(function (r) { return r ? r.json() : null; })
      .then(function (j) { if (j && typeof j === "object") ima = j; }).catch(function () { /* nema ga: vuče se sve */ }));
  }
  function uPregledac() {
    if (!window.caches) return;
    clearTimeout(pisanje);
    pisanje = setTimeout(function () {
      A.R.sesija().then(function (s) {
        if (!s) return; // odjava je obrisala skladište: ne pravi se ponovo
        return caches.open(SKLADISTE).then(function (c) { return c.put(kljuc(), new Response(JSON.stringify(ima), { headers: { "content-type": "application/json" } })); });
      }).catch(function () { /* puno skladište: sledeći put se vuče sve */ });
    }, 3000);
  }
  function povuci() {
    if (bezNovog) return A.rpc("admin_bib_sve");
    return Promise.all([A.rpc("admin_bib_spisak"), izPregledaca()]).then(function (x) {
      var redovi = x[0] || [];
      var novo = {}, fali = [];
      redovi.forEach(function (r) { var s = ima[r.id]; if (s && s.z === r.oznaka) novo[r.id] = s; else fali.push(r); });
      var delovi = [];
      for (var i = 0; i < fali.length; i += PO) delovi.push(fali.slice(i, i + PO));
      function radnik() {
        var d = delovi.shift();
        if (!d) return Promise.resolve();
        return A.rpc("admin_bib_sadrzaj", { p_ids: d.map(function (r) { return r.id; }) }).then(function (o) {
          d.forEach(function (r) { var p = o && o[r.id]; if (p) novo[r.id] = { z: r.oznaka, p: p }; }); // izmena između dva poziva: oznaka je starija, pa se sledeći put uzme ponovo
          return radnik();
        });
      }
      var rade = [];
      for (var k = 0; k < NAJVISE_ZAJEDNO; k++) rade.push(radnik());
      return Promise.all(rade).then(function () {
        var isto = !fali.length && Object.keys(ima).length === redovi.length;
        ima = novo;
        if (!isto) uPregledac();
        return redovi.filter(function (r) { return novo[r.id]; }).map(function (r) {
          var x = {}; Object.keys(r).forEach(function (p) { if (p !== "oznaka") x[p] = r[p]; });
          x.podaci = novo[r.id].p;
          return x;
        });
      });
    }, function (g) {
      if (!nemaFunkcije(g)) throw g;
      bezNovog = true;
      return A.rpc("admin_bib_sve");
    });
  }
  /** jedno traženje u isto vreme; ko dođe usred njega dobija sledeće (izmena posle početka prvog mora da se vidi) */
  function sveStavke() {
    if (!uToku) {
      var ovo = uToku = povuci();
      var kraj = function () { if (uToku === ovo) uToku = null; };
      ovo.then(kraj, kraj);
      return ovo;
    }
    if (!sledeci) sledeci = uToku.then(null, function () { /* prvi je javio svoju grešku */ }).then(function () { sledeci = null; return sveStavke(); });
    return sledeci;
  }

  A.sveStavke = sveStavke;
})();
