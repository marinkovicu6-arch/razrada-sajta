/*
 * RAZRADA — admin panel: BIBLIOTEKA (INFRA-11, 19.12.2026).
 * =========================================================
 * Uroš: „Biblioteka u panelu = isti kod kao ekran Biblioteke u programu." Zato ovde nema sopstvenog ekrana Biblioteke:
 *   1) posle ulaza sa kodom panel preuzme iz PRIVATNOG skladišta servera (bucket `biblioteka`, `panel/ekran-*.json`,
 *      čita samo admin) ekran Biblioteke iz programa (`public/biblioteka/…`, bajt-za-bajt) i spakovan kod kataloga
 *      (`izvor/mostPanela.ts` — servis, `faza1IzBaze`, `primeniSnimak`, dorade ekrana; sve iz programa);
 *   2) stavke sa servera (`admin_bib_sve`) idu kroz isti put kao u programu do pet skripti ekrana;
 *   3) ekran radi u okviru (`ekran/biblioteka/Katalog.dc.html`), a fajlove mu daje uslužni radnik (`sw-panela.js`)
 *      iz skladišta pregledača; odjava ga briše;
 *   4) „Sačuvaj" sa ekrana → spisak promena po šifri → server, svaka kroz `admin_radnja` (dnevnik radnji).
 * Dodaci admina (van ekrana, iznad okvira): Svi / Samo objavljene / Samo nacrti, traka Nacrt · Provereno · Objavljeno,
 * „Dodeli nalogu" i „Dodela" (osnovni paket, ko ima stavku, Ukini, verzija, „Objavi novu verziju").
 * Prekidač u redu ekrana = objavljeno; zvezdica = osnovni paket; „Arhiviraj" = povuci.
 */
