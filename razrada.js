/*
 * RAZRADA — zajednički deo sajta (INFRA-4A, 06.12.2026).
 * =======================================================
 * Bez biblioteka: Supabase Auth i REST se zovu `fetch`-om, kao u programu (`desktop/licenca/provajderi.js`).
 * Sesija (pristupni i osvežavajući token) stoji u localStorage ovog pregledača; servisni ključ sajt ne zna.
 * Podaci sa servera se crtaju samo kroz `textContent` (`el()`), nikad kao HTML.
 * Treba: `podesavanje.js` i `tekstovi.js` pre ovog fajla.
 */
(function () {
  "use strict";
  var P = window.RAZRADA_PODESAVANJE;
  var TX = window.RAZRADA_TEKSTOVI;
  var KLJUC_SESIJE = "razrada-sesija";
  var KLJUC_JEZIKA = "razrada-jezik";
  var KLJUC_TEME = "razrada-tema";

  function citaj(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function pisi(k, v) { try { if (v === null) window.localStorage.removeItem(k); else window.localStorage.setItem(k, v); } catch (e) { /* privatni režim */ } }

  /* ——— jezik ——— */
  function jezikIzPregledaca() {
    var j = String((navigator.languages && navigator.languages[0]) || navigator.language || "").toLowerCase();
    return /^(sr|hr|bs|sh|me|cnr)\b/.test(j) ? "sr" : "en";
  }
  function jezik() {
    var izAdrese = new URLSearchParams(location.search).get("jezik");
    if (izAdrese === "sr" || izAdrese === "en") { pisi(KLJUC_JEZIKA, izAdrese); return izAdrese; }
    var s = citaj(KLJUC_JEZIKA);
    return s === "sr" || s === "en" ? s : jezikIzPregledaca();
  }
  function t(kljuc, zamene) {
    var izvor = TX[jezik()] || TX.sr;
    var s = Object.prototype.hasOwnProperty.call(izvor, kljuc) ? izvor[kljuc] : (Object.prototype.hasOwnProperty.call(TX.sr, kljuc) ? TX.sr[kljuc] : kljuc);
    if (zamene) Object.keys(zamene).forEach(function (k) { s = s.split("{" + k + "}").join(String(zamene[k])); });
    return s;
  }
  function primeniTekstove(koren) {
    var k = koren || document;
    k.querySelectorAll("[data-t]").forEach(function (e) { e.textContent = t(e.getAttribute("data-t")); });
    k.querySelectorAll("[data-t-ph]").forEach(function (e) { e.setAttribute("placeholder", t(e.getAttribute("data-t-ph"))); });
    k.querySelectorAll("[data-t-title]").forEach(function (e) { e.setAttribute("title", t(e.getAttribute("data-t-title"))); });
    document.documentElement.lang = jezik();
  }

  /* ——— tema (iste boje kao program: app/globals.css) ——— */
  function tema() {
    var s = citaj(KLJUC_TEME);
    if (s === "svetla" || s === "tamna") return s;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "tamna" : "svetla";
  }
  function primeniTemu() { document.documentElement.setAttribute("data-tema", tema()); }
  primeniTemu();

  /* ——— crtanje bez HTML-a ——— */
  function el(tag, svojstva) {
    var e = document.createElement(tag);
    var s = svojstva || {};
    Object.keys(s).forEach(function (k) {
      var v = s[k];
      if (v === undefined || v === null || v === false) return;
      if (k === "tekst") e.textContent = String(v);
      else if (k === "klasa") e.className = v;
      else if (k.slice(0, 2) === "na" && typeof v === "function") e.addEventListener(k.slice(2), v);
      else if (k === "stil") e.setAttribute("style", v);
      else e.setAttribute(k, v === true ? "" : String(v));
    });
    for (var i = 2; i < arguments.length; i++) {
      var d = arguments[i];
      if (d === null || d === undefined || d === false) continue;
      [].concat(d).forEach(function (x) { if (x !== null && x !== undefined && x !== false) e.appendChild(typeof x === "object" ? x : document.createTextNode(String(x))); });
    }
    return e;
  }
  function isprazni(e) { while (e.firstChild) e.removeChild(e.firstChild); return e; }
  function datum(x) {
    return typeof x === "string" && /^\d{4}-\d{2}-\d{2}/.test(x) ? x.slice(8, 10) + "." + x.slice(5, 7) + "." + x.slice(0, 4) + "." : "—";
  }
  function adresa(strana) { return new URL(strana, P.sajt).toString(); }

  /* ——— server ——— */
  function GreskaVeze() { this.bezVeze = true; }
  function zahtev(put, o) {
    o = o || {};
    var zaglavlja = { apikey: P.javniKljuc };
    if (o.telo !== undefined) zaglavlja["content-type"] = "application/json";
    if (o.sesija) zaglavlja.authorization = "Bearer " + o.sesija;
    return fetch(P.supabase + put, { method: o.metod || "POST", headers: zaglavlja, body: o.telo === undefined ? undefined : JSON.stringify(o.telo) })
      .then(function (r) {
        return r.text().then(function (s) {
          var j = null;
          try { j = s ? JSON.parse(s) : null; } catch (e) { j = null; }
          return { status: r.status, ok: r.ok, j: j };
        });
      }, function () { throw new GreskaVeze(); });
  }
  /** poruka za odgovor Auth-a / baze (kod greške → tabela tekstova) */
  function porukaGreske(r) {
    if (r && r.bezVeze) return t("opste.bez-veze");
    var j = (r && r.j) || {};
    var kod = String(j.error_code || j.code || j.razlog || "");
    if (TX.sr["greska." + kod]) return t("greska." + kod);
    if (TX.sr["kupovina.razlog." + kod]) return t("kupovina.razlog." + kod);
    if (r && r.status === 429) return t("greska.over_request_rate_limit");
    return t("opste.greska");
  }

  /* ——— sesija ——— */
  function sacuvajSesiju(j) {
    if (!j || !j.access_token) { pisi(KLJUC_SESIJE, null); return null; }
    var s = { pristup: j.access_token, osvezi: j.refresh_token, istice: Date.now() + (Number(j.expires_in) || 3600) * 1000, mejl: (j.user && j.user.email) || null };
    pisi(KLJUC_SESIJE, JSON.stringify(s));
    return s;
  }
  function procitanaSesija() { try { return JSON.parse(citaj(KLJUC_SESIJE) || "null"); } catch (e) { return null; } }
  /** važeći pristupni token (osveži ako ističe za manje od minuta); null = nije prijavljen */
  function sesija() {
    var s = procitanaSesija();
    if (!s || !s.pristup) return Promise.resolve(null);
    if (s.istice - Date.now() > 60000) return Promise.resolve(s.pristup);
    if (!s.osvezi) { sacuvajSesiju(null); return Promise.resolve(null); }
    return zahtev("/auth/v1/token?grant_type=refresh_token", { telo: { refresh_token: s.osvezi } }).then(function (r) {
      if (r.ok && r.j && r.j.access_token) return sacuvajSesiju(r.j).pristup;
      if (r.status >= 400 && r.status < 500) sacuvajSesiju(null);
      return null;
    });
  }
  function mejlSesije() { var s = procitanaSesija(); return s && s.mejl; }

  /* ——— Auth ——— */
  function registracija(firma, mejl, lozinka) {
    return zahtev("/auth/v1/signup?redirect_to=" + encodeURIComponent(adresa("potvrda.html")), {
      telo: { email: String(mejl).trim(), password: lozinka, data: { firma: String(firma).trim(), jezik: jezik() } },
    });
  }
  function prijava(mejl, lozinka) {
    return zahtev("/auth/v1/token?grant_type=password", { telo: { email: String(mejl).trim(), password: lozinka } }).then(function (r) {
      if (r.ok) sacuvajSesiju(r.j);
      return r;
    });
  }
  function odjava() {
    return sesija().then(function (s) {
      sacuvajSesiju(null);
      return s ? zahtev("/auth/v1/logout", { sesija: s }).catch(function () { return null; }) : null;
    });
  }
  function zaboravljena(mejl) {
    return zahtev("/auth/v1/recover?redirect_to=" + encodeURIComponent(adresa("nova-lozinka.html")), { telo: { email: String(mejl).trim() } });
  }
  /** tokeni iz linka u mejlu (#access_token=…&type=signup|recovery ili #error_code=…); briše ih iz adrese */
  function izFragmenta() {
    var h = String(location.hash || "").replace(/^#/, "");
    if (!h) return null;
    var p = new URLSearchParams(h);
    var r = { pristup: p.get("access_token"), osvezi: p.get("refresh_token"), istice: p.get("expires_in"), vrsta: p.get("type"), greska: p.get("error_code") || p.get("error") };
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* — */ }
    return r;
  }
  function novaLozinka(pristup, lozinka) {
    return zahtev("/auth/v1/user", { metod: "PUT", sesija: pristup, telo: { password: lozinka } });
  }

  /* ——— podaci u ime prijavljenog ——— */
  function saSesijom(f) {
    return sesija().then(function (s) {
      if (!s) { var g = new Error("sesija"); g.sesija = true; throw g; }
      return f(s);
    });
  }
  function rest(put) { return saSesijom(function (s) { return zahtev("/rest/v1/" + put, { metod: "GET", sesija: s }); }); }
  function rpc(ime, args) { return saSesijom(function (s) { return zahtev("/rest/v1/rpc/" + ime, { telo: args || {}, sesija: s }); }); }
  /** INFRA-4D: otprema fajla u Storage u ime prijavljenog (admin panel → bucket `biblioteka`; pravo proverava server) */
  function otpremi(bucket, putanja, telo, tip) {
    return saSesijom(function (s) {
      return fetch(P.supabase + "/storage/v1/object/" + bucket + "/" + putanja, {
        method: "POST", headers: { apikey: P.javniKljuc, authorization: "Bearer " + s, "content-type": tip, "x-upsert": "false" }, body: telo,
      }).then(function (r) {
        return r.text().then(function (x) { var j = null; try { j = x ? JSON.parse(x) : null; } catch (e) { j = null; } return { status: r.status, ok: r.ok, j: j }; });
      }, function () { throw new GreskaVeze(); });
    });
  }
  function edge(ime, telo, saPrijavom) {
    if (!saPrijavom) return zahtev("/functions/v1/" + ime, { telo: telo || {} });
    return saSesijom(function (s) { return zahtev("/functions/v1/" + ime, { telo: telo || {}, sesija: s }); });
  }

  /* ——— zaglavlje i podnožje ——— */
  var ZNAK = "M18.73 40.4V16.4H28.61Q31.71 16.4 33.96 17.33Q36.21 18.26 37.42 20.07Q38.62 21.88 38.62 24.56V25.08Q38.62 27.75 37.42 29.51Q36.24 31.18 34.22 32.09L40.06 40.4H33.08L28.25 33.1H24.8V40.4ZM24.8 21.49V28.44H28.97Q30.05 28.44 30.83 28.01Q31.61 27.59 32.05 26.81Q32.49 26.02 32.49 24.98Q32.49 23.9 32.05 23.12Q31.61 22.34 30.83 21.91Q30.05 21.49 28.97 21.49Z"; // isto kao app/studio/ZnakRazrada.tsx (test proverava)
  function znak(velicina) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", "0 0 56 56"); s.setAttribute("width", velicina); s.setAttribute("height", velicina); s.setAttribute("aria-hidden", "true");
    var r = document.createElementNS(ns, "rect");
    [["x", "1.5"], ["y", "1.5"], ["width", "53"], ["height", "53"], ["rx", "12.5"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "3"]].forEach(function (a) { r.setAttribute(a[0], a[1]); });
    var p = document.createElementNS(ns, "path");
    p.setAttribute("d", ZNAK); p.setAttribute("fill", "currentColor"); p.setAttribute("fill-rule", "evenodd");
    s.appendChild(r); s.appendChild(p);
    return s;
  }
  function zaglavlje() {
    var z = document.getElementById("zaglavlje");
    if (!z) return;
    isprazni(z);
    var prijavljen = !!procitanaSesija();
    var put = location.pathname.split("/").pop() || "index.html";
    var veza = function (href, kljuc) {
      return el("a", { href: href, klasa: put === href.split("/").pop() ? "aktivno" : null, tekst: t(kljuc) });
    };
    var nav = el("nav", { "aria-label": "RAZRADA" },
      veza(korenSajta() + "preuzimanje.html", "nav.preuzimanje"),
      prijavljen ? veza(korenSajta() + "nalog.html", "nav.nalog") : veza(korenSajta() + "prijava.html", "nav.prijava"),
      prijavljen ? el("button", { type: "button", klasa: "veza", tekst: t("nav.odjava"), naclick: function () { odjava().then(function () { location.href = korenSajta() + "index.html"; }); } }) : veza(korenSajta() + "registracija.html", "nav.registracija"),
      el("button", { type: "button", klasa: "veza", tekst: t("nav.jezik"), naclick: function () { pisi(KLJUC_JEZIKA, jezik() === "sr" ? "en" : "sr"); location.reload(); } }),
      el("button", { type: "button", klasa: "veza tema", "aria-label": t("nav.tema"), title: t("nav.tema"), tekst: tema() === "tamna" ? "☀" : "☾", naclick: function () { pisi(KLJUC_TEME, tema() === "tamna" ? "svetla" : "tamna"); primeniTemu(); zaglavlje(); } }));
    z.appendChild(el("a", { href: korenSajta() + "index.html", klasa: "logo" }, znak(30), el("span", { tekst: "RAZRADA" })));
    z.appendChild(nav);
  }
  /** strane u podfolderu (admin/) dodaju „../" */
  function korenSajta() { return document.documentElement.getAttribute("data-koren") || ""; }
  function podnozje() {
    var p = document.getElementById("podnozje");
    if (!p) return;
    isprazni(p).appendChild(el("span", { tekst: "RAZRADA · " + t("moto") }));
  }
  function pokreni() { primeniTekstove(); zaglavlje(); podnozje(); }

  window.RAZRADA = {
    P: P, t: t, jezik: jezik, primeniTekstove: primeniTekstove, tema: tema, el: el, isprazni: isprazni, datum: datum,
    adresa: adresa, zahtev: zahtev, porukaGreske: porukaGreske, sesija: sesija, mejlSesije: mejlSesije,
    sacuvajSesiju: sacuvajSesiju, registracija: registracija, prijava: prijava, odjava: odjava, zaboravljena: zaboravljena,
    izFragmenta: izFragmenta, novaLozinka: novaLozinka, rest: rest, rpc: rpc, edge: edge, otpremi: otpremi, znak: znak, pokreni: pokreni,
    korenSajta: korenSajta,
  };
})();
