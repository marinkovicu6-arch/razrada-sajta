/*
 * RAZRADA — ADMIN PANEL, ODELJCI (INFRA-11, 19.12.2026).
 * ======================================================
 * Svi odeljci panela osim „Biblioteke" (ta je u `biblioteka-panela.js`). Izgled po Uroševom dizajnu
 * (`ADMIN-PANEL-DIZAJN`), kod je naš: podaci samo sa servera, crtaju se kao tekst (`A.el`), nikad kao HTML.
 *
 *  - Čitanje: `A.rpc("admin_…")`. Svaka promena: `A.radnja(ime, argumenti, razlog)` → server je upisuje u dnevnik.
 *  - Opasne radnje (blokada, odjava uređaja, ukidanje, admini, promo, povlačenje, odbacivanje sumnje) samo kroz
 *    `A.opasno` (razlog je obavezan).
 *  - „—" znači nepoznato, nikad 0. Što server još ne zna — sakriveno ili označeno „Uskoro".
 */
(function () {
  "use strict";
  var A = window.ADMIN;
  if (!A) return;
  var R = A.R, el = A.el, isprazni = A.isprazni;
  var NS = "http://www.w3.org/2000/svg";

  /* ——————————————————————————— pomoćno ——————————————————————————— */
  var brojac = 0;
  function dvo(n) { return (n < 10 ? "0" : "") + n; }
  function iso(d) { return d.getFullYear() + "-" + dvo(d.getMonth() + 1) + "-" + dvo(d.getDate()); }
  function danasISO() { return iso(new Date()); }
  function izIso(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || "")); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function plusDana(s, n) { var d = izIso(s) || new Date(); d.setDate(d.getDate() + n); return iso(d); }
  function plusMeseci(s, n) { var d = izIso(s) || new Date(); d.setMonth(d.getMonth() + n); return iso(d); }
  function kasni(f, ms) { var t = 0; return function () { var a = arguments; clearTimeout(t); t = setTimeout(function () { f.apply(null, a); }, ms || 300); }; }
  /** 1 firma, 2 firme, 5 firmi (11–14 → firmi) */
  function mnozina(n, jedan, dva, pet) {
    n = Math.abs(Number(n)) || 0; var p = n % 100, z = n % 10;
    if (p >= 11 && p <= 14) return pet; if (z === 1) return jedan; if (z >= 2 && z <= 4) return dva; return pet;
  }
  function zbir(niz) { return niz.reduce(function (a, b) { return a + (Number(b) || 0); }, 0); }
  function broj(x) { return x === null || x === undefined || x === "" || isNaN(Number(x)) ? null : Number(x); }
  function skrati(t, n) { t = String(t || ""); return t.length > n ? t.slice(0, n - 1) + "…" : t; }
  function imena(niz, koliko) {
    niz = (niz || []).filter(Boolean); koliko = koliko || 3;
    return niz.slice(0, koliko).join(", ") + (niz.length > koliko ? " i još " + (niz.length - koliko) : "");
  }
  function izbor(opcije, vrednost, naPromenu, naslov) {
    var s = el("select", { klasa: "in", "aria-label": naslov || null, title: naslov || null });
    var v = vrednost === null || vrednost === undefined ? "" : String(vrednost);
    opcije.forEach(function (o) { var op = el("option", { value: String(o[0]), tekst: o[1] }); if (String(o[0]) === v) op.selected = true; s.appendChild(op); });
    if (naPromenu) s.addEventListener("change", function () { naPromenu(s.value); });
    return s;
  }
  function unos(o) { return el("input", Object.assign({ klasa: "in" }, o || {})); }
  function tekstPolje(vrednost, o) { var t = el("textarea", Object.assign({ klasa: "in", rows: "3" }, o || {})); t.value = vrednost || ""; return t; }
  function polje(oznaka, kontrola, siroko) {
    if (!kontrola.id) kontrola.id = "od" + (++brojac);
    return el("div", { klasa: "f" + (siroko ? " w" : "") }, el("label", { for: kontrola.id, tekst: oznaka }), kontrola);
  }
  function kartice(spisak, tekuca, naIzbor) {
    var t = el("div", { klasa: "tabs", role: "tablist" });
    spisak.forEach(function (x) {
      t.appendChild(el("button", { type: "button", role: "tab", "aria-selected": x === tekuca ? "true" : "false",
        klasa: ((x === tekuca ? "on" : "") + (x === "Opasna zona" ? " dz" : "")).trim() || null, tekst: x, naclick: function () { naIzbor(x); } }));
    });
    return t;
  }
  function veza(tekst, na) { return el("button", { type: "button", klasa: "lnk", tekst: tekst || "—", naclick: na }); }
  function vezaFirme(id, naziv) { return id ? veza(naziv || "—", function () { A.zatvoriProzor(); A.idi("firma", id); }) : (naziv || null); }
  function javiGresku(g) { A.prozor({ naslov: "Nije uspelo", telo: el("p", { tekst: (g && g.message) || "Nešto nije uspelo." }) }); }
  /** radnja van prozora (izbor u tabeli i sl.): poruka na dnu posle uspeha, prozor sa greškom inače */
  function uradi(ime, args, poruka, posle, naGresku) {
    return A.radnja(ime, args).then(function (r) { A.toast(poruka); if (posle) posle(r); }, function (g) { if (naGresku) naGresku(); javiGresku(g); });
  }
  function napomena(tekst, vrsta) { return el("p", { klasa: "note" + (vrsta ? " " + vrsta : ""), stil: "margin-top:12px", tekst: tekst }); }
  function sitno(tekst) { return el("small", { klasa: "mali", tekst: tekst }); }
  function uskoroOznaka() { return el("small", { klasa: "mali", tekst: " · Uskoro" }); }
  function bezbedanLink(u) {
    if (!u) return null;
    var s = String(u);
    if (!/^https?:\/\//i.test(s)) return s;
    return el("a", { href: s, target: "_blank", rel: "noopener noreferrer", klasa: "lnk", stil: "word-break:break-all", tekst: s });
  }

  /* ——— nazivi (stalni tekst panela; podaci sa servera ostaju kakvi jesu) ——— */
  var PLAN = { projektovanje: "Lite", pro: "Pro", cnc: "Master", proba: "Proba", mesecni: "Mesečna", godisnji: "Godišnja", trajna: "Trajna",
    odrzavanje: "Održavanje", odrzavanje_zakasnelo: "Održavanje (zakasnelo)", nadogradnja: "Nadogradnja", ai_500: "AI dopuna 500",
    ai_2000: "AI dopuna 2000", "istekle-blokirane": "Istekle i blokirane" };
  function planNaziv(p) { return p && p !== "—" ? (PLAN[p] || p) : null; }
  function bdPlan(p) { var n = planNaziv(p); return n ? A.bd(n, p === "proba" ? "info" : "vio") : null; }
  var STANJE = { proba: ["proba", "info"], aktivna: ["aktivna", "ok"], istice: ["ističe", "warn"], istekla: ["istekla", "mut"],
    blokirana: ["blokirana", "bad"], "bez-licence": ["bez licence", "mut"] };
  function bdStanje(s) { var x = STANJE[s]; return x ? A.bd(x[0], x[1]) : (s ? A.bd(s, "mut") : null); }
  var UPLATA = { placeno: ["plaćeno", "ok"], rucno: ["ručno", "info"], odbijeno: ["nije prošlo", "bad"], nepoznato: ["nepoznato", "mut"], pretplata: ["pretplata", "vio"] };
  function bdUplata(s) { var x = UPLATA[s]; return x ? A.bd(x[0], x[1]) : (s ? A.bd(s, "mut") : null); }
  var ZAHTEV = { novo: ["Novo", "info"], "u-radu": ["U radu", "warn"], reseno: ["Rešeno", "ok"], odbijeno: ["Odbijeno", "mut"] };
  function bdZahtev(s) { var x = ZAHTEV[s]; return x ? A.bd(x[0], x[1]) : (s ? A.bd(s, "mut") : null); }
  function bdOkruzenje(o) { return o === "sandbox" ? A.bd("probna naplata", "warn") : null; }
  /** kako se radnja vidi (isto kao `private.admin_radnje.naziv` na serveru) */
  var RADNJA = { admin_blokiraj: "Blokada firme", admin_odblokiraj: "Skinuta blokada", admin_odjavi_uredjaj: "Odjavljen uređaj",
    admin_dodeli_plan: "Dodeljen plan", admin_produzi: "Produžena licenca", admin_firma_zemlja: "Promenjena zemlja",
    admin_dodaj_belesku: "Beleška o firmi", admin_ai_dodaj: "Dodate AI jedinice", admin_ai_jedinice: "AI jedinice firme",
    admin_ai_kvota: "AI kvota firme", admin_ai_kvota_plana: "AI kvota plana", admin_ai_model: "AI model za posao",
    admin_promo_napravi: "Napravljen promo kod", admin_promo_ugasi: "Ugašen promo kod", admin_bib_dodeli: "Dodela stavke",
    admin_bib_ukini: "Ukinuta stavka firmi", admin_bib_zahtev: "Zahtev za Biblioteku", admin_paket_dodeli: "Dodeljen paket",
    admin_paket_ukini: "Ukinut paket", admin_podrska_resi: "Odgovor podrške", admin_sumnja_odbaci: "Odbačena sumnja" };
  var DOGADJAJ = { prijava: "Prijava u program", obnova: "Obnova dozvole", odbijeno: "Odbijena prijava", odjava_uredjaja: "Odjavljen uređaj",
    uplata: "Uplata", produzenje: "Produžena licenca", promo_napravljen: "Napravljen promo kod", promo_ugasen: "Ugašen promo kod",
    paket_dodeljen: "Dodeljen paket Biblioteke", paket_ukinut: "Ukinut paket Biblioteke", ai_admin_izmena: "AI izmena (admin)" };

  /* ——— kategorije Biblioteke (kod → naziv), jednom po otvaranju panela ——— */
  var katObecanje = null;
  function kategorije() {
    if (!katObecanje) {
      katObecanje = A.rpc("admin_bib_kategorije").then(function (l) {
        var m = {}; (l || []).forEach(function (k) { m[k.kod] = k.naziv; }); return m;
      }, function () { katObecanje = null; return {}; });
    }
    return katObecanje;
  }
  function katNaziv(m, k) { return k ? ((m && m[k]) || k) : null; }

  /* ——————————————————————————— grafikoni (SVG iz izračunatih brojeva) ——————————————————————————— */
  function svg(tag, at) {
    var e = document.createElementNS(NS, tag);
    Object.keys(at || {}).forEach(function (k) { if (at[k] !== null && at[k] !== undefined) e.setAttribute(k, String(at[k])); });
    return e;
  }
  function svgTekst(at, tekst) { var t = svg("text", at); t.textContent = tekst; return t; }
  function osa(mx, ceo) {
    var p = Math.pow(10, Math.floor(Math.log(Math.max(1, mx) / 3) / Math.LN10));
    var st = [1, 2, 2.5, 5, 10].map(function (k) { return k * p; }).filter(function (k) { return k * 3 >= mx; })[0] || p * 10;
    if (ceo) st = Math.max(1, Math.ceil(st));
    return [0, st, st * 2, st * 3];
  }
  var gradijent = 0;
  /** vrednosti, dani (yyyy-mm-dd), boja serije, "bar" | "area", fv(v) → tekst za oblačić */
  function grafikon(vrednosti, dani, boja, vrsta, fv, ceo) {
    var W = 560, H = 200, L = 44, B = 24, T = 12, n = vrednosti.length;
    var mx = Math.max.apply(null, vrednosti.concat([0])); if (mx <= 0) mx = ceo ? 3 : 1;
    var ax = osa(mx, ceo), vrh = ax[3], iw = (W - L - 10) / Math.max(n, 1), k = Math.ceil(n / 8);
    var y = function (v) { return T + (H - T - B) * (1 - v / vrh); };
    var s = svg("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    var id = "gr" + (++gradijent);
    var defs = svg("defs"), lg = svg("linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.appendChild(svg("stop", { offset: 0, "stop-color": boja, "stop-opacity": ".38" }));
    lg.appendChild(svg("stop", { offset: 1, "stop-color": boja, "stop-opacity": "0" }));
    defs.appendChild(lg); s.appendChild(defs);
    ax.forEach(function (a) {
      s.appendChild(svg("path", { d: "M" + L + " " + y(a) + "H" + (W - 6), stroke: "var(--line)", "stroke-width": 1, "stroke-dasharray": a ? "3 4" : null }));
      s.appendChild(svgTekst({ x: L - 8, y: y(a) + 3.5, "font-size": "10.5", fill: "var(--faint)", "text-anchor": "end" }, A.broj(a, a % 1 ? 1 : 0)));
    });
    dani.forEach(function (d, i) {
      if ((n - 1 - i) % k) return;
      var dd = izIso(d);
      s.appendChild(svgTekst({ x: L + iw * i + iw / 2, y: H - 6, "font-size": "10.5", fill: "var(--faint)", "text-anchor": "middle" }, dd ? dd.getDate() + ". " + (dd.getMonth() + 1) + "." : ""));
    });
    if (vrsta === "bar") {
      var bw = Math.max(3, Math.min(26, iw * 0.64));
      vrednosti.forEach(function (v, i) {
        var r = svg("rect", { x: L + iw * i + (iw - bw) / 2, y: y(v), width: bw, height: Math.max(1.5, y(0) - y(v)), rx: Math.min(5, bw / 2.2), fill: boja, opacity: i === n - 1 ? 1 : 0.6 });
        A.oblacic(r, A.datum(dani[i]) + " — " + fv(v));
        s.appendChild(r);
      });
    } else if (n) {
      var P = vrednosti.map(function (v, i) { return [L + iw * i + iw / 2, y(v)]; });
      var ln = P.map(function (p, i) { if (!i) return "M" + p[0] + " " + p[1]; var q = P[i - 1], c = (q[0] + p[0]) / 2; return "C" + c + " " + q[1] + " " + c + " " + p[1] + " " + p[0] + " " + p[1]; }).join("");
      s.appendChild(svg("path", { d: ln + "L" + P[n - 1][0] + " " + y(0) + "L" + P[0][0] + " " + y(0) + "Z", fill: "url(#" + id + ")" }));
      s.appendChild(svg("path", { d: ln, fill: "none", stroke: boja, "stroke-width": "2.4", "stroke-linecap": "round" }));
      P.forEach(function (p, i) {
        var po = i === n - 1;
        var c = svg("circle", { cx: p[0], cy: p[1], r: po ? 4.5 : 7, fill: po ? boja : "transparent", stroke: po ? "var(--panel)" : null, "stroke-width": po ? 2 : null, "class": "pt" });
        A.oblacic(c, A.datum(dani[i]) + " — " + fv(vrednosti[i]));
        s.appendChild(c);
      });
    }
    return s;
  }
  /** krofna: delovi [[naziv, broj, boja]] */
  function krofna(delovi, rec) {
    var Rr = 44, C = 2 * Math.PI * Rr, uk = zbir(delovi.map(function (p) { return p[1]; })), pom = 0;
    var s = svg("svg", { viewBox: "0 0 120 120", style: "width:128px;flex:none", role: "img" });
    delovi.forEach(function (p) {
      var duz = uk ? p[1] / uk * C : 0;
      var c = svg("circle", { cx: 60, cy: 60, r: Rr, fill: "none", stroke: p[2], "stroke-width": 15, "stroke-dasharray": Math.max(0, duz - 2.5) + " " + C, "stroke-dashoffset": -pom, transform: "rotate(-90 60 60)" });
      A.oblacic(c, p[0] + " — " + A.broj(p[1]));
      s.appendChild(c); pom += duz;
    });
    s.appendChild(svgTekst({ x: 60, y: 58, "text-anchor": "middle", "font-size": 20, "font-weight": 700, fill: "var(--ink)" }, A.broj(uk)));
    s.appendChild(svgTekst({ x: 60, y: 74, "text-anchor": "middle", "font-size": "9.5", fill: "var(--faint)" }, rec || "firmi"));
    var lgd = el("div", { klasa: "lgd" });
    delovi.forEach(function (p) {
      lgd.appendChild(el("div", null, el("i", { stil: "background:" + p[2] }), p[0], el("b", { tekst: A.broj(p[1]) }), el("small", { tekst: uk ? Math.round(p[1] / uk * 100) + "%" : "—" })));
    });
    return el("div", { stil: "display:flex;align-items:center;gap:18px;padding:16px;flex-wrap:wrap" }, s, lgd);
  }
  /** red sa trakom (zemlje, verzije) */
  function redTrake(naziv, vrednost, udeo, desno) {
    return el("div", { stil: "display:flex;align-items:center;gap:10px;margin-bottom:11px" },
      el("span", { klasa: "mu", stil: "width:150px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", tekst: naziv }),
      el("div", { klasa: "bar", stil: "flex:1" }, el("i", { stil: "width:" + Math.max(0, Math.min(100, udeo)) + "%" })),
      el("b", { stil: "min-width:30px;text-align:right", tekst: vrednost }), desno || null);
  }
  function razlika(sada, pre) {
    pre = broj(pre); if (pre === null) return null;
    if (pre === 0) return sada > 0 ? el("span", { klasa: "dl", tekst: "novo" }) : null;
    var p = Math.round((sada - pre) / pre * 100);
    return el("span", { klasa: "dl" + (p < 0 ? " dn" : ""), tekst: (p < 0 ? "▼ " : "▲ ") + Math.abs(p) + "%" });
  }

  /* ——————————————————————————— PREGLED ——————————————————————————— */
  var period = 14;
  A.registruj("pregled", function (main) {
    main.appendChild(A.zaglavlje("Pregled", "Stanje danas, na jednom mestu",
      A.segment([[7, "7 dana"], [14, "14 dana"], [30, "30 dana"], [90, "90 dana"]], period, function (p) { period = p; A.osvezi(); })));
    var telo = el("div"); main.appendChild(telo);
    A.ucitaj(telo, function () { return A.rpc("admin_pregled_panela", { p_dana: period }); }, function (d) { crtajPregled(telo, d || {}); });
  });
  function crtajPregled(host, d) {
    var k = d.kpi || {}, n = d.dana || period, lv = d.levak || {};
    if (!Number(k.firmi) && !Number(lv.nalog)) { host.appendChild(A.prazno("Još nema podataka za pregled")); return; }
    host.classList.add("pregled-telo"); // telefon: prvo „Traži tvoju pažnju", pa brojevi (telefon.css); računar isti
    var kupili = Number(k.kupili) || 0, istekla = Number(k.proba_istekla) || 0;
    var konv = kupili + istekla > 0 ? Math.round(kupili / (kupili + istekla) * 100) + "%" : "—";
    var aiJ = broj(k.ai_jedinice_meseca);
    var kp = el("div", { klasa: "kpis" });
    [["Firme ukupno", A.broj(k.firmi), "", "firme"], ["Aktivne licence", A.broj(k.aktivnih), "", "firme", "aktivna"],
     ["Probne", A.broj(k.probnih), "", "firme", "proba"], ["Proba → kupac", konv, "od onih kojima je proba istekla", "firme"],
     ["Istekle", A.broj(k.isteklih), "", "firme", "istekla"], ["Blokirane", A.broj(k.blokiranih), "", "firme", "blokirana"],
     ["Neuspele uplate", A.broj(k.neuspelih_meseca), "ovog meseca", "placanja"],
     ["AI jedinice", A.broj(aiJ === null ? null : Math.round(aiJ)), "ovog meseca", "ai"],
     ["Greške iz programa", A.broj(k.gresaka_danas), "danas", "greske"], ["Otvoreni zahtevi", A.broj(k.zahteva_otvorenih), "za Biblioteku", "zahtevi"],
     ["Sumnjive aktivnosti", A.broj(k.sumnji), "", "zastita"]].forEach(function (x) {
      kp.appendChild(A.kpi(x[0], x[1], x[2], function () { A.idi(x[3], x[4]); }));
    });
    host.appendChild(kp);

    /* nalozi i prihod */
    var nal = d.nalozi || [], pri = d.prihod || [];
    var vN = nal.map(function (x) { return Number(x.broj) || 0; }), vP = pri.map(function (x) { return Number(x.iznos) || 0; });
    var sN = zbir(vN), sP = zbir(vP), val = d.valuta || null;
    var novac = function (v) { return A.novac(v, val).trim(); };
    var panelGr = function (naslov, velik, dl, svgCvor, dodatak) {
      return el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, naslov, el("span", { klasa: "sp" }), el("small", { tekst: dodatak || "po danima" })),
        el("div", { klasa: "big" }, el("b", { tekst: velik }), dl, el("small", { tekst: dl ? "u odnosu na prethodnih " + n + " dana" : "u poslednjih " + n + " dana" })),
        el("div", { klasa: "ch" }, svgCvor));
    };
    host.appendChild(el("div", { klasa: "cols2" },
      panelGr("Novi nalozi", A.broj(sN), razlika(sN, d.nalozi_pre),
        grafikon(vN, nal.map(function (x) { return x.dan; }), "var(--acc)", "bar", function (v) { return A.broj(v) + " " + mnozina(v, "nalog", "naloga", "naloga"); }, true)),
      panelGr("Prihod", novac(sP), razlika(sP, d.prihod_pre),
        grafikon(vP, pri.map(function (x) { return x.dan; }), "var(--ok)", "area", novac, false), val ? "po danima · samo " + val : "po danima")));

    /* levak i pažnja */
    var baza = Number(lv.nalog) || 0;
    var koraci = [["Napravili nalog", lv.nalog], ["Preuzeli program", lv.preuzeli], ["Otvorili projekat", null, true], ["Napravili krojnu listu", null, true], ["Kupili plan", lv.kupili]];
    var fn = el("div", { klasa: "fn" });
    koraci.forEach(function (x, i) {
      var v = broj(x[1]), pct = v !== null && baza ? Math.round(v / baza * 100) : null;
      fn.appendChild(el("div", null, el("span", null, x[0], x[2] ? uskoroOznaka() : null),
        el("div", { klasa: "bar" }, x[2] ? null : el("i", { stil: "width:" + (pct || 0) + "%;opacity:" + (1 - i * 0.14) })),
        el("b", null, x[2] ? "—" : A.broj(v), el("small", { tekst: x[2] ? "" : (pct === null ? "—" : pct + "%") }))));
    });
    var levak = el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Od naloga do kupca", el("span", { klasa: "sp" }), el("small", { tekst: "gde ljudi odustaju" })),
      el("div", { klasa: "pad" }, fn, napomena("„Otvorili projekat“ i „Napravili krojnu listu“ još se ne mere: program to još ne javlja serveru.")));

    var paz = el("div", { klasa: "list" });
    var red = function (tacka, naslov, mali, ime) {
      paz.appendChild(el("div", null, el("span", { klasa: "dot " + tacka }), el("div", null, el("b", { tekst: naslov }), mali ? el("small", { tekst: mali }) : null),
        el("span", { klasa: "sp" }), A.dugme("Otvori", { klasa: "sm gh", na: function () { A.idi(ime); } })));
    };
    var nz = d.novi_zahtevi || [], ne = d.neuspele || [], is = d.isticu || [];
    var bnz = Number(k.zahteva_novih) || 0;
    if (bnz) red("", A.broj(bnz) + " " + mnozina(bnz, "nov zahtev", "nova zahteva", "novih zahteva") + " za Biblioteku", nz.length ? imena(nz) : null, "zahtevi");
    if (ne.length) red("bad", ne.length + " " + mnozina(ne.length, "firma ima", "firme imaju", "firmi ima") + " neuspelu uplatu ovog meseca", imena(ne), "placanja");
    if (is.length) red("warn", is.length + " " + mnozina(is.length, "licenca ističe", "licence ističu", "licenci ističe") + " u narednih 7 dana", imena(is.map(function (x) { return x.naziv; })), "firme");
    if (Number(k.gresaka_danas)) red("bad", A.broj(k.gresaka_danas) + " " + mnozina(k.gresaka_danas, "greška", "greške", "grešaka") + " iz programa danas", null, "greske");
    if (Number(k.podrska_otvorenih)) red("warn", A.broj(k.podrska_otvorenih) + " " + mnozina(k.podrska_otvorenih, "zahtev podršci čeka", "zahteva podršci čekaju", "zahteva podršci čeka") + " odgovor", null, "greske");
    if (Number(k.sumnji)) red("bad", A.broj(k.sumnji) + " " + mnozina(k.sumnji, "sumnjiva aktivnost", "sumnjive aktivnosti", "sumnjivih aktivnosti") + " iz programa", null, "zastita");
    if (!paz.firstChild) paz.appendChild(el("div", null, el("span", { klasa: "dot ok" }), el("div", null, el("b", { tekst: "Ništa ne čeka" }), el("small", { tekst: "Kad nešto zatraži tvoju pažnju, pojaviće se ovde." }))));
    host.appendChild(el("div", { klasa: "two mt" }, levak, el("div", { klasa: "panel paznja" }, el("div", { klasa: "pt" }, "Traži tvoju pažnju"), paz)));

    /* po planu i po zemlji */
    var BOJA = { pro: "var(--acc)", projektovanje: "var(--vio)", cnc: "var(--ok)", proba: "var(--warn)", "istekle-blokirane": "var(--faint)" };
    var ostale = ["var(--acc)", "var(--vio)", "var(--ok)", "var(--warn)"];
    var pp = (d.po_planu || []).map(function (x, i) { return [planNaziv(x.plan) || "bez plana", Number(x.broj) || 0, BOJA[x.plan] || ostale[i % 4]]; });
    var zem = (d.po_zemlji || []).slice();
    var zr = zem.slice(0, zem.length > 6 ? 5 : 6).map(function (z) { return [z.zemlja ? A.zemlja(z.zemlja) : "Nepoznato", Number(z.broj) || 0]; });
    if (zem.length > 6) zr.push(["Ostale", zbir(zem.slice(5).map(function (z) { return z.broj; }))]);
    var mxZ = Math.max.apply(null, zr.map(function (z) { return z[1]; }).concat([1]));
    var zemPad = el("div", { klasa: "pad" });
    zr.forEach(function (z) { zemPad.appendChild(redTrake(z[0], A.broj(z[1]), z[1] / mxZ * 100)); });
    if (!zr.length) zemPad.appendChild(el("p", { klasa: "mu", tekst: "Još nema firmi." }));
    host.appendChild(el("div", { klasa: "cols2 mt" },
      el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Firme po planu"), pp.length ? krofna(pp) : el("div", { klasa: "pad mu", tekst: "Još nema licenci." })),
      el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Firme po zemlji"), zemPad)));
  }

  /* ——————————————————————————— FIRME ——————————————————————————— */
  var fFirme = { trazi: "", stanje: "", plan: "", zemlja: "" }, zemljeVidjene = {};
  var PLAN_FILTER = [["", "Svi planovi"], ["projektovanje", "Lite"], ["pro", "Pro"], ["cnc", "Master"], ["proba", "Proba"], ["mesecni", "Mesečna"], ["godisnji", "Godišnja"], ["trajna", "Trajna"]];
  var STANJE_FILTER = [["", "Sva stanja"], ["proba", "Proba"], ["aktivna", "Aktivna"], ["istice", "Ističe"], ["istekla", "Istekla"], ["blokirana", "Blokirana"], ["bez-licence", "Bez licence"]];
  A.registruj("firme", function (main, param) {
    if (param && STANJE[param]) fFirme.stanje = param;
    var redovi = [];
    var izvoz = A.dugme("Izvoz u Excel", { ikona: "verzije", na: function () {
      A.izvozCsv("razrada-firme-" + danasISO(), [{ t: "Ime", k: "naziv" }, { t: "Mejl", k: "mejl" }, { t: "Zemlja", k: "zemlja" }, { t: "Plan", v: function (r) { return planNaziv(r.plan) || ""; } },
        { t: "Stanje licence", v: function (r) { return (STANJE[r.stanje] || [r.stanje])[0]; } }, { t: "Važi do", k: "vazi_do" }, { t: "Računari", k: "racunara" },
        { t: "Članovi", k: "clanova" }, { t: "Poslednja aktivnost", k: "aktivnost" }, { t: "Verzija", k: "verzija" }, { t: "Probni nalog", v: function (r) { return r.probni_nalog ? "da" : ""; } },
        { t: "Napravljena", k: "napravljena" }], redovi);
      A.toast("Excel je pripremljen");
    } });
    izvoz.disabled = true;
    var zag = A.zaglavlje("Firme i korisnici", "\u00a0", izvoz), pod = zag.querySelector("p");
    main.appendChild(zag);
    var trazi = unos({ placeholder: "Traži firmu ili mejl…", value: fFirme.trazi, stil: "flex:1;min-width:160px", "aria-label": "Pretraga firmi" });
    var selZ = el("select", { klasa: "in", "aria-label": "Zemlja" });
    function opcijeZemalja() {
      isprazni(selZ);
      [["", "Sve zemlje"], ["-", "Nepoznato"]].concat(Object.keys(zemljeVidjene).sort().map(function (z) { return [z, A.zemlja(z)]; })).forEach(function (o) {
        var op = el("option", { value: o[0], tekst: o[1] }); if (o[0] === fFirme.zemlja) op.selected = true; selZ.appendChild(op);
      });
    }
    opcijeZemalja();
    selZ.addEventListener("change", function () { fFirme.zemlja = selZ.value; ucitaj(); });
    trazi.addEventListener("input", kasni(function () { fFirme.trazi = trazi.value.trim(); ucitaj(); }, 350));
    var host = el("div", { klasa: "ugn" });
    main.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "tools" }, trazi,
      izbor(STANJE_FILTER, fFirme.stanje, function (v) { fFirme.stanje = v; ucitaj(); }, "Stanje licence"),
      izbor(PLAN_FILTER, fFirme.plan, function (v) { fFirme.plan = v; ucitaj(); }, "Plan"), selZ), host));
    function ucitaj() {
      izvoz.disabled = true;
      var filter = !!(fFirme.trazi || fFirme.stanje || fFirme.plan || fFirme.zemlja);
      A.ucitaj(host, function () {
        return A.rpc("admin_firme", { p_trazi: fFirme.trazi || null, p_stanje: fFirme.stanje || null, p_plan: fFirme.plan || null,
          p_zemlja: fFirme.zemlja === "-" ? "" : (fFirme.zemlja || null) });
      }, function (r) {
        redovi = r || [];
        var novih = false;
        redovi.forEach(function (f) { if (f.zemlja && !zemljeVidjene[f.zemlja]) { zemljeVidjene[f.zemlja] = 1; novih = true; } });
        if (novih) opcijeZemalja();
        pod.textContent = A.broj(redovi.length) + " " + mnozina(redovi.length, "firma", "firme", "firmi") + (filter ? " po filteru" : "");
        izvoz.disabled = !redovi.length;
        if (!redovi.length) { host.appendChild(A.prazno(filter ? "Nijedna firma ne odgovara filteru" : "Još nema nijedne firme")); return; }
        host.appendChild(A.tabela([
          { t: "Ime", f: function (f) { return el("div", null, el("b", { tekst: f.naziv || "—" }), f.probni_nalog ? [" ", A.bd("probni nalog", "warn")] : null, f.mejl ? el("small", { klasa: "mali", stil: "display:block", tekst: f.mejl }) : null); } },
          { t: "Zemlja", m: 1, f: function (f) { return f.zemlja ? A.zemlja(f.zemlja) : null; } },
          { t: "Plan", f: function (f) { return bdPlan(f.plan); } },
          { t: "Stanje licence", f: function (f) { return bdStanje(f.stanje); } },
          { t: "Računari", k: "racunara", r: 1 }, { t: "Članovi", k: "clanova", r: 1 },
          { t: "Poslednja aktivnost", m: 1, f: function (f) { return f.aktivnost ? A.pre(f.aktivnost) : null; } },
          { t: "Verzija", k: "verzija", m: 1 }], redovi, { naKlik: function (f) { A.idi("firma", f.firma_id); } }));
      });
    }
    ucitaj();
  });

  /* ——————————————————————————— KARTICA FIRME ——————————————————————————— */
  var TABOVI_FIRME = ["Osnovno", "Licenca i plan", "Računari", "Plaćanja", "Biblioteka firme", "Zahtevi", "AI", "Aktivnost", "Opasna zona"];
  var BEZ_RAZMAKA = ["Računari", "Plaćanja", "Zahtevi", "Aktivnost"];
  var firmaSt = { id: null, tab: "Osnovno" };
  A.registruj("firma", function (main, id) {
    if (!id) { A.idi("firme"); return; }
    if (firmaSt.id !== id) firmaSt = { id: id, tab: "Osnovno" };
    var host = el("div"); main.appendChild(host);
    A.ucitaj(host, function () { return A.rpc("admin_firma", { p_firma: id }); }, function (d) { crtajFirmu(host, id, d || {}); });
  });
  function crtajFirmu(main, id, d) {
    var f = d.firma || {};
    main.appendChild(el("div", { klasa: "ph" },
      el("button", { type: "button", klasa: "crumb", naclick: function () { A.idi("firme"); } }, A.ic("back", 15), "Firme"),
      el("div", null, el("h1", { tekst: f.naziv || "—" })), bdPlan(d.plan), bdStanje(d.stanje), d.probni_nalog ? A.bd("probni nalog", "warn") : null));
    var panel = el("div", { klasa: "panel" });
    main.appendChild(panel);
    // telefon: najčešće radnje na dohvat palca, iznad donje trake (telefon.css; na računaru se ne vidi)
    main.appendChild(el("div", { klasa: "palac" },
      A.dugme("Licenca i plan", { klasa: "gh", na: function () { firmaSt.tab = "Licenca i plan"; nacrtaj(); } }),
      dugmeBlokade(d, id)));
    document.body.classList.add("ima-palac");
    function nacrtaj() {
      isprazni(panel);
      panel.appendChild(kartice(TABOVI_FIRME, firmaSt.tab, function (t) {
        firmaSt.tab = t;
        // Uroš 20.12.: Biblioteka firme = isti ekran kao kod kupca, odmah (biblioteka-panela.js); „‹ Nazad" vraća ovde
        if (t === "Biblioteka firme" && A.odeljci["biblioteka-firme"]) { A.idi("biblioteka-firme", id); return; }
        nacrtaj();
      }));
      var telo = el("div", { klasa: "ugn" + (BEZ_RAZMAKA.indexOf(firmaSt.tab) >= 0 ? "" : " pad") });
      panel.appendChild(telo);
      (KARTICA[firmaSt.tab] || KARTICA.Osnovno)(telo, d, id);
    }
    nacrtaj();
  }
  function aktivniUredjaji(d) {
    return (d.uredjaji || []).filter(function (u) { return !u.odjavljen; }).sort(function (a, b) { return String(b.poslednja_prijava || "").localeCompare(String(a.poslednja_prijava || "")); });
  }
  function opisDogadjaja(x, d) {
    var det = x.detalji || {}, delovi = [];
    if (x.uredjaj_id) { var u = (d.uredjaji || []).filter(function (y) { return y.id === x.uredjaj_id; })[0]; if (u && u.naziv) delovi.push(u.naziv); }
    if (det.kupljeno) delovi.push("plan " + (planNaziv(det.kupljeno) || det.kupljeno));
    if (det.paket) delovi.push(planNaziv(det.paket) || det.paket);
    if (det.rucno) delovi.push("ručno");
    if (det.novo && typeof det.novo === "string") delovi.push("do " + A.datum(det.novo));
    if (det.verzija && typeof det.verzija === "string") delovi.push("verzija " + det.verzija);
    if (det.razlog && typeof det.razlog === "string") delovi.push(det.razlog);
    return delovi.join(" · ");
  }
  var KARTICA = {};
  KARTICA.Osnovno = function (t, d, id) {
    var f = d.firma || {}, cl = d.clanovi || [];
    var vl = cl.filter(function (c) { return c.uloga === "vlasnik"; })[0] || cl[0];
    var u = aktivniUredjaji(d)[0];
    var levo = el("div", null, A.kv([["Naziv", f.naziv], ["Zemlja", f.zemlja ? A.zemlja(f.zemlja) + " (" + f.zemlja + ")" : "nepoznata"],
      ["Mejl", vl && vl.mejl], ["Registrovana", f.kreirano ? A.datum(f.kreirano) : null], ["Verzija programa", u && u.verzija_programa],
      d.probni_nalog ? ["Nalog", A.bd("probni nalog", "warn")] : null]),
      el("h3", { stil: "margin:18px 0 8px;font-size:13.5px", tekst: "Članovi" }),
      cl.length ? A.tabela([{ t: "Mejl", f: function (c) { return el("b", { tekst: c.mejl || "—" }); } },
        { t: "Uloga", f: function (c) { var x = String(c.uloga || ""); return x ? A.bd(x.charAt(0).toUpperCase() + x.slice(1), x === "vlasnik" ? "info" : "mut") : null; } },
        { t: "Mejl potvrđen", m: 1, f: function (c) { return c.mejl_potvrdjen ? "da" : "ne"; } },
        { t: "Poslednja prijava", m: 1, f: function (c) { return c.poslednja_prijava ? A.pre(c.poslednja_prijava) : null; } }], cl)
        : el("p", { klasa: "mu", tekst: "Firma nema članova." }));
    var bel = el("div", { klasa: "list", stil: "margin-bottom:10px;max-height:300px;overflow:auto;border-radius:10px;box-shadow:inset 0 0 0 1px var(--line)" });
    (d.beleske || []).forEach(function (b) {
      bel.appendChild(el("div", null, el("div", { stil: "min-width:0" }, el("div", { klasa: "prelom", tekst: b.tekst }), el("small", { tekst: (b.ko || "—") + " · " + A.vreme(b.kada) }))));
    });
    var polj = tekstPolje("", { rows: "5", maxlength: "2000", placeholder: "Na primer: zvali zbog postprocesora, obećan odgovor do petka…" });
    var dug = A.dugme("Sačuvaj belešku", { klasa: "gh", na: function () {
      var tx = polj.value.trim(); if (!tx) { polj.focus(); return; }
      dug.disabled = true;
      A.radnja("admin_dodaj_belesku", { p_firma: id, p_tekst: tx }).then(function () { A.toast("Beleška je sačuvana"); A.osvezi(); }, function (g) { dug.disabled = false; javiGresku(g); });
    } });
    var desno = el("div", { klasa: "f" }, el("label", { for: polj.id = "beleska", tekst: "Interne beleške (vide ih samo admini)" }),
      bel.firstChild ? bel : null, polj, el("div", { stil: "margin-top:8px;text-align:right" }, dug));
    t.appendChild(el("div", { klasa: "cols2" }, levo, desno));
  };
  KARTICA["Licenca i plan"] = function (t, d, id) {
    var l = d.licenca;
    if (!l) { t.appendChild(el("p", { klasa: "mu", tekst: "Firma nema licencu." })); return; }
    t.appendChild(el("div", { stil: "margin-bottom:14px" }, A.kv([["Plan", bdPlan(d.plan)], ["Stanje", bdStanje(d.stanje)], ["Vrsta licence", planNaziv(l.plan)],
      ["Paket", l.paket ? planNaziv(l.paket) : "— (stara licenca, sve funkcije)"], ["Važi do", l.vazi_do ? A.datum(l.vazi_do) : (l.plan === "trajna" ? "trajno" : null)],
      l.odrzavanje_do ? ["Održavanje do", A.datum(l.odrzavanje_do)] : null, ["Kanal", l.kanal], l.status_pretplate ? ["Pretplata", l.status_pretplate] : null,
      l.mesta ? ["Mesta (računari)", String(l.mesta)] : null, l.blokirano ? ["Razlog blokade", l.razlog_blokade] : null,
      l.test_kupovina ? ["Naplata", A.bd("probna naplata", "warn")] : null])));
    t.appendChild(el("div", { stil: "display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px" },
      A.dugme("Dodeli plan", { klasa: "pri", na: function () { prozorPlana(id, l); } }),
      A.dugme("Produži", { na: function () { prozorProduzi(id, l); } }),
      A.dugme("Promeni zemlju", { na: function () { prozorZemlje(id, (d.firma || {}).zemlja); } })));
    var ist = (d.istorija || []).map(function (x) {
      return { kad: x.kad, p: (RADNJA[x.radnja] || x.radnja) + (x.razlog ? " — " + x.razlog : ""), ko: x.admin || "admin" };
    }).concat((d.dogadjaji || []).filter(function (x) { return ["uplata", "produzenje"].indexOf(x.vrsta) >= 0; }).map(function (x) {
      var det = x.detalji || {};
      return { kad: x.kada, p: (DOGADJAJ[x.vrsta] || x.vrsta) + (opisDogadjaja(x, d) ? ": " + opisDogadjaja(x, d) : ""), ko: det.rucno || x.vrsta === "produzenje" ? "admin" : "naplata" };
    })).sort(function (a, b) { return String(b.kad || "").localeCompare(String(a.kad || "")); });
    t.appendChild(el("h3", { stil: "font-size:13.5px;margin-bottom:6px", tekst: "Istorija" }));
    t.appendChild(ist.length ? A.tabela([{ t: "Datum", m: 1, f: function (r) { return A.vreme(r.kad); } }, { t: "Promena", k: "p" }, { t: "Ko", k: "ko", m: 1 }], ist)
      : el("p", { klasa: "mu", tekst: "Još nema promena licence." }));
  };
  function prozorPlana(id, l) {
    var pl = izbor([["mesecni", "Mesečna"], ["godisnji", "Godišnja"], ["trajna", "Trajna"], ["proba", "Proba"], ["odrzavanje", "Održavanje (uz trajnu)"]], "mesecni");
    var nv = izbor([["", "Ne menja se"], ["projektovanje", "Lite"], ["pro", "Pro"], ["cnc", "Master"]], (l && l.paket) || "");
    var doD = unos({ type: "date", min: danasISO() });
    var pomoc = sitno("");
    var osvezi = function () { pomoc.textContent = pl.value === "trajna" ? "Za trajnu licencu: do kad važi održavanje (prazno = godinu dana od danas)." : "Obavezno: do kog dana važi."; };
    pl.addEventListener("change", osvezi); osvezi();
    A.prozor({ naslov: "Dodeli plan", telo: el("div", null, el("div", { klasa: "fg" }, polje("Plan", pl), polje("Paket", nv), polje("Važi do", doD, true)), pomoc,
      napomena("Upisuje se kao ručna uplata (na primer virman) i vidi se u Plaćanjima kao „ručno“.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Dodeli", klasa: "pri", na: function () {
        if (pl.value !== "trajna" && !doD.value) throw new Error("Upiši datum do kog važi.");
        return A.radnja("admin_dodeli_plan", { p_firma: id, p_plan: pl.value, p_do: doD.value || null, p_nivo: nv.value || null })
          .then(function () { A.toast("Plan je dodeljen"); A.osvezi(); });
      } }] });
  }
  function prozorProduzi(id, l) {
    var trajna = l.plan === "trajna";
    var sada = trajna ? l.odrzavanje_do : l.vazi_do;
    var baza = sada && sada > danasISO() ? sada : danasISO();
    var dat = unos({ type: "date", min: danasISO(), value: plusDana(baza, 14) });
    var brzo = el("div", { stil: "display:flex;gap:6px;flex-wrap:wrap;margin-top:8px" });
    [["+14 dana", function () { return plusDana(baza, 14); }], ["+1 mesec", function () { return plusMeseci(baza, 1); }],
     ["+3 meseca", function () { return plusMeseci(baza, 3); }], ["+12 meseci", function () { return plusMeseci(baza, 12); }]].forEach(function (x) {
      brzo.appendChild(A.dugme(x[0], { klasa: "sm", na: function () { dat.value = x[1](); } }));
    });
    A.prozor({ naslov: trajna ? "Produži održavanje" : "Produži licencu", telo: el("div", null,
      el("p", { stil: "margin-bottom:10px", klasa: "mu", tekst: (trajna ? "Održavanje sada važi do " : "Licenca sada važi do ") + (sada ? A.datum(sada) : "—") + "." }),
      polje(trajna ? "Novo održavanje do" : "Novi datum do kog važi", dat, true), brzo),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Produži", klasa: "pri", na: function () {
        if (!dat.value) throw new Error("Izaberi datum.");
        return A.radnja("admin_produzi", { p_firma: id, p_do: dat.value }).then(function () { A.toast("Licenca je produžena"); A.osvezi(); });
      } }] });
  }
  function prozorZemlje(id, zemlja) {
    var z = unos({ maxlength: "2", value: zemlja || "", placeholder: "RS", autocomplete: "off", stil: "text-transform:uppercase" });
    A.prozor({ naslov: "Promeni zemlju", telo: el("div", null, polje("Zemlja (dva slova, npr. RS, HR, DE)", z, true),
      napomena("Zemlja određuje cenu pri sledećoj kupovini. Prazno = nepoznata, pa se cena bira po adresi posetioca.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Sačuvaj", klasa: "pri", na: function () {
        var v = z.value.trim().toUpperCase();
        if (v && !/^[A-Z]{2}$/.test(v)) throw new Error("Upiši dva slova (ISO), na primer RS.");
        return A.radnja("admin_firma_zemlja", { p_firma: id, p_zemlja: v || null }).then(function () { A.toast("Zemlja je promenjena"); A.osvezi(); });
      } }] });
  }
  KARTICA["Računari"] = function (t, d) {
    var u = d.uredjaji || [];
    if (!u.length) { t.appendChild(A.prazno("Firma još nije prijavila nijedan računar")); return; }
    t.appendChild(A.tabela([{ t: "Ime računara", f: function (x) { return el("b", { tekst: x.naziv || "bez imena" }); } },
      { t: "Sistem", k: "os", m: 1 }, { t: "Verzija", k: "verzija_programa", m: 1 },
      { t: "Prvi put", m: 1, f: function (x) { return x.prvi_put ? A.datum(x.prvi_put) : null; } },
      { t: "Poslednje javljanje", m: 1, f: function (x) { return x.poslednja_prijava ? A.pre(x.poslednja_prijava) : null; } },
      { t: "Stanje", f: function (x) { return x.odjavljen ? A.bd("odjavljen", "mut") : x.napusten_od ? A.bd("ne javlja se", "warn") : A.bd("prijavljen", "ok"); } },
      { t: "", r: 1, f: function (x) {
        return x.odjavljen ? null : A.dugme("Odjavi uređaj", { klasa: "sm dg", na: function () {
          A.opasno({ naslov: "Odjavi uređaj", tekst: "Na računaru „" + (x.naziv || "bez imena") + "“ program će tražiti ponovnu prijavu.", dugme: "Odjavi", uspeh: "Uređaj je odjavljen",
            na: function (razlog) { return A.radnja("admin_odjavi_uredjaj", { p_id: x.id }, razlog); }, posle: A.osvezi });
        } });
      } }], u));
  };
  KARTICA["Plaćanja"] = function (t, d) {
    var u = d.uplate || [];
    if (!u.length) { t.appendChild(A.prazno("Još nema uplata")); return; }
    t.appendChild(A.tabela([{ t: "Datum", m: 1, f: function (x) { return A.datum(x.kada); } },
      { t: "Opis", f: function (x) { return [planNaziv(x.plan) || "—", " ", bdOkruzenje(x.okruzenje)]; } },
      { t: "Iznos", r: 1, f: function (x) { return x.iznos === null || x.iznos === undefined ? null : A.novac(x.iznos, x.valuta); } },
      { t: "Stanje", f: function (x) { return bdUplata(x.status); } },
      { t: "Račun", k: "paddle_transaction_id", m: 1 }], u));
  };
  /**
   * KOJA FIRMA IMA ŠTA (INFRA-12, 19.12.2026): plan firme za Biblioteku (iz licence, isto kao program) i SVE što firma
   * danas dobija, sa izvorom: osnovni paket, po planu, dodeljeno, kupljeno. Čita `admin_bib_firma`.
   */
  var IME_NIVOA = { proba: "Proba (demo)", projektovanje: "Lite", pro: "Pro", cnc: "Master" };
  function staFirmaDobija(id) {
    var kut = el("div", { stil: "margin-bottom:12px" }, A.ucitavanje());
    function crtaj() {
      return A.rpc("admin_bib_firma", { p_firma: id }).then(function (b) {
        isprazni(kut);
        var sve = (b && b.stavke) || [], broj = {};
        sve.forEach(function (s) { broj[s.izvor] = (broj[s.izvor] || 0) + 1; });
        kut.appendChild(el("div", { klasa: "kpis" },
          A.kpi("Plan za Biblioteku", b && b.nivo ? IME_NIVOA[b.nivo] || b.nivo : "—", b && b.nivo ? "iz licence" : "firma nema licencu"),
          A.kpi("Po planu", A.broj(broj.plan || 0), "stavki"),
          A.kpi("Ukupno dobija", A.broj(sve.length), "objavljenih stavki")));
      }, function (g) { isprazni(kut).appendChild(A.greskaEkrana(g, crtaj)); });
    }
    crtaj();
    return kut;
  }
  /**
   * BIBLIOTEKA FIRME (Uroš 20.12.2026: „da vidim istu biblioteku kao što je i on vidi … a ne ovako po stavkama"): kartica
   * otvara isti ekran Biblioteke kao kod kupca (`#biblioteka-firme/<id>`, biblioteka-panela.js), sa „Ukloni ovoj firmi".
   * Ovde (posle „‹ Nazad") ostaje samo kratko stanje i dodela; spiska stavki više nema.
   */
  KARTICA["Biblioteka firme"] = function (t, d, id) {
    var b = d.biblioteka || {}, st = b.stavke || [], imaju = {};
    st.forEach(function (s) { if (s.izvor === "dodeljeno") imaju[s.id] = true; });
    t.appendChild(el("div", { klasa: "kpis" }, A.kpi("Osnovni paket", A.broj(b.osnovnih), "stavki"), A.kpi("Dodeljeno samo njoj", A.broj(b.dodeljenih), "stavki"),
      A.kpi("Kupljeno u Shopu", "—", "Uskoro"), A.kpi("Njihove lične stavke", A.broj(b.licnih), "sadržaj se ne prikazuje")));
    t.appendChild(el("div", { stil: "display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap" },
      A.dugme("Otvori Biblioteku firme", { klasa: "pri", ikona: "biblioteka", na: function () { A.idi("biblioteka-firme", id); } }),
      A.dugme("Dodeli stavku", { ikona: "plus", na: function () {
        izborStavke({ naslov: "Dodeli stavku firmi", napomena: "Firma će je videti pri sledećem otvaranju programa, u pravoj kategoriji i već podešenu.", imaju: imaju,
          uspeh: "Stavka je dodeljena", na: function (s) { return A.radnja("admin_bib_dodeli", { p_id: s.id, p_firma: id }); }, posle: A.osvezi });
      } }),
      A.dugme("Dodeli paket", { uskoro: "Paketi stavki još nisu napravljeni" })));
    t.appendChild(staFirmaDobija(id));
    t.appendChild(napomena("Na ekranu Biblioteke firme vidiš tačno ono što firma vidi u programu. Izaberi stavku pa „Ukloni ovoj firmi\u201c: dodeljenoj se skida dodela, a stavka iz osnovnog paketa ili plana se sklanja samo ovoj firmi. Uklonjene vraćaš dugmetom „Uklonjeno ovoj firmi\u201c › Vrati."));
  };
  KARTICA.Zahtevi = function (t, d) {
    var z = d.zahtevi || [];
    if (!z.length) { t.appendChild(A.prazno("Još nema zahteva od ove firme")); return; }
    kategorije().then(function (km) {
      t.appendChild(A.tabela([{ t: "Šta traži", f: function (x) { return el("b", { tekst: x.sta || "—" }); } }, { t: "Kategorija", m: 1, f: function (x) { return katNaziv(km, x.kategorija); } },
        { t: "Datum", m: 1, f: function (x) { return A.pre(x.kad); } }, { t: "Stanje", f: function (x) { return bdZahtev(x.stanje); } }], z,
        { naKlik: function (x) { otvoriZahtevPoId(x.id, A.osvezi); } }));
    });
  };
  KARTICA.AI = function (t, d, id) {
    var kv = broj(d.ai_kvota), a = d.ai || {}, l = d.licenca || {};
    var potr = broj(a.jedinice) || 0, dop = broj(l.ai_dopuna);
    var pct = kv ? Math.min(100, Math.round(potr / kv * 100)) : null;
    var levo = el("div", null, A.kv([["Kvota ovog meseca", kv === null ? "—" : A.broj(kv) + " jedinica"], ["Potrošeno", A.broj(Math.round(potr))],
      ["Preostalo", kv === null ? "—" : A.broj(Math.max(0, Math.round(kv - potr)))], ["Dopuna (dodato povrh kvote)", dop === null ? null : A.broj(dop)],
      ["Iz dopune potrošeno", A.broj(Math.round(broj(a.jedinice_dopuna) || 0))], ["Zahteva ovog meseca", A.broj(a.zahteva || 0)],
      ["Ručna kvota", l.ai_jedinice === null || l.ai_jedinice === undefined ? "po planu" : A.broj(l.ai_jedinice) + " jedinica"]]),
      pct === null ? null : el("div", { klasa: "bar", stil: "margin:12px 0" }, el("i", { stil: "width:" + pct + "%" + (pct > 85 ? ";background:var(--bad)" : "") })),
      el("div", { stil: "display:flex;gap:8px;flex-wrap:wrap;margin-top:12px" },
        A.dugme("Dodaj jedinice", { klasa: "pri", ikona: "plus", na: function () { prozorAiDodaj(id); } }),
        A.dugme("Promeni mesečnu kvotu", { na: function () { prozorAiKvota(id, l.ai_jedinice); } })));
    t.appendChild(el("div", { klasa: "cols2" }, levo, el("div", null,
      A.kv([["Poruka ovog meseca", A.broj(a.poruke || 0)], ["Trošak ovog meseca", A.novac(a.usd || 0, "USD")]]),
      napomena("Potrošnja po danima za jednu firmu se još ne beleži; vidi se zbir za mesec."))));
  };
  function prozorAiDodaj(id) {
    var n = unos({ type: "number", step: "1", placeholder: "na primer 500" }), r = unos({ maxlength: "500", placeholder: "na primer: poklon posle sajma" });
    A.prozor({ naslov: "Dodaj AI jedinice", telo: el("div", { klasa: "fg" }, polje("Koliko jedinica", n), polje("Razlog (ostaje zapisan)", r),
      el("p", { klasa: "mali f w", tekst: "Negativan broj oduzima; stanje ne ide ispod nule." })),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Dodaj", klasa: "pri", na: function () {
        var v = Number(n.value);
        if (!n.value || !isFinite(v) || v === 0) throw new Error("Upiši broj jedinica (različit od 0).");
        return A.radnja("admin_ai_dodaj", { p_firma: id, p_jedinice: v, p_razlog: r.value.trim() || null }).then(function () { A.toast("Jedinice su dodate"); A.osvezi(); });
      } }] });
  }
  function prozorAiKvota(id, sada) {
    var n = unos({ type: "number", min: "0", step: "1", value: sada === null || sada === undefined ? "" : String(sada), placeholder: "prazno = po planu" });
    A.prozor({ naslov: "Mesečna AI kvota firme", telo: el("div", null, polje("Jedinica mesečno", n, true), napomena("Prazno = kvota po planu firme.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Sačuvaj", klasa: "pri", na: function () {
        var v = n.value.trim() === "" ? null : Number(n.value);
        if (v !== null && (!isFinite(v) || v < 0 || v % 1)) throw new Error("Upiši ceo broj 0 ili veći, ili ostavi prazno.");
        return A.radnja("admin_ai_jedinice", { p_firma: id, p_jedinice: v }).then(function () { A.toast("Kvota je sačuvana"); A.osvezi(); });
      } }] });
  }
  KARTICA.Aktivnost = function (t, d) {
    var x = d.dogadjaji || [];
    if (!x.length) { t.appendChild(A.prazno("Još nema aktivnosti")); return; }
    var l = el("div", { klasa: "list" });
    var TACKA = { odbijeno: "bad", uplata: "ok", odjava_uredjaja: "warn", produzenje: "warn", prijava: "ok" };
    x.forEach(function (g) {
      l.appendChild(el("div", null, el("span", { klasa: "dot " + (TACKA[g.vrsta] || "") }), el("div", null, el("b", { tekst: DOGADJAJ[g.vrsta] || g.vrsta }),
        opisDogadjaja(g, d) ? el("small", { tekst: opisDogadjaja(g, d) }) : null), el("span", { klasa: "sp" }), el("small", { tekst: A.pre(g.kada) })));
    });
    t.appendChild(l);
  };
  function jeBlokirana(d) { return d.stanje === "blokirana" || !!(d.licenca && d.licenca.blokirano); }
  /** „Blokiraj" / „Odblokiraj" — isto dugme u Opasnoj zoni i u traci za palac na telefonu */
  function dugmeBlokade(d, id) {
    var blok = jeBlokirana(d), ime = (d.firma || {}).naziv || "";
    return A.dugme(blok ? "Odblokiraj" : "Blokiraj", { klasa: "dg", na: function () {
      if (blok) {
        A.opasno({ naslov: "Odblokiraj firmu", tekst: "Firma „" + ime + "“ ponovo može da koristi program.", dugme: "Odblokiraj", uspeh: "Blokada je skinuta",
          na: function (r) { return A.radnja("admin_odblokiraj", { p_firma: id }, r); }, posle: A.osvezi });
      } else blokiraj(id, ime, A.osvezi);
    } });
  }
  KARTICA["Opasna zona"] = function (t, d, id) {
    var blok = jeBlokirana(d);
    t.appendChild(el("div", { klasa: "dz" }, el("div", null, el("b", { tekst: blok ? "Odblokiraj firmu" : "Blokiraj firmu" }),
      el("small", { tekst: blok ? "Firma ponovo može da koristi program." : "Program prestaje da radi na svim njihovim računarima. Podaci ostaju." })),
      dugmeBlokade(d, id)));
    t.appendChild(el("div", { klasa: "dz" }, el("div", null, el("b", { tekst: "Obriši nalog" }), el("small", { tekst: "Briše firmu, članove i licencu. Ne može da se vrati." })),
      A.dugme("Obriši nalog", { klasa: "dg", uskoro: "Brisanje naloga iz panela još nije napravljeno" })));
  };
  function blokiraj(id, ime, posle) {
    A.opasno({ naslov: "Blokiraj firmu", tekst: "Program prestaje da radi na svim računarima firme „" + (ime || "—") + "“. Podaci ostaju i blokada može da se skine.",
      dugme: "Blokiraj", uspeh: "Firma je blokirana", na: function (r) { return A.radnja("admin_blokiraj", { p_firma: id }, r); }, posle: posle });
  }

  /**
   * DELOVI OKOVA (novi model okova, 23.12.2026): u panelu se dodeljuje GOTOVA STAVKA (KOM-… ili okov koji stoji sam), a
   * delovi, kompleti, šeme, alati, slike i modeli idu uz nju sami (`admin_bib_dodeli`). Isto pravilo kao `jeDeoOkova` u
   * `core/katalog/stavkeOkova.ts` (test ih poredi). `sve` = redovi `admin_bib_sve` (sa `podaci`) → `{ šifra: true }`.
   */
  var UVEK_DEO = { sarke: 1, plocice: 1, cepovi: 1, kompleti: 1 }, ZA_JEDNU_PLOCU = /kućište.*ploča\s*\d/i;
  A.deloviOkova = function (sve) {
    var clan = {}, deo = {};
    (sve || []).forEach(function (s) {
      var p = s.podaci || {};
      if (s.kategorija === "kombinacijaOkovaLib") (p.clanovi || []).forEach(function (c) { clan[c.sifra] = true; });
      if (s.kategorija === "stavkaOkova") (p.delovi || []).forEach(function (c) { [c.deo].concat(c.zamene || []).forEach(function (x) { clan[x] = true; }); });
      if (s.kategorija === "komplet") (p.komponente || []).forEach(function (c) { [c.artikl].concat(c.zamenjivi || []).forEach(function (x) { clan[x] = true; }); });
    });
    (sve || []).forEach(function (s) {
      var p = s.podaci || {};
      if (s.kategorija === "komplet" || (s.kategorija === "okov" && (UVEK_DEO[p.podgrupa] || clan[s.sifra] || ZA_JEDNU_PLOCU.test(s.naziv || "")))) deo[s.sifra] = true;
    });
    return deo;
  };

  /* ——————————————————————————— izbor stavke za dodelu (firma i zahtevi) ——————————————————————————— */
  function izborStavke(o) {
    var q = unos({ placeholder: "Nađi stavku po nazivu ili šifri…", stil: "width:100%;margin-bottom:8px", "aria-label": "Pretraga stavki" });
    var lista = el("div", { klasa: "lista-izbora" });
    var izabrana = null, ucitano = null;
    /** crvena stavka se ne dodeljuje (24.12.2026); server bez polja `provereno` → sve po starom */
    function crvena(s) { return s.provereno !== undefined && !s.provereno; }
    /** spisak se čita jednom (sa podacima, da se delovi okova razlikuju od stavki), a pretraga radi nad njim */
    function stavke() {
      if (!ucitano) {
        ucitano = Promise.all([A.rpc("admin_bib_sve"), kategorije()]).then(function (x) {
          var sve = x[0] || [], deo = A.deloviOkova(sve);
          // zelena se nudi i kad nije objavljena, jer je dodela objavi (infra28_m2); crvena se vidi, ali se ne bira i ide na kraj
          var nudi = sve.filter(function (s) { return (s.provereno !== undefined || s.stanje === "objavljeno") && !s.povucena && !deo[s.sifra]; });
          return [nudi.filter(function (s) { return !crvena(s); }).concat(nudi.filter(crvena)), x[1]];
        });
        ucitano.catch(function () { ucitano = null; });
      }
      return ucitano;
    }
    function trazi() {
      var t = q.value.trim(); izabrana = null;
      isprazni(lista).appendChild(el("div", { klasa: "sk", stil: "width:70%;margin:12px" }));
      stavke().then(function (x) {
        if (q.value.trim() !== t) return;
        isprazni(lista);
        var trazeno = t.toLowerCase(), nadjene = x[0].filter(function (s) { return !t || ((s.naziv || "") + "\n" + s.sifra).toLowerCase().indexOf(trazeno) >= 0; });
        var r = nadjene.slice(0, 150), km = x[1];
        if (nadjene.length > r.length) lista.appendChild(el("p", { klasa: "mu", stil: "padding:6px 10px", tekst: "Prikazano prvih " + r.length + " od " + nadjene.length + ". Za ostale upiši naziv ili šifru." }));
        if (!r.length) lista.appendChild(el("p", { klasa: "mu", stil: "padding:10px", tekst: "Nema stavki za ovu pretragu." }));
        r.forEach(function (s) {
          var ima = o.imaju && o.imaju[s.id], nije = crvena(s);
          var rb = el("input", { type: "radio", name: "stavka", value: s.id, disabled: ima || nije ? true : null });
          rb.addEventListener("change", function () { izabrana = s; });
          lista.appendChild(el("label", { klasa: "chk" }, rb, el("span", { tekst: s.naziv || s.sifra }),
            el("small", { stil: "margin-left:auto;color:var(--mut);text-align:right", tekst: ima ? "već ima" : nije ? "nije provereno" : [s.sifra, katNaziv(km, s.kategorija)].filter(Boolean).join(" · ") })));
        });
      }, function (g) { isprazni(lista).appendChild(el("p", { klasa: "greska", stil: "padding:10px", tekst: g.message })); });
    }
    q.addEventListener("input", kasni(trazi, 300));
    A.prozor({ naslov: o.naslov, telo: el("div", null, q, lista, napomena("Delovi okova se ne biraju: sve što stavci treba dodeljuje se uz nju."), o.napomena ? napomena(o.napomena) : null),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Dodeli", klasa: "pri", na: function () {
        if (!izabrana) throw new Error("Izaberi stavku.");
        return Promise.resolve(o.na(izabrana)).then(function () { A.toast(o.uspeh); if (o.posle) o.posle(); });
      } }] });
    trazi();
  }

  /* ——————————————————————————— ZAHTEVI ZA BIBLIOTEKU ——————————————————————————— */
  var fZahtevi = { stanje: "", kategorija: "" };
  A.registruj("zahtevi", function (main) {
    main.appendChild(A.zaglavlje("Zahtevi za Biblioteku", "Šta kupci traže preko dugmeta „Zatraži od RAZRADA tima“"));
    var selK = el("select", { klasa: "in", "aria-label": "Kategorija" });
    var host = el("div", { klasa: "ugn" }), svi = [], km = {};
    selK.addEventListener("change", function () { fZahtevi.kategorija = selK.value; crtaj(); });
    main.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "tools" },
      izbor([["", "Sva stanja"], ["novo", "Novo"], ["u-radu", "U radu"], ["reseno", "Rešeno"], ["odbijeno", "Odbijeno"]], fZahtevi.stanje, function (v) { fZahtevi.stanje = v; ucitaj(); }, "Stanje"),
      selK), host));
    function crtaj() {
      isprazni(host);
      var red = svi.filter(function (z) { return !fZahtevi.kategorija || z.kategorija === fZahtevi.kategorija; });
      if (!red.length) { host.appendChild(A.prazno(fZahtevi.stanje || fZahtevi.kategorija ? "Nijedan zahtev ne odgovara filteru" : "Još nema zahteva od kupaca")); return; }
      host.appendChild(A.tabela([{ t: "Firma", f: function (z) { return el("b", { tekst: z.firmaNaziv || "—" }); } }, { t: "Šta traži", k: "sta" },
        { t: "Kategorija", m: 1, f: function (z) { return katNaziv(km, z.kategorija); } },
        { t: "Prilog", f: function (z) { return z.slika || z.link ? [z.slika ? A.bd("slika", "mut") : null, z.slika && z.link ? " " : null, z.link ? A.bd("link", "mut") : null] : null; } },
        { t: "Datum", m: 1, f: function (z) { return A.pre(z.napravljeno); } }, { t: "Stanje", f: function (z) { return bdZahtev(z.stanje); } }], red,
        { naKlik: function (z) { otvoriZahtev(z, A.osvezi); } }));
    }
    function ucitaj() {
      A.ucitaj(host, function () { return Promise.all([A.rpc("admin_bib_zahtevi", { p_stanje: fZahtevi.stanje || null }), kategorije()]); }, function (x) {
        svi = x[0] || []; km = x[1] || {};
        var kodovi = {}; svi.forEach(function (z) { if (z.kategorija) kodovi[z.kategorija] = 1; });
        if (fZahtevi.kategorija) kodovi[fZahtevi.kategorija] = 1;
        isprazni(selK);
        [["", "Sve kategorije"]].concat(Object.keys(kodovi).map(function (k) { return [k, katNaziv(km, k)]; })).forEach(function (o) {
          var op = el("option", { value: o[0], tekst: o[1] }); if (o[0] === fZahtevi.kategorija) op.selected = true; selK.appendChild(op);
        });
        crtaj();
      });
    }
    ucitaj();
  });
  function otvoriZahtevPoId(id, posle) {
    A.rpc("admin_bib_zahtevi", { p_stanje: null }).then(function (l) {
      var z = (l || []).filter(function (x) { return x.id === id; })[0];
      if (!z) throw new Error("Zahtev nije pronađen.");
      otvoriZahtev(z, posle);
    }).catch(javiGresku);
  }
  function zahtevStanje(z, stanje, odgovor, stavka) {
    return A.radnja("admin_bib_zahtev", { p_id: z.id, p_stanje: stanje, p_odgovor: odgovor || null, p_stavka: stavka || null });
  }
  /* ——— INFRA-15: odgovor kupcu mejlom (red na serveru → Edge `mejlovi`, Resend; adresa: vlasnik firme / pošiljalac poruke) ——— */
  function stanjeMejla(m) {
    if (!m) return null;
    if (m.poslato) return el("span", null, A.bd("mejl poslat", "ok"), " ", sitno(A.vreme(m.poslato) + " · " + (m.kome || "")));
    if (m.greska) return el("span", null, A.bd("mejl nije prošao", "bad"), " ", sitno(m.greska));
    return el("span", null, A.bd("mejl čeka slanje", "warn"), " ", sitno(m.kome || ""));
  }
  /** upiše odgovor u red i odmah pokuša slanje; vraća rečenicu za poruku na dnu (bez ključa mejl čeka u redu) */
  function posaljiMejlKupcu(args) {
    return A.radnja("admin_mejl_kupcu", args).then(function (r) {
      var kome = (r && r.kome) || "";
      return R.edge("mejlovi", { radnja: "posalji" }, true).then(function (x) { return (x && x.j) || {}; }, function () { return {}; }).then(function (j) {
        if (j.ok && j.poslato) return "Mejl je poslat na " + kome;
        if (j.razlog === "nema-kljuca") return "Mejl čeka u redu: slanje mejlova još nije uključeno na serveru";
        return "Mejl je u redu za slanje na " + kome;
      });
    });
  }
  function kvacicaMejla(adresa) {
    var c = el("input", { type: "checkbox" }); c.checked = !!adresa; c.disabled = !adresa;
    var l = el("label", { klasa: "chk", stil: "margin-top:12px" }, c, adresa ? "Javi kupcu i mejlom (" + adresa + ")" : "Javi kupcu i mejlom: nema adrese");
    return { cvor: l, da: function () { return c.checked && !c.disabled; } };
  }
  /** slika uz zahtev: kratko potpisan link iz privatnog skladišta (60 s), traži se pod admin sesijom sa kodom */
  function ucitajSliku(put, mesto) {
    var ne = function () { isprazni(mesto).appendChild(document.createTextNode("Slika nije učitana.")); };
    R.sesija().then(function (s) {
      if (!s) throw new Error("sesija");
      var p = String(put).split("/").map(encodeURIComponent).join("/");
      return fetch(R.P.supabase + "/storage/v1/object/sign/biblioteka-zahtevi/" + p, { method: "POST",
        headers: { apikey: R.P.javniKljuc, authorization: "Bearer " + s, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }) });
    }).then(function (r) { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then(function (j) {
      var u = j && (j.signedURL || j.signedUrl);
      if (!u || !/^\/object\/sign\//.test(u)) throw new Error("link");
      var img = el("img", { src: R.P.supabase + "/storage/v1" + u, alt: "Slika uz zahtev", stil: "max-width:100%;max-height:340px;border-radius:10px;display:block" });
      img.addEventListener("error", ne);
      isprazni(mesto).appendChild(img);
    }).catch(ne);
  }
  /** slika uz poruku podršci (čuva se u bazi): samo admin sa kodom, kroz `admin_podrska_slika` */
  function ucitajSlikuPodrske(id, mesto) {
    A.rpc("admin_podrska_slika", { p_id: id }).then(function (j) {
      if (!j || !j.base64 || !/^image\/(png|jpeg)$/.test(j.vrsta)) throw new Error("slika");
      isprazni(mesto).appendChild(el("img", { src: "data:" + j.vrsta + ";base64," + j.base64, alt: "Slika uz poruku", stil: "max-width:100%;max-height:340px;border-radius:10px;display:block" }));
    }).catch(function () { isprazni(mesto).appendChild(document.createTextNode("Slika nije učitana.")); });
  }
  function otvoriZahtev(z, posle) {
    kategorije().then(function (km) {
      var slika = z.slika ? el("div", null, el("div", { klasa: "sk", stil: "width:160px;height:100px" })) : "nema";
      var otvoren = z.stanje === "novo" || z.stanje === "u-radu";
      var telo = A.kv([["Firma", vezaFirme(z.firma, z.firmaNaziv)], ["Kategorija", katNaziv(km, z.kategorija)], ["Datum", A.vreme(z.napravljeno)],
        ["Stanje", bdZahtev(z.stanje)], ["Opis", el("span", { klasa: "prelom", tekst: z.opis || "—" })], ["Link", bezbedanLink(z.link) || "nema"], ["Slika", slika],
        z.odgovor ? ["Odgovor", el("span", { klasa: "prelom", tekst: z.odgovor })] : null, z.stavka ? ["Stavka", "dodeljena"] : null,
        !otvoren ? ["Kupac video", z.kupacVideo ? A.vreme(z.kupacVideo) : "još nije (vidi pri sledećem usklađivanju)"] : null,
        z.mejl ? ["Mejl kupcu", stanjeMejla(z.mejl)] : null]);
      var mejl = kvacicaMejla(z.mejlKupca);
      if (otvoren) telo = el("div", null, telo, mejl.cvor);
      var gotovo = function (poruka) { A.toast(poruka); A.osveziZnacke(); if (posle) posle(); };
      var dugmad = [];
      if (otvoren) {
        dugmad.push({ tekst: "Odbij uz poruku", klasa: "dg", na: function () { odbijZahtev(z, posle, mejl.da()); return false; } });
        if (z.stanje === "novo") dugmad.push({ tekst: "U radu", na: function () { return zahtevStanje(z, "u-radu").then(function () { gotovo("Zahtev je u radu"); }); } });
        dugmad.push({ tekst: "Dodeli postojeću stavku", na: function () {
          izborStavke({ naslov: "Dodeli postojeću stavku", napomena: "Firma „" + (z.firmaNaziv || "") + "“ će je videti pri sledećem otvaranju programa, u pravoj kategoriji i već podešenu.",
            uspeh: "Stavka je dodeljena, zahtev je rešen", na: function (s) {
              var saMejlom = mejl.da();
              return A.radnja("admin_bib_dodeli", { p_id: s.id, p_firma: z.firma }).then(function () { return zahtevStanje(z, "reseno", null, s.id); })
                .then(function () { if (saMejlom) return posaljiMejlKupcu({ p_zahtev: z.id }).then(A.toast, javiGresku); });
            }, posle: function () { A.osveziZnacke(); if (posle) posle(); } });
          return false;
        } });
        dugmad.push({ tekst: "Napravi stavku iz zahteva", klasa: "pri", na: function () {
          return zahtevStanje(z, "u-radu").then(function () { A.toast("Zahtev je u radu. Napravi stavku u Biblioteci."); A.osveziZnacke(); A.idi("biblioteka"); });
        } });
      } else {
        dugmad.push({ tekst: "Zatvori" });
        if (z.mejlKupca) dugmad.push({ tekst: z.mejl && z.mejl.poslato ? "Pošalji mejl ponovo" : "Pošalji odgovor mejlom", klasa: "pri", na: function () {
          return posaljiMejlKupcu({ p_zahtev: z.id }).then(function (poruka) { A.toast(poruka); if (posle) posle(); });
        } });
      }
      A.prozor({ naslov: "Zahtev: " + (z.sta || ""), telo: telo, dugmad: dugmad, sirok: true });
      if (z.slika) ucitajSliku(z.slika, slika);
    });
  }
  function odbijZahtev(z, posle, saMejlom) {
    var p = tekstPolje("", { rows: "4", maxlength: "2000", placeholder: "Objasni kratko zašto ne možemo…" });
    A.prozor({ naslov: "Odbij zahtev", telo: el("div", null, polje("Poruka kupcu", p, true),
      napomena(saMejlom ? "Kupac poruku vidi u programu i dobija je mejlom." : "Kupac poruku vidi u programu, pri sledećem usklađivanju.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Odbij", klasa: "dg", na: function () {
      var t = p.value.trim(); if (t.length < 3) throw new Error("Upiši poruku (bar 3 znaka).");
      return zahtevStanje(z, "odbijeno", t).then(function () {
        return saMejlom ? posaljiMejlKupcu({ p_zahtev: z.id }).then(function (m) { return "Zahtev je odbijen. " + m; }, function (g) { return "Zahtev je odbijen, mejl nije upisan: " + g.message; }) : "Zahtev je odbijen";
      }).then(function (poruka) { A.toast(poruka); A.osveziZnacke(); if (posle) posle(); });
    } }] });
  }

  /* ——————————————————————————— PLAĆANJA ——————————————————————————— */
  var fPlac = { trazi: "", stanje: "", od: "mesec" };
  function odDatuma(v) {
    var d = new Date();
    if (v === "mesec") return iso(new Date(d.getFullYear(), d.getMonth(), 1));
    if (v === "3m") return iso(new Date(d.getFullYear(), d.getMonth() - 2, 1));
    if (v === "godina") return iso(new Date(d.getFullYear(), 0, 1));
    return null;
  }
  A.registruj("placanja", function (main) {
    var redovi = [];
    var izvoz = A.dugme("Izvoz u Excel", { ikona: "verzije", na: function () {
      A.izvozCsv("razrada-placanja-" + danasISO(), [{ t: "Datum", k: "kada" }, { t: "Firma", k: "firma" }, { t: "Zemlja", k: "zemlja" }, { t: "Plan", v: function (r) { return planNaziv(r.plan) || ""; } },
        { t: "Iznos", v: function (r) { return r.iznos === null || r.iznos === undefined ? "" : String(r.iznos).replace(".", ","); } }, { t: "Valuta", k: "valuta" },
        { t: "Stanje", v: function (r) { return (UPLATA[r.status] || [r.status])[0]; } }, { t: "Razlog", k: "razlog" }, { t: "Račun", k: "racun" }, { t: "Okruženje", k: "okruzenje" }], redovi);
      A.toast("Excel je pripremljen");
    } });
    izvoz.disabled = true;
    main.appendChild(A.zaglavlje("Plaćanja", "Sve uplate, na jednom mestu", izvoz));
    var kpiHost = el("div");
    var trazi = unos({ placeholder: "Traži firmu ili broj računa…", value: fPlac.trazi, stil: "flex:1;min-width:160px", "aria-label": "Pretraga uplata" });
    trazi.addEventListener("input", kasni(function () { fPlac.trazi = trazi.value.trim(); ucitaj(); }, 350));
    var host = el("div", { klasa: "ugn" });
    main.appendChild(kpiHost);
    main.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "tools" }, trazi,
      izbor([["", "Sva stanja"], ["placeno", "Plaćeno"], ["odbijeno", "Nije prošlo"], ["rucno", "Ručno"], ["pretplata", "Pretplata"], ["nepoznato", "Nepoznato"]], fPlac.stanje, function (v) { fPlac.stanje = v; ucitaj(); }, "Stanje"),
      izbor([["mesec", "Ovaj mesec"], ["3m", "Poslednja 3 meseca"], ["godina", "Ova godina"], ["sve", "Sve"]], fPlac.od, function (v) { fPlac.od = v; ucitaj(); }, "Period")), host));
    function ucitaj() {
      izvoz.disabled = true;
      A.ucitaj(host, function () { return A.rpc("admin_placanja", { p_trazi: fPlac.trazi || null, p_stanje: fPlac.stanje || null, p_od: odDatuma(fPlac.od) }); }, function (d) {
        d = d || {}; var k = d.kpi || {}; redovi = d.redovi || [];
        var kp = el("div", { klasa: "kpis" }), pr = k.prihod || [];
        if (pr.length) pr.forEach(function (p) { kp.appendChild(A.kpi("Prihod ovog meseca", A.novac(p.iznos, p.valuta).trim(), pr.length > 1 ? "u valuti " + p.valuta : "")); });
        else kp.appendChild(A.kpi("Prihod ovog meseca", "0", "nema plaćenih uplata"));
        kp.appendChild(A.kpi("Uspešne uplate", A.broj(k.uspesnih), "ovog meseca"));
        var neu = A.kpi("Neuspele uplate", A.broj(k.neuspelih), "ovog meseca", function () { fPlac.stanje = "odbijeno"; fPlac.od = "mesec"; A.osvezi(); });
        if (Number(k.neuspelih)) neu.querySelector("b").style.color = "var(--bad)";
        kp.appendChild(neu);
        kp.appendChild(A.kpi("Povraćaji", "—", "Uskoro"));
        kp.appendChild(A.kpi("Stalni mesečni prihod", "—", "Uskoro"));
        isprazni(kpiHost).appendChild(kp);
        izvoz.disabled = !redovi.length;
        if (!redovi.length) { host.appendChild(A.prazno(fPlac.trazi || fPlac.stanje || fPlac.od !== "sve" ? "Nema uplata za ovaj filter" : "Još nema uplata")); return; }
        host.appendChild(A.tabela([{ t: "Datum", m: 1, f: function (r) { return A.datum(r.kada); } },
          { t: "Firma", f: function (r) { return r.firma_id ? vezaFirme(r.firma_id, r.firma) : (r.firma || null); } },
          { t: "Plan", f: function (r) { return [planNaziv(r.plan) || "—", " ", bdOkruzenje(r.okruzenje)]; } },
          { t: "Zemlja", m: 1, f: function (r) { return r.zemlja ? A.zemlja(r.zemlja) : null; } },
          { t: "Iznos", r: 1, f: function (r) { return r.iznos === null || r.iznos === undefined ? null : A.novac(r.iznos, r.valuta); } },
          { t: "Stanje", f: function (r) { return [bdUplata(r.status), r.status === "odbijeno" && r.razlog ? el("small", { klasa: "mali", stil: "display:block", tekst: skrati(r.razlog, 80) }) : null]; } },
          { t: "Račun", k: "racun", m: 1 },
          { t: "", r: 1, f: function (r) {
            if (r.status === "placeno") return A.dugme("Vrati novac", { klasa: "sm dg", uskoro: "Povraćaj ide preko Paddle-a, još nije povezano" });
            if (r.status === "odbijeno") return A.dugme("Pošalji podsetnik", { klasa: "sm", uskoro: "Podsetnik ide preko Paddle-a, još nije povezano" });
            return null;
          } }], redovi));
      });
    }
    ucitaj();
  });

  /* ——————————————————————————— PLANOVI I PROMO ——————————————————————————— */
  A.registruj("planovi", function (main) {
    main.appendChild(A.zaglavlje("Planovi i promo", "Planovi u prodaji, AI kvote i promo kodovi"));
    var host = el("div"); main.appendChild(host);
    A.ucitaj(host, function () {
      return Promise.all([A.rpc("admin_planovi"), A.rpc("admin_ai", { p_mesec: null }).catch(function () { return null; })]);
    }, function (x) { crtajPlanove(host, x[0] || {}, x[1]); });
  });
  function crtajPlanove(host, d, ai) {
    var NIVO = [["projektovanje", "Lite"], ["pro", "Pro"], ["cnc", "Master"], ["", "Ostalo"]];
    var grupe = {};
    (d.planovi || []).forEach(function (p) { var k = p.nivo || ""; (grupe[k] = grupe[k] || []).push(p); });
    var kartice2 = el("div", { klasa: "kpis", stil: "grid-template-columns:repeat(auto-fill,minmax(240px,1fr))" });
    NIVO.forEach(function (n) {
      var g = grupe[n[0]]; if (!g || !g.length) return;
      var lista = el("div", { stil: "margin-top:10px" });
      g.forEach(function (p) {
        var stanje = !p.aktivan ? A.bd("nije u prodaji", "mut") : p.ima_cenu ? A.bd("u prodaji", "ok") : A.bd("bez cene", "warn");
        var trajanje = p.trajanje_dana ? p.trajanje_dana + " dana" : (p.plan === "trajna" || p.plan === "nadogradnja" ? "trajno" : null);
        lista.appendChild(el("div", { klasa: "fr" }, el("div", null, el("b", { tekst: planNaziv(p.plan) || p.plan }),
          el("small", { stil: "display:block", tekst: [trajanje, p.ai_jedinica ? A.broj(p.ai_jedinica) + " AI jedinica" : null].filter(Boolean).join(" · ") || "\u00a0" })),
          el("span", { klasa: "sp" }), stanje));
      });
      kartice2.appendChild(el("div", { klasa: "panel pad" }, el("div", { stil: "display:flex;align-items:center;gap:8px" }, A.bd(n[1], n[0] ? "vio" : "mut"),
        el("span", { klasa: "sp" }), A.dugme("Izmeni", { klasa: "sm", uskoro: "Cene i planovi se menjaju u Paddle-u" })),
        lista, el("p", { klasa: "mali", stil: "margin-top:8px", tekst: "Cena je u Paddle-u." })));
    });
    if (kartice2.firstChild) host.appendChild(kartice2);
    else host.appendChild(el("div", { klasa: "panel pad mu", stil: "margin-bottom:14px", tekst: "Nema planova u tabeli prodaje." }));

    /* AI kvota po planu (ai_kvote_planova) */
    if (ai && ai.kvote_jedinica) {
      var kj = ai.kvote_jedinica, redovi = Object.keys(kj).map(function (p) { return { plan: p, j: kj[p] }; });
      var red = ["proba", "mesecni", "godisnji", "trajna"];
      redovi.sort(function (a, b) { return red.indexOf(a.plan) - red.indexOf(b.plan); });
      host.appendChild(el("div", { klasa: "panel", stil: "margin-bottom:14px" }, el("div", { klasa: "pt" }, "AI kvota po planu", el("span", { klasa: "sp" }), el("small", { tekst: "jedinica mesečno" })),
        A.tabela([{ t: "Plan", f: function (r) { return el("b", { tekst: planNaziv(r.plan) || r.plan }); } },
          { t: "Jedinica mesečno", f: function (r) {
            var u = unos({ type: "number", min: "0", step: "1", value: r.j === null || r.j === undefined ? "" : String(r.j), placeholder: "—", klasa: "in mini-in", "aria-label": "Jedinica mesečno" });
            var b = A.dugme("Sačuvaj", { klasa: "sm gh", na: function () {
              var v = u.value.trim() === "" ? null : Number(u.value);
              if (v !== null && (!isFinite(v) || v < 0 || v % 1)) { javiGresku({ message: "Upiši ceo broj 0 ili veći (prazno = „—“)." }); return; }
              b.disabled = true;
              uradi("admin_ai_kvota_plana", { p_plan: r.plan, p_jedinice: v }, "Kvota plana je sačuvana", function () { b.disabled = false; }, function () { b.disabled = false; });
            } });
            return el("span", { klasa: "akc", stil: "justify-content:flex-start" }, u, b);
          } }], redovi),
        el("div", { klasa: "pad", stil: "padding-top:0" }, napomena("Važi za probu i licence bez paketa. Kvota paketa Lite / Pro / Master se još ne menja iz panela (Uskoro). Kvota jedne firme se menja na kartici firme › AI."))));
    }

    /* promo kodovi */
    var promo = d.promo || [];
    var nov = A.dugme("Napravi kod", { klasa: "sm pri", ikona: "plus", na: prozorPromo });
    var danas = danasISO();
    var stanjeKoda = function (k) {
      if (k.vazi_do && k.vazi_do < danas) return ["ugašen", "mut"];
      if (Number(k.iskorisceno) >= Number(k.max_iskoriscenja)) return ["iskorišćen", "mut"];
      return ["aktivan", "ok"];
    };
    host.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Promo kodovi", el("span", { klasa: "sp" }), nov),
      promo.length ? A.tabela([{ t: "Kod", f: function (k) { return el("b", { tekst: k.kod }); } },
        { t: "Šta daje", f: function (k) { return (planNaziv(k.plan) || k.plan) + (k.dana ? ", " + k.dana + " dana" : ""); } },
        { t: "Važi do", m: 1, f: function (k) { return k.vazi_do ? A.datum(k.vazi_do) : "bez roka"; } },
        { t: "Iskorišćen", r: 1, f: function (k) { return A.broj(k.iskorisceno) + " / " + A.broj(k.max_iskoriscenja); } },
        { t: "Stanje", f: function (k) { var s = stanjeKoda(k); return A.bd(s[0], s[1]); } },
        { t: "Opis", k: "opis", m: 1 },
        { t: "", r: 1, f: function (k) {
          return stanjeKoda(k)[0] !== "aktivan" ? null : A.dugme("Ugasi", { klasa: "sm dg", na: function () {
            A.opasno({ naslov: "Ugasi promo kod", tekst: "Kod „" + k.kod + "“ više neće moći da se iskoristi. Istorija korišćenja ostaje.", dugme: "Ugasi", uspeh: "Kod je ugašen",
              na: function (r) { return A.radnja("admin_promo_ugasi", { p_kod: k.kod }, r); }, posle: A.osvezi });
          } });
        } }], promo) : el("div", { klasa: "ugn" }, A.prazno("Još nema promo kodova", A.dugme("Napravi kod", { klasa: "pri", ikona: "plus", na: prozorPromo })))));
  }
  function prozorPromo() {
    var kod = unos({ maxlength: "32", placeholder: "prazno = server smisli", autocomplete: "off", stil: "text-transform:uppercase" });
    var plan = izbor([["proba", "Proba"], ["mesecni", "Mesečna"], ["godisnji", "Godišnja"], ["trajna", "Trajna"], ["odrzavanje", "Održavanje"]], "proba");
    var dana = unos({ type: "number", min: "1", max: "3650", step: "1", placeholder: "na primer 30" });
    var max = unos({ type: "number", min: "1", step: "1", value: "1" });
    var doD = unos({ type: "date", min: danasISO() });
    var opis = unos({ maxlength: "200", placeholder: "na primer: sajam u Beogradu" });
    A.prozor({ naslov: "Napravi promo kod", telo: el("div", null, el("div", { klasa: "fg" }, polje("Kod", kod), polje("Šta daje", plan),
      polje("Broj dana", dana), polje("Najviše korišćenja", max), polje("Važi do (prazno = bez roka)", doD), polje("Opis", opis)),
      napomena("Broj dana: za probu obavezno; za ostale planove prazno = trajanje plana; za trajnu = dani održavanja.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Napravi", klasa: "pri", na: function () {
        var k = kod.value.trim().toUpperCase();
        if (k && !/^[A-Z0-9-]{4,32}$/.test(k)) throw new Error("Kod: 4–32 znaka, samo slova A–Z, brojevi i crtica.");
        var dn = dana.value.trim() === "" ? null : Number(dana.value), mx = max.value.trim() === "" ? null : Number(max.value);
        if (plan.value === "proba" && !dn) throw new Error("Za probu upiši broj dana.");
        if (dn !== null && (dn < 1 || dn > 3650 || dn % 1)) throw new Error("Broj dana: ceo broj od 1 do 3650.");
        if (mx !== null && (mx < 1 || mx % 1)) throw new Error("Najviše korišćenja: ceo broj 1 ili veći.");
        return A.radnja("admin_promo_napravi", { p_kod: k || null, p_plan: plan.value, p_dana: dn, p_max: mx, p_vazi_do: doD.value || null, p_opis: opis.value.trim() || null })
          .then(function (r) { A.toast("Kod je napravljen" + (r && r.kod ? ": " + r.kod : "")); A.osvezi(); });
      } }] });
  }

  /* ——————————————————————————— AI ——————————————————————————— */
  var aiMesec = "ovaj";
  var POSAO = { podrazumevano: "Sve ostalo", prostor: "Prostor", radionica: "Radionica", biblioteka: "Biblioteka", proba: "Provera veze" };
  var MODELI = [["claude-opus-5-5", "Opus 5.5 — najjači"], ["claude-sonnet-5-5", "Sonnet 5.5 — srednji"], ["claude-haiku-5-5", "Haiku 5.5 — brzi"]];
  A.registruj("ai", function (main) {
    main.appendChild(A.zaglavlje("AI", "Potrošnja i modeli", A.segment([["ovaj", "Ovaj mesec"], ["prosli", "Prošli mesec"]], aiMesec, function (v) { aiMesec = v; A.osvezi(); })));
    var host = el("div"); main.appendChild(host);
    var d = new Date(), m = aiMesec === "ovaj" ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth() - 1, 1);
    A.ucitaj(host, function () { return A.rpc("admin_ai", { p_mesec: iso(m) }); }, function (x) { crtajAI(host, x || {}); });
  });
  function crtajAI(host, d) {
    var fi = d.firme || [], danas = d.danas || {};
    var koriste = fi.filter(function (f) { return Number(f.zahteva) > 0 || Number(f.jedinice) > 0; });
    var jed = zbir(fi.map(function (f) { return f.jedinice; }));
    var kp = el("div", { klasa: "kpis" });
    kp.appendChild(A.kpi("Zahteva danas", A.broj(danas.zahteva), "sve firme"));
    kp.appendChild(A.kpi("Trošak danas", danas.usd === undefined ? "—" : A.novac(danas.usd, "USD").trim(), "cena modela"));
    kp.appendChild(A.kpi("Jedinice u mesecu", A.broj(Math.round(jed)), aiMesec === "ovaj" ? "ovog meseca" : "prošlog meseca"));
    kp.appendChild(A.kpi("Firmi koje koriste AI", A.broj(koriste.length), "od " + A.broj(fi.length) + " sa licencom"));
    kp.appendChild(A.kpi("Granica zahteva", A.broj(d.zahteva_u_minutu), "u minutu"));
    host.appendChild(kp);
    var levo = el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Potrošnja po firmi", el("span", { klasa: "sp" }), el("small", { tekst: "firme koje su koristile AI" })));
    if (!koriste.length) levo.appendChild(el("div", { klasa: "ugn" }, A.prazno("Još nema AI potrošnje")));
    else {
      koriste.sort(function (a, b) { return (Number(b.jedinice) || 0) - (Number(a.jedinice) || 0); });
      levo.appendChild(A.tabela([{ t: "Firma", f: function (f) { return el("b", { tekst: f.naziv || "—" }); } }, { t: "Plan", f: function (f) { return bdPlan(f.plan); } },
        { t: "Zahteva", k: "zahteva", r: 1 }, { t: "Jedinice", r: 1, f: function (f) { return A.broj(Math.round(Number(f.jedinice) || 0)); } },
        { t: "Kvota", f: function (f) {
          var kv = broj(f.kvota_jedinica); if (!kv) return kv === 0 ? "0" : null;
          var p = Math.min(100, Math.round((Number(f.jedinice) || 0) / kv * 100));
          return el("div", { klasa: "kvota" }, el("div", { klasa: "bar" }, el("i", { stil: "width:" + p + "%" + (p > 85 ? ";background:var(--bad)" : "") })), el("small", { klasa: "mali", tekst: p + "% od " + A.broj(kv) }));
        } },
        { t: "Dopuna", r: 1, f: function (f) { return Number(f.dopuna) ? A.broj(f.dopuna) : null; } },
        { t: "Trošak", r: 1, m: 1, f: function (f) { return A.novac(f.usd || 0, "USD"); } }], koriste, { naKlik: function (f) { firmaSt = { id: f.firma_id, tab: "AI" }; A.idi("firma", f.firma_id); } }));
    }
    var mod = d.modeli || {};
    var poslovi = Object.keys(mod).sort(function (a, b) { return (a === "podrazumevano") - (b === "podrazumevano"); });
    var desno = el("div", null, el("div", { klasa: "panel", stil: "margin-bottom:14px" }, el("div", { klasa: "pt" }, "Koji model radi koji posao"),
      poslovi.length ? A.tabela([{ t: "Posao", f: function (p) { return POSAO[p] || p; } }, { t: "Model", f: function (p) {
        var staro = mod[p];
        var s = izbor(MODELI.concat(MODELI.some(function (x) { return x[0] === staro; }) ? [] : [[staro, staro]]), staro, function (v) {
          s.disabled = true;
          uradi("admin_ai_model", { p_posao: p, p_model: v }, "Model je promenjen", function () { mod[p] = v; staro = v; s.disabled = false; }, function () { s.value = staro; s.disabled = false; });
        }, "Model za " + (POSAO[p] || p));
        return s;
      } }], poslovi) : el("p", { klasa: "pad mu", tekst: "Nema podešenih modela." })),
      el("div", { klasa: "panel pad" }, el("p", { klasa: "mu", tekst: "Kvota po planu se menja u odeljku „Planovi i promo“, a kvota i dopuna jedne firme na njenoj kartici › AI." }),
        el("div", { stil: "margin-top:10px" }, A.dugme("Planovi i promo", { klasa: "sm gh", na: function () { A.idi("planovi"); } }))));
    host.appendChild(el("div", { klasa: "two" }, levo, desno));
  }

  /* ——————————————————————————— GREŠKE I PODRŠKA ——————————————————————————— */
  var gTab = "Greške iz programa", gVerzija = "", pFilter = "otvoreni";
  A.registruj("greske", function (main) {
    main.appendChild(A.zaglavlje("Greške i podrška"));
    var panel = el("div", { klasa: "panel" }); main.appendChild(panel);
    panel.appendChild(kartice(["Greške iz programa", "Zahtevi podršci"], gTab, function (t) { gTab = t; A.osvezi(); }));
    var host = el("div", { klasa: "ugn" });
    if (gTab === "Greške iz programa") {
      var sel = el("select", { klasa: "in", "aria-label": "Verzija" });
      sel.addEventListener("change", function () { gVerzija = sel.value; A.osvezi(); });
      panel.appendChild(el("div", { klasa: "tools" }, sel)); panel.appendChild(host);
      A.ucitaj(host, function () { return A.rpc("admin_greske", { p_verzija: gVerzija || null }); }, function (d) {
        d = d || {};
        var pv = d.po_verziji || [], vz = {};
        pv.forEach(function (v) { if (v.verzija) vz[v.verzija] = (vz[v.verzija] || 0) + (Number(v.broj) || 0); });
        isprazni(sel);
        [["", "Sve verzije"]].concat(Object.keys(vz).map(function (v) { return [v, v + " (" + A.broj(vz[v]) + ")"]; })).forEach(function (o) {
          var op = el("option", { value: o[0], tekst: o[1] }); if (o[0] === gVerzija) op.selected = true; sel.appendChild(op);
        });
        var red = d.poslednje || [];
        if (!red.length) { host.appendChild(A.prazno("Još nema prijavljenih grešaka")); return; }
        host.appendChild(A.tabela([{ t: "Kada", m: 1, f: function (g) { return A.pre(g.kada); } },
          { t: "Verzija", f: function (g) { return [A.bd(g.verzija || "—", "mut"), g.kanal === "probni" ? " " : null, g.kanal === "probni" ? A.bd("probni", "warn") : null]; } },
          { t: "Gde", m: 1, f: function (g) { return [g.izvor, g.oznaka].filter(Boolean).join(" · "); } },
          { t: "Poruka", f: function (g) { return skrati(g.greska, 140); } }], red, { naKlik: prozorGreske }));
        if (pv.length) {
          var ukupno = zbir(pv.map(function (v) { return v.broj; })) || 1;
          var pad = el("div", { klasa: "pad", stil: "border-top:1px solid var(--line)" }, el("h3", { stil: "font-size:13.5px;margin-bottom:10px", tekst: "Ukupno po verziji" }));
          pv.forEach(function (v) {
            pad.appendChild(redTrake((v.verzija || "—") + " · " + (v.kanal || ""), A.broj(v.broj), (Number(v.broj) || 0) / ukupno * 100,
              el("small", { klasa: "mali", stil: "width:90px;text-align:right", tekst: A.pre(v.poslednja) })));
          });
          host.appendChild(pad);
        }
      });
    } else {
      panel.appendChild(el("div", { klasa: "tools" }, A.segment([["otvoreni", "Čekaju odgovor"], ["reseni", "Rešeni"], ["svi", "Svi"]], pFilter, function (v) { pFilter = v; A.osvezi(); })));
      panel.appendChild(host);
      A.ucitaj(host, function () { return A.rpc("admin_podrska", { p_otvoreni: pFilter === "svi" ? null : pFilter === "otvoreni" }); }, function (r) {
        r = r || [];
        if (!r.length) { host.appendChild(A.prazno(pFilter === "otvoreni" ? "Nijedan zahtev podršci ne čeka odgovor" : "Još nema zahteva podršci")); return; }
        var VRSTA = { greska: "Greška", predlog: "Predlog", trazim: "Traži" };
        host.appendChild(A.tabela([{ t: "Kada", m: 1, f: function (z) { return A.pre(z.kada); } },
          { t: "Ko", f: function (z) { return el("div", null, el("b", { tekst: z.firma || "—" }), z.mejl ? el("small", { klasa: "mali", stil: "display:block", tekst: z.mejl }) : null); } },
          { t: "Vrsta", f: function (z) { return A.bd(VRSTA[z.vrsta] || z.vrsta || "—", z.vrsta === "greska" ? "bad" : "mut"); } },
          { t: "Pitanje", f: function (z) { return skrati(z.opis, 120); } },
          { t: "Stanje", f: function (z) { return z.reseno ? A.bd("rešeno", "ok") : z.odgovor ? A.bd("odgovoreno", "info") : A.bd("čeka odgovor", "warn"); } }], r, { naKlik: prozorPodrske }));
      });
    }
  });
  function prozorGreske(g) {
    A.prozor({ naslov: "Izveštaj o grešci", sirok: true, telo: el("div", null, A.kv([["Kada", A.vreme(g.kada)], ["Verzija", (g.verzija || "—") + (g.kanal ? " · " + g.kanal : "")],
      ["Sistem", g.os], ["Gde", [g.izvor, g.oznaka].filter(Boolean).join(" · ")], ["Greška", el("span", { klasa: "prelom", tekst: g.greska || "—" })],
      ["Poruka korisnika", g.poruka_korisnika ? el("span", { klasa: "prelom", tekst: g.poruka_korisnika }) : null]]),
      g.stek ? el("div", { stil: "margin-top:12px" }, el("p", { klasa: "mali", stil: "margin-bottom:6px", tekst: "Tok poziva" }), el("pre", { klasa: "stek", tekst: g.stek })) : null) });
  }
  function prozorPodrske(z) {
    var odg = tekstPolje(z.odgovor || "", { rows: "5", maxlength: "5000", placeholder: "Napiši odgovor…" });
    var dug = [{ tekst: "Odustani" }];
    if (z.reseno) dug.push({ tekst: "Ponovo otvori", na: function () {
      return A.radnja("admin_podrska_resi", { p_id: z.id, p_odgovor: null, p_reseno: false }).then(function () { A.toast("Zahtev je ponovo otvoren"); A.osveziZnacke(); A.osvezi(); });
    } });
    var mejl = kvacicaMejla(z.adresa);
    dug.push({ tekst: "Sačuvaj odgovor i označi rešeno", klasa: "pri", na: function () {
      var tekst = odg.value.trim() || null, saMejlom = mejl.da();
      if (saMejlom && !tekst) throw new Error("Za mejl upiši odgovor.");
      return A.radnja("admin_podrska_resi", { p_id: z.id, p_odgovor: tekst, p_reseno: true }).then(function () {
        return saMejlom ? posaljiMejlKupcu({ p_podrska: z.id }).then(function (m) { return "Zahtev je rešen. " + m; }, function (g) { return "Zahtev je rešen, mejl nije upisan: " + g.message; }) : "Zahtev je rešen";
      }).then(function (poruka) { A.toast(poruka); A.osveziZnacke(); A.osvezi(); });
    } });
    var slika = z.ima_sliku ? el("div", null, el("div", { klasa: "sk", stil: "width:160px;height:100px" })) : "nema";
    A.prozor({ naslov: "Zahtev podršci", sirok: true, dugmad: dug, telo: el("div", null,
      el("p", { klasa: "mu", stil: "margin-bottom:6px", tekst: [z.firma, z.mejl, A.vreme(z.kada)].filter(Boolean).join(" · ") }),
      el("p", { klasa: "prelom", stil: "margin-bottom:14px;font-weight:600", tekst: z.opis || "—" }),
      A.kv([["Verzija", z.verzija], ["Sistem", z.os], ["Slika", slika],
        z.odgovoreno ? ["Odgovoreno", A.vreme(z.odgovoreno)] : null, z.poslatMejl ? ["Mejl kupcu", stanjeMejla(z.poslatMejl)] : null]),
      el("div", { stil: "margin-top:14px" }, polje("Tvoj odgovor", odg, true)), mejl.cvor) });
    if (z.ima_sliku) ucitajSlikuPodrske(z.id, slika);
  }

  /**
   * INFRA-15: MEJL MENI — zbirni mejl adminu (nov zahtev za Biblioteku, greška iz programa, poruka podršci, uplata uspela /
   * nije prošla), najviše jedan na 15 minuta, na adresu ovog admina. Prekidač važi samo za njega.
   */
  function crtajMejlMeni(host) {
    A.ucitaj(host, function () {
      return Promise.all([A.rpc("admin_mejl_stanje"), R.edge("mejlovi", { radnja: "stanje" }, true).then(function (x) { return (x && x.j) || {}; }, function () { return {}; })]);
    }, function (x) {
      var s = x[0] || {}, kljuc = x[1] && x[1].ok ? !!x[1].kljuc : null;
      var opis = el("small", { stil: "display:block", tekst: "Nov zahtev za Biblioteku, greška iz programa, poruka podršci, uplata uspela ili nije prošla — najviše jedan zbirni mejl na 15 minuta" + (s.adresa ? ", na " + s.adresa : "") + "." });
      var prek = A.prekidac(!!s.ukljuceno, function (da, b) {
        b.disabled = true;
        A.radnja("admin_mejl_meni", { p_ukljuceno: da }).then(function () {
          b.classList.toggle("on", da); b.setAttribute("aria-pressed", da ? "true" : "false");
          A.toast(da ? "Mejlovi tebi su uključeni" : "Mejlovi tebi su isključeni");
        }, javiGresku).then(function () { b.disabled = false; });
      }, "Mejl meni");
      var red = [s.na_cekanju ? A.bd("na čekanju: " + A.broj(s.na_cekanju), "warn") : null, s.poslednje_slanje ? sitno(" poslednji poslat " + A.pre(s.poslednje_slanje)) : null];
      host.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "fr", stil: "padding:14px 16px;gap:12px" },
        el("div", { stil: "flex:1;min-width:0" }, el("b", { tekst: "Mejl meni" }), opis, el("div", { stil: "margin-top:4px" }, red)), prek),
        kljuc === false ? el("div", { klasa: "pad", stil: "padding-top:0" }, napomena("Slanje mejlova još nije uključeno na serveru (nedostaje ključ za slanje). Do tada mejlovi čekaju u redu i ništa se ne gubi.", "warn")) : null,
        s.poslednja_greska ? el("div", { klasa: "pad", stil: "padding-top:0" }, napomena("Poslednji neuspeo mejl: " + s.poslednja_greska, "warn")) : null));
    });
  }

  /* ——————————————————————————— VERZIJE ——————————————————————————— */
  A.registruj("verzije", function (main) {
    main.appendChild(A.zaglavlje("Verzije programa", "Izdanja i ko je na kojoj verziji", A.dugme("Novo izdanje", { klasa: "pri", ikona: "plus", uskoro: "Izdanja pravi glavna sesija programa" })));
    var hI = el("div", { klasa: "ugn" }), hV = el("div", { klasa: "ugn" });
    main.appendChild(el("div", { klasa: "two" }, el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Izdanja", el("span", { klasa: "sp" }), el("small", { tekst: "sa GitHub-a" })), hI),
      el("div", { klasa: "panel" }, el("div", { klasa: "pt" }, "Firme po verziji", el("span", { klasa: "sp" }), el("small", { tekst: "poslednjih 90 dana" })), hV)));
    A.ucitaj(hI, function () {
      return fetch("https://api.github.com/repos/" + R.P.izdanja + "/releases?per_page=30", { headers: { accept: "application/vnd.github+json" } }).then(function (r) {
        if (!r.ok) { var g = new Error("GitHub nije vratio spisak izdanja (" + r.status + ")."); throw g; }
        return r.json();
      }, function () { var g = new Error("Nema veze sa GitHub-om."); g.bezVeze = true; throw g; });
    }, function (l) {
      l = (Array.isArray(l) ? l : []).filter(function (x) { return !x.draft; });
      if (!l.length) { hI.appendChild(A.prazno("Još nema objavljenih verzija")); return; }
      hI.appendChild(A.tabela([{ t: "Verzija", f: function (x) {
        var u = String(x.html_url || "");
        return /^https:\/\/github\.com\//.test(u) ? el("a", { href: u, target: "_blank", rel: "noopener noreferrer", klasa: "lnk", tekst: x.tag_name || x.name || "—" }) : el("b", { tekst: x.tag_name || "—" });
      } }, { t: "Kanal", f: function (x) { return x.prerelease ? A.bd("probni", "warn") : A.bd("stabilni", "ok"); } },
        { t: "Objavljena", m: 1, f: function (x) { return x.published_at ? A.datum(x.published_at) : null; } },
        { t: "Šta je novo", f: function (x) {
          var prva = String(x.body || "").split(/\r?\n/).map(function (s) { return s.replace(/^[#*\-\s]+/, "").trim(); }).filter(Boolean)[0];
          return skrati(prva || x.name || "", 120) || null;
        } },
        { t: "", r: 1, f: function (x) { return x.prerelease ? A.dugme("Pusti svima", { klasa: "sm gh", uskoro: "Izdanja pravi glavna sesija programa" }) : null; } }], l));
    });
    A.ucitaj(hV, function () { return A.rpc("admin_verzije"); }, function (r) {
      r = r || [];
      var po = {}, red = [];
      r.forEach(function (x) {
        var k = x.verzija || "nepoznata";
        if (!po[k]) { po[k] = { v: k, firmi: 0, racunara: 0, kanali: [] }; red.push(po[k]); }
        po[k].firmi += Number(x.firmi) || 0; po[k].racunara += Number(x.racunara) || 0; if (x.kanal) po[k].kanali.push(x.kanal);
      });
      if (!red.length) { hV.appendChild(A.prazno("Još nijedan računar nije javio verziju")); return; }
      var uk = zbir(red.map(function (x) { return x.firmi; })) || 1;
      var pad = el("div", { klasa: "pad" });
      red.forEach(function (x) {
        pad.appendChild(el("div", { stil: "display:flex;align-items:center;gap:10px;margin-bottom:12px" }, el("b", { stil: "width:64px;flex:none", tekst: x.v }),
          el("div", { klasa: "bar", stil: "flex:1" }, el("i", { stil: "width:" + Math.round(x.firmi / uk * 100) + "%" })),
          el("span", { klasa: "mu", stil: "min-width:120px;text-align:right", tekst: A.broj(x.firmi) + " " + mnozina(x.firmi, "firma", "firme", "firmi") + " · " + A.broj(x.racunara) + " rač." })));
      });
      pad.appendChild(el("p", { klasa: "mali", tekst: "Broje se računari koji nisu odjavljeni i javili su se u poslednjih 90 dana." }));
      hV.appendChild(pad);
    });
  });

  /* ——————————————————————————— OBAVEŠTENJA ——————————————————————————— */
  var JEZICI = [["en", "engleski"], ["hr", "hrvatski"], ["de", "nemački"], ["sl", "slovenački"], ["it", "italijanski"]];
  var PLAN_OB = [["projektovanje", "Lite"], ["pro", "Pro"], ["cnc", "Master"], ["mesecni", "Mesečna licenca"], ["godisnji", "Godišnja licenca"], ["trajna", "Trajna licenca"]];
  function komeTekst(o) {
    var v = o.kome_vrednost || [];
    if (o.kome === "svi") return "Svi";
    if (o.kome === "probni") return "Probni korisnici";
    if (o.kome === "plan") return "Plan: " + v.map(function (p) { return planNaziv(p) || p; }).join(", ");
    if (o.kome === "zemlja") return "Zemlje: " + v.join(", ");
    if (o.kome === "firme") return v.length + " " + mnozina(v.length, "firma", "firme", "firmi");
    return o.kome || "—";
  }
  A.registruj("obavestenja", function (main) {
    main.appendChild(A.zaglavlje("Obaveštenja", "Poruke koje korisnici vide u programu", A.dugme("Novo obaveštenje", { klasa: "pri", ikona: "plus", na: function () { prozorObavestenja(null); } })));
    var mejlHost = el("div"); main.appendChild(mejlHost);
    crtajMejlMeni(mejlHost);
    var host = el("div"); main.appendChild(host);
    A.ucitaj(host, function () { return A.rpc("admin_obavestenja"); }, function (r) {
      r = r || [];
      if (!r.length) { host.appendChild(A.prazno("Još nema poslatih obaveštenja", A.dugme("Novo obaveštenje", { klasa: "pri", ikona: "plus", na: function () { prozorObavestenja(null); } }))); return; }
      var ST = { nacrt: ["nacrt", "warn"], poslato: ["poslato", "ok"], povuceno: ["povučeno", "mut"] };
      host.appendChild(el("div", { klasa: "panel" }, A.tabela([{ t: "Poslato", m: 1, f: function (o) { return o.poslato ? A.datum(o.poslato) : null; } },
        { t: "Naslov", f: function (o) { return el("b", { tekst: (o.naslovi || {}).sr || "—" }); } },
        { t: "Kome", f: function (o) { return A.bd(komeTekst(o), "mut"); } },
        { t: "Gde se vidi", m: 1, f: function () { return "u programu"; } },
        { t: "Videlo", f: function (o) {
          if (o.stanje === "nacrt") return null;
          var pr = Number(o.primalaca) || 0, vi = Number(o.videlo) || 0, p = pr ? Math.round(vi / pr * 100) : 0;
          return el("div", { stil: "display:flex;align-items:center;gap:8px" }, el("div", { klasa: "bar", stil: "width:90px" }, el("i", { stil: "width:" + Math.min(100, p) + "%" })),
            el("span", { klasa: "mu", tekst: (pr ? p + "%" : "—") + " · " + A.broj(vi) + "/" + A.broj(pr) }));
        } },
        { t: "Stanje", f: function (o) { var s = ST[o.stanje] || [o.stanje, "mut"]; return A.bd(s[0], s[1]); } },
        { t: "", r: 1, f: function (o) {
          if (o.stanje === "nacrt") return el("span", { klasa: "akc" }, A.dugme("Izmeni", { klasa: "sm", na: function () { prozorObavestenja(o); } }),
            A.dugme("Pošalji", { klasa: "sm pri", na: function () { potvrdiSlanje(o.id, (o.naslovi || {}).sr, o.primalaca); } }));
          if (o.stanje === "poslato") return A.dugme("Povuci", { klasa: "sm dg", na: function () {
            A.opasno({ naslov: "Povuci obaveštenje", tekst: "„" + ((o.naslovi || {}).sr || "") + "“ više neće biti vidljivo u programu.", dugme: "Povuci", uspeh: "Obaveštenje je povučeno",
              na: function (r2) { return A.radnja("admin_obavestenje_povuci", { p_id: o.id }, r2); }, posle: A.osvezi });
          } });
          return null;
        } }], r, { naKlik: function (o) { if (o.stanje === "nacrt") prozorObavestenja(o); else prikaziObavestenje(o); } })));
    });
  });
  function prikaziObavestenje(o) {
    var n = o.naslovi || {}, t = o.tekstovi || {};
    var telo = el("div", null, A.kv([["Poslato", A.vreme(o.poslato)], ["Kome", komeTekst(o)], ["Videlo", A.broj(o.videlo) + " od " + A.broj(o.primalaca)]]));
    ["sr"].concat(JEZICI.map(function (j) { return j[0]; })).forEach(function (j) {
      if (!n[j] && !t[j]) return;
      telo.appendChild(el("div", { stil: "margin-top:14px" }, el("small", { klasa: "mali", tekst: j.toUpperCase() }), el("b", { stil: "display:block", tekst: n[j] || "—" }), el("p", { klasa: "prelom", tekst: t[j] || "—" })));
    });
    A.prozor({ naslov: "Obaveštenje", sirok: true, telo: telo });
  }
  function potvrdiSlanje(id, naslov, primalaca) {
    var n = Number(primalaca) || 0;
    A.potvrdi({ naslov: "Pošalji obaveštenje", dugme: "Pošalji", uspeh: "Obaveštenje je poslato",
      tekst: "„" + (naslov || "") + "“ — primalaca: " + A.broj(n) + " " + mnozina(n, "firma", "firme", "firmi") + "." +
        (n ? "" : " Nijedna firma trenutno ne odgovara izboru „Kome“.") + " Posle slanja se ne menja, može samo da se povuče.",
      na: function () { return A.radnja("admin_obavestenje_posalji", { p_id: id }); }, posle: A.osvezi });
  }
  var sveFirme = null;
  function prozorObavestenja(o) {
    o = o || {};
    var stanje = { id: o.id || null };
    var nas = o.naslovi || {}, tek = o.tekstovi || {}, vr = o.kome_vrednost || [];
    var nSr = unos({ maxlength: "200", value: nas.sr || "", placeholder: "Na primer: Nova verzija 1.3" });
    var tSr = tekstPolje(tek.sr, { rows: "4", maxlength: "4000", placeholder: "Kratko i jasno, bez stručnih izraza…" });
    var prevodi = {}, imaPrevod = false;
    var fgP = el("div", { klasa: "fg", stil: "margin-top:10px" });
    JEZICI.forEach(function (j) {
      var n = unos({ maxlength: "200", value: nas[j[0]] || "" }), t = tekstPolje(tek[j[0]], { rows: "3", maxlength: "4000" });
      if (nas[j[0]] || tek[j[0]]) imaPrevod = true;
      prevodi[j[0]] = { n: n, t: t, ime: j[1] };
      fgP.appendChild(polje("Naslov — " + j[1], n, true)); fgP.appendChild(polje("Tekst — " + j[1], t, true));
    });
    var det = el("details", { klasa: "prevodi", stil: "margin-top:12px" }, el("summary", { tekst: "Prevodi (en, hr, de, sl, it) — nije obavezno" }), fgP);
    if (imaPrevod) det.open = true;

    /* kome */
    var kome = izbor([["svi", "Svi"], ["plan", "Po planu"], ["probni", "Probni korisnici"], ["zemlja", "Po zemlji"], ["firme", "Izabrane firme"]], o.kome || "svi");
    var mesto = el("div", { stil: "margin-top:8px" });
    var planovi = {}, izabrane = {};
    if (o.kome === "plan") vr.forEach(function (p) { planovi[p] = true; });
    if (o.kome === "firme") vr.forEach(function (id) { izabrane[id] = true; });
    var zemlje = unos({ placeholder: "RS, HR, BA", value: o.kome === "zemlja" ? vr.join(", ") : "", stil: "text-transform:uppercase" });
    function crtajKome() {
      isprazni(mesto);
      if (kome.value === "plan") {
        PLAN_OB.forEach(function (p) {
          var c = el("input", { type: "checkbox" }); c.checked = !!planovi[p[0]];
          c.addEventListener("change", function () { planovi[p[0]] = c.checked; });
          mesto.appendChild(el("label", { klasa: "chk" }, c, p[1]));
        });
      } else if (kome.value === "zemlja") {
        mesto.appendChild(polje("Kodovi zemalja (dva slova, odvojeni zarezom)", zemlje, true));
      } else if (kome.value === "firme") {
        var q = unos({ placeholder: "Nađi firmu po imenu ili mejlu…", stil: "width:100%;margin-bottom:6px", "aria-label": "Pretraga firmi" });
        var broji = sitno("");
        var lista = el("div", { klasa: "lista-izbora" }, el("div", { klasa: "sk", stil: "width:60%;margin:12px" }));
        mesto.appendChild(q); mesto.appendChild(lista); mesto.appendChild(broji);
        var osveziBroj = function () { var n = Object.keys(izabrane).filter(function (k) { return izabrane[k]; }).length; broji.textContent = "Izabrano: " + n; };
        var crtajListu = function () {
          var t = q.value.trim().toLowerCase();
          isprazni(lista);
          var r = (sveFirme || []).filter(function (f) { return !t || String(f.naziv || "").toLowerCase().indexOf(t) >= 0 || String(f.mejl || "").toLowerCase().indexOf(t) >= 0 || izabrane[f.firma_id]; }).slice(0, 200);
          if (!r.length) lista.appendChild(el("p", { klasa: "mu", stil: "padding:10px", tekst: "Nema firmi za ovu pretragu." }));
          r.forEach(function (f) {
            var c = el("input", { type: "checkbox" }); c.checked = !!izabrane[f.firma_id];
            c.addEventListener("change", function () { izabrane[f.firma_id] = c.checked; osveziBroj(); });
            lista.appendChild(el("label", { klasa: "chk" }, c, el("span", { tekst: f.naziv || "—" }), el("small", { stil: "margin-left:auto;color:var(--mut)", tekst: f.mejl || "" })));
          });
          osveziBroj();
        };
        q.addEventListener("input", kasni(crtajListu, 200));
        (sveFirme ? Promise.resolve(sveFirme) : A.rpc("admin_firme", {}).then(function (r) { sveFirme = r || []; return sveFirme; })).then(crtajListu, function (g) {
          isprazni(lista).appendChild(el("p", { klasa: "greska", stil: "padding:10px", tekst: g.message }));
        });
      }
    }
    kome.addEventListener("change", crtajKome);
    crtajKome();
    var mejlom = el("input", { type: "checkbox", disabled: true });
    var gde = el("div", null, el("label", { klasa: "chk" }, el("input", { type: "checkbox", checked: true, disabled: true }), "U programu"),
      el("label", { klasa: "chk", title: "Slanje mejlom još nije napravljeno" }, mejlom, "I mejlom", uskoroOznaka()));
    var telo = el("div", null, el("div", { klasa: "fg" }, polje("Naslov (srpski)", nSr, true), polje("Tekst (srpski)", tSr, true)), det,
      el("div", { klasa: "fg", stil: "margin-top:14px" }, el("div", { klasa: "f" }, el("label", { for: kome.id = "obKome", tekst: "Kome" }), kome, mesto),
        el("div", { klasa: "f" }, el("label", { tekst: "Gde se vidi" }), gde)),
      napomena("Korisnik vidi obaveštenje na jeziku na kom koristi program. Ako za taj jezik nema prevoda, vidi engleski, a ako nema ni engleskog — srpski."));
    function prikupi() {
      var n = { sr: nSr.value.trim() }, t = { sr: tSr.value.trim() };
      if (!n.sr || !t.sr) throw new Error("Upiši naslov i tekst na srpskom.");
      JEZICI.forEach(function (j) {
        var p = prevodi[j[0]], a = p.n.value.trim(), b = p.t.value.trim();
        if (!a && !b) return;
        if (!a || !b) throw new Error("Za jezik „" + p.ime + "“ upiši i naslov i tekst (ili oba ostavi prazna).");
        n[j[0]] = a; t[j[0]] = b;
      });
      var k = kome.value, v = [];
      if (k === "plan") { v = Object.keys(planovi).filter(function (p) { return planovi[p]; }); if (!v.length) throw new Error("Izaberi bar jedan plan."); }
      if (k === "zemlja") {
        v = zemlje.value.toUpperCase().split(/[\s,;]+/).filter(Boolean);
        if (!v.length || v.some(function (z) { return !/^[A-Z]{2}$/.test(z); })) throw new Error("Upiši kodove zemalja sa po dva slova, na primer RS, HR.");
      }
      if (k === "firme") { v = Object.keys(izabrane).filter(function (id) { return izabrane[id]; }); if (!v.length) throw new Error("Izaberi bar jednu firmu."); }
      return { p_id: stanje.id, p_naslovi: n, p_tekstovi: t, p_kome: k, p_kome_vrednost: v, p_automatski: false };
    }
    function sacuvaj() {
      var args = prikupi();
      return A.radnja("admin_obavestenje_sacuvaj", args).then(function (r) { if (r && r.id) stanje.id = r.id; return { id: stanje.id, naslov: args.p_naslovi.sr }; });
    }
    A.prozor({ naslov: o.id ? "Izmeni nacrt obaveštenja" : "Novo obaveštenje", sirok: true, telo: telo, dugmad: [{ tekst: "Odustani" },
      { tekst: "Sačuvaj nacrt", na: function () { return sacuvaj().then(function () { A.toast("Nacrt je sačuvan"); A.osvezi(); }); } },
      { tekst: "Pošalji", klasa: "pri", na: function () {
        return sacuvaj().then(function (x) {
          A.osvezi();
          return A.rpc("admin_obavestenja").then(function (l) {
            var y = (l || []).filter(function (q) { return q.id === x.id; })[0];
            potvrdiSlanje(x.id, x.naslov, y ? y.primalaca : 0);
            return false;
          });
        });
      } }] });
  }

  /* ——————————————————————————— ZAŠTITA ——————————————————————————— */
  var VRSTA_SUMNJE = { integritet: ["Program je prijavio da je paket programa izmenjen", "visoka"], mamac: ["U programu je dirnuta zamka za kopiranje", "visoka"],
    debager: ["Program je pokrenut pod alatom za rastavljanje (debager)", "srednja"] };
  A.registruj("zastita", function (main) {
    main.appendChild(A.zaglavlje("Zaštita", "Sumnjive aktivnosti"));
    var host = el("div"); main.appendChild(host);
    A.ucitaj(host, function () { return A.rpc("admin_sumnje"); }, function (d) {
      d = d || {};
      var red = [];
      (d.iz_programa || []).forEach(function (s) {
        var v = VRSTA_SUMNJE[s.vrsta] || ["Prijava iz programa: " + (s.vrsta || "—"), "srednja"];
        var razl = (s.razlozi || []).filter(function (x) { return typeof x === "string"; }).slice(0, 3);
        red.push({ kada: s.kada, firme: s.firme || [], sta: v[0] + (razl.length ? " (" + razl.join(", ") + ")" : "") + (s.verzija ? ", verzija " + s.verzija : "") + (s.otisak ? ", računar " + s.otisak + "…" : ""),
          ozb: v[1], kljuc: s.id });
      });
      (d.isti_otisak || []).forEach(function (s) {
        red.push({ kada: s.poslednje, firme: (s.firme || []).map(function (n) { return { naziv: n }; }),
          sta: "Isti računar (" + s.oznaka + "…) koriste " + A.broj(s.naloga) + " " + mnozina(s.naloga, "nalog", "naloga", "naloga") + " u " + A.broj(s.firmi) + " " + mnozina(s.firmi, "firmi", "firme", "firmi"),
          ozb: Number(s.firmi) >= 2 ? "visoka" : "srednja", kljuc: "otisak:" + s.oznaka });
      });
      (d.isti_ip || []).forEach(function (s) {
        red.push({ kada: s.poslednje, firme: (s.firme || []).map(function (n) { return { naziv: n }; }),
          sta: "Sa iste adrese (" + s.oznaka + "…) prijavljeno " + A.broj(s.uredjaja) + " " + mnozina(s.uredjaja, "računar", "računara", "računara") + ", " + A.broj(s.naloga) + " " + mnozina(s.naloga, "nalog", "naloga", "naloga") + ", " + A.broj(s.firmi) + " " + mnozina(s.firmi, "firma", "firme", "firmi") + " u poslednjih 30 dana",
          ozb: Number(s.firmi) >= 2 ? "srednja" : "niska", kljuc: "ip:" + s.oznaka });
      });
      (d.napusteni || []).forEach(function (s) {
        red.push({ kada: s.napusten_od, firme: [{ id: s.firma_id, naziv: s.firma }],
          sta: "Računar „" + (s.uredjaj || "bez imena") + "“ se ne javlja od " + A.datum(s.poslednja_prijava) + " (licenca i dalje drži mesto)", ozb: "niska", kljuc: null });
      });
      red.sort(function (a, b) { return String(b.kada || "").localeCompare(String(a.kada || "")); });
      if (!red.length) { host.appendChild(A.prazno("Nema sumnjivih aktivnosti")); return; }
      var OZB = { visoka: "bad", srednja: "warn", niska: "mut" };
      host.appendChild(el("div", { klasa: "panel" }, A.tabela([{ t: "Kada", m: 1, f: function (r) { return r.kada ? A.pre(r.kada) : null; } },
        { t: "Firma", f: function (r) {
          if (!r.firme.length) return null;
          var d2 = el("div");
          r.firme.forEach(function (f, i) { if (i) d2.appendChild(document.createTextNode(", ")); d2.appendChild(f.id ? vezaFirme(f.id, f.naziv) : el("b", { tekst: f.naziv || "—" })); });
          return d2;
        } },
        { t: "Šta je primećeno", k: "sta" }, { t: "Ozbiljnost", f: function (r) { return A.bd(r.ozb, OZB[r.ozb]); } },
        { t: "", r: 1, f: function (r) {
          var jedna = r.firme.length === 1 && r.firme[0].id ? r.firme[0] : null;
          return el("span", { klasa: "akc" },
            jedna ? A.dugme("Pogledaj firmu", { klasa: "sm", na: function () { A.idi("firma", jedna.id); } }) : null,
            jedna && r.kljuc ? A.dugme("Blokiraj", { klasa: "sm dg", na: function () { blokiraj(jedna.id, jedna.naziv, A.osvezi); } }) : null,
            r.kljuc ? A.dugme("Odbaci sumnju", { klasa: "sm", na: function () {
              A.opasno({ naslov: "Odbaci sumnju", tekst: "Sumnja se sklanja sa spiska: " + r.sta + ".", dugme: "Odbaci", uspeh: "Sumnja je odbačena",
                na: function (razlog) { return A.radnja("admin_sumnja_odbaci", { p_sumnja: r.kljuc, p_razlog: razlog }, razlog); },
                posle: function () { A.osveziZnacke(); A.osvezi(); } });
            } }) : null);
        } }], red)));
    });
  });

  /* ——————————————————————————— ADMINI ——————————————————————————— */
  A.registruj("admini", function (main) {
    main.appendChild(A.zaglavlje("Admini", "Ko sme u ovaj panel", A.dugme("Uloge", { uskoro: "Uloge admina (podrška, Biblioteka) još nisu napravljene" }),
      A.dugme("Dodaj admina", { klasa: "pri", ikona: "plus", na: dodajAdmina })));
    var host = el("div"); main.appendChild(host);
    A.ucitaj(host, function () { return A.rpc("admin_admini"); }, function (r) {
      r = r || [];
      var tab = r.length ? el("div", { klasa: "panel" }, A.tabela([{ t: "Mejl", f: function (a) { return [el("b", { tekst: a.mejl || "—" }), a.ja ? " " : null, a.ja ? A.bd("ti", "info") : null]; } },
        { t: "Potvrda u dva koraka", f: function (a) { return a.kod ? A.bd("uključena", "ok") : A.bd("nije uključena", "bad"); } },
        { t: "Dodat", m: 1, f: function (a) { return a.dodat ? A.datum(a.dodat) : null; } },
        { t: "Poslednja prijava", m: 1, f: function (a) { return a.poslednja_prijava ? A.pre(a.poslednja_prijava) : null; } },
        { t: "", r: 1, f: function (a) {
          return a.ja ? null : A.dugme("Ukloni", { klasa: "sm dg", na: function () {
            A.opasno({ naslov: "Ukloni admina", tekst: (a.mejl || "Ova osoba") + " više neće moći da uđe u panel. Nalog i program ostaju.", dugme: "Ukloni", uspeh: "Admin je uklonjen",
              na: function (razlog) { return A.radnja("admin_admin_ukloni", { p_user: a.user_id }, razlog); }, posle: A.osvezi });
          } });
        } }], r)) : A.prazno("Još nema drugih admina");
      host.appendChild(tab);
      host.appendChild(el("p", { klasa: "note", stil: "margin-top:12px;display:inline-block", tekst: "Admin bez koda iz aplikacije ne može da uđe u panel." }));
    });
  });
  function dodajAdmina() {
    var m = unos({ type: "email", placeholder: "ime@primer.rs", autocomplete: "off" });
    A.prozor({ naslov: "Dodaj admina", telo: el("div", null, polje("Mejl naloga", m, true),
      napomena("Osoba prvo mora da ima nalog na sajtu. Pri prvom ulasku u panel uključuje kod iz aplikacije na telefonu.")),
      dugmad: [{ tekst: "Odustani" }, { tekst: "Dalje", klasa: "pri", na: function () {
        var v = m.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new Error("Upiši ispravan mejl.");
        A.opasno({ naslov: "Dodaj admina", tekst: v + " dobija pristup celom panelu: firme, plaćanja, Biblioteka i radnje.", dugme: "Dodaj admina", uspeh: "Admin je dodat",
          na: function (razlog) { return A.radnja("admin_admin_dodaj", { p_mejl: v }, razlog); }, posle: A.osvezi });
        return false;
      } }] });
  }

  /* ——————————————————————————— DNEVNIK RADNJI (samo čitanje) ——————————————————————————— */
  var fDnevnik = { trazi: "", vrsta: "", admin: "" };
  var VRSTE = [["", "Sve radnje"], ["licence", "Licence"], ["biblioteka", "Biblioteka"], ["blokade", "Blokade i odjave"], ["placanja", "Plaćanja"], ["ai", "AI"],
    ["promo", "Promo"], ["admini", "Admini"], ["obavestenja", "Obaveštenja"], ["podrska", "Podrška"], ["ostalo", "Ostalo"]];
  A.registruj("dnevnik", function (main) {
    main.appendChild(A.zaglavlje("Dnevnik radnji", "Ko je šta uradio u panelu. Ne može da se menja ni briše."));
    var trazi = unos({ placeholder: "Traži firmu, admina, radnju ili razlog…", value: fDnevnik.trazi, stil: "flex:1;min-width:160px", "aria-label": "Pretraga dnevnika" });
    trazi.addEventListener("input", kasni(function () { fDnevnik.trazi = trazi.value.trim(); ucitaj(); }, 350));
    var selA = el("select", { klasa: "in", "aria-label": "Admin" });
    selA.addEventListener("change", function () { fDnevnik.admin = selA.value; ucitaj(); });
    var host = el("div", { klasa: "ugn" });
    main.appendChild(el("div", { klasa: "panel" }, el("div", { klasa: "tools" }, trazi,
      izbor(VRSTE, fDnevnik.vrsta, function (v) { fDnevnik.vrsta = v; ucitaj(); }, "Vrsta radnje"), selA), host));
    var BOJA = { blokade: "bad", licence: "warn", biblioteka: "info", obavestenja: "vio", admini: "warn" };
    function ucitaj() {
      A.ucitaj(host, function () { return A.rpc("admin_dnevnik", { p_trazi: fDnevnik.trazi || null, p_vrsta: fDnevnik.vrsta || null, p_admin: fDnevnik.admin || null, p_koliko: 500 }); }, function (d) {
        d = d || {};
        var ad = (d.admini || []).slice(); if (fDnevnik.admin && ad.indexOf(fDnevnik.admin) < 0) ad.push(fDnevnik.admin);
        isprazni(selA);
        [["", "Svi admini"]].concat(ad.map(function (x) { return [x, x]; })).forEach(function (o) {
          var op = el("option", { value: o[0], tekst: o[1] }); if (o[0] === fDnevnik.admin) op.selected = true; selA.appendChild(op);
        });
        var r = d.redovi || [];
        if (!r.length) { host.appendChild(A.prazno(fDnevnik.trazi || fDnevnik.vrsta || fDnevnik.admin ? "Nijedna radnja ne odgovara filteru" : "Još nema zabeleženih radnji")); return; }
        host.appendChild(A.tabela([{ t: "Kada", m: 1, f: function (x) { return A.vreme(x.kad); } },
          { t: "Admin", f: function (x) { return el("b", { tekst: x.admin || "—" }); } },
          { t: "Radnja", f: function (x) { return A.bd(x.naziv || x.radnja, x.opasna ? "bad" : (BOJA[x.vrsta] || "mut")); } },
          { t: "Na kome ili čemu", f: function (x) { return x.firma_id ? vezaFirme(x.firma_id, x.nad || "firma") : (x.nad || null); } },
          { t: "Razlog", k: "razlog", m: 1 }], r));
      });
    }
    ucitaj();
  });
})();
