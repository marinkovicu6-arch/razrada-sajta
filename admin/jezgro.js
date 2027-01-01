/*
 * RAZRADA — ADMIN PANEL, JEZGRO (INFRA-11, 19.12.2026).
 * =====================================================
 * Izgled je Uroševog dizajna (`ADMIN-PANEL-DIZAJN`), kod je naš: JavaScript dizajna se NE prepisuje.
 * Ovde je samo ono što koriste svi odeljci: ulaz (prijava → kod iz aplikacije → panel), odjava posle 30 minuta
 * bez aktivnosti, poziv servera, prozor, prozor za opasnu radnju (razlog obavezan), poruka na dnu, stanja ekrana
 * (učitavanje / prazno / nema veze), tabela, značka, grafikoni i meni.
 *
 * BEZBEDNOST
 *  - Na ovoj strani NEMA tajni: samo javni ključ projekta (`podesavanje.js`). Svaku proveru radi server:
 *    svaka `admin_*` funkcija sama traži admina, a od infra11_m2 i ulaz sa kodom (aal2).
 *  - Sve što menja podatke ide kroz `admin_radnja` (server upisuje dnevnik: ko, šta, nad kim, razlog, kad);
 *    direktan poziv funkcije koja menja podatke server odbija.
 *  - Podaci sa servera se crtaju samo kao tekst (`textContent`), nikad kao HTML.
 *  - Odjava je „lokalna" (samo ovaj pregledač): program i druge prijave istog naloga ostaju prijavljeni.
 */