(function () {
  "use strict";
  var A = window.ADMIN, R = A.R, P = R.P, el = A.el, isprazni = A.isprazni;
  var SKLADISTE = "razrada-panel-ekran";
  var paket = null;      // preuzet sadržaj (ekran + most) — samo u memoriji ove strane
  var mostUcitan = null; // obećanje da je `RAZRADA_BIBLIOTEKA_PANELA` spreman
  var filter = "Svi";
  /**
   * BIBLIOTEKA FIRME KAO KOD KUPCA (Uroš 20.12.2026: „da vidim istu biblioteku kao što je i on vidi … i da mogu da mu
   * uklonim bilo koju stavku"). Odeljak `biblioteka-firme/<id firme>` otvara ISTI ekran, samo sa stavkama koje ta firma
   * dobija (`admin_bib_firma_ekran`: objavljena verzija, kao u programu). Sadržaj se tu ne menja (to je Biblioteka za
   * sve); u traci je „Ukloni ovoj firmi" i spisak uklonjenih sa „Vrati". Lične stavke firme se ne prikazuju, samo broj.
   */
  var kupac = null; // { id, naziv, nivo, licnih, uklonjeno[] } dok je otvoren pregled jedne firme
  /** tekstovi stanja ekrana Biblioteke (panel je samo na srpskom, van tabele programa — `jeRazvoj` u popisu tekstova) */
  var TEKST = {
    // provera stavke (24.12.2026)
    nijeProverena: "Stavka nije označena kao proverena",
    provera: "Provera", provereno: "Provereno", neprovereno: "Nije provereno",
    oznaciProvereno: "Označi kao provereno", vratiNeprovereno: "Vrati na „Nije provereno“",
    proveriOkov: "Da li ste proverili okov i da li sve radi ispravno?",
    proveriStavku: "Da li ste proverili stavku i da li sve radi ispravno?",
    vratiNaslov: "Vratiti stavku na „Nije provereno“?",
    vratiTekst: "Ništa se ne povlači: firme koje već imaju stavku i dalje je imaju.",
    bezRadnika: "Ovaj pregledač ne može da prikaže ekran Biblioteke. Otvori panel u Chrome-u ili Edge-u.",
    bezRadnikaNaslov: "Ekran Biblioteke se ne otvara u ovom pregledaču",
    kopirajAdresu: "Kopiraj adresu",
    adresaKopirana: "Adresa je kopirana — nalepi je u Chrome ili Edge",
    adresaNijeKopirana: "Adresa nije kopirana — označi je i kopiraj ručno",
    // telefon (20.12.2026)
    naServeru: "na serveru",
    traziStavku: "Traži po nazivu ili šifri…",
    prikaziDelove: "Prikaži delove okova (napredno)",
    sve: "Sve", objavljene: "Objavljene", nacrti: "Nacrti",
    nemaPogodaka: "Nijedna stavka ne odgovara pretrazi.",
    prikaziJos: "Prikaži još",
    uvozPriprema: "Pripremam uvoz…",
    uvozBezEkrana: "Uvoz još ne može: ekran Biblioteke nije na serveru.",
    izmenaNaEkranu: "Mere, rupe, cene i ostale podatke stavke menjaš na ekranu Biblioteke, kad se učita.",
    // jedan klik → prava Biblioteka (24.12.2026)
    ucitavam: "Učitavam Biblioteku…", nazad: "Nazad", radnje: "Radnje", biblioteka: "Biblioteka",
    nijeUcitana: "Biblioteka se nije učitala", nijeUcitanaOpis: "Ispod je spisak stavki sa servera. Ništa nije izgubljeno.",
    nijePrikazana: "Ekran Biblioteke je preuzet, ali se nije prikazao.",
    pokusajPonovo: "Pokušaj ponovo", prikazujem: "Prikaži stavke", saSpiska: "još nije na serveru — sačuvaj je (Sačuvaj izmene).",
    uvoz: "Uvoz iz Excela", izvoz: "Izvoz u Excel",
    sifra: "Šifra", kategorija: "Kategorija", stanje: "Stanje", verzija: "Verzija", komeIde: "Kome ide",
    objavi: "Objavi", objavljeno: "Stavka je objavljena",
    objaviTekst: "Firme kojima je stavka namenjena dobijaju je pri sledećem otvaranju programa. Projekti koji koriste staru verziju ostaju isti dok korisnik ne prihvati novu.",
    firmeImaju: "firme imaju",
    // Biblioteka firme kao kod kupca (20.12.2026)
    bibFirme: "Biblioteka firme", firma: "Firma",
    licnih: "lične:", licnihSkriveno: "(ne prikazuju se)",
    izaberiKupac: "Ovo vidi firma. Izaberi stavku — ovde je „Ukloni ovoj firmi\u201c.",
    ukloniFirmi: "Ukloni ovoj firmi", ukloni: "Ukloni",
    ukloniDodeljeno: "je dodeljena ovoj firmi. Dodela se skida.",
    ukloniKupljeno: "je kupljena. Firmi se sklanja kao izuzetak; kupovina ostaje zapisana i stavka se vraća dugmetom „Vrati\u201c.",
    ukloniOsnovni: "je u osnovnom paketu. Sklanja se SAMO ovoj firmi (izuzetak); sve ostale firme je i dalje dobijaju.",
    ukloniPlan: "ide po planu firme. Sklanja se SAMO ovoj firmi (izuzetak); ostale firme na tom planu je i dalje dobijaju.",
    projektiOstaju: "Projekti u kojima je već korišćena ostaju isti.",
    // ritam programa: `desktop/ritamBiblioteke.js` (22.12.2026)
    kadNestaje: "Korisniku nestaje najkasnije za 2 minuta dok radi u programu, a odmah kad otvori Biblioteku ili se vrati u program. Ako je program ugašen ili bez interneta, nestaje pri sledećem pokretanju sa internetom. Starije verzije programa proveravaju na 10 minuta.",
    kadStize: "Vraćena stavka stiže korisniku isto tako: najkasnije za 2 minuta dok radi u programu, a starijim verzijama programa za 10 minuta.",
    nestajeKratko: "Korisniku nestaje za najviše 2 minuta (starija verzija programa: 10).",
    stizeKratko: "Korisniku stiže za najviše 2 minuta (starija verzija programa: 10).",
    ulaziU: "Ulazi u komplet", ulaziUVise: "Ulazi u komplete", bezDela: "Bez ovog dela program ih korisniku više ne nudi.",
    ukloniIKomplet: "Ukloni i njih", ukloniDeo: "Stavka je uklonjena, ali komplet nije:",
    uklonjenoIzuzetak: "Uklonjeno samo ovoj firmi — ostale je i dalje dobijaju",
    uklonjenoDodela: "Dodela je skinuta — firma više ne dobija stavku",
    uklonjeno: "Uklonjeno ovoj firmi", uklonjenoKada: "uklonjeno",
    uklonjenoNapomena: "Stavke iz osnovnog paketa, plana ili kupovine sklonjene samo ovoj firmi. „Vrati\u201c je vraća; program je dobija sam.",
    vrati: "Vrati", vraceno: "Stavka je vraćena firmi",
    modelStize: "3D model stiže sa servera…",
    modelNijeStigao: "3D model nije stigao sa servera. Otvori ovu karticu ponovo.",
    modelBezPrikaza: "Ovaj pregledač ne može da prikaže 3D model.",
    kupacBezIzmena: "Ovo je pregled kao kod firme — sadržaj stavke se menja u Biblioteci (za sve).",
  };

  /* ——— 1. ekran sa servera ——— */
  function storage(put, o) {
    return R.sesija().then(function (s) {
      if (!s) throw new Error("Prijava je istekla.");
      return fetch(P.supabase + "/storage/v1/" + put, {
        method: (o && o.metod) || "GET",
        headers: { apikey: P.javniKljuc, authorization: "Bearer " + s, "content-type": "application/json" },
        body: o && o.telo ? JSON.stringify(o.telo) : undefined,
      });
    }).then(function (r) {
      if (!r.ok) return r.text().then(function (t) { var g = new Error("Skladište: " + r.status + " " + t.slice(0, 160)); g.status = r.status; throw g; });
      return r;
    }, function (g) { if (g && g.status) throw g; var b = new Error("Nema veze sa serverom"); b.bezVeze = true; throw b; });
  }
  /**
   * SLIKE (20.12.2026, odluka glavne A): privatan bucket `biblioteka-slike` (piše i čita admin sa kodom). Slika sa ekrana
   * ide u memoriju; pri čuvanju stavke panel je šalje ovde pre stavke (ime = otisak sadržaja, ista slika = isti objekat).
   */
  function posaljiSliku(s) {
    return R.sesija().then(function (t) {
      if (!t) throw new Error("Prijava je istekla.");
      var b = atob(s.base64), u = new Uint8Array(b.length);
      for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return fetch(P.supabase + "/storage/v1/object/biblioteka-slike/" + s.put, {
        method: "POST", headers: { apikey: P.javniKljuc, authorization: "Bearer " + t, "content-type": s.tip }, body: u,
      });
    }).then(function (r) {
      if (r.ok) return;
      return r.text().then(function (t) {
        if (r.status === 409 || /already exists|Duplicate/i.test(t)) return; // već je na serveru
        throw new Error("Slika nije poslata: " + r.status + " " + t.slice(0, 120));
      });
    });
  }
  var TIP_SLIKE = { png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg" };
  /**
   * SLIKE TEK KAD SE VIDE (24.12.2026). Ranije je panel pre otvaranja ekrana preuzimao SVE slike (sa ručicama i dekorima
   * oko 200 MB). Sada pregledač traži samo sliku koju crta, uslužni radnik je nema pa pita panel (`slika-ekrana`), a panel
   * je preuzme prijavom admina i ostavi u skladištu; drugi put je tamo. Stavke van ekrana ne traže ništa (`STIL_SLIKA`).
   */
  var SLIKA_EKRANA = /^(?:biblioteka\/(?:dekori|okov|materijali|uredjaji)|dizajn-krila|teksture)\/[^/]+$/;
  var SLIKA_SERVERA = /^teksture\/[0-9a-f]{64}\.(?:png|jpe?g|webp)$/;
  var slikeUToku = {}; // ista slika na više mesta = jedno preuzimanje
  function objekatSlike(put) { return !SLIKA_EKRANA.test(put) ? null : SLIKA_SERVERA.test(put) ? put : (paket && paket.slike && paket.slike[put]) || null; }
  function slikaZaEkran(put) {
    var obj = objekatSlike(put);
    if (!obj) return Promise.resolve(false);
    if (slikeUToku[put]) return slikeUToku[put];
    var url = new URL("ekran/" + put, location.href);
    return (slikeUToku[put] = storage("object/authenticated/biblioteka-slike/" + obj).then(function (r) { return r.blob(); }).then(function (b) {
      return R.sesija().then(function (s) {
        if (!s) return false; // odjava usred preuzimanja briše skladište: ne pravi se ponovo
        return caches.open(SKLADISTE).then(function (c) {
          return c.put(url.origin + url.pathname, new Response(b, { headers: { "content-type": TIP_SLIKE[(put.split(".").pop() || "").toLowerCase()] || "application/octet-stream" } }));
        }).then(function () { return true; });
      });
    }).catch(function () { return false; }) // slike nema: ekran crta ikonicu, odnosno „Slika nedostaje"
      .then(function (ok) { delete slikeUToku[put]; return ok; }));
  }
  /**
   * MALE SLIČICE (25.12.2026): spisak i pločice traže `…?m`. Panel ih uzima iz paketa po kategoriji (do 150 sličica od
   * 256 px u jednom zahtevu, `izvor/napravi-slicice.mjs`), a ne sliku po sliku. Paketa nema, ili sličica nije u njemu →
   * puna slika kao i do sada. Uvećana slika i kartica stavke uvek traže punu.
   */
  var slicicaUPaketu = null, paketiSlicica = {};
  function adresaKesa(ime) { return new URL("ekran/_" + ime, location.href).href; }
  function uKes(ime, t) {
    return R.sesija().then(function (s) {
      if (!s) return; // odjava je obrisala skladište: ne pravi se ponovo
      return caches.open(SKLADISTE).then(function (c) { return c.put(adresaKesa(ime), new Response(t, { headers: { "content-type": /\.js$/.test(ime) ? TIP.js : TIP.json } })); });
    }).catch(function () { /* puno skladište */ });
  }
  /** odgovor iz skladišta pregledača, ili iz zaključane kopije posle odjave zbog neaktivnosti (`A.trezor`), ili null */
  function izKesa(ime) {
    return caches.open(SKLADISTE).then(function (c) {
      return c.match(adresaKesa(ime)).then(function (r) {
        if (r || !A.trezor) return r || null;
        return A.trezor.uzmi(ime).then(function (t) { return t == null ? null : uKes(ime, t).then(function () { return new Response(t); }); });
      });
    });
  }
  function uzmiJson(ime) { // iz skladišta pregledača, inače sa servera pa u skladište
    return izKesa(ime).then(function (r) {
      if (r) return r.json();
      return storage("object/authenticated/biblioteka/panel/" + ime).then(function (o) { return o.text(); }).then(function (t) {
        return uKes(ime, t).then(function () { if (A.trezor) A.trezor.stavi(ime, t); return JSON.parse(t); });
      });
    });
  }
  function pripremiSlicice(fajlovi) {
    var f = fajlovi.filter(function (o) { return /^slicice-spisak-[0-9a-f]+\.json$/.test(o.name); })[0];
    slicicaUPaketu = !f ? null : uzmiJson(f.name).then(function (j) {
      var gde = {}, paketi = (j && j.paketi) || {};
      Object.keys(paketi).forEach(function (ime) { if (/^slicice-[A-Za-z]+-[0-9a-f]+\.json$/.test(ime)) paketi[ime].forEach(function (k) { gde[k] = ime; }); });
      return gde;
    }).catch(function () { return {}; });
  }
  /** bajtovi sličice, ili null kad je nema ni u jednom paketu */
  function malaSlicica(put) {
    var obj = objekatSlike(put), k = obj && /([0-9a-f]{16})[0-9a-f]{48}\./.exec(obj);
    if (!k || !slicicaUPaketu) return Promise.resolve(null);
    return slicicaUPaketu.then(function (gde) {
      var ime = gde[k[1]];
      if (!ime) return null;
      if (!paketiSlicica[ime]) { paketiSlicica[ime] = uzmiJson(ime); paketiSlicica[ime].catch(function () { delete paketiSlicica[ime]; }); }
      return paketiSlicica[ime].then(function (j) {
        var b = j && j.slike && j.slike[k[1]];
        if (!b) return null;
        b = atob(b);
        var u = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
        return u.buffer;
      });
    }).catch(function () { return null; });
  }
  /**
   * SLIKA KOJE NEMA U PAKETIMA (31.12.2026: enterijer, uređaji, sve dodato posle izrade paketa). Prvi put mora puna; od nje se ovde napravi
   * sličica iste veličine kao u paketu, pa spisak ne raspakuje slike od 2.000 px.
   */
  function smanji(put) {
    if (!window.createImageBitmap || !window.OffscreenCanvas) return Promise.resolve(null);
    var url = new URL("ekran/" + put, location.href);
    return caches.open(SKLADISTE).then(function (c) { return c.match(url.origin + url.pathname); }).then(function (r) { return r && r.blob(); }).then(function (b) {
      return !b || b.size < 40000 ? null : createImageBitmap(b).then(function (s) {
        var k = Math.min(1, 256 / Math.max(s.width, s.height)), p = new OffscreenCanvas(Math.max(1, Math.round(s.width * k)), Math.max(1, Math.round(s.height * k)));
        p.getContext("2d").drawImage(s, 0, 0, p.width, p.height); s.close();
        return p.convertToBlob({ type: "image/webp", quality: 0.8 });
      }).then(function (m) { return m.arrayBuffer(); });
    }).catch(function () { return null; });
  }
  function slusajRadnika(e) {
    var d = e.data, kome = e.ports && e.ports[0];
    if (!d || typeof d["slika-ekrana"] !== "string" || !kome) return;
    var puna = function () { slikaZaEkran(d["slika-ekrana"]).then(function (ok) { kome.postMessage(ok); }); };
    if (!d.mala) return puna();
    var put = d["slika-ekrana"];
    malaSlicica(put).then(function (b) {
      if (b) return kome.postMessage(b);
      return slikaZaEkran(put).then(function (ok) { return ok ? smanji(put) : null; }).then(function (m) { if (m) kome.postMessage(m); else puna(); });
    });
  }
  /** pločica i sličica u redu spiska koje nisu blizu ekrana ne crtaju se, pa ni ne traže sliku */
  var STIL_SLIKA = '[data-km-red][data-slicica-okvir]{content-visibility:auto;contain-intrinsic-height:auto 160px}'
    + "[data-km-red] div:has(>[data-slicica]:only-child){content-visibility:auto}";
  /**
   * `pic-img` ekrana dobija adresu tek kad uđe u vidljivi deo spiska (`loading=lazy` povlači i 2.500 px unapred). Red koji
   * posle promene kategorije pokazuje drugu stavku prvo ostane bez slike: inače bi do učitavanja stajala tuđa slika.
   */
  var SLIKA_CRTA = "if (ok) { if (this._img.getAttribute('src') !== s)";
  function cuvarVidljivih() { // ide u okvir kao tekst, pa ne sme da koristi ništa spolja
    if (!window.IntersectionObserver) return;
    var o = new IntersectionObserver(function (l) {
      l.forEach(function (x) { if (x.isIntersecting) { o.unobserve(x.target); x.target._vidi = true; x.target._sync(); } });
    }, { rootMargin: "200px", scrollMargin: "200px" });
    window.razradaKadSeVidi = function (e) { o.observe(e); };
  }
  /** slika u redu ili pločici spiska traži sličicu (`?m`); ako ne uspe, ista slika bez `?m` ide kao i do sada */
  var ADRESA_SLIKE = "const s = this.getAttribute('src') || '';";
  function malaAdresa() { // ide u okvir kao tekst
    window.razradaMala = function (e, s) {
      if (!/^\.\.?\/(?:teksture|dekori|okov|materijali|uredjaji|dizajn-krila)\/[^/?]+$/.test(s)) return s;
      if (!e.closest("[data-km-red]")) { // kartica stavke: dok velika slika stiže, vidi se ista mala iz spiska
        if (e._podloga !== s) {
          e._podloga = s;
          e.style.background = 'url("' + s + '?m") center/' + (e.getAttribute("fit") === "cover" ? "cover" : "contain") + " no-repeat";
          e._img.addEventListener("load", function () { if (e._podloga === s) e.style.background = ""; }, { once: true });
        }
        return s;
      }
      if (e._bezMale === s) return s;
      if (!e._cuvaMalu) {
        e._cuvaMalu = true;
        e._img.addEventListener("error", function () { var a = e._img.getAttribute("src") || ""; if (/\?m$/.test(a)) { e._bezMale = a.slice(0, -2); e._sync(); } });
      }
      return s + "?m";
    };
  }
  function slikeKadSeVide(ime, sadrzaj) {
    if (ime === "biblioteka/Katalog.dc.html") return sadrzaj.replace("</head>", function () { return "<style data-stil-slika>" + STIL_SLIKA + "</style></head>"; });
    if (ime === "biblioteka/pic-img.js" && sadrzaj.indexOf(SLIKA_CRTA) >= 0) return "(" + cuvarVidljivih + ")();\n(" + malaAdresa + ")();\n" + sadrzaj.replace(ADRESA_SLIKE, "const s = window.razradaMala(this, this.getAttribute('src') || '');").replace(SLIKA_CRTA, function () { return "if (ok && !this._vidi && window.razradaKadSeVidi) window.razradaKadSeVidi(this); else " + SLIKA_CRTA.slice(0, -1) + " && (this._img.removeAttribute('src'), true))"; });
    return sadrzaj;
  }
  /** šta je na serveru u `panel/` (ekran, paketi sličica, ključ trezora); jedno pitanje po otvaranju */
  var spisakPanela = null;
  function listaPanela() {
    if (!spisakPanela) {
      spisakPanela = storage("object/list/biblioteka", { metod: "POST", telo: { prefix: "panel/", limit: 100, sortBy: { column: "created_at", order: "desc" } } })
        .then(function (r) { return r.json(); }).then(function (l) { return l || []; });
      var zaboravi = function () { spisakPanela = null; };
      spisakPanela.then(function () { setTimeout(zaboravi, 60000); }, zaboravi);
    }
    return spisakPanela;
  }
  /**
   * EKRAN SE PREUZIMA JEDNOM (31.12.2026): 1,8 MB je išlo pri svakom otvaranju. Ime fajla je otisak sadržaja, pa isti ekran ostaje u skladištu
   * pregledača dok glavna ne otpremi nov: kod posebno (`_most-…js`, pregledač tada pamti i preveden kod), ostalo posebno (`_delovi-…json`).
   */
  var ekranStize = null;
  function preuzmiEkran() {
    if (paket) return Promise.resolve(paket);
    if (ekranStize) return ekranStize;
    ekranStize = listaPanela().then(function (spisak) {
      pripremiSlicice(spisak);
      var f = spisak.filter(function (o) { return /^ekran-[0-9a-f]+\.json$/.test(o.name); })[0];
      if (!f) { var g = new Error("NEMA_EKRANA"); g.nemaEkrana = true; throw g; }
      var h = /^ekran-([0-9a-f]+)/.exec(f.name)[1], delovi = "delovi-" + h + ".json", most = "most-" + h + ".js";
      return Promise.all([izKesa(delovi), izKesa(most)]).then(function (x) { return x[0] && x[1] ? x[0].json() : null; }).catch(function () { return null; }).then(function (j) {
        if (j && j.oblik === 1 && j.fajlovi) { j.mostIme = most; j.otisak = h; return j; }
        return storage("object/authenticated/biblioteka/panel/" + encodeURIComponent(f.name)).then(function (r) { return r.json(); }).then(function (j) {
          if (j) j.otisak = h;
          if (j && j.oblik === 1 && j.fajlovi && j.most) setTimeout(function () { zapamtiEkran(j, delovi, most, spisak); }, 4000); // posle prikaza, da upis ne koči otvaranje
          return j;
        });
      });
    }).then(function (j) {
      if (!j || j.oblik !== 1 || !j.fajlovi || !(j.most || j.mostIme)) throw new Error("Ekran Biblioteke na serveru nije ispravan.");
      najaviReact(j);
      paket = j;
      return j;
    });
    var kraj = function () { ekranStize = null; };
    ekranStize.then(kraj, kraj);
    return ekranStize;
  }
  function zapamtiEkran(j, delovi, most, spisak) {
    var bez = {};
    Object.keys(j).forEach(function (k) { if (k !== "most" && k !== "otisak") bez[k] = j[k]; });
    var t = JSON.stringify(bez), vazece = {};
    [delovi, most, "spisak", "otisci", GOTOVO, GOTOVE_SKRIPTE].concat(spisak.map(function (o) { return o.name; })).forEach(function (i) { vazece[i] = true; });
    var stavi = function (ime, tekst) { return uKes(ime, tekst).then(function () { return A.trezor ? A.trezor.stavi(ime, tekst) : null; }); };
    return (A.trezor ? A.trezor.ocisti(function (i) { return !!vazece[i]; }) : Promise.resolve()).then(function () { return stavi(most, j.most); }).then(function () { return stavi(delovi, t); });
  }
  /** React ekrana stiže sa druge adrese tek kad se okvir otvori; ovako kreće čim se zna koji je */
  function najaviReact(j) {
    try {
      var t = j.fajlovi["biblioteka/support.js"] || "";
      ["REACT", "REACT_DOM"].forEach(function (k) {
        var u = new RegExp("var " + k + '_URL = "(https://unpkg\\.com/[^"]+)"').exec(t);
        if (!u) return;
        var l = document.createElement("link");
        l.rel = "preload"; l.as = "script"; l.crossOrigin = "anonymous"; l.href = u[1];
        document.head.appendChild(l);
      });
    } catch (e) { /* stiže kao i do sada */ }
  }
  function ucitajMost(j) {
    if (mostUcitan) return mostUcitan;
    var skripta = function (adresa) {
      return new Promise(function (ok, ne) {
        var s = document.createElement("script"), nije = function () { ne(new Error("Kod Biblioteke se nije učitao.")); };
        s.src = adresa;
        s.onload = function () { window.RAZRADA_BIBLIOTEKA_PANELA ? ok(window.RAZRADA_BIBLIOTEKA_PANELA) : nije(); };
        s.onerror = nije;
        document.head.appendChild(s);
      });
    };
    var izTeksta = function () {
      return (j.most ? Promise.resolve(j.most) : izKesa(j.mostIme).then(function (r) { if (!r) throw new Error("Kod Biblioteke se nije učitao."); return r.text(); })).then(function (t) {
        var url = URL.createObjectURL(new Blob([t], { type: "text/javascript" })), kraj = function () { URL.revokeObjectURL(url); };
        var p = skripta(url);
        p.then(kraj, kraj);
        return p;
      });
    };
    // stalna adresa (daje je uslužni radnik iz skladišta): pregledač ne prevodi 5 MB koda svaki put
    mostUcitan = j.mostIme && navigator.serviceWorker && navigator.serviceWorker.controller ? skripta(adresaKesa(j.mostIme)).catch(izTeksta) : izTeksta();
    mostUcitan.catch(function () { mostUcitan = null; });
    return mostUcitan;
  }
  /**
   * PRIPREMA UNAPRED (31.12.2026): dok je admin na nekom drugom odeljku, ekran, kod i spisak stižu u pozadini, pa klik na Biblioteku ne čeka
   * mrežu. Uz uključenu štednju podataka se ne radi; greška se ne javlja, jer se pri otvaranju sve traži ponovo.
   */
  var unapred = false;
  window.addEventListener("admin:odeljak", function (e) {
    var ime = e.detail && e.detail.ime;
    if (unapred || !window.caches || ime === "biblioteka" || ime === "biblioteka-firme" || (navigator.connection && navigator.connection.saveData)) return;
    unapred = true;
    var miruje = function (f) { if (window.requestIdleCallback) requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 300); }, nista = function () { /* — */ };
    setTimeout(function () {
      radnik().catch(nista);
      A.sveStavke().catch(nista);
      preuzmiEkran().then(function (j) { miruje(function () { ucitajMost(j).catch(nista); }); }).catch(nista);
    }, 1200);
  });
  /**
   * Uslužni radnik daje okviru fajlove ekrana. Neki pregledači ga nemaju ili ga odbiju iako `sw-panela.js` stiže (20.12.:
   * pregledač u aplikaciji Claude — „An unknown error occurred when fetching the script"). Tada nema ekrana: jasna poruka
   * i adresa za Chrome/Edge (`bezRadnikaEkran`), ne sirova greška pregledača.
   */
  function bezRadnika() { var g = new Error(TEKST.bezRadnika); g.bezRadnika = true; return g; }
  function radnik() {
    if (!("serviceWorker" in navigator) || !window.caches) return Promise.reject(bezRadnika());
    if (navigator.serviceWorker.addEventListener && !radnik.slusa) { radnik.slusa = true; navigator.serviceWorker.addEventListener("message", slusajRadnika); if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages(); }
    // `?3`: radnik koji ume da traži i malu sličicu; pregledač sa starim radnikom ga ovako odmah zameni
    return navigator.serviceWorker.register("sw-panela.js?3", { scope: "./" })
      .then(function (r) { return Promise.all([navigator.serviceWorker.ready, noviRadnik(r)]); }, function () { throw bezRadnika(); });
  }
  /** čeka da nov radnik preuzme posao (najviše 5 s; posle toga ekran radi i sa starim, samo bez slika koje fale) */
  function noviRadnik(r) {
    var n = r && (r.installing || r.waiting);
    if (!n) return Promise.resolve();
    return new Promise(function (ok) {
      setTimeout(ok, 5000);
      n.addEventListener("statechange", function () { if (n.state === "activated" || n.state === "redundant") ok(); });
    });
  }
  var TIP = { html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8" };
  /** brz otisak teksta (53 bita): samo za „isti je kao prošli put", nije zaštita */
  function otisakTeksta(t) {
    var a = 0xdeadbeef, b = 0x41c6ce57;
    for (var i = 0; i < t.length; i++) { var z = t.charCodeAt(i); a = Math.imul(a ^ z, 2654435761); b = Math.imul(b ^ z, 1597334677); }
    return t.length + "-" + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  /** u skladište idu samo fajlovi koji su drugačiji nego prošli put (8 MB upisa je na sporom disku 2 s); `kljuc` = od čega su (`kljucPripreme`) */
  function upisiFajlove(svi, kljuc) {
    var popis = new URL("ekran/_otisci", location.href).href, novi = {};
    Object.keys(svi).forEach(function (ime) { novi[ime] = otisakTeksta(svi[ime]); });
    return caches.open(SKLADISTE).then(function (c) {
      return Promise.all([c.match(popis).then(function (r) { return r ? r.json() : {}; }), c.keys()]).then(function (x) {
        var stari = x[0] || {}, ima = {}, fajlovi = {};
        if (kljuc) novi._kljuc = kljuc;
        x[1].forEach(function (k) { ima[k.url] = true; });
        Object.keys(svi).forEach(function (ime) { if (stari[ime] !== novi[ime] || !ima[new URL("ekran/" + ime, location.href).href]) fajlovi[ime] = svi[ime]; });
        if (!Object.keys(fajlovi).length && stari._kljuc === novi._kljuc) return;
        // popis se briše pre upisa: prekinut upis ne sme da izgleda kao gotov
        return c.delete(popis).then(function () { return upisi(c, fajlovi); }).then(function () { return c.put(popis, new Response(JSON.stringify(novi), { headers: { "content-type": "application/json" } })); });
      });
    });
  }
  /** da li su fajlovi ekrana u skladištu već baš oni koji se traže */
  function naMestu(kljuc) {
    return caches.open(SKLADISTE).then(function (c) {
      return Promise.all([c.match(new URL("ekran/_otisci", location.href).href).then(function (r) { return r ? r.json() : {}; }), c.keys()]).then(function (x) {
        var ima = {}; x[1].forEach(function (k) { ima[k.url] = true; });
        return x[0]._kljuc === kljuc && Object.keys(x[0]).every(function (ime) { return ime === "_kljuc" || ima[new URL("ekran/" + ime, location.href).href]; });
      });
    }).catch(function () { return false; });
  }
  function upisi(c, fajlovi) {
    return Promise.resolve().then(function () {
      return Promise.all(Object.keys(fajlovi).map(function (ime) {
        var url = new URL("ekran/" + ime, location.href);
        var tip = TIP[(ime.split(".").pop() || "").toLowerCase()] || "text/plain; charset=utf-8";
        return c.put(url.origin + url.pathname, new Response(fajlovi[ime], { headers: { "content-type": tip, "cache-control": "no-store" } }));
      }));
    });
  }

  /**
   * OKVIR SLIČICE (Uroš 23.12.2026: slika „da bude lepo ispod" okvira, bez belih ćoškova). Ekran od 23.12. to već ima
   * (`data-slicica`, `public/biblioteka/pic-img.js`); stariji ekran sa servera ovde dobija ISTE izmene pre prikaza.
   * Čim se otpremi noviji ekran, ovo ne dira ništa. Test drži izmene istim kao u programu.
   */
  var OKVIR_CSS = '[data-slicica]{box-sizing:border-box;border:1px solid var(--bd);background-clip:padding-box!important;overflow:hidden}'
    + '[data-slicica="bez-ivice"]{border:0}'
    + '[data-slicica] pic-img{display:block;width:100%;height:100%}'
    + '[data-slicica] pic-img[fit="contain"]>img{box-sizing:border-box;padding:7%}'
    + '[data-slicica-okvir]{position:relative}'
    + '[data-slicica-okvir]::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inherit;pointer-events:none}';
  function ispraviOkvir(html) {
    if (html.indexOf("data-slicica") >= 0) return html;
    var ivica = "box-shadow:inset 0 0 0 1px var(--bd);";
    return [
      // uvećana slika, red spiska, zaglavlje kartice
      ['<div style="width:164px;height:164px;border-radius:8px;overflow:hidden;background:{{ pv.sw }};' + ivica, '<div data-slicica="" style="width:164px;height:164px;border-radius:8px;background:{{ pv.sw }};'],
      ['<div style="width:40px;height:40px;border-radius:8px;overflow:hidden;background:{{ r.sw }};' + ivica, '<div data-slicica="" style="width:40px;height:40px;border-radius:8px;background:{{ r.sw }};'],
      ['<div title="Klikni ili prevuci sliku" style="width:64px;height:64px;flex:none;border-radius:12px;overflow:hidden;background:{{ d.sw }};' + ivica, '<div data-slicica="" title="Klikni ili prevuci sliku" style="width:64px;height:64px;flex:none;border-radius:12px;background:{{ d.sw }};'],
      ['<div style="width:150px;height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden;">', '<div style="width:100%;height:100%;">'],
      ['<pic-img src="{{ r.img }}" fit="contain" style="width:36px;height:36px;display:block;">', '<pic-img src="{{ r.img }}" fit="{{ r.gFit }}" style="width:100%;height:100%;display:block;">'],
      ['<pic-img src="{{ d.img }}" fit="contain" style="width:58px;height:58px;display:block;">', '<pic-img src="{{ d.img }}" fit="contain" style="width:100%;height:100%;display:block;">'],
      // pločica
      ['<div style="border-radius:12px;overflow:hidden;cursor:pointer;background:var(--soft);box-shadow:{{ r.gRing }};', '<div data-slicica-okvir="" style="border-radius:12px;overflow:hidden;cursor:pointer;background:var(--soft);box-shadow:{{ r.gRing }};'],
      ['<div style="height:104px;background:{{ r.sw }};overflow:hidden;', '<div data-slicica="bez-ivice" style="height:104px;background:{{ r.sw }};'],
    ].reduce(function (h, x) { return h.split(x[0]).join(x[1]); }, html.replace("</head>", function () { return "<style data-stil-slicice>" + OKVIR_CSS + "</style></head>"; }));
  }

  /**
   * TELEFON (Uroš 24.12.2026: „malo ovu za telefon napravi da bude praktičnija za rad"). Raspored je u samom ekranu
   * (`data-tel`, 23.12.), ovde je samo ono što traži panel na telefonu, istom granicom (760 px): manje traka iznad spiska,
   * mete za prst od bar 40 px i polja od 16 px (manja telefon sam uveća pri dodiru, pa ekran „pobegne"). Bez novih boja.
   */
  var GLAVA = '[data-okno="lista"]>div:has(>[data-samo-tel])';
  var STIL_TELEFONA = "@media (max-width:760px){"
    // zaglavlje: „Nazad" i „Radnje"
    + "[data-admin-nazad],[data-admin-traka] button{height:40px!important}"
    // pretraga prva, ispod nje „Svi / Samo moje" i „Nova stavka" u jednom redu; naslov „Biblioteka" se ne ponavlja,
    // a „Sve je sačuvano" se vidi tek kad ima šta da se sačuva („Odbaci" i „Sačuvaj izmene" ostaju)
    + "[data-vrh]>div:first-child:not([data-trazi]){display:none!important}"
    + "[data-vrh]>[data-trazi]{order:-1!important;height:44px!important}"
    + "[data-vrh]>[data-pogled]{flex:1 1 180px!important;min-width:0!important}[data-vrh]>[data-pogled]~div{order:11}"
    + '[data-vrh]>div[style*="height: 34px"]:has(>svg){display:none!important}'
    + 'input:not([type="checkbox"]):not([type="radio"]),select,textarea{font-size:16px!important}'
    // zaglavlje spiska u jednom redu; broj stavki već piše u dnu spiska, a „+ Dodaj" nudi isto što i „Nova stavka" iznad
    // (kopija je „Dupliraj" u otvorenoj stavci, a Shop u panelu ne postoji)
    + GLAVA + "{flex-wrap:nowrap!important}" + GLAVA + ">[title]+div{display:none!important}"
    + GLAVA + ">div:has(>div:first-child:not([title])>svg){display:none!important}"
    + GLAVA + ">[data-samo-tel]{height:40px!important;flex:none!important}"
    + GLAVA + ">div>div[title]{height:36px!important;width:38px!important}"
    // filteri i njihove liste
    + GLAVA + "+div>div>div:first-child," + GLAVA + "+div>[data-delovi]{height:40px!important}"
    + GLAVA + "+div>div>div:nth-child(2){top:44px!important}"
    + GLAVA + "+div>div>div:nth-child(2)>div{height:42px!important;font-size:14px!important}"
    // otvorena stavka: „⋯", „×" i kartice
    + '[data-okno="det"] [title="Više"],[data-okno="det"] [title="Zatvori"]{width:40px!important;height:40px!important}'
    + "[data-kartice]>*>*{height:40px!important}"
    // kvadratić „Provereno": crtež ostaje isti, a meta je 40 px (red ga inače seče)
    + '[data-okno="lista"] [data-provera]{width:40px!important;height:40px!important;margin:-8px -8px -8px -13px!important}'
    + '[data-okno="lista"] div:has(>[data-provera]){overflow:visible!important}'
    + '[data-okno="det"] [data-provera]{height:40px!important;padding:0 14px 0 10px!important}}';
  function stilTelefona(html) { return html.replace("</head>", function () { return "<style data-stil-telefona>" + STIL_TELEFONA + "</style></head>"; }); }

  /* ——— 1b. 3D model stavke ——— */
  /**
   * 3D MODEL U KARTICI „3D model" (Uroš 23.12.2026: vidi se fotografija koja se okreće, a ne model). Ekran u tom tabu bez
   * programa crta samo fotografiju, a crtač programa (`ModelOkova3D.tsx`) traži fajl od Electrona, kog u panelu nema. Zato
   * panel sam: preuzme GLB iz privatne kofe `biblioteka-modeli` prijavom admina (ista politika kao za slike, samo admin sa
   * kodom), proveri da je to baš taj fajl (ime = otisak sadržaja) i nacrta ga preko fotografije. Izgled i kretnje su kao u
   * programu: ortogonalno, isti početni pogled, vuče se da se okrene, točkić ili dva prsta približavaju, dvoklik vraća.
   * Stavka bez modela ostaje na fotografiji. Radi i na starom i na novom ekranu, bez nove otpreme ekrana.
   */
  var KUTIJA_3D = '<div style="position:relative;flex:none;height:320px;border-radius:12px;background:var(--draw);';
  function oznaciMestoModela(html) {
    return html.split(KUTIJA_3D).join(KUTIJA_3D.replace("<div ", '<div data-model-panela="" '))
      .replace("</head>", function () { return "<style data-stil-modela>[data-model-panela][data-ima-model]>:not([data-model-sloj]){display:none!important}</style></head>"; });
  }
  /** stavka otvorena na ekranu → putanja njenog modela, ili null */
  function modelIzabrane(stanje) {
    try {
      var k = stanje.okvir.contentWindow.RAZRADA_KATALOG, cur = k && k.state && k.state.cur;
      var sifra = cur ? stanje.bp.sifraPoId(String(cur)) : null, s = sifra ? stanje.poSifri[sifra] : null, m = s && s.podaci && s.podaci.model3d;
      /* enterijer sa više modela: varijanta izabrana na ekranu, isti redosled kao `modeliEnterijera` */
      var svi = s && s.podaci && s.podaci.kategorija === "enterijer" && s.podaci.podaci && s.podaci.podaci.modeli, v = svi && svi[(k.state.entVar || {})[cur] || 0];
      if (v) m = { vrsta: "fajl", ref: v.ref };
      return m && m.vrsta === "fajl" && /^modeli\/[0-9a-f]{64}\.glb$/.test(m.ref) ? m.ref : null;
    } catch (e) { return null; }
  }
  /**
   * ŠTA JE NA MODELU GORE (25.12.2026: nožice su stajale naopako, ručke ležale). Pravilo je programsko (`core/okov3d/uspravanModel.ts`) i
   * stiže sa ekranom; ekran otpremljen pre toga ga nema, pa model stoji kao do sada, osa Z uvis. Vraća kuda idu X, Y i Z modela,
   * a četvrto je odakle se prvo gleda i koliko je svetlo iznad oka (ručica: spreda).
   */
  var Z_UVIS = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  function oseIzabrane(stanje, ref) {
    try {
      var s = stanje.poSifri[stanje.bp.sifraPoId(String(stanje.okvir.contentWindow.RAZRADA_KATALOG.state.cur))];
      return stanje.bp.oseModela(ref, s && s.podaci) || Z_UVIS;
    } catch (e) { return Z_UVIS; }
  }
  /** GLB → delovi po boji: temena u mm kao u programu (razmera čvora se ne primenjuje), okrenuta po `ose` */
  function citajGlb(b, ose) {
    ose = ose || Z_UVIS;
    var d = new DataView(b);
    if (b.byteLength < 28 || d.getUint32(0, true) !== 0x46546c67 || d.getUint32(4, true) !== 2 || d.getUint32(16, true) !== 0x4e4f534a) throw new Error("Nije GLB");
    var n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), poc = 28 + n;
    var VRSTA = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
    function niz(i, po) {
      var a = j.accessors[i], v = j.bufferViews[a.bufferView], V = VRSTA[a.componentType], od = poc + (v.byteOffset || 0) + (a.byteOffset || 0);
      if (!V || a.sparse || (v.byteStride && v.byteStride !== po * V.BYTES_PER_ELEMENT)) throw new Error("GLB oblik nije podržan");
      return new V(b.slice(od, od + a.count * po * V.BYTES_PER_ELEMENT));
    }
    function uvis(x) { for (var i = 0; i < x.length; i += 3) { var t = [x[i], x[i + 1], x[i + 2]]; for (var k = 0; k < 3; k++) x[i + k] = ose[0][k] * t[0] + ose[1][k] * t[1] + ose[2][k] * t[2]; } return x; }
    var delovi = [];
    (j.meshes || []).forEach(function (m) {
      m.primitives.forEach(function (p) {
        if (p.mode != null && p.mode !== 4) return;
        var mat = p.material != null && j.materials[p.material].pbrMetallicRoughness, c = (mat && mat.baseColorFactor) || [1, 1, 1, 1];
        var mesta = uvis(niz(p.attributes.POSITION, 3)), k = p.indices != null ? niz(p.indices, 1) : null, red = new Uint32Array(k ? k.length : mesta.length / 3);
        for (var i = 0; i < red.length; i++) red[i] = k ? k[i] : i;
        delovi.push({ mesta: mesta, normale: uvis(niz(p.attributes.NORMAL, 3)), red: red, boja: [c[0], c[1], c[2]] });
      });
    });
    if (!delovi.length) throw new Error("GLB je prazan");
    return delovi;
  }
  var BAJTOVI = {}; // preuzeti modeli ove strane (ref → obećanje); greška se ne pamti
  function bajtoviModela(ref) {
    if (!/^modeli\/[0-9a-f]{64}\.glb$/.test(ref)) return Promise.reject(new Error("Putanja modela nije ispravna"));
    if (!BAJTOVI[ref]) {
      BAJTOVI[ref] = storage("object/authenticated/biblioteka-modeli/" + ref).then(function (r) { return r.arrayBuffer(); }).then(function (b) {
        return crypto.subtle.digest("SHA-256", b).then(function (h) {
          var o = Array.prototype.map.call(new Uint8Array(h), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
          if ("modeli/" + o + ".glb" !== ref) throw new Error("Model nije onaj koji piše u stavci");
          return b;
        });
      });
      BAJTOVI[ref].catch(function () { delete BAJTOVI[ref]; });
    }
    return BAJTOVI[ref];
  }
  var MODELI = {}; // pročitani modeli ove strane, isto pravilo
  function uzmiModel(ref, ose) {
    var k = ref + String(ose || "");
    if (!MODELI[k]) {
      MODELI[k] = bajtoviModela(ref).then(function (b) { return citajGlb(b, ose); });
      MODELI[k].catch(function () { delete MODELI[k]; });
    }
    return MODELI[k];
  }
  /**
   * MOST ZA OKOV U RUPI (23.12.2026): kartica bušenja je kod programa i model traži kao od Electrona
   * (`app/studio/modeliVeznogOkova.ts`, `izMosta`). Ovde sme SAMO `bibliotekaModel`: sa `stanje`/`primeni` ili `katalog…`
   * taj kod bi mislio da radi u programu sa bazom.
   */
  window.razradaBaza = Object.assign(window.razradaBaza || {}, {
    bibliotekaModel: function (ref) {
      return bajtoviModela(ref).then(
        function (b) { return { ok: true, ref: ref, bajtovi: new Uint8Array(b) }; },
        function (g) { return { ok: false, razlog: String((g && g.message) || g) }; });
    },
  });
  /** okretanje, približavanje i kadar: čista računica (bez pregledača) */
  function pogledModela(delovi, odakle) {
    var o0 = (odakle && odakle.odakle) || [0.9, 0.75, 1], POCETNI_UGAO = { a: Math.atan2(o0[0], o0[2]), v: Math.acos(o0[1] / Math.hypot(o0[0], o0[1], o0[2])) };
    var min = [1 / 0, 1 / 0, 1 / 0], max = [-1 / 0, -1 / 0, -1 / 0];
    delovi.forEach(function (d) { for (var i = 0; i < d.mesta.length; i++) { var o = i % 3, x = d.mesta[i]; if (x < min[o]) min[o] = x; if (x > max[o]) max[o] = x; } });
    var c = [0, 1, 2].map(function (o) { return (min[o] + max[o]) / 2; }), r = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 || 1;
    var p = { a: POCETNI_UGAO.a, v: POCETNI_UGAO.v, zum: 1, pola: r, sredina: c };
    p.ose = function () {
      var sa = Math.sin(p.a), ca = Math.cos(p.a), sv = Math.sin(p.v), cv = Math.cos(p.v);
      return { desno: [ca, 0, -sa], gore: [-cv * sa, sv, -cv * ca], oko: [sv * sa, cv, sv * ca] };
    };
    /** ceo model staje u kadar, sa istim vazduhom (8 %) kao u programu */
    p.uKadar = function (odnos) {
      var o = p.ose(), x = 0, y = 0;
      for (var i = 0; i < 8; i++) {
        var t = [0, 1, 2].map(function (k) { return ((i >> k & 1) - 0.5) * (max[k] - min[k]); });
        x = Math.max(x, Math.abs(t[0] * o.desno[0] + t[1] * o.desno[1] + t[2] * o.desno[2]));
        y = Math.max(y, Math.abs(t[0] * o.gore[0] + t[1] * o.gore[1] + t[2] * o.gore[2]));
      }
      p.pola = Math.max(y, x / odnos) * 1.08 || 1;
    };
    p.okreni = function (dx, dy, visina) {
      p.a -= 2 * Math.PI * dx / visina;
      p.v = Math.max(0.001, Math.min(Math.PI - 0.001, p.v - 2 * Math.PI * dy / visina));
    };
    p.priblizi = function (k) { p.zum = Math.max(0.5, Math.min(8, p.zum * k)); };
    p.vrati = function (odnos) { p.a = POCETNI_UGAO.a; p.v = POCETNI_UGAO.v; p.zum = 1; p.uKadar(odnos); };
    /** matrica za crtanje (po kolonama) */
    p.matrica = function (odnos) {
      var o = p.ose(), h = p.pola / p.zum, w = h * odnos, q = r * 1.1, c = p.sredina;
      var red = [o.desno.map(function (x) { return x / w; }), o.gore.map(function (x) { return x / h; }), o.oko.map(function (x) { return -x / q; })];
      var m = [];
      for (var k = 0; k < 3; k++) m.push(red[0][k], red[1][k], red[2][k], 0);
      red.forEach(function (x) { m.push(-(x[0] * c[0] + x[1] * c[1] + x[2] * c[2])); });
      return new Float32Array(m.concat(1));
    };
    return p;
  }
  /** svetla kao u kartici programa: nebo odozgo, tamnije odozdo, i jedno sunce koje prati pogled */
  var SENKE = [
    "attribute vec3 m;attribute vec3 n;uniform mat4 P;varying vec3 v;void main(){v=n;gl_Position=P*vec4(m,1.);}",
    "precision mediump float;varying vec3 v;uniform vec3 b;uniform vec3 s;uniform vec3 o;void main(){vec3 n=normalize(v);" +
    "vec3 f=mix(vec3(.323,.366,.434),vec3(1.),n.y*.5+.5)*.637+vec3(.668*max(dot(n,s),0.));" +
    "float k=pow(max(dot(n,normalize(s+o)),0.),18.)*.1;vec3 c=clamp(b*.88*f+k,0.,1.);" +
    "gl_FragColor=vec4(mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c)),1.);}",
  ];
  function nacrtajModel(platno, delovi, odakle) {
    var w = platno.ownerDocument.defaultView, g = platno.getContext("webgl", { antialias: true, alpha: true });
    if (!g) return null;
    var prog = g.createProgram();
    SENKE.forEach(function (t, i) { var s = g.createShader(i ? g.FRAGMENT_SHADER : g.VERTEX_SHADER); g.shaderSource(s, t); g.compileShader(s); g.attachShader(prog, s); });
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS) || !g.getExtension("OES_element_index_uint")) return null;
    g.useProgram(prog);
    var am = g.getAttribLocation(prog, "m"), an = g.getAttribLocation(prog, "n"), u = {};
    ["P", "b", "s", "o"].forEach(function (k) { u[k] = g.getUniformLocation(prog, k); });
    function sadrzaj(vrsta, x) { var b = g.createBuffer(); g.bindBuffer(vrsta, b); g.bufferData(vrsta, x, g.STATIC_DRAW); return b; }
    var tela = delovi.map(function (d) { return { m: sadrzaj(g.ARRAY_BUFFER, d.mesta), n: sadrzaj(g.ARRAY_BUFFER, d.normale), r: sadrzaj(g.ELEMENT_ARRAY_BUFFER, d.red), k: d.red.length, b: d.boja }; });
    g.enableVertexAttribArray(am); g.enableVertexAttribArray(an); g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE);
    var p = pogledModela(delovi, odakle), ceka = 0;
    function odnos() { return Math.max(1, platno.clientWidth) / Math.max(1, platno.clientHeight); }
    function crtaj() {
      if (ceka) return;
      ceka = w.requestAnimationFrame(function () {
        ceka = 0;
        if (!platno.clientWidth) return;
        var o = p.ose().oko, s = [o[0] * 500, o[1] * 500 + (odakle ? odakle.svetloIznad : 400), o[2] * 500], l = Math.hypot(s[0], s[1], s[2]);
        g.viewport(0, 0, platno.width, platno.height);
        g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
        g.uniformMatrix4fv(u.P, false, p.matrica(odnos()));
        g.uniform3f(u.o, o[0], o[1], o[2]); g.uniform3f(u.s, s[0] / l, s[1] / l, s[2] / l);
        tela.forEach(function (t) {
          g.uniform3f(u.b, t.b[0], t.b[1], t.b[2]);
          g.bindBuffer(g.ARRAY_BUFFER, t.m); g.vertexAttribPointer(am, 3, g.FLOAT, false, 0, 0);
          g.bindBuffer(g.ARRAY_BUFFER, t.n); g.vertexAttribPointer(an, 3, g.FLOAT, false, 0, 0);
          g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, t.r); g.drawElements(g.TRIANGLES, t.k, g.UNSIGNED_INT, 0);
        });
      });
    }
    function mere() {
      var k = Math.min(2, w.devicePixelRatio || 1);
      platno.width = Math.max(1, Math.round(platno.clientWidth * k)); platno.height = Math.max(1, Math.round(platno.clientHeight * k));
      p.uKadar(odnos()); crtaj();
    }
    // prsti i miš: jedan vuče = okreće, dva = približavaju
    var prsti = {};
    function razmak() { var k = Object.keys(prsti).map(function (i) { return prsti[i]; }); return k.length === 2 ? Math.hypot(k[0].x - k[1].x, k[0].y - k[1].y) : 0; }
    platno.addEventListener("pointerdown", function (e) { prsti[e.pointerId] = { x: e.clientX, y: e.clientY }; try { platno.setPointerCapture(e.pointerId); } catch (g) { /* bez hvatanja vuče se unutar slike */ } platno.style.cursor = "grabbing"; });
    platno.addEventListener("pointermove", function (e) {
      var t = prsti[e.pointerId];
      if (!t) return;
      var pre = razmak(), dx = e.clientX - t.x, dy = e.clientY - t.y;
      t.x = e.clientX; t.y = e.clientY;
      if (pre) p.priblizi((razmak() || pre) / pre); else p.okreni(dx, dy, Math.max(1, platno.clientHeight));
      crtaj();
    });
    function pusti(e) { delete prsti[e.pointerId]; platno.style.cursor = "grab"; }
    platno.addEventListener("pointerup", pusti); platno.addEventListener("pointercancel", pusti);
    platno.addEventListener("wheel", function (e) { e.preventDefault(); p.priblizi(Math.pow(0.95, e.deltaY * (e.deltaMode ? 0.3 : 0.01))); crtaj(); }, { passive: false });
    platno.addEventListener("dblclick", function () { p.vrati(odnos()); crtaj(); });
    var posmatrac = w.ResizeObserver ? new w.ResizeObserver(mere) : null;
    if (posmatrac) posmatrac.observe(platno);
    mere();
    return function () {
      if (ceka) w.cancelAnimationFrame(ceka);
      if (posmatrac) posmatrac.disconnect();
      var x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext();
    };
  }
  /** drži model na njegovom mestu dok je tab „3D model" otvoren; `drziModel(null)` gasi */
  var krajModela = null;
  function drziModel(d, dajRef, dajOse) {
    if (krajModela) krajModela();
    krajModela = null;
    if (!d || !d.body) return;
    var w = d.defaultView, sad = null, ceka = 0;
    function skloni() { if (!sad) return; if (sad.kraj) sad.kraj(); if (sad.sloj.parentNode) sad.sloj.parentNode.removeChild(sad.sloj); sad.mesto.removeAttribute("data-ima-model"); sad = null; }
    function postavi() {
      var mesto = d.querySelector("[data-model-panela]"), ref = mesto ? dajRef() : null;
      if (sad && sad.mesto === mesto && sad.ref === ref && sad.sloj.parentNode === mesto) return;
      skloni();
      if (!ref) return;
      var ja = sad = { mesto: mesto, ref: ref, sloj: d.createElement("div"), kraj: null };
      ja.sloj.setAttribute("data-model-sloj", "stize");
      ja.sloj.style.cssText = "position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;padding:20px;text-align:center;font:600 12.5px Inter,system-ui,sans-serif;color:var(--mu);cursor:default";
      ja.sloj.textContent = TEKST.modelStize;
      // ekran ispod ne sme da vuče svoju fotografiju dok se okreće model
      ["pointerdown", "pointermove", "pointerup", "wheel", "dblclick"].forEach(function (t) { ja.sloj.addEventListener(t, function (e) { e.stopPropagation(); A.aktivnost(); }, { passive: true }); });
      mesto.setAttribute("data-ima-model", "");
      mesto.appendChild(ja.sloj);
      var ose = dajOse && dajOse(ref);
      uzmiModel(ref, ose).then(function (delovi) {
        if (sad !== ja) return;
        var platno = d.createElement("canvas");
        platno.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab";
        ja.sloj.textContent = ""; ja.sloj.appendChild(platno);
        ja.kraj = nacrtajModel(platno, delovi, ose && ose[3]);
        ja.sloj.setAttribute("data-model-sloj", ja.kraj ? "ima" : "nema");
        if (!ja.kraj) ja.sloj.textContent = TEKST.modelBezPrikaza;
      }).catch(function () { if (sad === ja) { ja.sloj.setAttribute("data-model-sloj", "nema"); ja.sloj.textContent = TEKST.modelNijeStigao; } });
    }
    var tik = setInterval(postavi, 400);
    var gleda = new w.MutationObserver(function () { if (!ceka) ceka = setTimeout(function () { ceka = 0; postavi(); }, 40); });
    gleda.observe(d.body, { childList: true, subtree: true });
    krajModela = function () { clearInterval(tik); clearTimeout(ceka); gleda.disconnect(); skloni(); };
    postavi();
  }

  /* ——— 2. stanje jednog otvaranja ——— */
  var st = null; // { bp, stavke, poSifri, okvir, izabrana, ... }

  function filterStavki(f) {
    if (f === "Samo objavljene") return function (s) { return s.objavljena != null && !s.povucena; };
    if (f === "Samo nacrti") return function (s) { return s.stanje !== "objavljeno"; };
    return function () { return true; };
  }
  /** stavke za ekran: sve sa servera (admin) ili samo one koje firma dobija (kupac) */
  function stavkeSaServera() {
    if (!kupac) return A.sveStavke();
    var k = kupac;
    return A.rpc("admin_bib_firma_ekran", { p_firma: k.id }).then(function (e) {
      e = e || {};
      k.naziv = e.firma || null; k.nivo = e.nivo || null; k.licnih = e.licnih || 0; k.uklonjeno = e.uklonjeno || [];
      // stari kod ekrana (pre „kupac") oznaku čita iz osnovni/planovi: isto značenje
      return (e.stavke || []).map(function (s) {
        var x = {}; Object.keys(s).forEach(function (p) { x[p] = s[p]; });
        x.osnovni = s.izvor === "osnovni"; x.planovi = s.izvor === "plan" ? [k.nivo || "plan"] : [];
        return x;
      });
    });
  }
  /**
   * DEKORI BEZ SLIKE (27.12.2026): paket ekrana otpremljen do 27.12. pri svakom sledećem otvaranju adresu slike sa servera
   * upiše od korena sajta (`/teksture/…`, 404). Izvor je ispravljen u `mostPanela.ts`; ovo ispravlja i takav stariji paket.
   */
  function ispraviAdreseSlika() {
    try {
      var k = "kat-utex-v6", t = localStorage.getItem(k) || "";
      if (t.indexOf('"/teksture/') >= 0) localStorage.setItem(k, t.split('"/teksture/').join('"../teksture/'));
    } catch (e) { /* bez skladišta: ekran crta boju */ }
  }
  A.otisakTeksta = otisakTeksta;
  A.kljucKesa = function () {
    return listaPanela().then(function (l) {
      if (!l.some(function (o) { return o.name === "kljuc-kesa.json"; })) return null;
      return storage("object/authenticated/biblioteka/panel/kljuc-kesa.json").then(function (r) { return r.json(); }).then(function (j) { return (j && j.kljuc) || null; });
    });
  };
  /**
   * ISTA BIBLIOTEKA SE NE SASTAVLJA PONOVO (31.12.2026). Od 3.400 stavki je ekran pri svakom otvaranju iznova pravio istih pet skripti, na
   * telefonu nekoliko sekundi. Rezultat se pamti uz ključ: verzija panela, ekran, spisak sa servera (stanje, provera, dodela, verzija svake
   * stavke), filter i dan (cena važi po datumu). Bilo šta drugačije → sve se sastavlja kao i do sada. Biblioteka firme se ne pamti.
   */
  var GOTOVO = "gotovo.json", GOTOVE_SKRIPTE = "gotove-skripte.json", VERZIJA_PANELA = (document.currentScript && document.currentScript.src) || "";
  function kljucPripreme(j, stavke) {
    return kupac || !j.otisak || !stavke.otisak ? null : [VERZIJA_PANELA, j.otisak, stavke.otisak, filter, new Date().toDateString()].join("|");
  }
  function uzmiGotovo(kljuc) {
    if (!kljuc) return Promise.resolve(null);
    return izKesa(GOTOVO).then(function (r) { return r && r.json(); }).then(function (g) {
      if (!g || g.kljuc !== kljuc || !g.kes) return null;
      return naMestu(kljuc).then(function (da) {
        if (da) return g;
        return izKesa(GOTOVE_SKRIPTE).then(function (r) { return r && r.json(); }).then(function (s) { if (!s || s.kljuc !== kljuc) return null; g.fajlovi = s.fajlovi; return g; });
      });
    }).catch(function () { return null; });
  }
  function zapamtiGotovo(kljuc, pr) {
    if (!kljuc || !pr.kes) return;
    setTimeout(function () {
      var kes = pr.kes(); if (!kes) return;
      var a = JSON.stringify({ kljuc: kljuc, kes: kes }), b = JSON.stringify({ kljuc: kljuc, fajlovi: pr.fajlovi });
      uKes(GOTOVE_SKRIPTE, b).then(function () { return uKes(GOTOVO, a); }).then(function () { return A.trezor ? A.trezor.stavi(GOTOVE_SKRIPTE, b).then(function () { return A.trezor.stavi(GOTOVO, a); }) : null; });
    }, 5000);
  }
  function pripremi() {
    // kod ekrana se priprema dok spisak još stiže
    return Promise.all([preuzmiEkran().then(function (j) { return ucitajMost(j).then(function (BP) { return [j, BP]; }); }), radnik(), stavkeSaServera()]).then(function (x) {
      var j = x[0][0], BP = x[0][1], stavke = x[2] || [], kljuc = kljucPripreme(j, stavke);
      return uzmiGotovo(kljuc).then(function (gotovo) {
        var bp = BP.napravi(stavke, j.paket, kupac ? { kupac: true } : undefined);
        return bp.pripremi(kupac ? function () { return true; } : filterStavki(filter), gotovo && gotovo.kes).then(function (pr) {
          ispraviAdreseSlika();
          var izKesaJe = gotovo && !Object.keys(pr.fajlovi).length; // ekran otpremljen pre 31.12. ne zna za keš i sastavi sve
          var fajlovi = {}, skripte = izKesaJe ? gotovo.fajlovi : pr.fajlovi;
          if (!skripte) return Promise.resolve(); // već u skladištu
          Object.keys(j.fajlovi).forEach(function (k) { fajlovi[k] = slikeKadSeVide(k, k === "biblioteka/Katalog.dc.html" ? stilTelefona(oznaciMestoModela(ispraviOkvir(j.fajlovi[k]))) : j.fajlovi[k]); });
          Object.keys(skripte).forEach(function (k) { fajlovi["biblioteka/" + k] = skripte[k]; });
          return upisiFajlove(fajlovi, kljuc).then(function () { if (!izKesaJe) zapamtiGotovo(kljuc, pr); });
        }).then(function () {
            var poSifri = {};
            stavke.forEach(function (s) { poSifri[s.sifra] = s; });
            return { BP: BP, bp: bp, stavke: stavke, poSifri: poSifri };
        });
      });
    });
  }

  /* ——— 3. promene sa ekrana → server ——— */
  function cekajOpasno(o) {
    return new Promise(function (ok) {
      var gotovo = false;
      A.opasno({
        naslov: o.naslov, tekst: o.tekst, dugme: o.dugme, uspeh: o.uspeh,
        na: function (razlog) { return o.na(razlog).then(function (r) { gotovo = true; ok(true); return r; }); },
      });
      // zatvoren prozor bez potvrde → promena se ne šalje
      var md = document.getElementById("mb");
      var pazi = setInterval(function () { if (!md.classList.contains("on")) { clearInterval(pazi); if (!gotovo) ok(false); } }, 250);
    });
  }
  /**
   * PROVERENO (Uroš 24.12.2026: „korisnicima šaljemo samo testiran i dobar okov"): `provereno` tekuće verzije sa servera je
   * jedino stanje kvadratića na ekranu i dela „Provereno" u traci. Menja se samo klikom uz pitanje, nikad uz objavu.
   * Server bez polja `provereno` (pre izmene INFRA) → kvadratića nema i sve radi po starom.
   */
  function imaProveru() { return !!st && st.stavke.some(function (s) { return s.provereno !== undefined; }); }
  function nijeProverena(s) { return imaProveru() && !!s && !s.provereno; }
  function oznaciProveru(stavke, da) {
    return A.radnja("admin_bib_provereno", { p_ids: stavke.map(function (s) { return s.id; }), p_da: da }).then(function () {
      stavke.forEach(function (s) {
        s.provereno = da ? new Date().toISOString() : null;
        if (s.stanje !== "objavljeno") s.stanje = da ? "provereno" : "nacrt";
      });
      return osveziStavke();
    });
  }
  function pitajProveru(s, da) {
    var okov = /^(okov|stavkaOkova|komplet|kombinacijaOkovaLib)$/.test(s.kategorija || "");
    A.potvrdi({ naslov: da ? (okov ? TEKST.proveriOkov : TEKST.proveriStavku) : TEKST.vratiNaslov, tekst: da ? s.naziv || s.sifra : TEKST.vratiTekst,
      dugme: da ? "Da, provereno" : "Da, vrati", na: function () { return oznaciProveru([s], da); }, posle: crtajEkran });
  }
  /** ekran ponovo pročita stanje provere (posle „Sačuvaj" izmenjena stavka postaje neproverena) */
  function crtajEkran() { try { st.okvir.contentWindow.RAZRADA_KATALOG.setState({}); } catch (e) { /* ekran nije otvoren */ } }
  function objavi(id, stanje) {
    if (imaProveru()) {
      if (nijeProverena(st.stavke.filter(function (s) { return s.id === id; })[0])) return Promise.reject(new Error(TEKST.nijeProverena));
      return A.radnja("admin_bib_stanje", { p_id: id, p_stanje: "objavljeno" });
    }
    var korak = stanje === "provereno" ? Promise.resolve() : A.radnja("admin_bib_stanje", { p_id: id, p_stanje: "provereno" });
    return korak.then(function () { return A.radnja("admin_bib_stanje", { p_id: id, p_stanje: "objavljeno" }); });
  }
  function posaljiPromenu(p) {
    var s = st.poSifri[p.sifra] || null;
    var lanac = Promise.resolve({ promenjeno: false, novo: false });
    if (p.podaci) {
      // slike stavke prvo (bucket `biblioteka-slike`), da firma nikad ne dobije stavku bez slike
      lanac = lanac.then(function (z) {
        return (st.bp ? st.bp.slikeZaOtpremu(p.podaci) : Promise.resolve([])).then(function (sl) {
          var r = Promise.resolve();
          sl.forEach(function (s) { r = r.then(function () { return posaljiSliku(s); }); });
          return r;
        }).then(function () { return z; });
      });
      lanac = lanac.then(function (z) {
        return A.radnja("admin_bib_sacuvaj", { p_id: s ? s.id : null, p_podaci: p.podaci, p_napomena: null }).then(function (r) {
          if (r && r.id && !s) s = { id: r.id, sifra: p.sifra, stanje: "nacrt", objavljena: null, povucena: false };
          return { promenjeno: true, novo: z.novo || (r && r.ishod === "novo"), ishod: r && r.ishod };
        });
      });
    }
    if (p.osnovni !== undefined) lanac = lanac.then(function (z) {
      if (p.osnovni && nijeProverena(s)) throw new Error(TEKST.nijeProverena);
      return A.radnja("admin_bib_osnovni", { p_id: s.id, p_da: !!p.osnovni }).then(function () { z.promenjeno = true; return z; });
    });
    if (p.objavljeno === true) lanac = lanac.then(function (z) {
      if (s.povucena) return A.radnja("admin_bib_povuci", { p_id: s.id, p_da: false }, "Vraćeno prekidačem na ekranu Biblioteke").then(function () { z.promenjeno = true; return z; });
      if (s.objavljena != null) return z;
      return objavi(s.id, s.stanje).then(function () { z.promenjeno = true; return z; });
    });
    var povuci = p.objavljeno === false || p.povuceno === true;
    if (povuci) lanac = lanac.then(function (z) {
      return cekajOpasno({
        naslov: "Povuci stavku", dugme: "Povuci", uspeh: "Stavka je povučena",
        tekst: "„" + (s.naziv || p.sifra) + "\" više ne stiže firmama. Projekti koji je već koriste ostaju isti.",
        na: function (razlog) { return A.radnja("admin_bib_povuci", { p_id: s.id, p_da: true }, razlog); },
      }).then(function (da) { if (da) z.promenjeno = true; else z.odustao = true; return z; });
    });
    if (p.povuceno === false && p.objavljeno !== true) lanac = lanac.then(function (z) {
      return A.radnja("admin_bib_povuci", { p_id: s.id, p_da: false }, "Vraćeno iz arhive na ekranu Biblioteke").then(function () { z.promenjeno = true; return z; });
    });
    return lanac;
  }
  function napraviMost(stanje) {
    var citanje = stanje.bp.mostCitanja();
    var most = {
      ucitaj: function () {
        try {
          var w = stanje.okvir.contentWindow, z = [];
          ["RAZRADA_OK_F1", "RAZRADA_MAT_F1", "RAZRADA_DEK_F1", "RAZRADA_KAN_F1", "RAZRADA_OST_F1"].forEach(function (k) { if (Array.isArray(w[k])) z = z.concat(w[k]); });
          stanje.bp.postaviStavkeEkrana(z);
        } catch (e) { /* okvir se baš menja */ }
        return stanje.bp.ucitaj(stanje.zahtev || null);
      },
      sacuvaj: function (novi, stari) {
        if (kupac) {
          setTimeout(function () { otvori(stanje.host, stanje.izabrana ? { sifra: stanje.izabrana } : null); }, 400);
          return Promise.resolve({ upisano: [], greske: [TEKST.kupacBezIzmena], neprosledjeno: [] });
        }
        cuvanje(true);
        return stanje.bp.sacuvaj(novi, stari).then(function (ishod) {
          var redom = Promise.resolve([]);
          ishod.promene.forEach(function (p) {
            redom = redom.then(function (sve) {
              return posaljiPromenu(p).then(function (z) { sve.push(z); return sve; }, function (g) { ishod.greske.push(p.sifra + ": " + (g.message || g)); return sve; });
            });
          });
          return redom.then(function (sve) {
            cuvanje(false);
            var novo = sve.some(function (z) { return z.novo; }), odustao = sve.some(function (z) { return z.odustao; });
            var promenjeno = sve.filter(function (z) { return z.promenjeno; }).length;
            if (ishod.greske.length) A.toast(ishod.greske.length === 1 ? "Nije sačuvano: " + ishod.greske[0] : "Nije sve sačuvano (" + ishod.greske.length + ")");
            else if (promenjeno) A.toast(sve.some(function (z) { return z.ishod === "nova-verzija"; }) ? "Sačuvano kao nova verzija (nacrt)" : "Sačuvano na serveru");
            // nova stavka, odustanak ili greška → ekran se ponovo puni sa servera, da pokazuje pravo stanje
            if (novo || odustao || ishod.greske.length) setTimeout(function () { otvori(stanje.host, stanje.zahtev); }, 400);
            else osveziStavke();
            return { upisano: [], greske: ishod.greske, neprosledjeno: ishod.neprosledjeno, odbijeno: ishod.odbijeno };
          });
        }, function (g) { cuvanje(false); return { upisano: [], greske: [String(g && g.message || g)], neprosledjeno: [] }; });
      },
      duplirajRedObrade: function () { return Promise.resolve({ ok: false, greska: "U panelu: dodaj red u tabeli bušenja pa sačuvaj." }); },
      tekstura: function () { A.toast("Slike dekora se u panelu još ne menjaju (Uskoro)"); },
      ukloniTeksturu: function () { A.toast("Slike dekora se u panelu još ne menjaju (Uskoro)"); },
    };
    Object.keys(citanje).forEach(function (k) { most[k] = citanje[k]; });
    if (!kupac && imaProveru()) {
      var red = function (id) { return stanje.poSifri[stanje.bp.sifraPoId(String(id))] || null; };
      most.proverenost = {
        je: function (id) { var s = red(id); return s ? !!s.provereno : null; },
        oznaci: function (ids, da) {
          return oznaciProveru(ids.map(red).filter(Boolean), da).then(function () { return { ok: true }; }, function (g) { return { ok: false, greska: g.message || String(g) }; });
        },
      };
    }
    return most;
  }
  function osveziStavke() {
    if (!st) return Promise.resolve();
    return stavkeSaServera().then(function (stavke) {
      st.stavke = stavke || [];
      st.poSifri = {};
      st.stavke.forEach(function (s) { st.poSifri[s.sifra] = s; });
      if (st.telefon) crtajTelefon(); else { crtajTraku(); crtajEkran(); }
    }, function () { /* traka ostaje do sledećeg pokušaja */ });
  }

  /* ——— 4. ekran preko celog prozora (Uroš 19.12.: „Biblioteka kad kliknem treba da se otvori samo ona", ne prozor u prozoru) ——— */
  var drzanje = 0, pracenje = 0, prekiniDorade = null;
  window.addEventListener("admin:odeljak", function (e) {
    var ime = e.detail && e.detail.ime;
    if (ime !== "biblioteka" && ime !== "biblioteka-firme") document.body.classList.remove("bib-ceo");
  });
  function drziMost(okvir, most) {
    clearInterval(drzanje);
    var kraj = Date.now() + 15000;
    drzanje = setInterval(function () {
      try { var w = okvir.contentWindow; if (w && w.RAZRADA_MOST !== most) w.RAZRADA_MOST = most; } catch (e) { /* — */ }
      if (Date.now() > kraj || !okvir.isConnected) clearInterval(drzanje);
    }, 4);
  }
  function korisnikEkrana() { return { znak: ((A.ja && A.ja.mejl) || "A").charAt(0).toUpperCase(), natpis: "Admin" }; }
  function pratiOkvir(stanje) {
    var okvir = stanje.okvir;
    okvir.addEventListener("load", function () {
      drziMost(okvir, stanje.most);
      var d; try { d = okvir.contentDocument; } catch (e) { return; }
      if (!d) return;
      if (prekiniDorade) prekiniDorade();
      stanje.BP.dorade.pripremi(A.tema(), korisnikEkrana());
      prekiniDorade = stanje.BP.dorade.drzi(d);
      drziModel(d, function () { return modelIzabrane(stanje); }, function (ref) { return oseIzabrane(stanje, ref); });
      // logo programa ima putanju od korena programa; na sajtu je u `logo/`
      var logo = function () {
        Array.prototype.forEach.call(d.querySelectorAll('img[src^="/logo/"]'), function (i) { i.src = "../../../logo/" + i.getAttribute("src").slice(6); });
      };
      logo(); setTimeout(logo, 800); setTimeout(logo, 2500);
      d.addEventListener("click", function (e) {
        // prekidač teme u zaglavlju ekrana menja temu panela (kao u programu)
        if (stanje.BP.dorade.klikNaTemu(e.target)) { e.preventDefault(); A.tema(A.tema() === "tamna" ? "svetla" : "tamna"); return; }
      }, true);
      ["pointerdown", "keydown", "wheel"].forEach(function (t) { d.addEventListener(t, A.aktivnost, { passive: true }); });
    });
    clearInterval(pracenje);
    pracenje = setInterval(function () {
      if (!okvir.isConnected) { clearInterval(pracenje); drziModel(null); if (prekiniDorade) { prekiniDorade(); prekiniDorade = null; } return; }
      zaglavlje(okvir);
      var cur = null;
      try { var k = okvir.contentWindow.RAZRADA_KATALOG; cur = k && k.state ? k.state.cur || null : null; } catch (e) { /* — */ }
      var sifra = cur ? stanje.bp.sifraPoId(String(cur)) : null;
      if (sifra !== stanje.izabrana) { stanje.izabrana = sifra; crtajTraku(); }
    }, 400);
  }
  /** zaglavlje ekrana: „‹ Nazad" vodi u panel, a u prazno mesto posle njega idu kontrole admina (`traka`) */
  function zaglavlje(okvir) {
    try {
      var d = okvir.contentDocument;
      var logo = d.querySelector("[data-logo-razrada]");
      var red = logo && logo.parentElement && logo.parentElement.parentElement;
      if (!red) return;
      Array.prototype.forEach.call(red.children, function (x) {
        if (!x.hasAttribute("data-admin-nazad") && /^‹?\s*Nazad$/.test((x.textContent || "").trim())) {
          x.setAttribute("data-admin-nazad", ""); x.style.display = "flex";
          x.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); nazad(); }, true);
        }
      });
      if (traka && traka.isConnected && traka.ownerDocument === d) return;
      var prazno = Array.prototype.filter.call(red.children, function (x) { return /flex:\s*1/.test(x.getAttribute("style") || "") && !x.children.length; })[0];
      if (!prazno) return;
      traka = d.createElement("div");
      traka.setAttribute("data-admin-traka", "");
      traka.style.cssText = "display:flex;align-items:center;gap:8px;min-width:0;flex-wrap:nowrap;overflow:hidden";
      prazno.style.minWidth = "0";
      prazno.appendChild(traka);
      crtajTraku();
    } catch (e) { /* okvir se baš menja */ }
  }
  window.addEventListener("admin:tema", function () {
    if (!st || !st.BP) return;
    st.BP.dorade.pripremi(A.tema(), korisnikEkrana());
  });

  /* ——— 5. kontrole admina u zaglavlju ekrana (stil ekrana Biblioteke, njegove boje i u svetloj i u tamnoj temi) ——— */
  var STANJA = { nacrt: "Nacrt", provereno: "Provereno", objavljeno: "Objavljeno" };
  var traka = null;
  function cuvanje() { /* ekran sam pokazuje „Sačuvaj izmene" / „Sve je sačuvano"; ishod javlja poruka na dnu */ }
  function u(tag, stil, tekst) { var x = traka.ownerDocument.createElement(tag); if (stil) x.style.cssText = stil; if (tekst != null) x.textContent = tekst; return x; }
  function dugmeEkrana(tekst, glavno, na, o) {
    o = o || {};
    var b = u("button", "height:32px;padding:0 12px;border-radius:9px;font:600 12.5px Inter,system-ui,sans-serif;cursor:pointer;white-space:nowrap;flex:none;" +
      (glavno ? "background:var(--pr);color:#fff;border:0;" : "background:var(--surf);color:var(--tx);border:1px solid var(--bd);"), tekst);
    b.type = "button";
    if (o.title) b.title = o.title;
    if (o.disabled) { b.disabled = true; b.style.opacity = ".45"; b.style.cursor = "default"; }
    b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (!b.disabled) na(); });
    return b;
  }
  function segEkrana(opcije, izabrana, na, zakljucano) {
    var s = u("div", "display:flex;gap:2px;padding:3px;border-radius:10px;background:var(--surf);box-shadow:0 0 0 1px var(--bd);flex:none");
    opcije.forEach(function (op) {
      var on = op === izabrana, zak = zakljucano && zakljucano(op);
      var b = u("button", "height:26px;padding:0 10px;border-radius:7px;border:0;font:600 12px Inter,system-ui,sans-serif;white-space:nowrap;" +
        (on ? "background:var(--pr);color:#fff;" : "background:transparent;color:var(--mu);") + (zak ? "opacity:.45;cursor:default;" : "cursor:pointer;"), op);
      b.type = "button";
      if (zak) b.disabled = true;
      b.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); if (!b.disabled && !on) na(op); });
      s.appendChild(b);
    });
    return s;
  }
  var BOJE_ZNACKE = { ok: "var(--oks);color:var(--ok)", info: "var(--prs);color:var(--pr)", bad: "var(--dgs);color:var(--dg)", mut: "var(--soft);color:var(--mu)", warn: "var(--wns);color:var(--wn)" };
  function znacka(tekst, vrsta) {
    return u("span", "font:600 11px Inter,system-ui,sans-serif;padding:3px 8px;border-radius:20px;white-space:nowrap;flex:none;background:" + BOJE_ZNACKE[vrsta || "mut"], tekst);
  }
  /**
   * PLANOVI (INFRA-12, 19.12.2026 — Uroš: „šta će da ide u demo paket, šta će da dolazi u Lite, Pro i Master"). Nivo je
   * isti kao na serveru (`bib_planovi.nivo`) i u licenci; imena su iz programa (`core/firma/dozvolePaketa.ts` IME_PAKETA).
   */
  var PLANOVI = [["proba", "Proba (demo)"], ["projektovanje", "Lite"], ["pro", "Pro"], ["cnc", "Master"]];
  var IME_PLANA = { proba: "Proba", projektovanje: "Lite", pro: "Pro", cnc: "Master" };
  function imenaPlanova(niz) { return (niz || []).map(function (n) { return IME_PLANA[n] || n; }).join(" · "); }
  /**
   * VIŠI PLAN IMA SVE ŠTO IMA NIŽI (INFRA-14, Uroš 20.12.2026: „Da, viši ima sve"): Proba < Lite < Pro < Master. Stavka data
   * jednom planu ide i svim višim; na serveru se pamti samo najniži (`infra14_m1_bib_planovi_nasledjivanje.sql`).
   */
  function redPlana(n) { for (var i = 0; i < PLANOVI.length; i++) if (PLANOVI[i][0] === n) return i; return -1; }
  function najniziPlan(niz) {
    var r = -1;
    (niz || []).forEach(function (n) { var i = redPlana(n); if (i >= 0 && (r < 0 || i < r)) r = i; });
    return r < 0 ? null : PLANOVI[r][0];
  }
  /** svi planovi koji stavku dobijaju: najniži dodeljen i svi iznad njega */
  function planoviSaVisim(niz) {
    var n = najniziPlan(niz);
    return n == null ? [] : PLANOVI.slice(redPlana(n)).map(function (p) { return p[0]; });
  }
  /** kome ide: [tekst, vrsta] — znacka (traka nad ekranom Biblioteke) ili A.bd (telefon, boje panela) */
  function komeOpis(s) {
    if (s.osnovni) return ["Osnovni paket", "ok"];
    if ((s.planovi || []).length) return [imenaPlanova(planoviSaVisim(s.planovi)) + (s.firmi ? " + " + s.firmi + (s.firmi === 1 ? " firma" : " firme") : ""), "info"];
    if (s.firmi) return [s.firmi + (s.firmi === 1 ? " firma" : " firme"), "info"];
    return ["Nije dodeljeno", "mut"];
  }
  function komeZnacka(s) { var k = komeOpis(s); return znacka(k[0], k[1]); }
  /**
   * ŠTA STAVKA KORISTI (po šifri, kroz ceo lanac: kombinacija → komplet → artikli, sistem fioke → vodilice, materijal…).
   * Plan se daje stavci ZAJEDNO sa tim stavkama: firma koja dobije „Šarku standard" bez kompleta i artikala ne bi mogla da je
   * postavi. Isto čitanje šifara kao u programu (veza je uvek šifra druge stavke).
   */
  function zavisnosti(s) {
    var nadjene = {}, red = [s];
    function hod(o) {
      if (!o || typeof o !== "object") return;
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (typeof v === "string") {
          var y = st.poSifri[v];
          if (y && y.id !== s.id && !nadjene[y.id]) { nadjene[y.id] = y; red.push(y); }
        } else hod(v);
      });
    }
    while (red.length) hod(red.pop().podaci);
    return Object.keys(nadjene).map(function (k) { return nadjene[k]; });
  }
  function izvozExcel() {
    A.izvozCsv("biblioteka-server", [
      { t: "Šifra", k: "sifra" }, { t: "Naziv", k: "naziv" }, { t: "Kategorija", k: "kategorija" }, { t: "Stanje", k: "stanje" },
      { t: "Verzija", k: "verzija" }, { t: "Objavljena verzija", v: function (r) { return r.objavljena == null ? "" : r.objavljena; } },
      { t: "Osnovni paket", v: function (r) { return r.osnovni ? "da" : "ne"; } }, { t: "Povučena", v: function (r) { return r.povucena ? "da" : "ne"; } },
      { t: "Planovi", v: function (r) { return imenaPlanova(planoviSaVisim(r.planovi)); } },
      { t: "Firmi", k: "firmi" },
    ], st.stavke);
    A.toast("Excel je pripremljen");
  }
  /** „‹ Nazad": iz pregleda firme u njenu karticu, inače na početnu panela (Uroš 24.12.2026) */
  function nazad() { if (kupac) A.idi("firma", kupac.id); else A.idi("pregled"); }
  function crtajTraku() {
    if (!traka || !traka.isConnected || !st) return;
    while (traka.firstChild) traka.removeChild(traka.firstChild);
    if (A.telefon()) { traka.appendChild(dugmeEkrana(TEKST.radnje, !!st.izabrana, radnjeTelefon)); return; }
    if (kupac) return crtajTrakuKupca();
    traka.appendChild(segEkrana(["Svi", "Samo objavljene", "Samo nacrti"], filter, function (f) {
      filter = f; otvori(st.host, st.izabrana ? { sifra: st.izabrana } : null);
    }));
    traka.appendChild(u("span", "width:1px;height:22px;background:var(--bd);flex:none"));
    var s = st.izabrana ? st.poSifri[st.izabrana] : null;
    if (!st.izabrana) {
      traka.appendChild(u("span", "font-size:12px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", "Izaberi stavku — ovde su objava i dodela nalozima."));
    } else if (!s) {
      traka.appendChild(u("span", "font-size:12px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", st.izabrana + " još nije na serveru — sačuvaj je (Sačuvaj izmene)."));
    } else {
      var objavljenaTekuca = s.objavljena != null && s.objavljena === s.verzija;
      var ime = u("div", "display:flex;flex-direction:column;min-width:0;max-width:220px;line-height:1.2");
      ime.appendChild(u("b", "font-size:12.5px;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", s.naziv || s.sifra));
      ime.appendChild(u("span", "font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis",
        s.sifra + " · v" + s.verzija + (s.objavljena != null && !objavljenaTekuca ? " (firme imaju v" + s.objavljena + ")" : "")));
      traka.appendChild(ime);
      traka.appendChild(komeZnacka(s));
      if (s.povucena) traka.appendChild(znacka("Povučena", "bad"));
      var seg = segEkrana(["Nacrt", "Provereno", "Objavljeno"], STANJA[s.stanje] || "Nacrt", function (izbor) {
        var cilj = { Nacrt: "nacrt", Provereno: "provereno", Objavljeno: "objavljeno" }[izbor];
        if (cilj !== "objavljeno" && imaProveru()) { crtajTraku(); if ((cilj === "provereno") !== !!s.provereno) pitajProveru(s, cilj === "provereno"); return; }
        var posao = cilj === "objavljeno" ? objavi(s.id, s.stanje) : A.radnja("admin_bib_stanje", { p_id: s.id, p_stanje: cilj });
        posao.then(function () { A.toast(cilj === "objavljeno" ? "Objavljeno — korisnici kojima je namenjena je dobijaju" : "Stanje: " + izbor); return osveziStavke(); },
          function (g) { A.toast(g.message || String(g)); crtajTraku(); });
      }, function (op) { return objavljenaTekuca && op !== "Objavljeno"; });
      seg.title = objavljenaTekuca ? "Objavljena verzija se ne menja: izmeni stavku i sačuvaj — nastaje nova verzija." : "Korisnici ne vide stavku dok nije objavljena.";
      traka.appendChild(seg);
      traka.appendChild(dugmeEkrana("Dodela", false, function () { dodela(s); }));
      traka.appendChild(dugmeEkrana("+ Dodeli nalogu", true, function () { dodeliNalogu(s); }));
    }
    traka.appendChild(u("span", "flex:1"));
    traka.appendChild(dugmeEkrana("Uvoz iz Excela", false, uvozExcel, { title: "Stavke iz šablona baze (.xlsx): prvo pregled, pa upis kao nacrt" }));
    traka.appendChild(dugmeEkrana("Izvoz u Excel", false, izvozExcel, { title: "Spisak stavki sa servera (stanje, verzija, kome ide)" }));
  }

  /* ——— 5b. Biblioteka firme kao kod kupca: Ukloni ovoj firmi / Uklonjeno · Vrati ——— */
  var IZVOR_KUPCA = { osnovni: ["Osnovni paket", "ok"], plan: ["Po planu", "info"], dodeljeno: ["Dodeljeno", "info"], kupljeno: ["Kupljeno", "warn"] };
  function izvorKupca(s) {
    var z = IZVOR_KUPCA[s.izvor] || [s.izvor || "—", "mut"];
    return [z[0] + (s.izvor === "plan" && kupac && kupac.nivo ? " " + (IME_PLANA[kupac.nivo] || kupac.nivo) : ""), z[1]];
  }
  function crtajTrakuKupca() {
    var k = kupac;
    var ime = u("div", "display:flex;flex-direction:column;min-width:0;max-width:230px;line-height:1.2;flex:none");
    ime.appendChild(u("b", "font-size:12.5px;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", TEKST.bibFirme + (k.naziv ? ": " + k.naziv : "")));
    ime.appendChild(u("span", "font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis",
      brojStavki(st.stavke.length) + " · " + TEKST.licnih + " " + A.broj(k.licnih || 0) + " " + TEKST.licnihSkriveno));
    traka.appendChild(ime);
    traka.appendChild(u("span", "width:1px;height:22px;background:var(--bd);flex:none"));
    var s = st.izabrana ? st.poSifri[st.izabrana] : null;
    if (!s) {
      traka.appendChild(u("span", "font-size:12px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", TEKST.izaberiKupac));
    } else {
      var o = u("div", "display:flex;flex-direction:column;min-width:0;max-width:200px;line-height:1.2");
      o.appendChild(u("b", "font-size:12.5px;color:var(--tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", s.naziv || s.sifra));
      o.appendChild(u("span", "font-size:11px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis", s.sifra + " · v" + s.objavljena));
      traka.appendChild(o);
      var z = izvorKupca(s);
      traka.appendChild(znacka(z[0], z[1]));
      var b = dugmeEkrana(TEKST.ukloniFirmi, false, function () { ukloniFirmi(s); });
      b.style.color = "var(--dg)";
      traka.appendChild(b);
    }
    traka.appendChild(u("span", "flex:1"));
    traka.appendChild(dugmeEkrana(TEKST.uklonjeno + " (" + (k.uklonjeno || []).length + ")", false, uklonjenoFirmi, { disabled: !(k.uklonjeno || []).length }));
  }
  /** pregled firme ponovo sa servera (stavka koja je uklonjena nestaje sa ekrana, vraćena se pojavljuje) */
  function ponovoKupac() {
    if (!st || !kupac) return;
    if (st.telefon) return otvoriTelefonKupca(st.host);
    otvori(st.host, null);
  }
  function tekstUklanjanja(s) {
    var ime = "„" + (s.naziv || s.sifra) + "\u201c";
    if (s.izvor === "dodeljeno") return ime + " " + TEKST.ukloniDodeljeno;
    if (s.izvor === "kupljeno") return ime + " " + TEKST.ukloniKupljeno;
    return ime + " " + (s.izvor === "plan" ? TEKST.ukloniPlan : TEKST.ukloniOsnovni);
  }
  /** delovi kompleta / kombinacije okova (šifre) — isto pravilo kao `delovi` u `desktop/baza/katalog.js` */
  function deloviStavke(p) {
    p = p || {};
    if (p.kategorija === "komplet") return (p.komponente || []).map(function (c) { return c.artikl; });
    if (p.kategorija === "kombinacijaOkovaLib") return (p.clanovi || []).map(function (c) { return c.sifra; });
    if (p.kategorija === "kombinacijaOkova") return [p.komplet].concat(Object.keys(p.izabrano || {}).map(function (x) { return p.izabrano[x]; }));
    return [];
  }
  /** stavke ove firme u koje `sifra` ulazi, i posredno (deo → komplet → kombinacija) */
  function uKompletima(sifra) {
    var red = [sifra], izlaz = [], ima = {};
    ima[sifra] = true;
    while (red.length) {
      var x = red.shift();
      ((st && st.stavke) || []).forEach(function (s) {
        if (ima[s.sifra] || deloviStavke(s.podaci).indexOf(x) < 0) return;
        ima[s.sifra] = true; izlaz.push(s); red.push(s.sifra);
      });
    }
    return izlaz;
  }
  function ukloniFirmi(s) {
    var k = kupac, kompleti = uKompletima(s.sifra), iNjih = null, dodatak = null;
    if (kompleti.length) {
      iNjih = el("input", { type: "checkbox", id: "ukloni-i-komplet" });
      iNjih.checked = true;
      dodatak = el("div", { klasa: "note", stil: "margin-bottom:12px;background:var(--warnbg);color:var(--warn)" },
        el("p", { tekst: (kompleti.length === 1 ? TEKST.ulaziU : TEKST.ulaziUVise) + " " + kompleti.map(function (x) { return "„" + (x.naziv || x.sifra) + "\u201c"; }).join(", ") + ". " + TEKST.bezDela }),
        el("label", { klasa: "chk", stil: "margin-top:6px" }, iNjih, document.createTextNode(" " + TEKST.ukloniIKomplet)));
    }
    A.opasno({ naslov: TEKST.ukloniFirmi, dugme: TEKST.ukloni, tekst: tekstUklanjanja(s) + " " + TEKST.projektiOstaju + " " + TEKST.kadNestaje, dodatak: dodatak,
      na: function (razlog) {
        return A.radnja("admin_bib_ukloni_firmi", { p_id: s.id, p_firma: k.id }, razlog).then(function (r) {
          var red = Promise.resolve();
          if (iNjih && iNjih.checked) kompleti.forEach(function (x) { red = red.then(function () { return A.radnja("admin_bib_ukloni_firmi", { p_id: x.id, p_firma: k.id }, razlog); }); });
          return red.then(function () {
            A.toast((r && r.nacin === "izuzetak" ? TEKST.uklonjenoIzuzetak : TEKST.uklonjenoDodela) + ". " + TEKST.nestajeKratko);
          }, function (g) { A.toast(TEKST.ukloniDeo + " " + (g.message || String(g))); });
        });
      },
      posle: ponovoKupac });
  }
  function uklonjenoFirmi() {
    var k = kupac;
    if (!k) return;
    var lista = el("div", { klasa: "panel" });
    (k.uklonjeno || []).forEach(function (s) {
      lista.appendChild(el("div", { klasa: "li" },
        el("div", { klasa: "nm" }, el("b", { tekst: s.naziv || s.sifra }), el("small", { tekst: s.sifra + " · " + TEKST.uklonjenoKada + " " + A.datum(s.kada) })),
        A.dugme(TEKST.vrati, { klasa: "sm", na: function () {
          return A.radnja("admin_bib_vrati_firmi", { p_id: s.id, p_firma: k.id }).then(function () {
            A.toast(TEKST.vraceno + ". " + TEKST.stizeKratko); A.zatvoriProzor(); ponovoKupac();
          }, function (g) { A.toast(g.message || String(g)); });
        } })));
    });
    A.prozor({ naslov: TEKST.uklonjeno, telo: el("div", null, el("p", { klasa: "note", stil: "margin-bottom:10px", tekst: TEKST.uklonjenoNapomena + " " + TEKST.kadStize }), lista),
      dugmad: [{ tekst: "Zatvori" }] });
  }
  /** rezervni spisak stavki firme — samo kad ekran Biblioteke ne može da se učita (`rezerva`) */
  function otvoriTelefonKupca(host) {
    var BP = st && st.BP ? st.BP : null;
    traka = null;
    document.body.classList.remove("bib-ceo");
    A.ucitaj(host, stavkeSaServera, function (stavke) {
      st = { host: host, telefon: true, BP: BP, stavke: stavke || [], poSifri: {}, izabrana: null };
      st.stavke.forEach(function (s) { st.poSifri[s.sifra] = s; });
      crtajTelefonKupca();
    });
  }
  function crtajTelefonKupca() {
    var host = st && st.host, k = kupac;
    if (!host || !host.isConnected || !k) return;
    isprazni(host);
    var koren = el("div", { klasa: "bib-tel" });
    koren.appendChild(el("button", { type: "button", klasa: "crumb", naclick: function () { A.idi("firma", k.id); } }, A.ic("back", 15), k.naziv || TEKST.firma));
    koren.appendChild(A.zaglavlje(TEKST.bibFirme, brojStavki(st.stavke.length) + " · " + TEKST.licnih + " " + A.broj(k.licnih || 0) + " " + TEKST.licnihSkriveno,
      A.dugme(TEKST.uklonjeno + " (" + (k.uklonjeno || []).length + ")", { na: uklonjenoFirmi, disabled: (k.uklonjeno || []).length ? null : true })));
    var trazi = el("input", { klasa: "in", type: "search", placeholder: TEKST.traziStavku, "aria-label": TEKST.traziStavku, autocomplete: "off" });
    koren.appendChild(el("div", { klasa: "tr" }, trazi));
    var lista = el("div", { klasa: "panel" });
    koren.appendChild(lista);
    function puni() {
      isprazni(lista);
      var q = bezKvacica(trazi.value.trim());
      var nadjene = st.stavke.filter(function (s) { return !q || bezKvacica((s.naziv || "") + " " + s.sifra).indexOf(q) >= 0; });
      if (!nadjene.length) { lista.appendChild(el("div", { klasa: "pad", stil: "color:var(--mut)", tekst: TEKST.nemaPogodaka })); return; }
      nadjene.slice(0, 200).forEach(function (s) {
        var z = izvorKupca(s);
        lista.appendChild(el("div", { klasa: "li" },
          el("div", { klasa: "nm" }, el("b", { tekst: s.naziv || s.sifra }), el("small", null, document.createTextNode(s.sifra + (s.kategorija ? " · " + s.kategorija : ""))),
            el("small", null, A.bd(z[0], z[1]))),
          A.dugme(TEKST.ukloni, { klasa: "sm dg", na: function () { ukloniFirmi(s); } })));
      });
    }
    var sat = 0;
    trazi.addEventListener("input", function () { clearTimeout(sat); sat = setTimeout(puni, 200); });
    puni();
    host.appendChild(koren);
  }

  /* ——— 5a. Uvoz iz Excela (dizajn: 1 · Fajl → 2 · Pregled → 3 · Potvrda); šablon i čitač kao u programu, upis kao NACRT ——— */
  var MENJA_UVOZ = { "novo": 1, "promenjena-cena": 1, "promenjeni-podaci": 1 };
  function koraciUvoza(k) {
    return el("div", { klasa: "steps" },
      el("span", { klasa: k === 1 ? "on" : "dn", tekst: "1 · Fajl" }),
      el("span", { klasa: k === 2 ? "on" : k > 2 ? "dn" : null, tekst: "2 · Pregled" }),
      el("span", { klasa: k === 3 ? "on" : null, tekst: "3 · Potvrda" }));
  }
  function preuzmiBajtove(bajtovi, ime) {
    var url = URL.createObjectURL(new Blob([bajtovi], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    var a = el("a", { href: url, download: ime, stil: "display:none" });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function uvozExcel() {
    if (!st || !st.BP) return;
    if (typeof st.BP.pregledUvoza !== "function") { A.toast("Uvoz traži noviji ekran Biblioteke na serveru (napravi-biblioteku.mjs)."); return; }
    var fajl = null;
    var ulaz = el("input", { type: "file", accept: ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", stil: "display:none" });
    var natpis = el("p", { stil: "margin-top:8px" }, el("b", { stil: "color:var(--ink)", tekst: "Prevuci Excel fajl ovde" }), document.createTextNode(" ili klikni da ga izabereš"));
    var zona = el("div", { klasa: "drop", role: "button", tabindex: "0", stil: "cursor:pointer" }, A.ic("up", 26), natpis);
    function izabran(f) {
      if (!f) return;
      if (!/\.xlsx$/i.test(f.name)) { A.toast("Treba Excel fajl (.xlsx), kao prazan primer tabele."); return; }
      fajl = f;
      isprazni(natpis).appendChild(el("b", { stil: "color:var(--ink)", tekst: f.name }));
      natpis.appendChild(document.createTextNode(" · " + Math.max(1, Math.round(f.size / 1024)) + " KB"));
      zona.style.borderColor = "var(--acc)";
    }
    zona.addEventListener("click", function () { ulaz.click(); });
    zona.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ulaz.click(); } });
    zona.addEventListener("dragover", function (e) { e.preventDefault(); zona.style.borderColor = "var(--acc)"; });
    zona.addEventListener("dragleave", function () { if (!fajl) zona.style.borderColor = ""; });
    zona.addEventListener("drop", function (e) { e.preventDefault(); izabran(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });
    ulaz.addEventListener("change", function () { izabran(ulaz.files && ulaz.files[0]); });
    var primer = A.dugme("Preuzmi prazan primer tabele", { klasa: "sm gh", na: function () {
      st.BP.prazanPrimer().then(function (b) { preuzmiBajtove(b, "RAZRADA-prazan-primer-uvoza.xlsx"); A.toast("Prazan primer je preuzet"); }, function (g) { A.toast(g.message || String(g)); });
    } });
    A.prozor({ naslov: "Uvoz iz Excela", sirok: true, telo: el("div", { id: "uvoz-1" }, koraciUvoza(1), zona, ulaz, el("p", { stil: "margin-top:12px" }, primer)), dugmad: [
      { tekst: "Odustani" },
      { tekst: "Dalje", klasa: "pri", na: function () {
        if (!fajl) throw new Error("Izaberi ili prevuci Excel fajl.");
        return fajl.arrayBuffer().then(function (b) { return st.BP.pregledUvoza(new Uint8Array(b), st.stavke); })
          .then(function (pr) { setTimeout(function () { uvozPregled(fajl.name, pr); }, 0); });
      } },
    ] });
  }
  function uvozPregled(ime, pr) {
    var ispravnih = pr.stavke.length, losih = pr.brojaci.greska;
    var telo = el("div", { id: "uvoz-2" }, koraciUvoza(2));
    var nadjeno = el("p", { stil: "margin-bottom:10px" }, document.createTextNode("Fajl "), el("b", { tekst: ime }), document.createTextNode(": nađeno "), el("b", { tekst: A.broj(pr.redovi.length) + " " + (pr.redovi.length === 1 ? "red" : "redova") }), document.createTextNode(". "));
    nadjeno.appendChild(document.createTextNode("Za uvoz " + ispravnih + " (novih " + pr.brojaci.novo + ", izmena " + pr.brojaci.promenjeno + "), bez promene " + pr.brojaci.bezPromene));
    if (losih) { nadjeno.appendChild(document.createTextNode(", ")); nadjeno.appendChild(el("b", { stil: "color:var(--bad)", tekst: losih + " sa greškom" })); }
    nadjeno.appendChild(document.createTextNode("."));
    telo.appendChild(nadjeno);
    if (pr.greskeFajla.length) {
      telo.appendChild(el("p", { stil: "margin:0 0 6px;font-weight:600;color:var(--bad)", tekst: "Greška u celom fajlu — ispravi u Excel-u pa uvezi ponovo; dok je ima, ništa se ne uvozi:" }));
      var ul = el("ul", { stil: "max-height:160px;overflow:auto;margin:0 0 10px;padding-left:18px;color:var(--bad)" });
      pr.greskeFajla.slice(0, 100).forEach(function (g) { ul.appendChild(el("li", { tekst: g })); });
      telo.appendChild(ul);
    }
    pr.upozorenja.forEach(function (u2) { telo.appendChild(el("p", { klasa: "note", tekst: u2 })); });
    var STATUS = { "novo": ["novo", "ok"], "promenjena-cena": ["izmena cene", "info"], "promenjeni-podaci": ["izmena", "info"], "bez-promene": ["bez promene", "mut"] };
    var redovi = pr.redovi.slice().sort(function (a, b) { return (b.greske.length ? 1 : 0) - (a.greske.length ? 1 : 0); });
    var omot = el("div", { stil: "max-height:340px;overflow:auto" });
    omot.appendChild(A.tabela([
      { t: "List · red", f: function (r) { return r.list + " · " + r.red; }, m: 1 },
      { t: "Naziv", f: function (r) { return r.naziv || "—"; } },
      { t: "Šifra", k: "sifra", m: 1 },
      { t: "Kategorija", f: function (r) { return r.kategorija || "—"; }, m: 1 },
      { t: "Greška", f: function (r) {
        if (r.greske.length) return el("b", { stil: "color:var(--bad)", tekst: r.greske.join(" · ") });
        var s = STATUS[r.status] || [r.status, "mut"];
        return A.bd(s[0], s[1]);
      } },
    ], redovi.slice(0, 500), { klasaReda: function (r) { return r.greske.length ? "err" : ""; } }));
    telo.appendChild(omot);
    if (pr.redovi.length > 500) telo.appendChild(el("p", { klasa: "note", tekst: "Prikazano prvih 500 redova (prvo oni sa greškom)." }));
    var dugmad = [{ tekst: "Nazad", na: function () { setTimeout(uvozExcel, 0); } }];
    if (ispravnih) dugmad.push({ tekst: losih ? "Uvezi samo ispravne (" + ispravnih + ")" : "Uvezi (" + ispravnih + ")", klasa: "pri", na: function () { setTimeout(function () { uvozPotvrda(ime, pr); }, 0); } });
    A.prozor({ naslov: "Uvoz iz Excela", sirok: true, telo: telo, dugmad: dugmad });
  }
  function uvozPotvrda(ime, pr) {
    var n = pr.stavke.length, losih = pr.brojaci.greska;
    var telo = el("div", { id: "uvoz-3" }, koraciUvoza(3),
      el("p", null, document.createTextNode("Uvozi se "), el("b", { tekst: brojStavki(n) }), document.createTextNode(" kao "), el("b", { tekst: "Nacrt" }), document.createTextNode("." + (losih ? " " + (losih === 1 ? "Red sa greškom se preskače." : "Redovi sa greškom (" + losih + ") se preskaču.") : ""))),
      el("p", { klasa: "note", stil: "margin-top:12px", tekst: "Nacrt ne vidi nijedan korisnik dok stavku ne objaviš i ne odrediš kome ide (osnovni paket, plan ili nalog)." }));
    A.prozor({ naslov: "Uvoz iz Excela", telo: telo, dugmad: [
      { tekst: "Nazad", na: function () { setTimeout(function () { uvozPregled(ime, pr); }, 0); } },
      { tekst: "Potvrdi uvoz", klasa: "pri", na: function () {
        return A.radnja("admin_bib_uvezi", { p_stavke: pr.stavke }).then(function (r) {
          var br = (r && r.broj) || {}, gr = (r && r.greske) || [];
          var upisano = (br.novo || 0) + (br["nova-verzija"] || 0) + (br.izmenjeno || 0);
          A.toast("Uvezeno kao nacrt: " + brojStavki(upisano) + (br.isto ? " · isto kao na serveru " + br.isto : "") + (gr.length ? " · server nije primio " + gr.length + " (" + gr.slice(0, 3).map(function (x) { return x.sifra + ": " + x.greska; }).join("; ") + ")" : ""));
          return osveziStavke();
        });
      } },
    ] });
  }

  /* ——— 6. Dodela ——— */
  function dodela(s) {
    var telo = el("div", null, A.ucitavanje());
    var p = A.prozor({ naslov: "Dodela · " + (s.naziv || s.sifra), telo: telo, sirok: true, dugmad: [{ tekst: "Zatvori" }] });
    function crtaj() {
      return A.rpc("admin_bib_stavka", { p_id: s.id }).then(function (d) {
        var red = d || {}, prava = (red.prava || []).filter(function (x) { return x.izvor === "dodeljeno" || x.izvor === "dodela" || !x.izvor; });
        isprazni(telo);
        telo.appendChild(el("h4", { tekst: "Kome ide", stil: "margin:0 0 8px" }));
        telo.appendChild(el("div", { klasa: "prag", stil: "justify-content:space-between" },
          el("div", null, el("b", { tekst: "Osnovni paket" }), el("br"), el("span", { tekst: "dobijaju je svi korisnici" })),
          A.prekidac(!!red.osnovni, function (da) {
            if (da && nijeProverena(s)) { A.toast(TEKST.nijeProverena); return crtaj(); }
            return A.radnja("admin_bib_osnovni", { p_id: s.id, p_da: da }).then(function () { A.toast(da ? "U osnovnom paketu" : "Izbačena iz osnovnog paketa"); osveziStavke(); return crtaj(); },
              function (g) { A.toast(g.message || String(g)); return crtaj(); });
          }, "Osnovni paket")));
        telo.appendChild(poPlanu(s, red, crtaj));
        telo.appendChild(A.dugme("Dodeli nalogu", { klasa: "pri", ikona: "plus", stil: "width:100%;height:40px;margin:6px 0 4px", na: function () { dodeliNalogu(s); } }));
        telo.appendChild(el("h4", { tekst: "Ko ima ovu stavku", stil: "margin:14px 0 8px" }));
        if (red.objavljena == null && (prava.length || red.osnovni)) telo.appendChild(el("p", { klasa: "note", stil: "margin-bottom:8px;background:var(--warnbg);color:var(--warn)", tekst: "Stavka još nikome nije stigla. Označi je kao proverenu i dodeli ponovo." }));
        if (red.osnovni) telo.appendChild(el("p", { stil: "color:var(--mut);margin-bottom:6px", tekst: "Svi korisnici, kroz osnovni paket." }));
        if ((red.planovi || []).length && !red.osnovni) {
          var poPl = red.firmiPoPlanu || {};
          telo.appendChild(el("p", { stil: "color:var(--mut);margin-bottom:6px", tekst: "Po planu: " + planoviSaVisim(red.planovi).map(function (n) {
            var b = poPl[n] || 0; return IME_PLANA[n] + " (" + b + (b === 1 ? " firma" : " firmi") + ")"; }).join(", ") + "." }));
        }
        if (!prava.length && !red.osnovni && !(red.planovi || []).length) telo.appendChild(el("p", { stil: "color:var(--mut)", tekst: "Još niko. Stavka nije nikome dodeljena." }));
        prava.forEach(function (f) {
          telo.appendChild(el("div", { klasa: "fr" }, el("span", { klasa: "dot ok" }),
            el("div", null, el("b", { tekst: f.naziv || f.firma }), el("br"), el("small", { tekst: "od " + A.datum(f.dodeljeno) })),
            el("span", { klasa: "sp", stil: "flex:1" }),
            A.dugme("Ukini", { klasa: "sm dg", na: function () {
              A.opasno({ naslov: "Ukini stavku firmi", dugme: "Ukini", uspeh: "Stavka je ukinuta",
                tekst: "„" + (s.naziv || s.sifra) + "\" se skida firmi „" + (f.naziv || f.firma) + "\" pri sledećem otvaranju programa. Projekti koji je koriste ostaju isti.",
                na: function (razlog) { return A.radnja("admin_bib_ukini", { p_id: s.id, p_firma: f.firma }, razlog); },
                posle: function () { osveziStavke(); dodela(s); } });
            } })));
        });
        telo.appendChild(el("h4", { tekst: "Verzija", stil: "margin:14px 0 8px" }));
        var radna = red.objavljena != null && red.verzija > red.objavljena;
        var poslednja = (red.verzije || []).filter(function (v) { return v.verzija === red.verzija; })[0];
        telo.appendChild(el("div", { klasa: "prag", stil: "justify-content:space-between" },
          el("div", null, el("b", { tekst: "v" + red.verzija }), document.createTextNode(poslednja ? " · poslednja izmena " + A.datum(poslednja.napravljeno) : ""),
            radna ? el("div", { stil: "font-size:12px;color:var(--mut)", tekst: "Firme imaju v" + red.objavljena + ". Nova verzija stiže kad je objaviš ili ponovo dodeliš." }) : null),
          A.dugme("Objavi novu verziju", { klasa: "sm", disabled: !radna, title: radna ? "" : "Prvo izmeni stavku na ekranu i sačuvaj — nastaje nova verzija.", na: function () {
            if (nijeProverena(s)) { A.toast(TEKST.nijeProverena); return; }
            A.potvrdi({ naslov: "Objavi v" + red.verzija, dugme: "Objavi", uspeh: "Nova verzija je objavljena",
              tekst: "Firme koje imaju ovu stavku dobijaju v" + red.verzija + " pri sledećem otvaranju programa. Projekti koji koriste staru ostaju isti dok korisnik ne prihvati novu.",
              na: function () { return objavi(s.id, red.stanje); }, posle: function () { osveziStavke(); dodela(s); } });
          } })));
        (red.verzije || []).length && telo.appendChild(A.tabela([
          { t: "Verzija", f: function (v) { return el("b", { tekst: "v" + v.verzija }); } },
          { t: "Napravljena", f: function (v) { return A.datum(v.napravljeno); }, m: 1 },
          { t: "Objavljena", f: function (v) { return v.objavljeno ? A.datum(v.objavljeno) : "—"; } },
          { t: "Napomena", f: function (v) { return v.napomena || "—"; }, m: 1 },
        ], red.verzije));
      }, function (g) { isprazni(telo).appendChild(A.greskaEkrana(g, crtaj)); });
    }
    crtaj();
    return p;
  }
  /** „Po planu": četiri prekidača; uključi = dodaj plan (bez razloga), isključi = skini (razlog, dnevnik) — zajedno sa onim što stavka koristi */
  function poPlanu(s, red, posle) {
    var najnizi = najniziPlan(red.planovi);
    var deo = zavisnosti(s);
    var saDelovima = el("input", { type: "checkbox", id: "plan-delovi" });
    saDelovima.checked = true;
    var kutija = el("div", { klasa: "panel pad", stil: "margin:8px 0 6px;padding:10px 12px" },
      el("b", { tekst: "Po planu" }), el("br"),
      el("span", { stil: "font-size:12px;color:var(--mut)", tekst: "Firme tog plana dobijaju stavku pri sledećem otvaranju programa. Viši plan dobija i sve iz nižeg. Kad firma promeni plan, menja se i šta dobija; projekti ostaju isti." }));
    var poPl = red.firmiPoPlanu || {};
    PLANOVI.forEach(function (p) {
      var nivo = p[0], broj = poPl[nivo] || 0;
      var prekoNizeg = najnizi != null && redPlana(najnizi) < redPlana(nivo);
      // viši plan od najnižeg dodeljenog: bez svoje kvačice, dobija stavku preko nižeg
      kutija.appendChild(el("div", { klasa: "prag", stil: "justify-content:space-between;margin-top:6px" },
        el("div", null, el("b", { tekst: p[1] }), el("span", { stil: "font-size:12px;color:var(--mut);margin-left:8px", tekst: broj + (broj === 1 ? " firma" : " firmi") + " danas" })),
        prekoNizeg ? el("span", { klasa: "plan-preko", stil: "font-size:12px;color:var(--mut)", tekst: "uključeno preko nižeg (" + IME_PLANA[najnizi] + ")" }) :
        A.prekidac(najnizi === nivo, function (da) {
          if (da && nijeProverena(s)) { A.toast(TEKST.nijeProverena); return posle(); }
          var ids = [s.id].concat(saDelovima.checked ? deo.map(function (x) { return x.id; }) : []);
          if (!da && ids.length > 1) {
            // deo koji koristi i neka DRUGA stavka ovog plana ostaje u planu (inače bi se njoj pokvario lanac)
            var ovde = {}, ostaju = {};
            ids.forEach(function (id) { ovde[id] = true; });
            st.stavke.forEach(function (y) {
              // stavka u bilo kom planu ide do Mastera, pa joj treba deo i u ovom planu i iznad njega
              if (ovde[y.id] || !(y.planovi || []).length) return;
              ostaju[y.id] = true;
              zavisnosti(y).forEach(function (z) { ostaju[z.id] = true; });
            });
            ids = ids.filter(function (id) { return id === s.id || !ostaju[id]; });
          }
          var iznad = imenaPlanova(PLANOVI.slice(redPlana(nivo)).map(function (x) { return x[0]; })).split(" · ");
          var planoviTekst = iznad.length > 1 ? iznad.slice(0, -1).join(", ") + " i " + iznad[iznad.length - 1] : iznad[0];
          var koliko = ids.length > 1 ? " (i " + (ids.length - 1) + (ids.length - 1 === 1 ? " stavka koju koristi)" : " stavki koje koristi)") : "";
          if (da) {
            return A.radnja("admin_bib_planovi_dodaj", { p_ids: ids, p_nivoi: [nivo] }).then(function () {
              A.toast("U planu " + IME_PLANA[nivo] + koliko); osveziStavke(); return posle();
            }, function (g) { A.toast(g.message || String(g)); });
          }
          A.opasno({ naslov: "Skini iz plana " + IME_PLANA[nivo], dugme: "Skini", uspeh: "Skinuto iz plana " + IME_PLANA[nivo],
            tekst: "„" + (s.naziv || s.sifra) + "\"" + koliko + " se skida firmama na " + (iznad.length > 1 ? "planovima " : "planu ") + planoviTekst + " pri sledećem otvaranju programa (osim ako je imaju po drugom osnovu). Projekti koji je koriste ostaju isti.",
            na: function (razlog) { return A.radnja("admin_bib_planovi_skini", { p_ids: ids, p_nivoi: [nivo] }, razlog); },
            posle: function () { osveziStavke(); posle(); } });
        }, p[1])));
    });
    if (deo.length) {
      kutija.appendChild(el("label", { klasa: "chk", stil: "margin-top:6px;padding:6px 2px" }, saDelovima, document.createTextNode(" "),
        el("span", { tekst: "Zajedno sa " + deo.length + (deo.length === 1 ? " stavkom koju koristi" : " stavki koje koristi") + " (" +
          deo.slice(0, 4).map(function (x) { return x.sifra; }).join(", ") + (deo.length > 4 ? "…" : "") + ")" })));
    }
    if (red.objavljena == null || red.objavljena !== red.verzija) kutija.appendChild(el("p", { klasa: "note", stil: "margin-top:8px;background:var(--warnbg);color:var(--warn)", tekst: "Uključivanjem plana objavljuje se i v" + red.verzija + "." }));
    return kutija;
  }
  function dodeliNalogu(s) {
    if (nijeProverena(s)) { A.toast(TEKST.nijeProverena); return; }
    /** 24.12.2026 (server `infra28_m2`): zelena stavka bilo koje vrste uvek stiže; dodela je objavi, vrati iz arhive i pošalje sa delovima */
    var objavljujeSe = s.objavljena == null || s.objavljena !== s.verzija;
    var izabrane = {};
    var trazi = el("input", { klasa: "in", id: "fq", stil: "width:100%;margin-bottom:8px", placeholder: "Nađi nalog po imenu firme ili mejlu…" });
    var lista = el("div", { id: "flist", stil: "max-height:320px;overflow:auto" }, A.ucitavanje());
    var imaju = {};
    /** dodeljena ranije, a nije stigla (neobjavljena, starija verzija ili arhiva): takav nalog može ponovo da se izabere */
    var stigla = true;
    /** 20.12.2026 (odluka glavne, B): povezane stavke (kant uz dekor, šema i alati uz okov…) dodeljuju se zajedno — spisak pre dodele */
    var povezane = el("div", { id: "fpov", stil: "margin-bottom:8px" });
    var telo = el("div", null,
      el("p", { stil: "margin-bottom:10px" }, document.createTextNode("Stavka: "), el("b", { tekst: s.naziv || s.sifra }), el("span", { stil: "color:var(--mut)", tekst: " · " + s.sifra })),
      povezane, trazi, lista,
      el("p", { klasa: "note", stil: "margin-top:12px", tekst: "Stavka se kod naloga pojavljuje pri sledećem otvaranju programa, u istoj kategoriji, podešena kao ovde" + "." + (objavljujeSe ? " Dodelom se i objavljuje." : "") + (s.povucena ? " Dodelom se vraća iz arhive." : "") }));
    var p = A.prozor({ naslov: "Dodeli nalogu", telo: telo, dugmad: [
      { tekst: "Odustani" },
      { tekst: "Dodeli", klasa: "pri", na: function () {
        var ids = Object.keys(izabrane).filter(function (k) { return izabrane[k]; });
        if (!ids.length) throw new Error("Izaberi bar jedan nalog.");
        var redom = Promise.resolve();
        ids.forEach(function (f) { redom = redom.then(function () { return A.radnja("admin_bib_dodeli", { p_id: s.id, p_firma: f }); }); });
        return redom.then(function () { A.toast((ids.length === 1 ? "Dodeljeno nalogu" : "Dodeljeno nalozima: " + ids.length) + (brojPovezanih ? " (i " + brojPovezanih + (brojPovezanih === 1 ? " povezana stavka)" : " povezanih stavki)") : "")); osveziStavke(); });
      } },
    ] });
    var brojPovezanih = 0;
    A.rpc("admin_bib_povezane", { p_id: s.id }).then(function (r) {
      var pov = (r && r.povezane) || [], nema = (r && r.nema) || [];
      brojPovezanih = pov.length;
      var opis = function (x) { return x.sifra + " (" + x.zasto + ")"; };
      if (pov.length) povezane.appendChild(el("p", { klasa: "note", tekst: "Dodeljuje se zajedno: " + pov.map(opis).join(", ") + "." }));
      if (nema.length) povezane.appendChild(el("p", { klasa: "note", stil: "margin-top:6px;background:var(--warnbg);color:var(--warn)",
        tekst: "Stavka ne može da se dodeli, na serveru nema: " + nema.map(opis).join(", ") + "." }));
    }, function () { povezane.appendChild(el("p", { klasa: "note", stil: "background:var(--warnbg);color:var(--warn)", tekst: "Spisak povezanih stavki nije učitan; povezane se ipak dodeljuju." })); });
    var tajmer = 0;
    function nadji() {
      return Promise.all([A.rpc("admin_firme", { p_trazi: trazi.value.trim() || null, p_stanje: null, p_plan: null, p_zemlja: null }),
        Object.keys(imaju).length ? Promise.resolve(null) : A.rpc("admin_bib_stavka", { p_id: s.id })]).then(function (x) {
        if (x[1]) {
          (x[1].prava || []).forEach(function (f) { imaju[f.firma] = true; });
          stigla = x[1].objavljena != null && x[1].objavljena === x[1].verzija && !x[1].povucena;
        }
        isprazni(lista);
        var firme = x[0] || [];
        if (!firme.length) { lista.appendChild(el("p", { stil: "color:var(--mut);padding:8px 0", tekst: "Nema naloga za ovu pretragu." })); return; }
        firme.slice(0, 80).forEach(function (f) {
          var ima = !!imaju[f.firma_id];
          var cb = el("input", { type: "checkbox", value: f.firma_id });
          if (ima && stigla) { cb.checked = true; cb.disabled = true; } else if (izabrane[f.firma_id]) cb.checked = true;
          cb.addEventListener("change", function () { izabrane[f.firma_id] = cb.checked; });
          lista.appendChild(el("label", { klasa: "chk" }, cb, document.createTextNode(" "), el("b", { tekst: f.naziv || "—" }),
            el("small", { stil: "color:var(--mut);margin-left:6px", tekst: f.mejl || "" }),
            el("small", { stil: "margin-left:auto;color:var(--mut)", tekst: ima ? (stigla ? "već ima" : "dodeljeno, nije stiglo") : [A.zemlja(f.zemlja), f.plan].filter(Boolean).join(" · ") })));
        });
      }, function (g) { isprazni(lista).appendChild(A.greskaEkrana(g, nadji)); });
    }
    trazi.addEventListener("input", function () { clearTimeout(tajmer); tajmer = setTimeout(nadji, 250); });
    nadji();
    return p;
  }

  /* ——— 6b. REZERVNI SPISAK i radnje na telefonu ———
   * Do 24.12.2026. spisak je na telefonu bio usputna stanica pre ekrana Biblioteke. Sad klik svuda otvara ekran, a spisak
   * se vidi samo kad ekran ne može da se učita (`rezerva`): pretraga, Sve / Objavljene / Nacrti, kartica stavke sa
   * „Dodela", „Dodeli nalogu" i „Objavi", i „Uvoz iz Excela" (kod uvoza se preuzima tek na dodir).
   * Na telefonu kontrole admina ne staju u zaglavlje ekrana, pa su iza jednog dugmeta „Radnje" (`radnjeTelefon`).
   */
  var tel = { trazi: "", filter: "Svi", koliko: 60, delovi: false };
  function bezKvacica(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj"); }
  function otvoriTelefon(host, zahtev) {
    var BP = st && st.BP ? st.BP : null;
    traka = null;
    document.body.classList.remove("bib-ceo");
    A.ucitaj(host, function () { return A.sveStavke(); }, function (stavke) {
      st = { host: host, telefon: true, BP: BP, stavke: stavke || [], poSifri: {}, izabrana: null };
      st.stavke.forEach(function (s) { st.poSifri[s.sifra] = s; });
      crtajTelefon();
      var trazena = zahtev && st.stavke.filter(function (s) { return s.id === zahtev.sifra || s.sifra === zahtev.sifra; })[0];
      if (trazena) stavkaTelefon(trazena);
    });
  }
  function crtajTelefon() {
    var host = st && st.host;
    if (!host || !host.isConnected) return;
    isprazni(host);
    var koren = el("div", { klasa: "bib-tel" });
    koren.appendChild(A.zaglavlje("Biblioteka", brojStavki(st.stavke.length) + " " + TEKST.naServeru,
      A.dugme(TEKST.uvoz, { ikona: "up", na: uvozTelefon })));
    var trazi = el("input", { klasa: "in", type: "search", placeholder: TEKST.traziStavku, "aria-label": TEKST.traziStavku, autocomplete: "off" });
    trazi.value = tel.trazi;
    koren.appendChild(el("div", { klasa: "tr" }, trazi));
    koren.appendChild(A.segment([["Svi", TEKST.sve], ["Samo objavljene", TEKST.objavljene], ["Samo nacrti", TEKST.nacrti]], tel.filter,
      function (f) { tel.filter = f; tel.koliko = 60; crtajTelefon(); }));
    /** 23.12.2026 (novi model okova): u spisku su gotove stavke; delovi okova samo kad se traže, jer idu uz stavku sami */
    var deo = A.deloviOkova(st.stavke), kv = el("input", { type: "checkbox" });
    kv.checked = tel.delovi;
    kv.addEventListener("change", function () { tel.delovi = kv.checked; tel.koliko = 60; puni(); });
    koren.appendChild(el("label", { klasa: "chk" }, kv, el("span", { tekst: TEKST.prikaziDelove })));
    var lista = el("div", { klasa: "panel" });
    koren.appendChild(lista);
    function puni() {
      isprazni(lista);
      var q = bezKvacica(tel.trazi.trim()), f = filterStavki(tel.filter);
      var nadjene = st.stavke.filter(function (s) { return f(s) && (tel.delovi || !deo[s.sifra]) && (!q || bezKvacica((s.naziv || "") + " " + s.sifra).indexOf(q) >= 0); });
      if (!nadjene.length) { lista.appendChild(el("div", { klasa: "pad", stil: "color:var(--mut)", tekst: TEKST.nemaPogodaka })); return; }
      nadjene.slice(0, tel.koliko).forEach(function (s) { lista.appendChild(redTelefon(s)); });
      if (nadjene.length > tel.koliko) {
        lista.appendChild(el("div", { klasa: "pad" }, A.dugme(TEKST.prikaziJos + " (" + A.broj(nadjene.length - tel.koliko) + ")", { klasa: "jos", na: function () { tel.koliko += 60; puni(); } })));
      }
    }
    var sat = 0;
    trazi.addEventListener("input", function () { clearTimeout(sat); sat = setTimeout(function () { tel.trazi = trazi.value; tel.koliko = 60; puni(); }, 200); });
    puni();
    host.appendChild(koren);
  }
  function znackaStanja(s) { return A.bd(STANJA[s.stanje] || s.stanje || "—", s.stanje === "objavljeno" ? "ok" : s.stanje === "provereno" ? "info" : "mut"); }
  function komeBd(s) { var k = komeOpis(s); return A.bd(k[0], k[1]); }
  function redTelefon(s) {
    var opis = el("small", null, document.createTextNode(s.sifra + (s.kategorija ? " · " + s.kategorija : "")));
    return el("button", { type: "button", klasa: "li", naclick: function () { stavkaTelefon(s); } },
      el("div", { klasa: "nm" }, el("b", { tekst: s.naziv || s.sifra }), opis,
        el("small", null, znackaStanja(s), komeBd(s), s.povucena ? A.bd("Povučena", "bad") : null)));
  }
  /** šifra, stanje, kome ide i radnje admina za jednu stavku */
  function telStavke(s) {
    var objavljenaTekuca = s.objavljena != null && s.objavljena === s.verzija;
    var radnje = el("div", { klasa: "radnje" },
      A.dugme("Dodela", { klasa: "pri", na: function () { dodela(s); } }),
      A.dugme("+ Dodeli nalogu", { na: function () { dodeliNalogu(s); } }),
      !objavljenaTekuca && !s.povucena ? A.dugme(TEKST.objavi + " v" + s.verzija, { klasa: "gh", na: function () {
        if (nijeProverena(s)) { A.toast(TEKST.nijeProverena); return; }
        A.potvrdi({ naslov: TEKST.objavi + " v" + s.verzija, dugme: TEKST.objavi, uspeh: TEKST.objavljeno, tekst: TEKST.objaviTekst,
          na: function () { return objavi(s.id, s.stanje); }, posle: function () { osveziStavke(); } });
      } }) : null,
      imaProveru() ? A.dugme(s.provereno ? TEKST.vratiNeprovereno : TEKST.oznaciProvereno, { klasa: "gh", na: function () { pitajProveru(s, !s.provereno); } }) : null);
    return el("div", { klasa: "bib-stavka" },
      A.kv([[TEKST.sifra, s.sifra], [TEKST.kategorija, s.kategorija], [TEKST.stanje, znackaStanja(s)],
        imaProveru() ? [TEKST.provera, s.provereno ? A.bd(TEKST.provereno, "ok") : A.bd(TEKST.neprovereno, "bad")] : null,
        [TEKST.verzija, "v" + s.verzija + (s.objavljena != null && !objavljenaTekuca ? " (" + TEKST.firmeImaju + " v" + s.objavljena + ")" : "")],
        [TEKST.komeIde, komeBd(s)]]),
      radnje);
  }
  function stavkaTelefon(s) {
    var telo = telStavke(s);
    telo.appendChild(el("p", { klasa: "note", stil: "margin-top:12px", tekst: TEKST.izmenaNaEkranu }));
    A.prozor({ naslov: s.naziv || s.sifra, telo: telo, dugmad: [{ tekst: "Zatvori" }] });
  }
  /** telefon, dugme „Radnje" u zaglavlju ekrana: sve što na računaru stoji u traci, kao list odozdo */
  function radnjeTelefon() {
    if (!st) return;
    var s = st.izabrana ? st.poSifri[st.izabrana] : null, telo = el("div", { klasa: "bib-radnje" });
    if (kupac) {
      var k = kupac, koliko = (k.uklonjeno || []).length;
      telo.appendChild(el("p", { klasa: "note", tekst: brojStavki(st.stavke.length) + " · " + TEKST.licnih + " " + A.broj(k.licnih || 0) + " " + TEKST.licnihSkriveno }));
      var iz = s && izvorKupca(s);
      telo.appendChild(el("div", { klasa: "bib-stavka" },
        s ? A.kv([[TEKST.sifra, s.sifra], [TEKST.verzija, "v" + s.objavljena], [TEKST.komeIde, A.bd(iz[0], iz[1])]]) : el("p", { stil: "color:var(--mut);margin-top:12px", tekst: TEKST.izaberiKupac }),
        el("div", { klasa: "radnje" },
          s ? A.dugme(TEKST.ukloniFirmi, { klasa: "dg", na: function () { ukloniFirmi(s); } }) : null,
          A.dugme(TEKST.uklonjeno + " (" + koliko + ")", { na: uklonjenoFirmi, disabled: koliko ? null : true }))));
      A.prozor({ naslov: s ? s.naziv || s.sifra : TEKST.bibFirme + (k.naziv ? ": " + k.naziv : ""), telo: telo, dugmad: [{ tekst: "Zatvori" }] });
      return;
    }
    if (s) telo.appendChild(telStavke(s));
    else if (st.izabrana) telo.appendChild(el("p", { klasa: "note", tekst: st.izabrana + " " + TEKST.saSpiska }));
    telo.appendChild(el("h4", { tekst: TEKST.prikazujem, stil: "margin:" + (s || st.izabrana ? "18px" : "0") + " 0 8px" }));
    telo.appendChild(A.segment([["Svi", TEKST.sve], ["Samo objavljene", TEKST.objavljene], ["Samo nacrti", TEKST.nacrti]], filter, function (f) {
      A.zatvoriProzor(); filter = f; otvori(st.host, st.izabrana ? { sifra: st.izabrana } : null);
    }));
    telo.appendChild(el("div", { klasa: "bib-stavka" }, el("div", { klasa: "radnje" },
      A.dugme(TEKST.uvoz, { ikona: "up", na: uvozExcel }), A.dugme(TEKST.izvoz, { na: izvozExcel }))));
    A.prozor({ naslov: s ? s.naziv || s.sifra : TEKST.biblioteka, telo: telo, dugmad: [{ tekst: "Zatvori" }] });
  }
  function uvozTelefon() {
    if (!st) return;
    if (st.BP) return uvozExcel();
    A.toast(TEKST.uvozPriprema);
    preuzmiEkran().then(ucitajMost).then(function (BP) { if (st) { st.BP = BP; uvozExcel(); } },
      function (g) { A.toast(g && g.nemaEkrana ? TEKST.uvozBezEkrana : (g && g.message) || String(g)); });
  }

  /* ——— 7. odeljak ——— */
  /**
   * JEDAN KLIK → PRAVA BIBLIOTEKA (Uroš 24.12.2026: „kad kliknem na Biblioteku prvo se otvori neki prozor neke stare
   * biblioteke pa tek onda pređe na ovaj naš"). Ekran bez dorada programa pola sekunde izgleda kao stari dizajn
   * (Podešavanja, Magacin, Tehnolog). Program ga dotle pokriva svojim skeletom; ovde ga pokriva `zavesa`, od klika dok
   * ekran nema sadržaj, dorade i kontrole admina. Isto na računaru i telefonu.
   */
  var otvaranje = 0, cekanje = 0, NAJDUZE_MS = 60000;
  function zavesa() {
    return el("div", { klasa: "bib-zavesa", role: "status" },
      el("button", { type: "button", klasa: "crumb", naclick: nazad }, A.ic("back", 15), TEKST.nazad),
      el("div", { klasa: "sredina" }, el("b", { tekst: TEKST.ucitavam }), el("div", { klasa: "sk" })));
  }
  function ceoEkran(da) {
    var ime = A.tekuci().ime;
    document.body.classList.toggle("bib-ceo", !!da && (ime === "biblioteka" || ime === "biblioteka-firme"));
  }
  /** ekran ima sadržaj, dorade programa i kontrole admina; bez zaglavlja koje poznajemo dovoljan je sadržaj posle 3 s */
  function ekranSpreman(stanje) {
    try {
      var d = stanje.okvir.contentDocument, telo = d && d.body;
      if (!telo || !stanje.ucitan) return false;
      if (String(telo.innerText != null ? telo.innerText : telo.textContent).length <= 200) return false;
      stanje.odKad = stanje.odKad || Date.now();
      zaglavlje(stanje.okvir);
      return (!!traka && traka.isConnected && traka.ownerDocument === d) || Date.now() - stanje.odKad > 3000;
    } catch (e) { return false; }
  }
  function otvori(host, zahtev) {
    if (!host || !host.isConnected) return;
    var stari = st, moje = ++otvaranje, z = zavesa();
    traka = null;
    clearInterval(cekanje);
    isprazni(host).appendChild(z);
    ceoEkran(true);
    function nije(g) { if (moje === otvaranje && host.isConnected) { clearInterval(cekanje); rezerva(host, zahtev, g); } }
    Promise.resolve().then(pripremi).then(function (d) {
      if (moje !== otvaranje || !host.isConnected) return;
      st = { host: host, BP: d.BP, bp: d.bp, stavke: d.stavke, poSifri: d.poSifri, izabrana: null, zahtev: zahtev || (stari && stari.izabrana ? { sifra: stari.izabrana } : null) };
      st.most = napraviMost(st);
      var okvir = el("iframe", { klasa: "bib", title: TEKST.biblioteka }), ovo = st, kraj = Date.now() + NAJDUZE_MS;
      st.okvir = okvir;
      host.insertBefore(okvir, z);
      pratiOkvir(st);
      okvir.addEventListener("load", function () { ovo.ucitan = true; });
      okvir.src = "ekran/biblioteka/Katalog.dc.html?v=" + Date.now();
      drziMost(okvir, st.most);
      cekanje = setInterval(function () {
        if (!host.isConnected) { clearInterval(cekanje); return; }
        if (ekranSpreman(ovo)) { clearInterval(cekanje); if (z.parentNode) z.parentNode.removeChild(z); }
        else if (Date.now() > kraj) nije(new Error(TEKST.nijePrikazana));
      }, 60);
    }).catch(nije);
  }
  function brojStavki(n) {
    var d = n % 10, s = n % 100;
    return A.broj(n) + (d === 1 && s !== 11 ? " stavka" : d >= 2 && d <= 4 && (s < 12 || s > 14) ? " stavke" : " stavki");
  }
  function porukaStanja(naslov, opis, lose) {
    var stanje = el("div", { klasa: "state" + (lose ? " er" : "") }, el("i", null, A.ic("empty", 26)), el("b", { tekst: naslov }), el("span", { tekst: opis }));
    for (var i = 3; i < arguments.length; i++) stanje.appendChild(arguments[i]);
    return el("div", { klasa: "panel bib-poruka" }, stanje);
  }
  function porukaBezRadnika() {
    var adresa = el("input", { klasa: "in", readonly: "readonly", stil: "width:100%;max-width:520px;margin:10px 0 4px;text-align:center" });
    adresa.value = location.href;
    adresa.addEventListener("focus", function () { adresa.select(); });
    return porukaStanja(TEKST.bezRadnikaNaslov, TEKST.bezRadnika, true, adresa,
      A.dugme(TEKST.kopirajAdresu, { klasa: "pri", na: function () {
        var gotovo = function () { A.toast(TEKST.adresaKopirana); };
        var rucno = function () { adresa.focus(); adresa.select(); A.toast(TEKST.adresaNijeKopirana); };
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(location.href).then(gotovo, rucno);
          adresa.focus(); adresa.select();
          return document.execCommand && document.execCommand("copy") ? gotovo() : rucno();
        } catch (e) { rucno(); }
      } }));
  }
  /** ekran nije mogao da se učita: jasna poruka, pa rezervni spisak ispod nje (bez veze sa serverom samo poruka) */
  function rezerva(host, zahtev, g) {
    if (window.console && !(g && (g.bezVeze || g.bezRadnika || g.nemaEkrana))) console.error(g);
    var ponovo = function () { otvori(host, zahtev); };
    st = st && st.BP ? { BP: st.BP } : null; // kod uvoza ostaje preuzet
    ceoEkran(false);
    isprazni(host);
    if (g && g.bezVeze) { host.appendChild(A.greskaEkrana(g, ponovo)); return; }
    host.appendChild(g && g.bezRadnika ? porukaBezRadnika()
      : g && g.nemaEkrana ? porukaStanja("Ekran Biblioteke još nije na serveru",
        "Ekran je isti kao u programu i ne stoji na javnom sajtu. Otprema ga glavna sesija alatom napravi-biblioteku.mjs; posle toga se ovde otvara.", false,
        A.dugme(TEKST.pokusajPonovo, { klasa: "gh", na: ponovo }))
      : porukaStanja(TEKST.nijeUcitana, ((g && g.message) || "") + " " + TEKST.nijeUcitanaOpis, true, A.dugme(TEKST.pokusajPonovo, { klasa: "pri", na: ponovo })));
    var spisak = el("div");
    host.appendChild(spisak);
    if (kupac) otvoriTelefonKupca(spisak); else otvoriTelefon(spisak, zahtev);
  }

  A.registruj("biblioteka", function (main, param) {
    var host = el("div");
    main.appendChild(host);
    if (kupac) { kupac = null; st = null; }
    otvori(host, param ? { sifra: param } : null);
  });
  /** panel › firma › Biblioteka firme: isti ekran kao kod kupca (`#biblioteka-firme/<id firme>`) */
  A.registruj("biblioteka-firme", function (main, id) {
    if (!id) { A.idi("firme"); return; }
    var host = el("div");
    main.appendChild(host);
    if (!kupac || kupac.id !== id) { kupac = { id: id, naziv: null, nivo: null, licnih: 0, uklonjeno: [] }; st = null; }
    otvori(host, null);
  });
})();
