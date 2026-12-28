/* SEITENFALTER: Live-Vorschau, Bauplan, Preise, Kontakt. Einstellungen stehen in config.js, Beispiele in beispiele.js. */
(function () {
  "use strict";
  var CFG = window.SEITENFALTER, B = window.BEISPIELE, SZ = window.Szenen;
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var euro = function (n, c) { return n.toLocaleString("de-DE", c ? { minimumFractionDigits: 2 } : {}); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text !== undefined) e.textContent = text; return e; }

  var wahl = { name: "", branche: "friseur", option: 0, paket: "", modus: "monatlich" };
  var buehne = $("#buehne"), feld = $("#name"), voll = $("#voll"), vollInhalt = $("#vollInhalt");
  function anzeigeName() { return wahl.name.trim() || B[wahl.branche].muster; }
  function adresse(n) {
    return (n.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/&/g, " und ").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "dein-betrieb") + ".de";
  }

  /* ---------- Beispiel bauen ---------- */
  function foto(id, b, alt, klasse) { var i = el("img", klasse || ""); i.loading = "lazy"; i.decoding = "async"; i.alt = alt || ""; i.src = window.FOTO(id, b); return i; }
  function zumAnfassen(d) { /* Abschnitt mit der 3D-Szene der Branche */
    var held = el("div", "held griff"), fuss = el("div", "fuss"); held.dataset.szene = wahl.branche; fuss.append(el("h3", "", d.griff));
    if (d.wahl) {
      var w = el("div", "wahl"); w.setAttribute("role", "group"); w.setAttribute("aria-label", d.wahl[0]);
      d.wahl.slice(1).forEach(function (o, i) { var b = el("button"); b.type = "button"; b.style.setProperty("--w", o[1]); b.setAttribute("aria-label", o[0]); b.title = o[0]; b.setAttribute("aria-pressed", i === wahl.option); b.addEventListener("click", function (e) { e.stopPropagation(); wahl.option = i; $$("button", w).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); SZ.wahl(i); }); w.append(b); }); fuss.append(w);
    }
    held.append(fuss, el("p", "geste", d.tipp)); streichen(held); held.addEventListener("click", function (e) { if (!e.target.closest("button")) SZ.tipp(e); }); return held;
  }
  function beispiel(ganz) {
    var d = B[wahl.branche], a = el("article", "bsp b-" + wahl.branche), held = el("div", "held fotoheld" + (d.hell ? " hell" : "")), fuss = el("div", "fuss"), n = el("p", "name"), k = el("button", "cta", d.knopf);
    held.dataset.szene = "foto"; n.dataset.name = ""; k.type = "button"; k.dataset.hin = ""; fuss.append(el("h3", "", d.satz), k); held.append(n, fuss, el("p", "geste", d.fototipp)); a.append(held);
    streichen(held); held.addEventListener("click", function (e) { if (!e.target.closest("button")) SZ.tipp(e); });
    if (ganz) {
      var kopf = el("div", "seitenkopf"), kn = el("span", ""), kb = el("button", "", d.termin || "Karte"); kn.textContent = anzeigeName(); kb.type = "button"; kb.dataset.hin = ""; kopf.append(kn, kb); a.prepend(kopf);
      var ueber = el("section", "ueber"); ueber.append(foto(d.fotos[2], 1000), el("p", "", d.ueber)); a.append(ueber);
      d.listen.forEach(function (l, li) {
        var s = el("section", li ? "zeiten" : "angebot ziel"), innen = el("div"), u = el("ul", "posten"); innen.append(el("h4", "", l[0]));
        l.slice(1).forEach(function (z, i) { var p = el("li"); p.style.setProperty("--i", i); p.append(el("span", "", z[0]), el("b", "", z[1])); if (d.bestellung && !li) plus(p, z); u.append(p); }); innen.append(u);
        if (d.bestellung && !li) { var sum = el("p", "summe", "Tipp auf Plus und stell dir was zusammen."); sum.setAttribute("aria-live", "polite"); innen.append(sum); }
        if (li) s.append(foto(d.fotos[4], 1100)); s.append(innen); if (!li) s.append(foto(d.fotos[1], 1000)); a.append(s);
        if (!li) { a.append(zumAnfassen(d)); var g = el("section", "galerie"), z = el("div", "zeile"); z.tabIndex = 0; z.setAttribute("aria-label", "Bilder, seitlich wischen"); [3, 0, 4, 1].forEach(function (i) { z.append(foto(d.fotos[i], 900)); }); g.append(z); a.append(g); }
      });
      if (d.termin) { var t = el("section", "termin ziel2"), o = el("div"); t.append(el("h4", "", d.termin), o); kalender(o, d.zeiten); a.append(t); }
      var ende = el("div", "ausklang"), gn = el("p", "name gross"); gn.dataset.name = ""; ende.append(gn); a.append(ende, el("p", "hinweis", "Beispiel von Seitenfalter. Preise, Zeiten und Texte sind erfunden, Fotos von Unsplash."));
    }
    return a;
  }

  /* Streichen bewegt das Motiv. Dreht derselbe Finger nach oben oder unten ab, scrollt die Seite weiter.
     Beginnt die Geste senkrecht, scrollt der Browser selbst und das Motiv reagiert trotzdem mit. */
  var schwung = 0;
  function streichen(held) {
    var f = null;
    function rollen(y) { (voll.open ? vollInhalt : window).scrollBy({ top: y, behavior: "instant" }); }
    held.addEventListener("pointermove", function (e) { if (e.pointerType === "mouse") { held.classList.add("benutzt"); SZ.zeiger(e); } });
    held.addEventListener("pointercancel", function () { if (f) f.nativ = true; });
    held.addEventListener("touchstart", function (e) { cancelAnimationFrame(schwung); var t = e.touches[0]; f = e.touches.length > 1 ? null : { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, ax: t.clientX, ay: t.clientY, quer: null, rollt: false, v: 0, t: e.timeStamp, nativ: false }; }, { passive: true });
    held.addEventListener("touchmove", function (e) {
      if (!f || e.touches.length > 1) return; var t = e.touches[0], x = t.clientX, y = t.clientY, dy = y - f.y, zeit = Math.max(4, e.timeStamp - f.t);
      held.classList.add("benutzt"); SZ.zeiger(t);
      if (f.quer === null && Math.hypot(x - f.x0, y - f.y0) > 8) f.quer = Math.abs(x - f.x0) > Math.abs(y - f.y0);
      if (f.quer && !f.nativ) {
        if (!f.rollt) { if (Math.abs(y - f.ay) > 16 && Math.abs(y - f.ay) > Math.abs(x - f.ax) * 1.1) f.rollt = true; else if (Math.abs(x - f.ax) > 28) { f.ax = x; f.ay = y; } }
        if (f.rollt) { rollen(-dy); f.v = f.v * .6 - dy / zeit * .4; }
      }
      f.x = x; f.y = y; f.t = e.timeStamp;
    }, { passive: true });
    held.addEventListener("touchend", function (e) {
      if (f && f.rollt && !f.nativ && !ruhig && e.timeStamp - f.t < 90 && Math.abs(f.v) > .08) { var v = f.v, alt = performance.now(); schwung = requestAnimationFrame(function aus(n) { var d = Math.min(40, n - alt); alt = n; rollen(v * d); v *= Math.exp(-d / 325); if (Math.abs(v) > .02) schwung = requestAnimationFrame(aus); }); } f = null;
    }, { passive: true });
  }

  var korb = 0, anzahl = 0;
  function plus(p, z) {
    var b = el("button", "plus", "+"); b.type = "button"; b.setAttribute("aria-label", z[0] + " dazu"); p.append(b);
    b.addEventListener("click", function () {
      korb += parseFloat(z[1].replace(",", ".")); anzahl++; var s = $(".summe", p.closest("section")); s.textContent = anzahl + (anzahl === 1 ? " Teil" : " Teile") + ", zusammen " + euro(korb, true) + " €";
      if (!ruhig) s.animate([{ transform: "scale(1.06)" }, { transform: "none" }], { duration: 260, easing: "ease-out" });
    });
  }
  function kalender(ort, zeiten) {
    var tag = "", zeit = "", text = el("p", "kal-text"); text.setAttribute("aria-live", "polite");
    function melden() { text.textContent = tag && zeit ? tag + " um " + zeit + " Uhr. Hier würde jetzt deine Anfrage ankommen." : tag ? "Und welche Uhrzeit?" : zeit ? "Und an welchem Tag?" : "Such dir Tag und Uhrzeit aus."; }
    function zeile(werte, setzen) {
      var z = el("div", "kal-zeile");
      werte.forEach(function (w) { var b = el("button", "", w); b.type = "button"; b.setAttribute("aria-pressed", "false"); b.addEventListener("click", function () { $$("button", z).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); setzen(w); melden(); }); z.append(b); }); ort.append(z);
    }
    var tage = [], d = new Date();
    while (tage.length < 4) { d.setDate(d.getDate() + 1); if (d.getDay() > 1 && !(d.getMonth() === 0 && d.getDate() === 1)) tage.push(["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()] + " " + d.getDate() + "." + (d.getMonth() + 1) + "."); }
    zeile(tage, function (w) { tag = w; }); zeile(zeiten || ["9:00", "10:30", "12:00", "13:30"], function (w) { zeit = w; }); ort.append(text); melden();
  }

  /* Der Name füllt die Breite. Lange Namen brechen um, statt winzig zu werden. */
  function einpassen(n) {
    var held = n.closest(".held"), breite = n.clientWidth, hoehe = held ? held.clientHeight : 1200; if (!breite) return;
    var c = getComputedStyle(n), max = Math.min(hoehe * parseFloat(c.getPropertyValue("--hoch") || .3), 260), min = Math.min(breite * parseFloat(c.getPropertyValue("--klein") || .15), 110);
    n.style.overflowWrap = "normal"; n.style.whiteSpace = "nowrap"; n.style.width = "max-content"; n.style.fontSize = "100px"; var passt = 100 * breite / n.offsetWidth;
    /* Manche Schriften laufen klein breiter als groß, deshalb in der echten Größe nachmessen */
    for (var r = 0; r < 2; r++) { n.style.fontSize = passt + "px"; passt *= breite / n.offsetWidth; } passt *= .995; n.style.width = "";
    if (passt < min) { n.style.whiteSpace = "normal"; passt = min; n.style.fontSize = passt + "px"; while (n.scrollWidth > breite + 1 && passt > 20) { passt -= 2; n.style.fontSize = passt + "px"; } n.style.overflowWrap = ""; }
    n.style.fontSize = Math.min(max, passt) + "px";
  }
  function beschriften(wurzel) { $$("[data-name]", wurzel).forEach(function (n) { n.textContent = anzeigeName(); einpassen(n); }); }
  function szeneName(wurzel) { var n = $("[data-name]", wurzel), h = n && n.closest(".held"); if (!n) return; var u = (n.offsetTop + n.offsetHeight) / h.clientHeight; h.style.setProperty("--u", u.toFixed(3)); SZ.name(anzeigeName(), u); }
  function szeneStart(wurzel, ziel) {
    var d = B[wahl.branche], h = ziel || $(".held", wurzel), art = h.dataset.szene, ok = SZ.start(art, h, anzeigeName(), [window.FOTO(d.fotos[0], 1100), window.FOTO(d.fotos[1], 1100)]); h.classList.toggle("ohne", !ok); if (!ok) { h.style.setProperty("--bild", "url(\"" + (art === "foto" ? window.FOTO(d.fotos[0], 1100) : new URL("assets/img/standbild/" + art + ".webp", document.baseURI).href) + "\")"); return; }
    if (wahl.option && art !== "foto") SZ.still(wahl.option); if (art === "foto") szeneName(wurzel); else SZ.name(anzeigeName(), 0);
  }

  /* ---------- Vorschau: alte Seite klappt wie zwei Flügel auf ---------- */
  function standbild(quelle) { var k = quelle.cloneNode(true), c = $("canvas", k); if (c) c.remove(); var f = SZ.foto(); if (f) { f.className = "szene"; $(".held", k).prepend(f); } $(".held", k).classList.add("fest"); return k; }
  function zeigen(animiert) {
    $$(".fluegel", buehne).forEach(function (f) { f.remove(); });
    var alt = $(".bsp", buehne), bild = null; if (alt && animiert && !ruhig) bild = [standbild(alt), standbild(alt)];
    var neu = beispiel(false); if (alt) alt.remove(); buehne.prepend(neu);
    $("[data-hin]", neu).addEventListener("click", function () { oeffnen(true); });
    document.body.style.setProperty("--ton", B[wahl.branche].ton); $("meta[name=theme-color]").content = B[wahl.branche].ton;
    aktualisieren(); szeneStart(neu); spaeterBauen();
    if (bild) bild.forEach(function (b, i) {
      var f = el("div", "fluegel " + (i ? "r" : "l")); f.setAttribute("aria-hidden", "true"); f.inert = true; f.append(b); buehne.append(f);
      f.animate([{ transform: "rotateY(0)", filter: "brightness(1)" }, { transform: "rotateY(" + (i ? 1 : -1) * 94 + "deg)", filter: "brightness(.55)" }], { duration: 800, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }).onfinish = function () { f.remove(); };
    });
  }
  function aktualisieren() { beschriften(buehne); $("#adresse").textContent = adresse(anzeigeName()); feld.placeholder = "z. B. " + B[wahl.branche].muster; kontakt(); }
  function waehle(b) {
    if (b === wahl.branche) return; wahl.branche = b; wahl.option = 0; korb = anzahl = 0;
    $$("[data-wahl]").forEach(function (x) { var an = x.dataset.wahl === b; x.setAttribute("aria-pressed", an); if (an) { var l = x.parentNode; l.scrollTo({ left: x.offsetLeft - (l.clientWidth - x.offsetWidth) / 2, behavior: ruhig ? "auto" : "smooth" }); } });
    zeigen(true);
  }
  Object.keys(B).forEach(function (k) { var b = el("button", "", B[k].titel); b.type = "button"; b.dataset.wahl = k; b.setAttribute("aria-pressed", k === wahl.branche); b.addEventListener("click", function () { waehle(k); }); $("#branchen").append(b); });
  feld.addEventListener("input", function () { wahl.name = feld.value; aktualisieren(); szeneName(buehne); spaeterBauen(); });
  feld.addEventListener("focus", function () { });
  $("#eingabe").addEventListener("submit", function (e) { e.preventDefault(); feld.blur(); });

  var breite = innerWidth;
  addEventListener("resize", function () { if (innerWidth === breite) return; breite = innerWidth; beschriften(buehne); szeneName(voll.open ? vollInhalt : buehne); if (voll.open) beschriften(vollInhalt); spaeterBauen(); });
  if (document.fonts) Promise.all(["900 40px Archivo", "700 40px Fredoka", "500 40px Cormorant", "500 40px Fraunces"].map(function (f) { return document.fonts.load(f); })).then(function () { beschriften(buehne); szeneName(buehne); }, function () {});

  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { var w = voll.open ? vollInhalt : buehne; beschriften(w); szeneName(w); });

  /* ---------- Ganze Beispiel-Website ---------- */
  function oeffnen(springen) {
    var seite = beispiel(true); vollInhalt.replaceChildren(seite); voll.showModal(); document.documentElement.style.overflow = "hidden"; beschriften(vollInhalt); szeneStart(vollInhalt); vollInhalt.scrollTop = 0;
    function hin() { ($(".ziel2", seite) || $(".ziel", seite)).scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); }
    $$("[data-hin]", seite).forEach(function (b) { b.addEventListener("click", hin); });
    /* Es läuft immer nur die Szene, die gerade zu sehen ist. Die andere bleibt als Standbild stehen. */
    var helden = $$(".held", seite), jetzt = helden[0];
    var waechter = new IntersectionObserver(function (e) { e.forEach(function (x) {
      if (!x.isIntersecting || x.target === jetzt || !seite.isConnected) return; var f = SZ.foto(), alt = jetzt; if (f && alt.contains(SZ.leinwand)) { $$(".standfoto", alt).forEach(function (q) { q.remove(); }); f.className = "szene standfoto"; alt.prepend(f); }
      jetzt = x.target; szeneStart(vollInhalt, jetzt); $$(".standfoto", jetzt).forEach(function (q) { q.remove(); }); }); }, { root: vollInhalt, threshold: .35 });
    helden.forEach(function (h) { waechter.observe(h); });
    if (springen) setTimeout(hin, 250);
    if (!ruhig) { var io = new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("da"); io.unobserve(x.target); } }); }, { root: vollInhalt, rootMargin: "0px 0px -12% 0px" }); $$("section", seite).forEach(function (s) { s.classList.add("kommt"); io.observe(s); }); }
  }
  $("#oeffnen").addEventListener("click", function () { oeffnen(false); });
  $("#schliessen").addEventListener("click", function () { voll.close(); });
  voll.addEventListener("close", function () { document.documentElement.style.overflow = ""; vollInhalt.replaceChildren(); var alt = $(".bsp", buehne), neu = beispiel(false); alt.replaceWith(neu); $("[data-hin]", neu).addEventListener("click", function () { oeffnen(true); }); aktualisieren(); szeneStart(neu); spaeterBauen(); });

  /* ---------- Bauplan und Falter zeigen immer das gewählte Beispiel ---------- */
  var bau = $("#bau"), lagen = $$(".lage", bau), falter = $("#falter"), uhr = 0, offen = true, nah = false;
  function spaeterBauen() { offen = true; if (nah) { clearTimeout(uhr); uhr = setTimeout(bauen, 500); } }
  function bauen() {
    if (!offen || voll.open || !$(".bsp", buehne)) return; offen = false; var s = standbild($(".bsp", buehne)), c = $("canvas", s);
    function kopie() { var k = s.cloneNode(true), z = $("canvas", k); if (c && z) z.getContext("2d").drawImage(c, 0, 0); k.inert = true; return k; }
    lagen.forEach(function (l) { l.replaceChildren(kopie()); beschriften(l); }); $$(".schwinge", falter).forEach(function (f) { f.replaceChildren(kopie()); beschriften(f); });
    $("#bauAdresse").textContent = adresse(anzeigeName());
  }
  var nahIO = new IntersectionObserver(function (e) { nah = e.some(function (x) { return x.isIntersecting; }) || nah; if (nah) setTimeout(bauen, 60); }, { rootMargin: "70% 0px" }); nahIO.observe(bau); nahIO.observe(falter);

  /* Lange Aufnahme als Ausschnitt malen: bleibt auch auf älteren Handys flüssig */
  var langBild = null, langQ = -1;
  function langMalen(q) {
    var c = $("#lang"), r = c.getBoundingClientRect(); if (r.top > innerHeight * 1.6 || r.bottom < 0) return;
    if (!langBild) { langBild = new Image(); langBild.onload = function () { langQ = -1; langMalen(anteil(probe)); }; langBild.src = c.dataset.bild; }
    if (!langBild.naturalWidth || !c.clientWidth) return; var d = Math.min(devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; langQ = -1; }
    if (q === langQ) return; langQ = q; var k = langBild.naturalWidth / w; c.getContext("2d").drawImage(langBild, 0, q * (langBild.naturalHeight - h * k) * .62, langBild.naturalWidth, h * k, 0, 0, w, h);
  }

  if (window.ResizeObserver) new ResizeObserver(function () { langQ = -1; langMalen(ruhig ? 0 : anteil(probe)); }).observe($("#lang"));

  /* ---------- Scrollszenen der Hauptseite ---------- */
  var probe = $("#probe"), schritte = $$(".schritt", bau), takt = 0;
  function anteil(e) { var r = e.getBoundingClientRect(), g = r.height - innerHeight; return g > 0 ? clamp(-r.top / g, 0, 1) : 0; }
  function scrollen() {
    takt = 0; var p = ruhig ? 1 : anteil(bau), i = p < .34 ? 0 : p < .72 ? 1 : 2; bau.style.setProperty("--p", p.toFixed(4));
    schritte.forEach(function (s, n) { s.classList.toggle("an", ruhig || n === i); }); bau.classList.toggle("fertig", p > .72);
    { var q = ruhig ? 0 : anteil(probe); langMalen(q); probe.style.setProperty("--q", q.toFixed(4)); }
    var f = falter.getBoundingClientRect(); if (f.top < innerHeight && f.bottom > 0) falter.style.setProperty("--f", ruhig ? .4 : (.5 - .5 * Math.cos((innerHeight - f.top) / 62)).toFixed(3));
  }
  /* Der Falter schlägt beim Scrollen und beim Streichen, sonst sitzt er still */
  if (!ruhig) falter.addEventListener("pointermove", function (e) { falter.style.setProperty("--f", (.5 - .5 * Math.cos(e.clientX / 26)).toFixed(3)); });
  function anstossen() { if (!takt) takt = requestAnimationFrame(scrollen); }
  addEventListener("scroll", anstossen, { passive: true }); addEventListener("resize", anstossen); scrollen();

  /* Fenster neigt sich leicht zur Maus */
  if (!ruhig && matchMedia("(hover: hover) and (min-width: 1000px)").matches) {
    var fe = $(".fenster"); $(".start").addEventListener("pointermove", function (e) { fe.style.transform = "perspective(1600px) rotateY(" + ((e.clientX / innerWidth - .5) * 5).toFixed(2) + "deg) rotateX(" + ((.5 - e.clientY / innerHeight) * 3).toFixed(2) + "deg)"; });
    $(".start").addEventListener("pointerleave", function () { fe.style.transform = ""; });
  }

  /* ---------- Preise ---------- */
  function preise() {
    $("#liste").replaceChildren.apply($("#liste"), CFG.pakete.map(function (p) {
      var a = el("article", "paket"); a.innerHTML = '<div class="paket-kopf"><h3></h3><p class="paket-preis"><b><small class="ab">ab </small><span></span> € <small class="mo">im Monat</small></b><i></i></p></div><p class="paket-inhalt"></p><button type="button" class="knopf"></button>';
      $("h3", a).innerHTML = p.name + (p.empfohlen ? "<small>Unsere Empfehlung</small>" : ""); var k = $("button", a); k.textContent = p.name + " anfragen";
      k.addEventListener("click", function () { wahl.paket = p.name + (wahl.modus === "monatlich" ? " monatlich" : " einmalig"); kontakt(); $("#kontakt").scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); });
      return a;
    })); preiseSetzen(false);
  }
  function preiseSetzen(animiert) {
    var abo = wahl.modus === "monatlich";
    $$(".paket").forEach(function (a, i) {
      var p = CFG.pakete[i], z = $("span", $("b", a)), soll = abo ? p.monatlich : p.einmalig, ist = parseInt((z.textContent || "0").replace(/\D/g, ""), 10) || 0, t0 = performance.now() + i * 70;
      $(".ab", a).hidden = abo || !p.einmaligAb; $(".mo", a).hidden = !abo; $("i", a).textContent = abo ? "plus " + euro(p.einrichtung) + " € Einrichtung" : "einmalig";
      $(".paket-inhalt", a).textContent = p.inhalt + " " + (abo ? p.minuten + " Minuten Änderungen im Monat." : "30 Tage kleine Änderungen.");
      if (!animiert || ruhig) { z.textContent = euro(soll); return; }
      a.lauf = (a.lauf || 0) + 1; var nr = a.lauf;
      (function zaehl(t) { if (a.lauf !== nr) return; var k = clamp((t - t0) / 650, 0, 1); k = 1 - Math.pow(1 - k, 4); z.textContent = euro(Math.round(ist + (soll - ist) * k)); if (k < 1) requestAnimationFrame(zaehl); })(performance.now());
    });
    $("#bedingung").textContent = abo
      ? "Hosting, Domain und Pflege sind enthalten. Das Abo läuft mindestens 12 Monate, danach kündigst du mit einem Monat Frist. Alle Preise zzgl. USt., nur für Unternehmen."
      : "Hosting und Domain sind im ersten Jahr enthalten, danach zahlst du beides direkt beim Anbieter. Die Hälfte zahlst du bei Auftrag, den Rest vor der Veröffentlichung. Alle Preise zzgl. USt., nur für Unternehmen.";
  }
  $$("[data-modus]").forEach(function (b) { b.addEventListener("click", function () { if (wahl.modus === b.dataset.modus) return; wahl.modus = b.dataset.modus; $$("[data-modus]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); preiseSetzen(true); }); });

  /* ---------- Kontakt ---------- */
  function kontakt() {
    var teile = []; if (wahl.name.trim()) teile.push("Betrieb: " + wahl.name.trim(), "Branche: " + B[wahl.branche].titel); if (wahl.paket) teile.push("Paket: " + wahl.paket);
    $("#auswahl").textContent = teile.join(", "); var text = encodeURIComponent(["Hallo Dominik, ich möchte einen kostenlosen Website-Entwurf."].concat(teile).join("\n")), w = $("#whatsapp"), m = $("#mail");
    w.hidden = !CFG.whatsapp; m.hidden = !CFG.email; if (CFG.whatsapp) w.href = "https://wa.me/" + CFG.whatsapp + "?text=" + text;
    if (CFG.email) m.href = "mailto:" + CFG.email + "?subject=" + encodeURIComponent("Kostenloser Website-Entwurf") + "&body=" + text; $("#bald").hidden = !!(CFG.whatsapp || CFG.email);
  }
  if (CFG.cunumaLinkAktiv) { $("#probeLink").hidden = false; $("#probeLink a").href = CFG.cunumaLink; }

  SZ.fertig = function () { spaeterBauen(); };
  preise(); zeigen(false);
})();