(function () {
  "use strict";
  var R = window.RAZRADA, P = R.P, el = R.el, isprazni = R.isprazni;
  var A = (window.ADMIN = { R: R, el: el, isprazni: isprazni, odeljci: {} });

  var NEAKTIVNOST_MS = 30 * 60 * 1000;
  var KLJUC_AKTIVNOSTI = "razrada-admin-aktivnost";
  var KLJUC_TEME = "razrada-tema";
  var $ = function (id) { return document.getElementById(id); };
  /** stalni tekstovi jezgra dodati za telefon (20.12.2026); panel je samo na srpskom */
  var TEKST = {
    vise: "Više",
    sviOdeljci: "Svi odeljci",
    tema: "Tema",
    svetla: "Svetla",
    tamna: "Tamna",
    odjava: "Odjavi se",
    glavniOdeljci: "Glavni odeljci",
    kratko: { firme: "Firme", zahtevi: "Zahtevi" },
  };
  A.TEKST = TEKST;
  /** uzak ekran (telefon, mali tablet): ista granica kao u panel.css / telefon.css */
  A.telefon = function () { return !!(window.matchMedia && window.matchMedia("(max-width: 820px)").matches); };

  /* ——— ikonice (putanje iz dizajna; stalni tekst, ne podaci sa servera) ——— */
  var IK = {
    pregled: '<rect x="3" y="3" width="6" height="7" rx="1.5"/><rect x="11" y="3" width="6" height="4" rx="1.5"/><rect x="3" y="12" width="6" height="5" rx="1.5"/><rect x="11" y="9" width="6" height="8" rx="1.5"/>',
    firme: '<path d="M3.5 17V5.5L10 3v14M10 8h6.5v9M2 17h16M6 8h1.5M6 11h1.5M6 14h1.5M13 11h1M13 14h1"/>',
    biblioteka: '<path d="M4 3.5h3v13H4ZM8.5 3.5h3v13h-3ZM13 5l2.8-.7 2.7 11.7-2.8.7Z"/>',
    zahtevi: '<path d="M3 5.5h14v9H3ZM3 6l7 5 7-5"/>',
    planovi: '<path d="M3 9.5 10.5 2H17v6.5L9.5 16ZM13.5 6.5v.1"/>',
    ai: '<path d="M10 2.5Q11.5 8.5 17.5 10Q11.5 11.5 10 17.5Q8.5 11.5 2.5 10Q8.5 8.5 10 2.5Z"/>',
    greske: '<path d="M10 3 2.5 16h15ZM10 8.5v3.5M10 14.2v.1"/>',
    verzije: '<path d="M10 3v9M6.5 8.5 10 12l3.5-3.5M3.5 14v2.5h13V14"/>',
    zastita: '<path d="M10 2.5 16 5v4.5c0 3.7-2.5 6.6-6 8-3.5-1.4-6-4.3-6-8V5Z"/>',
    admini: '<circle cx="10" cy="7" r="3"/><path d="M4 17c.5-3.3 2.8-5 6-5s5.5 1.7 6 5"/>',
    placanja: '<rect x="2.5" y="4.5" width="15" height="11" rx="2"/><path d="M2.5 8.5h15M5.5 12.5h3"/>',
    obavestenja: '<path d="M5 14V9a5 5 0 0 1 10 0v5l1.5 1.5h-13ZM8.5 17.5h3"/>',
    dnevnik: '<path d="M6 5.5h10M6 10h10M6 14.5h10M3 5.5v.1M3 10v.1M3 14.5v.1"/>',
    box: '<path d="m10 2.5 6.5 3.6v7.8L10 17.5l-6.5-3.6V6.1ZM3.5 6.1 10 9.8l6.5-3.7M10 9.8v7.7"/>',
    oko: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z"/><circle cx="10" cy="10" r="2.5"/>',
    x: '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>',
    back: '<path d="m12 5-5 5 5 5"/>',
    plus: '<path d="M10 4.5v11M4.5 10h11"/>',
    up: '<path d="M10 14V4M6.5 7.5 10 4l3.5 3.5M3.5 14v2.5h13V14"/>',
    wifi: '<path d="M3 8.5a10 10 0 0 1 14 0M5.5 11.5a6.5 6.5 0 0 1 9 0M10 15v.1M3 3l14 14"/>',
    empty: '<path d="M3 11.5 5.5 5h9l2.5 6.5V16H3ZM3 11.5h4l1 2h4l1-2h4"/>',
    ok: '<path d="m4.5 10.5 3.5 3.5 7.5-8"/>',
    lupa: '<circle cx="9" cy="9" r="5.5"/><path d="m13.5 13.5 4 4"/>',
    sunce: '<circle cx="10" cy="10" r="3.4"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.4 4.4l1.4 1.4M14.2 14.2l1.4 1.4M4.4 15.6l1.4-1.4M14.2 5.8l1.4-1.4"/>',
    mesec: '<path d="M16.5 12.2A7 7 0 0 1 7.8 3.5a7 7 0 1 0 8.7 8.7Z"/>',
    zvezda: '<path d="m10 2.8 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7Z"/>',
    katanac: '<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>',
    vise: '<circle cx="4.5" cy="10" r="1.4"/><circle cx="10" cy="10" r="1.4"/><circle cx="15.5" cy="10" r="1.4"/>',
  };
  var NS = "http://www.w3.org/2000/svg";
  var PARSER = new DOMParser();
  function ic(ime, w) {
    var s = document.createElementNS(NS, "svg");
    var v = String(w || 18);
    s.setAttribute("width", v); s.setAttribute("height", v); s.setAttribute("viewBox", "0 0 20 20");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.6");
    s.setAttribute("stroke-linecap", "round"); s.setAttribute("stroke-linejoin", "round"); s.setAttribute("aria-hidden", "true");
    // stalna putanja iz tabele gore; čita se kao SVG (DOMParser), ne kao HTML
    var dok = PARSER.parseFromString("<svg xmlns='" + NS + "'>" + (IK[ime] || IK.box) + "</svg>", "image/svg+xml");
    Array.prototype.forEach.call(dok.documentElement.childNodes, function (n) { s.appendChild(document.importNode(n, true)); });
    return s;
  }
  A.ic = ic;

  /* ——— oblik brojeva i datuma ——— */
  function dvo(n) { return (n < 10 ? "0" : "") + n; }
  function kaoDatum(x) { if (!x) return null; var d = new Date(x); return isNaN(d.getTime()) ? null : d; }
  A.datum = function (x) {
    if (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x)) return Number(x.slice(8, 10)) + ". " + Number(x.slice(5, 7)) + ". " + x.slice(0, 4) + ".";
    var d = kaoDatum(x); return d ? d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear() + "." : "—";
  };
  A.vreme = function (x) { var d = kaoDatum(x); return d ? A.datum(x) + " " + dvo(d.getHours()) + ":" + dvo(d.getMinutes()) : "—"; };
  A.pre = function (x) {
    var d = kaoDatum(x); if (!d) return "—";
    var s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return "upravo";
    if (s < 3600) return "pre " + Math.floor(s / 60) + " min";
    var danas = new Date(); danas.setHours(0, 0, 0, 0);
    if (d >= danas) return "danas " + dvo(d.getHours()) + ":" + dvo(d.getMinutes());
    if (d >= new Date(danas.getTime() - 86400000)) return "juče " + dvo(d.getHours()) + ":" + dvo(d.getMinutes());
    var dana = Math.floor((danas.getTime() - d.getTime()) / 86400000) + 1;
    return dana <= 30 ? "pre " + dana + " dana" : A.datum(x);
  };
  A.broj = function (n, dec) {
    if (n === null || n === undefined || n === "" || isNaN(Number(n))) return "—";
    var x = Number(n), d = dec || 0;
    var t = Math.abs(x).toFixed(d).split(".");
    var ceo = t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (x < 0 ? "−" : "") + ceo + (t[1] ? "," + t[1] : "");
  };
  A.novac = function (iznos, valuta) {
    if (iznos === null || iznos === undefined) return "—";
    var v = String(valuta || "").toUpperCase();
    return A.broj(iznos, 2) + " " + (v === "EUR" ? "€" : v || "");
  };
  var imenaZemalja = null;
  try { imenaZemalja = new Intl.DisplayNames(["sr-Latn"], { type: "region" }); } catch (e) { imenaZemalja = null; }
  A.zemlja = function (kod) {
    if (!kod) return "—";
    try { return (imenaZemalja && imenaZemalja.of(String(kod).toUpperCase())) || kod; } catch (e) { return kod; }
  };

  /* ——— delovi ekrana ——— */
  A.bd = function (tekst, vrsta) { return el("span", { klasa: "bd " + (vrsta || "mut"), tekst: tekst }); };
  A.dugme = function (tekst, o) {
    o = o || {};
    var b = el("button", { type: "button", klasa: "btn" + (o.klasa ? " " + o.klasa : ""), title: o.title, stil: o.stil, naclick: o.na, disabled: o.disabled }, o.ikona ? ic(o.ikona, 15) : null, tekst);
    if (o.uskoro) { b.disabled = true; b.classList.add("uskoro"); b.title = o.uskoro === true ? "Još ne radi" : o.uskoro; }
    return b;
  };
  /** zaglavlje odeljka: naslov, podnaslov, dugmad desno */
  A.zaglavlje = function (naslov, pod) {
    var desno = [].slice.call(arguments, 2);
    return el("div", { klasa: "ph" }, el("div", null, el("h1", { tekst: naslov }), pod ? el("p", { tekst: pod }) : null), el("span", { klasa: "sp" }), desno);
  };
  /** tabela: kolone [{t, k | f(red) → čvor/tekst, r: desno, m: prigušeno}], o.naKlik(red), o.klasaReda(red) */
  A.tabela = function (kolone, redovi, o) {
    o = o || {};
    var tab = el("table", null, el("tr", null, kolone.map(function (k) { return el("th", { klasa: k.r ? "r" : null, tekst: k.t || "" }); })));
    redovi.forEach(function (red) {
      var tr = el("tr", { klasa: [o.naKlik ? "cl" : "", o.klasaReda ? o.klasaReda(red) : ""].join(" ").trim() || null });
      kolone.forEach(function (k, i) {
        var v = k.f ? k.f(red) : red[k.k];
        // `data-t` = naziv kolone: na telefonu je red kartica, a svaka vrednost nosi svoj naziv (telefon.css)
        tr.appendChild(el("td", { klasa: [i === 0 ? "prvi" : "", k.r ? "r" : "", k.m ? "mu" : ""].join(" ").trim() || null, "data-t": k.t || null }, v === null || v === undefined || v === "" ? "—" : v));
      });
      if (o.naKlik) tr.addEventListener("click", function (e) { if (e.target.closest("button,a,input,select,label")) return; o.naKlik(red); });
      tab.appendChild(tr);
    });
    return el("div", { klasa: "tw" }, tab);
  };
  A.kv = function (parovi) {
    var dl = el("dl", { klasa: "kv" });
    parovi.forEach(function (p) { if (!p) return; dl.appendChild(el("dt", { tekst: p[0] })); dl.appendChild(el("dd", null, p[1] === null || p[1] === undefined || p[1] === "" ? "—" : p[1])); });
    return dl;
  };
  A.kpi = function (naziv, vrednost, napomena, naKlik) {
    return el(naKlik ? "button" : "div", { type: naKlik ? "button" : null, klasa: "kpi", naclick: naKlik },
      el("span", { tekst: naziv }), el("b", { tekst: vrednost }), el("em", { tekst: napomena || "\u00a0" }));
  };
  /** opcije: [[vrednost, natpis], …] ili samo natpisi */
  A.segment = function (opcije, izabrano, naIzbor) {
    opcije = opcije.map(function (o) { return Array.isArray(o) ? o : [o, o]; });
    var s = el("div", { klasa: "seg" });
    opcije.forEach(function (op) {
      s.appendChild(el("button", { type: "button", klasa: op[0] === izabrano ? "on" : null, tekst: op[1], naclick: function () { naIzbor(op[0]); } }));
    });
    return s;
  };
  A.prekidac = function (ukljuceno, naPromenu, naslov) {
    var b = el("button", { type: "button", klasa: "tgl" + (ukljuceno ? " on" : ""), "aria-pressed": ukljuceno ? "true" : "false", title: naslov, "aria-label": naslov });
    b.addEventListener("click", function () { naPromenu(!b.classList.contains("on"), b); });
    return b;
  };

  /* ——— stanja ekrana: učitavanje, prazno, nema veze ——— */
  A.ucitavanje = function () {
    var p = el("div", { klasa: "panel pad" });
    [92, 78, 85, 60, 88, 70, 80].forEach(function (w) { p.appendChild(el("div", { klasa: "sk", stil: "width:" + w + "%;margin:14px 0" })); });
    return p;
  };
  A.prazno = function (tekst, dugme) {
    return el("div", { klasa: "panel" }, el("div", { klasa: "state" }, el("i", null, ic("empty", 26)), el("b", { tekst: tekst }),
      el("span", { tekst: "Kad se pojave, videćeš ih ovde." }), dugme || null));
  };
  A.greskaEkrana = function (g, ponovi) {
    var bezVeze = !g || g.bezVeze;
    return el("div", { klasa: "panel" }, el("div", { klasa: "state er" }, el("i", null, ic("wifi", 26)),
      el("b", { tekst: bezVeze ? "Nema veze sa serverom" : "Podaci nisu učitani" }),
      el("span", { tekst: bezVeze ? "Podaci nisu učitani. Ništa nije izgubljeno." : (g.message || "Nešto nije uspelo.") + " Ništa nije izgubljeno." }),
      ponovi ? A.dugme("Pokušaj ponovo", { klasa: "gh", na: ponovi }) : null));
  };
  /** učitaj u `host`: skelet → crtaj(podaci) ili ekran greške sa „Pokušaj ponovo" */
  A.ucitaj = function (host, f, crtaj) {
    isprazni(host).appendChild(A.ucitavanje());
    return Promise.resolve().then(f).then(function (d) {
      if (!host.isConnected) return;
      isprazni(host); crtaj(d);
    }, function (g) {
      if (!host.isConnected) return;
      isprazni(host).appendChild(A.greskaEkrana(g, function () { A.ucitaj(host, f, crtaj); }));
    });
  };

  /* ——— poruka na dnu ——— */
  var tostVreme = 0;
  A.toast = function (tekst) {
    var t = $("toast");
    isprazni(t).appendChild(ic("ok", 16)); t.appendChild(document.createTextNode(tekst));
    t.classList.add("on"); clearTimeout(tostVreme);
    // duža poruka stoji duže, da stigne da se pročita
    tostVreme = setTimeout(function () { t.classList.remove("on"); }, Math.max(2600, String(tekst).length * 60));
  };

  /* ——— pomoćni oblačić za grafikone (miš i dodir) ——— */
  A.oblacic = function (cvor, tekst) {
    var tip = $("tip");
    var pokazi = function (e) { tip.textContent = tekst; tip.style.display = "block"; tip.style.left = (e.clientX + 12) + "px"; tip.style.top = (e.clientY - 34) + "px"; };
    cvor.addEventListener("mousemove", pokazi);
    cvor.addEventListener("click", pokazi);
    cvor.addEventListener("mouseleave", function () { tip.style.display = "none"; });
  };

  /* ——— prozor ——— */
  var naEsc = null;
  A.zatvoriProzor = function () { $("mb").classList.remove("on"); naEsc = null; };
  /** o: naslov, telo (čvor ili niz), dugmad [{tekst, klasa, na(prozor) → Promise?, id}], sirok */
  A.prozor = function (o) {
    var md = $("md"); md.className = "md" + (o.sirok ? " wide" : "");
    isprazni(md);
    var greska = el("div", { klasa: "greska", role: "alert" });
    var bdy = el("div", { klasa: "bdy" }, o.telo, greska);
    var p = { telo: bdy, zatvori: A.zatvoriProzor, greska: function (t) { greska.textContent = t || ""; } };
    md.appendChild(el("header", null, el("span", { tekst: o.naslov }), el("span", { klasa: "sp" }),
      el("button", { type: "button", klasa: "x", "aria-label": "Zatvori", naclick: A.zatvoriProzor }, ic("x", 16))));
    md.appendChild(bdy);
    var futer = el("footer");
    var dugmad = (o.dugmad || [{ tekst: "Zatvori" }]).map(function (d) {
      var b = el("button", { type: "button", klasa: "btn" + (d.klasa ? " " + d.klasa : ""), id: d.id, tekst: d.tekst, disabled: d.disabled });
      b.addEventListener("click", function () {
        if (!d.na) return A.zatvoriProzor();
        p.greska("");
        var r;
        try { r = d.na(p); } catch (g) { p.greska(g.message || String(g)); return; }
        if (r && typeof r.then === "function") {
          dugmad.forEach(function (x) { x.disabled = true; });
          r.then(function (ishod) { if (ishod !== false) A.zatvoriProzor(); }, function (g) { p.greska(g.message || String(g)); })
            .then(function () { dugmad.forEach(function (x) { x.disabled = !!x.dataset.zakljucano; }); });
        } else if (r !== false) A.zatvoriProzor();
      });
      futer.appendChild(b);
      return b;
    });
    md.appendChild(futer);
    p.dugmad = dugmad;
    $("mb").classList.add("on");
    naEsc = A.zatvoriProzor;
    var prvo = bdy.querySelector("input,textarea,select"); if (prvo) setTimeout(function () { prvo.focus(); }, 30);
    return p;
  };
  /**
   * OPASNA RADNJA (blokiraj, obriši, ukini, odjavi uređaj, ukloni admina…): razlog je obavezan (bar 3 znaka) i ostaje
   * zapisan u dnevniku sa imenom i vremenom. o: naslov, tekst, dugme, uspeh (poruka na dnu), na(razlog) → Promise.
   */
  A.opasno = function (o) {
    var polje = el("textarea", { klasa: "in", id: "razlog", rows: "3", placeholder: "Upiši zašto ovo radiš…", maxlength: "500" });
    var telo = el("div", null,
      el("p", { stil: "margin-bottom:12px", tekst: o.tekst }), o.dodatak || null,
      el("div", { klasa: "f" }, el("label", { for: "razlog", tekst: "Razlog (obavezno, ostaje zapisano)" }), polje),
      el("p", { klasa: "note bad", stil: "margin-top:12px", tekst: "Ova radnja se beleži uz tvoje ime i vreme." }));
    var p = A.prozor({
      naslov: o.naslov, telo: telo,
      dugmad: [{ tekst: "Odustani" }, {
        tekst: o.dugme, klasa: "dg", disabled: true,
        na: function () {
          return Promise.resolve(o.na(polje.value.trim())).then(function () { if (o.uspeh) A.toast(o.uspeh); if (o.posle) o.posle(); });
        },
      }],
    });
    var b = p.dugmad[1]; b.dataset.zakljucano = "1";
    polje.addEventListener("input", function () { var ok = polje.value.trim().length >= 3; b.disabled = !ok; if (ok) delete b.dataset.zakljucano; else b.dataset.zakljucano = "1"; });
    return p;
  };
  /** obična potvrda (bez razloga): o: naslov, tekst, dugme, uspeh, na() → Promise */
  A.potvrdi = function (o) {
    return A.prozor({ naslov: o.naslov, telo: el("p", { tekst: o.tekst }), dugmad: [{ tekst: "Odustani" }, {
      tekst: o.dugme, klasa: o.klasa || "pri",
      na: function () { return Promise.resolve(o.na()).then(function () { if (o.uspeh) A.toast(o.uspeh); if (o.posle) o.posle(); }); },
    }] });
  };

  /* ——— server ——— */
  function porukaServera(r) {
    var j = r.j || {};
    var m = String(j.message || j.msg || j.error_description || "");
    if (r.status === 0 || r.bezVeze) return "Nema veze sa serverom.";
    if (j.code === "42501" && !/[čćšžđČĆŠŽĐ]/.test(m)) return "Nemaš pravo na ovu radnju.";
    if (j.code === "PGRST202") return "Server još nema ovu funkciju.";
    if (m && /[a-zčćšžđ]/i.test(m) && m.length < 300) return m;
    return "Nešto nije uspelo (" + (r.status || "?") + ").";
  }
  function greskaIz(r) { var g = new Error(porukaServera(r)); g.status = r.status; g.kod = r.j && r.j.code; return g; }
  /** poziv funkcije na serveru u ime prijavljenog admina; vraća podatke ili baca grešku sa rečenicom */
  A.rpc = function (ime, args) {
    return R.rpc(ime, args || {}).then(function (r) {
      if (r.status === 401) { naPrijavu(); throw greskaIz(r); }
      if (!r.ok) {
        var g = greskaIz(r);
        if (g.kod === "42501" && A.ja && A.ja.aal !== "aal2") { ulaz(); }
        throw g;
      }
      return r.j;
    }, function (g) {
      if (g && g.sesija) { naPrijavu(); }
      var e = new Error(g && g.bezVeze ? "Nema veze sa serverom." : (g && g.message) || "Nešto nije uspelo.");
      e.bezVeze = !!(g && g.bezVeze);
      throw e;
    });
  };
  /** RADNJA koja menja podatke: uvek kroz `admin_radnja` (server je upisuje u dnevnik, opasnu odbija bez razloga) */
  A.radnja = function (ime, args, razlog) {
    return A.rpc("admin_radnja", { p_radnja: ime, p_args: args || {}, p_razlog: razlog || null });
  };
  /** izvoz tabele za Excel (CSV sa „;" i BOM-om — Excel ga otvara sa slovima č ć š ž đ) */
  A.izvozCsv = function (ime, kolone, redovi) {
    var polje = function (v) { var s = v === null || v === undefined ? "" : String(v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var linije = [kolone.map(function (k) { return polje(k.t); }).join(";")].concat(redovi.map(function (r) {
      return kolone.map(function (k) { return polje(k.v ? k.v(r) : r[k.k]); }).join(";");
    }));
    var blob = new Blob(["\ufeff" + linije.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = el("a", { href: URL.createObjectURL(blob), download: ime + ".csv" });
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  };

  /* ——— sesija, Auth i kod iz aplikacije (Supabase MFA, TOTP) ——— */
  /**
   * PRIJAVA LOZINKOM U SAMOM PANELU (19.12.): panel ne zavisi od strana sajta (strane za prijavu), pa na adresu panela ide samo
   * `admin/` + `podesavanje.js`, `tekstovi.js`, `razrada.js` i logo. Posle lozinke ide isti ulaz (kod sa telefona, admin).
   */
  /** tačno jedan @, bez beline unutra („mejl mejl" kad ga telefon ubaci dvaput `trim` ne popravlja) */
  function ispravanMejl(v) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v).trim()); }
  /** u polju lozinke je izgleda i mejl: @ i belina, ceo upisani mejl, ili više od 72 znaka (server duže ne prima) */
  function sumnjivaLozinka(v, mejl) {
    var m = String(mejl).trim().toLowerCase();
    return (/@/.test(v) && /\s/.test(v)) || v.length > 72 || (!!m && v.toLowerCase().indexOf(m) >= 0);
  }
  function poljeMejla() {
    return el("input", { klasa: "in", id: "mejl", type: "email", autocomplete: "username", inputmode: "email", autocapitalize: "off", autocorrect: "off", spellcheck: "false", placeholder: "Mejl", "aria-label": "Mejl" });
  }
  function naPrijavu() {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Admin panel" }));
    k.appendChild(el("p", { tekst: "Prijavi se svojim RAZRADA nalogom. Posle lozinke panel traži i kod sa telefona." }));
    var mejl = poljeMejla(), upozorenaLozinka = null;
    var lozinka = el("input", { klasa: "in", id: "lozinka", type: "password", autocomplete: "current-password", autocapitalize: "off", autocorrect: "off", spellcheck: "false", placeholder: "Lozinka", "aria-label": "Lozinka", stil: "padding-right:46px" });
    /* „oko": vidi se šta je telefon stvarno upisao */
    var oko = el("button", { type: "button", id: "oko", "aria-label": "Prikaži lozinku", "aria-pressed": "false", stil: "position:absolute;right:0;top:0;width:44px;height:100%;border:0;background:none;color:var(--mut);cursor:pointer;display:grid;place-items:center" }, ic("oko", 20));
    oko.addEventListener("click", function () {
      var vidi = lozinka.type === "password";
      lozinka.type = vidi ? "text" : "password";
      oko.setAttribute("aria-pressed", String(vidi));
      oko.setAttribute("aria-label", vidi ? "Sakrij lozinku" : "Prikaži lozinku");
      oko.style.color = vidi ? "var(--acc)" : "var(--mut)";
    });
    var poruka = el("div", { klasa: "greska", role: "alert" });
    /* posle odbijene prijave: samo dužine poslatog, da se vidi višak znakova (nikad sadržaj) */
    var duzine = el("p", { klasa: "mali", id: "duzine", stil: "margin:4px 0 0;color:var(--mut);font-size:12.5px" });
    var b = A.dugme("Prijavi se", { klasa: "pri" });
    var posalji = function () {
      duzine.textContent = "";
      if (!mejl.value.trim() || !lozinka.value) { poruka.textContent = "Upiši mejl i lozinku."; return; }
      if (!ispravanMejl(mejl.value)) { poruka.textContent = "Mejl nije ispravno upisan (proveri da nije upisan dvaput)."; mejl.focus(); return; }
      /* samo upozorenje: ko stvarno ima takvu lozinku, drugi pritisak sa istom lozinkom je šalje */
      if (upozorenaLozinka !== lozinka.value && sumnjivaLozinka(lozinka.value, mejl.value)) {
        upozorenaLozinka = lozinka.value;
        poruka.textContent = "Proveri polje lozinke: izgleda da je u njemu i mejl. Ako je lozinka tačna, pritisni „Prijavi se“ još jednom.";
        lozinka.focus(); return;
      }
      upozorenaLozinka = null;
      b.disabled = true; poruka.textContent = "";
      var poslato = "Poslato: mejl " + mejl.value.trim().length + " znakova, lozinka " + lozinka.value.length + " znakova";
      R.prijava(mejl.value, lozinka.value).then(function (r) {
        lozinka.value = "";
        if (!r.ok) { b.disabled = false; poruka.textContent = R.porukaGreske(r) || "Prijava nije uspela."; duzine.textContent = poslato; return; }
        A.aktivnost();
        ulaz();
      }, function () { b.disabled = false; poruka.textContent = "Nema veze sa serverom."; });
    };
    b.addEventListener("click", posalji);
    [mejl, lozinka].forEach(function (p) { p.addEventListener("keydown", function (e) { if (e.key === "Enter") posalji(); }); });
    k.appendChild(mejl); k.appendChild(el("div", { stil: "position:relative;margin-top:8px" }, lozinka, oko)); k.appendChild(poruka); k.appendChild(duzine);
    k.appendChild(el("div", { klasa: "red", stil: "margin-top:10px" }, b));
    k.appendChild(el("div", { klasa: "red", stil: "margin-top:10px" }, A.dugme("Zaboravljena lozinka", { klasa: "gh", na: function () { zaboravljenaLozinka(mejl.value.trim()); } })));
    setTimeout(function () { mejl.focus(); }, 30);
  }

  /* ——— zaboravljena lozinka: kod iz mejla + kod iz aplikacije + nova lozinka ——— */
  /**
   * Nalog sa uključenim kodom iz aplikacije server pušta da promeni lozinku SAMO u sesiji potvrđenoj i tim kodom (aal2), pa
   * program (koji traži samo kod iz mejla) admin nalogu ne može da je promeni. Sesija iz koda živi samo u ovoj promenljivoj dok
   * lozinka nije upisana; „Nazad" je gasi. Kod iz mejla važi jednom: kad kod iz aplikacije ili lozinka ne prođu, isti pokušaj se nastavlja.
   */
  function zaboravljenaLozinka(pocetni) {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Nova lozinka" }));
    k.appendChild(el("p", { tekst: "Upiši mejl naloga. Stići će ti mejl sa kodom." }));
    var mejl = poljeMejla(), poruka = el("div", { klasa: "greska", role: "alert" });
    mejl.value = pocetni || "";
    var b = A.dugme("Pošalji kod na mejl", { klasa: "pri" });
    var posalji = function () {
      var m = mejl.value.trim();
      if (b.disabled) return;
      if (!ispravanMejl(m)) { poruka.textContent = "Mejl nije ispravno upisan (proveri da nije upisan dvaput)."; mejl.focus(); return; }
      b.disabled = true; poruka.textContent = "";
      /* bez `redirect_to`: server tada šalje mejl samo sa kodom; sa adresom sajta stiže dugme koje potroši kod i vodi na neobjavljenu stranu */
      R.zahtev("/auth/v1/recover", { telo: { email: m } }).then(function (r) {
        if (!r.ok) { b.disabled = false; poruka.textContent = R.porukaGreske(r); return; }
        upisNoveLozinke(m);
      }, function () { b.disabled = false; poruka.textContent = "Nema veze sa serverom."; });
    };
    b.addEventListener("click", posalji);
    mejl.addEventListener("keydown", function (e) { if (e.key === "Enter") posalji(); });
    k.appendChild(mejl); k.appendChild(poruka);
    k.appendChild(el("div", { klasa: "red", stil: "margin-top:10px" }, b, el("span", { klasa: "sp" }), A.dugme("Nazad na prijavu", { na: naPrijavu })));
    setTimeout(function () { mejl.focus(); }, 30);
  }
  function upisNoveLozinke(mejl) {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Nova lozinka" }));
    k.appendChild(el("p", { tekst: "Ako nalog postoji, kod je poslat na " + mejl + ". Prepiši kod iz mejla (važi 1 sat)." }));
    var red = function (natpis, id, sv) {
      var i = el("input", Object.assign({ klasa: "in", id: id, autocapitalize: "off", autocorrect: "off", spellcheck: "false" }, sv));
      k.appendChild(el("div", { klasa: "f", stil: "margin-top:10px;text-align:left" }, el("label", { for: id, tekst: natpis }), i));
      return i;
    };
    var izMejla = red("Kod iz mejla", "kod-mejl", { type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "12" });
    var izAplikacije = red("Kod iz aplikacije (Google Authenticator)", "kod-app", { type: "text", inputmode: "numeric", autocomplete: "off", maxlength: "7" });
    var nova = red("Nova lozinka (najmanje 8 znakova)", "nova", { type: "password", autocomplete: "new-password" });
    var ponovo = red("Nova lozinka, još jednom", "ponovo", { type: "password", autocomplete: "new-password" });
    var vidi = el("input", { type: "checkbox", id: "vidi" });
    vidi.addEventListener("change", function () { nova.type = ponovo.type = vidi.checked ? "text" : "password"; });
    k.appendChild(el("label", { stil: "display:flex;gap:8px;align-items:center;margin-top:10px;font-size:12.5px;color:var(--mut)" }, vidi, el("span", { tekst: "Prikaži lozinku" })));
    var poruka = el("div", { klasa: "greska", role: "alert" });
    var b = A.dugme("Sačuvaj i uđi", { klasa: "pri" });
    var t = null; /* sesija iz koda: { access_token, refresh_token… } — nikad u skladištu pre upisane lozinke */
    var kodJePrimljen = false, potvrdjenKod = false, gotovo = false;
    var stani = function (tekst, polje) { var g = new Error(tekst); g.polje = polje; g.nasa = true; throw g; };
    var saKodom = function (put, metod, telo) { return R.zahtev("/auth/v1/" + put, { metod: metod, sesija: t.access_token, telo: telo }); };
    var sesijaIzMejla = function () {
      if (kodJePrimljen) return Promise.resolve();
      return R.zahtev("/auth/v1/verify", { telo: { type: "recovery", email: mejl, token: izMejla.value.replace(/\D/g, "") } }).then(function (r) {
        if (r.status === 429) stani(R.porukaGreske(r));
        if (r.status >= 500) stani("Nešto nije uspelo (" + r.status + "). Pokušaj ponovo.");
        if (!r.ok || !r.j || !r.j.access_token) stani("Kod iz mejla nije tačan ili je istekao.", izMejla);
        t = r.j; kodJePrimljen = true; izMejla.disabled = true;
      });
    };
    var kodAplikacije = function () {
      if (potvrdjenKod) return Promise.resolve();
      return saKodom("user", "GET").then(function (r) {
        if (!r.ok) throw greskaIz(r);
        var f = ((r.j && r.j.factors) || []).filter(function (x) { return x.factor_type === "totp" && x.status === "verified"; })[0];
        if (!f) { potvrdjenKod = true; return; }
        var kod = izAplikacije.value.replace(/\D/g, "");
        if (kod.length !== 6) stani("Upiši i kod iz aplikacije (6 cifara).", izAplikacije);
        return saKodom("factors/" + f.id + "/challenge", "POST", {}).then(function (c) {
          if (!c.ok || !c.j || !c.j.id) throw greskaIz(c);
          return saKodom("factors/" + f.id + "/verify", "POST", { challenge_id: c.j.id, code: kod });
        }).then(function (v) {
          if (v.status === 429) stani(R.porukaGreske(v));
          if (!v.ok || !v.j || !v.j.access_token) { izAplikacije.value = ""; stani("Kod iz aplikacije nije tačan. Sačekaj sledeći broj i upiši ga.", izAplikacije); }
          t = v.j; potvrdjenKod = true; izAplikacije.disabled = true;
        });
      });
    };
    var posalji = function () {
      if (b.disabled) return;
      poruka.textContent = "";
      var greska = !kodJePrimljen && !/^\d{6,10}$/.test(izMejla.value.replace(/\s/g, "")) ? ["Upiši kod iz mejla (samo brojevi).", izMejla]
        : nova.value.length < 8 ? ["Lozinka mora imati najmanje 8 znakova.", nova]
          : sumnjivaLozinka(nova.value, mejl) ? ["Proveri polje lozinke: izgleda da je u njemu i mejl.", nova]
            : nova.value !== ponovo.value ? ["Nove lozinke nisu iste.", ponovo] : null;
      if (greska) { poruka.textContent = greska[0]; greska[1].focus(); return; }
      var lozinka = nova.value;
      b.disabled = true;
      sesijaIzMejla().then(kodAplikacije).then(function () {
        return R.novaLozinka(t.access_token, lozinka);
      }).then(function (r) {
        if (!r.ok) stani(R.porukaGreske(r), nova);
        gotovo = true; nova.value = ponovo.value = "";
        R.sacuvajSesiju(t); t = null;
        A.aktivnost();
        A.toast("Lozinka je promenjena.");
        ulaz();
      }).catch(function (g) {
        if (gotovo) return ulazGreska(g);
        b.disabled = false;
        poruka.textContent = g && g.bezVeze ? "Nema veze sa serverom." : (g && g.message) || "Nešto nije uspelo.";
        if (g && g.polje) g.polje.focus();
      });
    };
    var nazad = function () {
      if (t) R.zahtev("/auth/v1/logout?scope=local", { sesija: t.access_token }).catch(function () { return null; });
      t = null;
      naPrijavu();
    };
    b.addEventListener("click", posalji);
    [izMejla, izAplikacije, nova, ponovo].forEach(function (p) { p.addEventListener("keydown", function (e) { if (e.key === "Enter") posalji(); }); });
    k.appendChild(poruka);
    k.appendChild(el("div", { klasa: "red", stil: "margin-top:10px" }, b, el("span", { klasa: "sp" }), A.dugme("Nazad na prijavu", { na: nazad })));
    setTimeout(function () { izMejla.focus(); }, 30);
  }
  function tokenPodaci(t) {
    try { return JSON.parse(atob(String(t).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { return {}; }
  }
  function auth(put, metod, telo) {
    return R.sesija().then(function (s) {
      if (!s) { naPrijavu(); throw new Error("sesija"); }
      return R.zahtev("/auth/v1/" + put, { metod: metod, sesija: s, telo: telo });
    });
  }
  /** lokalna odjava: samo ovaj pregledač (program i ostale prijave istog naloga ostaju) */
  A.odjava = function (razlog) {
    return R.sesija().then(function (s) {
      R.sacuvajSesiju(null);
      try { localStorage.removeItem(KLJUC_AKTIVNOSTI); } catch (e) { /* — */ }
      /* ekran Biblioteke (biblioteka-panela.js) ne ostaje u pregledaču posle odjave */
      try { if (window.caches) { caches.delete("razrada-panel-ekran"); /* zaključana kopija (`brzina-biblioteke.js`) ostaje samo posle neaktivnosti */ if (razlog !== "neaktivnost") caches.delete("razrada-panel-trezor"); } } catch (e) { /* — */ }
      return s ? R.zahtev("/auth/v1/logout?scope=local", { sesija: s }).catch(function () { return null; }) : null;
    }).then(function () { odjavljen(razlog); });
  };

  /* ——— 30 minuta bez aktivnosti → odjava ——— */
  var idSesije = null, poslednjiUpis = 0;
  function zapamtiAktivnost() {
    var t = Date.now();
    if (t - poslednjiUpis < 10000) return;
    poslednjiUpis = t;
    try { localStorage.setItem(KLJUC_AKTIVNOSTI, JSON.stringify({ sid: idSesije, kad: t })); } catch (e) { /* privatni režim */ }
  }
  /** aktivnost iz okvira Biblioteke (miš i tasteri u okviru ne stižu do ove strane) */
  A.aktivnost = function () { zapamtiAktivnost(); };
  function neaktivan() {
    try {
      var z = JSON.parse(localStorage.getItem(KLJUC_AKTIVNOSTI) || "null");
      return !!(z && z.sid && z.sid === idSesije && Date.now() - z.kad > NEAKTIVNOST_MS);
    } catch (e) { return false; }
  }
  function pratiAktivnost() {
    ["mousedown", "keydown", "touchstart", "wheel", "mousemove"].forEach(function (ev) { document.addEventListener(ev, zapamtiAktivnost, { passive: true }); });
    setInterval(function () { if (neaktivan()) A.odjava("neaktivnost"); }, 20000);
  }

  /* ——— ekrani ulaza ——— */
  function karticaUlaza() {
    document.body.className = "ulaz"; $("okvir").hidden = true;
    var k = isprazni($("ulaz")); k.hidden = false;
    k.appendChild(el("div", { klasa: "lg" }, el("img", { klasa: "lg-tamnu", src: "../logo/RAZRADA-logo-za-tamnu-podlogu-bez-mota.svg", alt: "RAZRADA" }),
      el("img", { klasa: "lg-svetlu", src: "../logo/RAZRADA-logo-za-svetlu-podlogu-bez-mota.svg", alt: "RAZRADA" })));
    return k;
  }
  function odjavljen(razlog) {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: razlog === "neaktivnost" ? "Odjavljen si" : "Odjavljen si iz panela" }));
    k.appendChild(el("p", { id: "poruka", tekst: razlog === "neaktivnost" ? "Prošlo je 30 minuta bez aktivnosti, pa je panel zatvoren radi sigurnosti." : "Program i ostale prijave ostaju kako su bile." }));
    k.appendChild(A.dugme("Prijavi se ponovo", { klasa: "pri", na: naPrijavu }));
  }
  function zabrana() {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Admin panel" }));
    k.appendChild(el("p", { id: "poruka", klasa: "greska", tekst: "403 — ova strana je samo za administratora." }));
    k.appendChild(A.dugme("Odjavi se", { na: function () { A.odjava(); } }));
  }
  function ulazGreska(g) {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Admin panel" }));
    k.appendChild(el("p", { id: "poruka", klasa: "greska", tekst: (g && g.message) || "Nema veze sa serverom." }));
    k.appendChild(A.dugme("Pokušaj ponovo", { klasa: "gh", na: ulaz }));
  }
  function poljeKoda() {
    return el("input", { klasa: "in kod", id: "kod", inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", pattern: "[0-9]{6}", placeholder: "••••••", "aria-label": "Šestocifreni kod" });
  }
  /** challenge + verify → nova sesija (aal2) */
  function potvrdiKod(faktor, kod) {
    return auth("factors/" + faktor + "/challenge", "POST", {}).then(function (r) {
      if (!r.ok || !r.j || !r.j.id) throw greskaIz(r);
      return auth("factors/" + faktor + "/verify", "POST", { challenge_id: r.j.id, code: kod });
    }).then(function (r) {
      if (!r.ok || !r.j || !r.j.access_token) {
        var g = greskaIz(r);
        if (r.j && /invalid|code/i.test(String(r.j.msg || r.j.message || r.j.error_code || ""))) g.message = "Kod nije tačan. Sačekaj sledeći broj u aplikaciji i upiši ga.";
        throw g;
      }
      R.sacuvajSesiju(r.j);
    });
  }
  function formaKoda(k, faktor, dugmeTekst) {
    var polje = poljeKoda(), poruka = el("div", { klasa: "greska", role: "alert" });
    var b = A.dugme(dugmeTekst, { klasa: "pri" });
    var posalji = function () {
      var kod = polje.value.replace(/\D/g, "");
      if (kod.length !== 6) { poruka.textContent = "Upiši svih 6 cifara."; return; }
      b.disabled = true; poruka.textContent = "";
      potvrdiKod(faktor, kod).then(ulaz, function (g) { b.disabled = false; polje.value = ""; polje.focus(); poruka.textContent = g.message; });
    };
    b.addEventListener("click", posalji);
    polje.addEventListener("keydown", function (e) { if (e.key === "Enter") posalji(); });
    polje.addEventListener("input", function () { if (polje.value.replace(/\D/g, "").length === 6) posalji(); });
    k.appendChild(polje); k.appendChild(poruka); k.appendChild(el("div", { klasa: "red", stil: "margin-top:10px" }, b, el("span", { klasa: "sp" }), A.dugme("Odjavi se", { na: function () { A.odjava(); } })));
    setTimeout(function () { polje.focus(); }, 30);
  }
  /** PRVI ULAZ: kod još nije upisan → QR za Google Authenticator (skenira sam admin; kod se nigde ne čuva osim u njegovoj aplikaciji) */
  function upisKoda() {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Uključi kod za ulaz" }));
    k.appendChild(el("p", { tekst: "Panel traži i kod sa telefona, svaki put. Ovo se radi samo jednom." }));
    var mesto = el("div", null, el("div", { klasa: "sk", stil: "width:80%;margin:20px auto" }));
    k.appendChild(mesto);
    auth("user", "GET").then(function (r) {
      var stari = ((r.j && r.j.factors) || []).filter(function (f) { return f.factor_type === "totp" && f.status !== "verified"; });
      return Promise.all(stari.map(function (f) { return auth("factors/" + f.id, "DELETE"); }));
    }).then(function () {
      return auth("factors", "POST", { factor_type: "totp", friendly_name: "RAZRADA admin " + new Date().toISOString().slice(0, 16), issuer: "RAZRADA admin" });
    }).then(function (r) {
      if (!r.ok || !r.j || !r.j.totp) throw greskaIz(r);
      var t = r.j.totp;
      isprazni(mesto);
      mesto.appendChild(el("ol", { stil: "margin:0 0 10px 18px;padding:0;color:var(--mut);line-height:1.6" },
        el("li", { tekst: "Na telefonu otvori Google Authenticator (ili Microsoft Authenticator)." }),
        el("li", { tekst: "Dodirni + i izaberi „Skeniraj QR kod“." }),
        el("li", { tekst: "Upiši šestocifreni broj koji aplikacija pokaže." })));
      var qr = String(t.qr_code || "");
      /* server šalje SVG (sirov ili kao data adresu sa nekodiranim znakovima) — kao slika, nikad kao HTML */
      var svg = /^data:image\/svg\+xml[^,]*,/.test(qr) ? qr.slice(qr.indexOf(",") + 1) : /^\s*(<\?xml|<svg[\s>])/.test(qr) ? qr : null;
      if (svg !== null) { try { if (/%[0-9a-f]{2}/i.test(svg) && svg.indexOf("<") < 0) svg = decodeURIComponent(svg); } catch (e) { /* — */ } qr = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }
      if (/^data:image\//.test(qr)) mesto.appendChild(el("div", { klasa: "qr" }, el("img", { src: qr, alt: "QR kod za aplikaciju" })));
      mesto.appendChild(el("p", { stil: "margin:6px 0 4px;font-size:12px", tekst: "Ne možeš da skeniraš? Upiši ovaj ključ ručno:" }));
      mesto.appendChild(el("div", { klasa: "tajna", tekst: String(t.secret || "") }));
      mesto.appendChild(el("p", { stil: "margin:12px 0 6px;font-size:12px", tekst: "Kod iz aplikacije:" }));
      formaKoda(mesto, r.j.id, "Potvrdi i uđi");
    }).catch(function (g) {
      isprazni(mesto).appendChild(el("p", { klasa: "greska", tekst: (g && g.message) || "Nešto nije uspelo." }));
      mesto.appendChild(A.dugme("Pokušaj ponovo", { klasa: "gh", na: ulaz }));
    });
  }
  /** svaki sledeći ulaz: kod iz aplikacije */
  function unosKoda() {
    var k = karticaUlaza();
    k.appendChild(el("h1", { tekst: "Upiši kod" }));
    k.appendChild(el("p", { tekst: "Otvori aplikaciju za kodove na telefonu i upiši broj za „RAZRADA admin“." }));
    auth("user", "GET").then(function (r) {
      var f = ((r.j && r.j.factors) || []).filter(function (x) { return x.factor_type === "totp" && x.status === "verified"; })[0];
      if (!f) return upisKoda();
      formaKoda(k, f.id, "Uđi");
      var pomoc = el("details", { stil: "margin-top:14px;color:var(--mut);font-size:12.5px" }, el("summary", { tekst: "Izgubio si telefon?" }),
        el("p", { stil: "margin-top:6px", tekst: "Drugi admin te može ukloniti i ponovo dodati, ili vlasnik naloga u Supabase-u (Authentication › Users › tvoj nalog › obriši faktor). Posle toga panel pri prvom ulazu ponovo pokaže QR." }));
      k.appendChild(pomoc);
    }, ulazGreska);
  }

  /* ——— tema ——— */
  function tema() { var t = R.tema(); return t === "svetla" ? "light" : "dark"; }
  function primeniTemu() { document.documentElement.setAttribute("data-theme", tema()); }
  /** tema kao u programu: "svetla" | "tamna"; sa argumentom je i menja (prekidač panela i prekidač na ekranu Biblioteke) */
  A.tema = function (nova) {
    if (nova === "svetla" || nova === "tamna") {
      try { localStorage.setItem(KLJUC_TEME, nova); } catch (e) { /* — */ }
      primeniTemu();
      window.dispatchEvent(new CustomEvent("admin:tema"));
    }
    return R.tema();
  };

  /* ——— meni, pretraga, značke ——— */
  var NAV = [["pregled", "Pregled"], ["firme", "Firme i korisnici"], ["biblioteka", "Biblioteka"], ["zahtevi", "Zahtevi za Biblioteku"],
    ["placanja", "Plaćanja"], ["planovi", "Planovi i promo"], ["ai", "AI"], ["greske", "Greške i podrška"], ["verzije", "Verzije programa"],
    ["obavestenja", "Obaveštenja"], ["zastita", "Zaštita"], ["admini", "Admini"], ["dnevnik", "Dnevnik radnji"]];
  A.NAV = NAV;
  var znacke = {};
  function crtajMeni(tekuci) {
    var s = isprazni($("side"));
    s.appendChild(el("h6", { tekst: "ODELJCI" }));
    NAV.forEach(function (n) {
      var on = tekuci === n[0] || (tekuci === "firma" && n[0] === "firme");
      var z = znacke[n[0]];
      s.appendChild(el("button", { type: "button", klasa: "nav" + (on ? " on" : ""), naclick: function () { A.idi(n[0]); } },
        ic(n[0]), el("span", { tekst: n[1] }), z && z.broj ? el("b", { klasa: z.klasa || null, tekst: String(z.broj) }) : null));
    });
    crtajDole(tekuci);
  }
  /**
   * TELEFON (20.12.2026, Uroš: „verziju za telefon … da bude lepša i jednostavnija"): donja traka sa četiri glavna
   * odeljka i „Više" (ostali odeljci, tema, odjava). Na računaru se ne vidi (telefon.css); leva traka ostaje ista.
   */
  var DOLE = ["pregled", "firme", "zahtevi", "biblioteka"];
  function crtajDole(tekuci) {
    var d = $("dole");
    if (!d) return;
    isprazni(d);
    DOLE.forEach(function (ime) {
      var n = NAV.filter(function (x) { return x[0] === ime; })[0];
      var on = tekuci === ime || (tekuci === "firma" && ime === "firme");
      var z = znacke[ime];
      d.appendChild(el("button", { type: "button", klasa: on ? "on" : null, "aria-current": on ? "page" : null, naclick: function () { A.idi(ime); } },
        ic(ime, 22), el("span", { tekst: TEKST.kratko[ime] || n[1] }), z && z.broj ? el("b", { klasa: z.klasa || null, tekst: String(z.broj) }) : null));
    });
    var uVise = tekuci && DOLE.indexOf(tekuci) < 0 && tekuci !== "firma";
    var ostalo = 0;
    Object.keys(znacke).forEach(function (k) { if (DOLE.indexOf(k) < 0) ostalo += Number(znacke[k] && znacke[k].broj) || 0; });
    d.appendChild(el("button", { type: "button", klasa: uVise ? "on" : null, "aria-haspopup": "dialog", naclick: otvoriVise },
      ic("vise", 22), el("span", { tekst: TEKST.vise }), ostalo ? el("b", { tekst: String(ostalo) }) : null));
  }
  function otvoriVise() {
    var mreza = el("div", { klasa: "vise-mreza" });
    NAV.forEach(function (n) {
      if (DOLE.indexOf(n[0]) >= 0) return;
      var z = znacke[n[0]];
      mreza.appendChild(el("button", { type: "button", klasa: tekuci.ime === n[0] ? "on" : null, naclick: function () { A.zatvoriProzor(); A.idi(n[0]); } },
        ic(n[0], 20), el("span", { tekst: n[1] }), z && z.broj ? el("b", { klasa: z.klasa || null, tekst: String(z.broj) }) : null));
    });
    var mejl = (A.ja && A.ja.mejl) || R.mejlSesije() || "";
    var telo = el("div", null, mreza,
      el("div", { klasa: "vise-red" }, el("span", { tekst: TEKST.tema }), el("span", { klasa: "sp" }),
        A.segment([["svetla", TEKST.svetla], ["tamna", TEKST.tamna]], A.tema(), function (t) { A.tema(t); otvoriVise(); })),
      el("div", { klasa: "vise-red" }, el("small", { klasa: "mali", tekst: mejl }), el("span", { klasa: "sp" }),
        A.dugme(TEKST.odjava, { klasa: "dg", na: function () { A.zatvoriProzor(); A.odjava(); } })));
    A.prozor({ naslov: TEKST.sviOdeljci, telo: telo, dugmad: [{ tekst: "Zatvori" }] });
  }
  A.osveziZnacke = function () {
    return A.rpc("admin_pregled_panela", { p_dana: 7 }).then(function (d) {
      var k = (d && d.kpi) || {};
      znacke = {
        zahtevi: { broj: k.zahteva_novih, klasa: "i" }, placanja: { broj: k.neuspelih_meseca },
        greske: { broj: (k.gresaka_danas || 0) + (k.podrska_otvorenih || 0) }, zastita: { broj: k.sumnji },
      };
      crtajMeni(tekuci.ime);
    }, function () { /* značke nisu obavezne */ });
  };
  function pretraga() {
    var q = $("q"), res = $("res"), sat = 0;
    var lupa = $("lupa"); if (lupa) lupa.parentNode.replaceChild(ic("lupa", 16), lupa);
    var zatvori = function () { res.classList.remove("on"); };
    q.addEventListener("input", function () {
      clearTimeout(sat);
      var t = q.value.trim();
      if (t.length < 2) return zatvori();
      sat = setTimeout(function () {
        A.rpc("admin_trazi", { p_q: t }).then(function (d) {
          if (q.value.trim() !== t) return;
          isprazni(res);
          var f = (d && d.firme) || [], s = (d && d.stavke) || [];
          if (f.length) res.appendChild(el("h6", { tekst: "Firme" }));
          f.forEach(function (x) { res.appendChild(el("button", { type: "button", naclick: function () { zatvori(); q.value = ""; A.idi("firma", x.id); } }, ic("firme", 15), x.naziv || "—", el("small", { tekst: x.mejl || "" }))); });
          if (s.length) res.appendChild(el("h6", { tekst: "Stavke Biblioteke" }));
          s.forEach(function (x) { res.appendChild(el("button", { type: "button", naclick: function () { zatvori(); q.value = ""; A.idi("biblioteka", x.id); } }, ic("box", 15), x.naziv || x.sifra, el("small", { tekst: x.sifra }))); });
          if (!f.length && !s.length) res.appendChild(el("div", { stil: "padding:14px;color:var(--mut)", tekst: "Ništa nije nađeno." }));
          res.classList.add("on");
        }, function (g) { isprazni(res).appendChild(el("div", { stil: "padding:14px;color:var(--bad)", tekst: g.message })); res.classList.add("on"); });
      }, 250);
    });
    q.addEventListener("keydown", function (e) { if (e.key === "Escape") { zatvori(); q.blur(); } });
    document.addEventListener("click", function (e) { if (!e.target.closest(".search")) zatvori(); });
  }
  function gornjaTraka() {
    var tg = isprazni($("tema"));
    tg.appendChild(ic("sunce", 14)); tg.appendChild(ic("mesec", 14));
    tg.addEventListener("click", function () { A.tema(A.tema() === "tamna" ? "svetla" : "tamna"); });
    var mejl = (A.ja && A.ja.mejl) || R.mejlSesije() || "";
    $("jaSlovo").textContent = (mejl[0] || "A").toUpperCase();
    $("jaIme").textContent = mejl.split("@")[0] || "Admin";
    var meni = $("jaMeni");
    isprazni(meni).appendChild(el("small", { tekst: mejl }));
    meni.appendChild(el("button", { type: "button", tekst: "Admini", naclick: function () { meni.classList.remove("on"); A.idi("admini"); } }));
    meni.appendChild(el("button", { type: "button", tekst: "Odjavi se", naclick: function () { A.odjava(); } }));
    $("ja").addEventListener("click", function (e) { e.stopPropagation(); meni.classList.toggle("on"); });
    document.addEventListener("click", function (e) { if (!e.target.closest(".me")) meni.classList.remove("on"); });
    pretraga();
  }

  /* ——— odeljci i put ——— */
  var tekuci = { ime: null, param: null };
  /** registruj(ime, crtaj(main, param)) — svaki odeljak crta u `main` */
  A.registruj = function (ime, crtaj) { A.odeljci[ime] = crtaj; };
  A.idi = function (ime, param) {
    var h = "#" + ime + (param ? "/" + encodeURIComponent(param) : "");
    if (location.hash === h) crtajOdeljak(); else location.hash = h;
  };
  A.osvezi = function () { crtajOdeljak(); };
  function crtajOdeljak() {
    var h = decodeURIComponent(String(location.hash || "").replace(/^#/, ""));
    var i = h.indexOf("/");
    var ime = (i >= 0 ? h.slice(0, i) : h) || "pregled", param = i >= 0 ? h.slice(i + 1) : null;
    if (!A.odeljci[ime]) { ime = "pregled"; param = null; }
    var promena = tekuci.ime !== ime;
    if ($("mb").classList.contains("on")) A.zatvoriProzor();
    tekuci = { ime: ime, param: param };
    document.body.classList.remove("ima-palac");
    crtajMeni(ime);
    var main = isprazni($("main"));
    main.scrollTop = 0;
    window.dispatchEvent(new CustomEvent("admin:odeljak", { detail: { ime: ime, promena: promena } }));
    try { A.odeljci[ime](main, param); } catch (g) {
      if (window.console) console.error(g);
      main.appendChild(A.greskaEkrana({ message: "Odeljak se nije otvorio." }, function () { A.osvezi(); }));
    }
  }
  A.tekuci = function () { return tekuci; };

  function otvoriPanel() {
    document.body.className = "";
    $("ulaz").hidden = true; $("okvir").hidden = false;
    zapamtiAktivnost();
    gornjaTraka();
    window.addEventListener("hashchange", crtajOdeljak);
    crtajOdeljak();
    A.osveziZnacke();
  }
  var panelOtvoren = false;
  function ulaz() {
    return R.sesija().then(function (s) {
      if (!s) return naPrijavu();
      idSesije = tokenPodaci(s).session_id || null;
      if (neaktivan()) return A.odjava("neaktivnost");
      return A.rpc("admin_ulaz").then(function (u) {
        A.ja = u || {};
        if (!u || !u.admin) return zabrana();
        if (!u.faktor) return upisKoda();
        if (u.aal !== "aal2") return unosKoda();
        if (panelOtvoren) return crtajOdeljak();
        panelOtvoren = true;
        otvoriPanel();
      });
    }).catch(ulazGreska);
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && naEsc) naEsc(); });
  document.addEventListener("DOMContentLoaded", function () {
    primeniTemu();
    $("mb").addEventListener("click", function (e) { if (e.target === $("mb")) A.zatvoriProzor(); });
    pratiAktivnost();
    ulaz();
  });
})();
