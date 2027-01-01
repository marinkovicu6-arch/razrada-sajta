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

  /* ——— trezor ——— */
  /**
   * POSLE ODJAVE ZBOG NEAKTIVNOSTI (31.12.2026). Panel posle 30 minuta odjavi admina i obriše sve preuzeto, pa je na telefonu skoro svako
   * otvaranje bilo prvo (3 MB i 32 s na sporoj vezi). Sada pored te kopije, koja se i dalje briše, ostaje ista ZAKLJUČANA (AES-GCM). Ključ je
   * samo na serveru, u privatnoj kofi (`panel/kljuc-kesa.json`), i stiže tek posle prijave sa kodom; u pregledaču stoji samo u memoriji. Bez
   * prijave je to gomila nečitljivih bajtova. „Odjavi se" briše i trezor. Ključa na serveru nema → sve radi kao do sada.
   */
  var TREZOR = "razrada-panel-trezor", kljucKesa = null;
  function adresaKesa(ime) { return new URL("ekran/_" + ime, location.href).href; }
  function kljucTrezora() {
    if (!kljucKesa) {
      kljucKesa = Promise.resolve().then(function () { return A.kljucKesa ? A.kljucKesa() : null; }).then(function (b64) {
        if (!b64) return null;
        var s = atob(b64), u = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
        return u.length === 32 ? crypto.subtle.importKey("raw", u, "AES-GCM", false, ["encrypt", "decrypt"]) : null;
      });
      kljucKesa.catch(function () { kljucKesa = null; });
    }
    return kljucKesa;
  }
  function imaTrezor() { return !!(window.caches && window.crypto && crypto.subtle); }
  var bajti = function (t) { return new TextEncoder().encode(t); };
  A.trezor = {
    /** tekst, ili null (nema ga, nema ključa, nije ispravan) */
    uzmi: function (ime) {
      if (!imaTrezor()) return Promise.resolve(null);
      return caches.open(TREZOR).then(function (c) {
        return c.match(adresaKesa(ime)).then(function (r) {
          if (!r) return null;
          return Promise.all([r.arrayBuffer(), kljucTrezora()]).then(function (x) {
            if (!x[1]) return null;
            return crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(x[0], 0, 12), additionalData: bajti(ime) }, x[1], new Uint8Array(x[0], 12))
              .then(function (b) { return new TextDecoder().decode(b); }, function () { return c.delete(adresaKesa(ime)).then(function () { return null; }); });
          });
        });
      }).catch(function () { return null; });
    },
    stavi: function (ime, tekst) {
      if (!imaTrezor()) return Promise.resolve();
      return kljucTrezora().then(function (k) {
        if (!k) return;
        var iv = crypto.getRandomValues(new Uint8Array(12));
        return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: bajti(ime) }, k, bajti(tekst)).then(function (b) {
          return A.R.sesija().then(function (s) { return s ? caches.open(TREZOR).then(function (c) { return c.put(adresaKesa(ime), new Response(new Blob([iv, b]))); }) : null; });
        });
      }).catch(function () { /* puno skladište: sledeći put sa servera */ });
    },
    /** sklanja ono što više ne važi (stari ekran, stari paketi sličica) */
    ocisti: function (vazi) {
      if (!window.caches) return Promise.resolve();
      return Promise.all([TREZOR, SKLADISTE].map(function (ime) {
        return caches.has(ime).then(function (ima) { return !ima ? null : caches.open(ime).then(function (c) {
          return c.keys().then(function (l) { return Promise.all(l.map(function (k) { var m = /\/ekran\/_([^/?]+)$/.exec(k.url); return m && !vazi(m[1]) ? c.delete(k) : null; })); });
        }); });
      })).catch(function () { /* — */ });
    },
  };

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
      .then(function (r) { return r ? r.json() : A.trezor.uzmi("spisak").then(function (t) { return t ? JSON.parse(t) : null; }); })
      .then(function (j) { if (j && typeof j === "object") ima = j; }).catch(function () { /* nema ga: vuče se sve */ }));
  }
  function uPregledac() {
    if (!window.caches) return;
    clearTimeout(pisanje);
    pisanje = setTimeout(function () {
      A.R.sesija().then(function (s) {
        if (!s) return; // odjava je obrisala skladište: ne pravi se ponovo
        var t = JSON.stringify(ima);
        return caches.open(SKLADISTE).then(function (c) { return c.put(kljuc(), new Response(t, { headers: { "content-type": "application/json" } })); }).then(function () { return A.trezor.stavi("spisak", t); });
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
        var izlaz = redovi.filter(function (r) { return novo[r.id]; }).map(function (r) {
          var x = {}; Object.keys(r).forEach(function (p) { if (p !== "oznaka") x[p] = r[p]; });
          x.podaci = novo[r.id].p;
          return x;
        });
        // isti otisak = na serveru se od prošlog otvaranja ništa nije promenilo (`gotovo` u `biblioteka-panela.js`)
        if (izlaz.length === redovi.length && A.otisakTeksta) Object.defineProperty(izlaz, "otisak", { value: A.otisakTeksta(JSON.stringify(redovi)) });
        return izlaz;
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
