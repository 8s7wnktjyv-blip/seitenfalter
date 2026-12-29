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

  var wahl = { name: "", branche: "restaurant", option: 0, paket: "", modus: "monatlich" };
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
    held.append(fuss, el("p", "geste", d.tipp)); streichen(held); held.addEventListener("click", function (e) { if (!e.target.closest("button") && !held.gezogen) { held.classList.add("benutzt"); SZ.tipp(e); } }); return held;
  }
  function beispiel(ganz) {
    var d = B[wahl.branche], a = el("article", "bsp b-" + wahl.branche), held = el("div", "held fotoheld" + (d.hell ? " hell" : "")), fuss = el("div", "fuss"), n = el("p", "name"), k = el("button", "cta", d.knopf);
    held.dataset.szene = "foto"; n.dataset.name = ""; k.type = "button"; k.dataset.hin = ""; fuss.append(el("h3", "", d.satz), k); held.append(n, fuss, el("p", "geste", d.fototipp)); a.append(held);
    streichen(held); held.addEventListener("click", function (e) { if (!e.target.closest("button") && !held.gezogen) { held.classList.add("benutzt"); SZ.tipp(e); } });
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

  /* Eine Geste für alles Bewegliche. Seitlich streichen bewegt das Motiv, senkrecht scrollt der Browser.
     Dreht derselbe Finger nach dem Streichen nach oben oder unten ab, scrollt die Seite einfach weiter.
     an.zieh(weg, x, y): seitlicher Weg in Pixeln. an.los(weg, tempo): Finger weg. an.immer(e): jede Berührung und Mausbewegung. */
  var schwung = 0;
  function wischen(ort, an) {
    var f = null, m = null; ort.classList.add("wischbar");
    function rollen(y) { (voll.open ? vollInhalt : window).scrollBy({ top: y, behavior: "instant" }); }
    function zieh(weg, x, y) { ort.classList.add("benutzt"); if (an.zieh) an.zieh(weg, x, y); }
    function los(weg, v) { if (an.los) an.los(weg, v); }
    ort.addEventListener("dragstart", function (e) { e.preventDefault(); });
    ort.addEventListener("pointerdown", function (e) { if (e.pointerType !== "mouse" || e.button || e.target.closest("button")) return; ort.gezogen = false; m = { x0: e.clientX, x: e.clientX, t: e.timeStamp, v: 0 }; });
    ort.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse") return; if (an.immer) { ort.classList.add("benutzt"); an.immer(e); } if (an.schwebt) an.schwebt(e);
      if (!m) return; if (!ort.gezogen && Math.abs(e.clientX - m.x0) > 5) { ort.gezogen = true; ort.setPointerCapture(e.pointerId); }
      if (ort.gezogen) { m.v = m.v * .5 + (e.clientX - m.x) / Math.max(4, e.timeStamp - m.t) * .5; m.x = e.clientX; m.t = e.timeStamp; zieh(e.clientX - m.x0, e.clientX, e.clientY); }
    });
    function mausweg(e) { if (e.pointerType !== "mouse" || !m) return; if (ort.gezogen) los(m.x - m.x0, e.timeStamp - m.t < 90 ? m.v : 0); m = null; }
    ort.addEventListener("pointerup", mausweg);
    ort.addEventListener("pointercancel", function (e) { mausweg(e); if (f) f.nativ = true; });
    ort.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse" && an.weg) an.weg(); });
    ort.addEventListener("touchstart", function (e) { cancelAnimationFrame(schwung); ort.gezogen = false; var t = e.touches[0]; f = e.touches.length > 1 ? null : { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, ax: t.clientX, ay: t.clientY, quer: null, rollt: false, v: 0, vx: 0, t: e.timeStamp, nativ: false }; }, { passive: true });
    ort.addEventListener("touchmove", function (e) {
      if (!f || e.touches.length > 1) return; var t = e.touches[0], x = t.clientX, y = t.clientY, dy = y - f.y, zeit = Math.max(4, e.timeStamp - f.t);
      if (an.immer) { ort.classList.add("benutzt"); an.immer(t); }
      if (f.quer === null && Math.hypot(x - f.x0, y - f.y0) > 8) { f.quer = Math.abs(x - f.x0) > Math.abs(y - f.y0); if (f.quer) f.x0 = x; }
      if (f.quer && !f.nativ) {
        ort.gezogen = true;
        if (!f.rollt) { if (Math.abs(y - f.ay) > 16 && Math.abs(y - f.ay) > Math.abs(x - f.ax) * 1.1) { f.rollt = true; los(f.x - f.x0, 0); } else if (Math.abs(x - f.ax) > 28) { f.ax = x; f.ay = y; } }
        if (f.rollt) { rollen(-dy); f.v = f.v * .6 - dy / zeit * .4; } else { f.vx = f.vx * .5 + (x - f.x) / zeit * .5; zieh(x - f.x0, x, y); }
      }
      f.x = x; f.y = y; f.t = e.timeStamp;
    }, { passive: true });
    function ende(e) {
      if (f && f.quer && !f.rollt) los(f.x - f.x0, e.timeStamp - f.t < 90 && e.type === "touchend" ? f.vx : 0);
      if (f && f.rollt && !f.nativ && !ruhig && e.timeStamp - f.t < 90 && Math.abs(f.v) > .08) { var v = f.v, alt = performance.now(); schwung = requestAnimationFrame(function aus(n) { var d = Math.min(40, n - alt); alt = n; rollen(v * d); v *= Math.exp(-d / 325); if (Math.abs(v) > .02) schwung = requestAnimationFrame(aus); }); }
      f = null;
    }
    ort.addEventListener("touchend", ende, { passive: true }); ort.addEventListener("touchcancel", ende, { passive: true });
  }
  /* 3D-Szene: reagiert auf jede Berührung. Foto: lässt sich seitlich umblättern. */
  function streichen(held) {
    if (held.dataset.szene !== "foto") { wischen(held, { immer: function (e) { SZ.zeiger(e); } }); return; }
    wischen(held, { zieh: function (w, x, y) { var r = held.getBoundingClientRect(); SZ.zieh(w / r.width, (y - r.top) / r.height); }, los: function (w, v) { SZ.los(v); } });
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

  /* ---------- Raumlicht: das Foto der Branche beleuchtet unscharf die ganze Seite ---------- */
  var LICHT = { restaurant: ["#d98a2e", "#9a2438", "#5c7d2e"], friseur: ["#c8804f", "#6b3fa0", "#2f6d8f"], kosmetik: ["#e59a8c", "#a9527c", "#c79a5a"], imbiss: ["#ef9a1f", "#c4321f", "#5d8a2a"], handwerk: ["#d8923c", "#2f5f94", "#8a5a34"], cafe: ["#c98a4b", "#7a4326", "#3f7a6a"], hund: ["#58a6c9", "#d08a4a", "#4a7f5c"], praxis: ["#4fb0b8", "#3a6fb5", "#6fae86"], fahrrad: ["#d9772e", "#2c7f8c", "#5a4aa0"], baeckerei: ["#e3a24a", "#a8552a", "#7a8a3a"], auto: ["#d8442e", "#2f5c9a", "#c98a2e"], blumen: ["#d9709a", "#3f8a5a", "#8a5fc0"] };
  function raumlicht() {
    var l = LICHT[wahl.branche] || LICHT.restaurant; l.forEach(function (f, i) { $("#raum").style.setProperty("--l" + (i + 1), f); });
    var r = $("#raum"), url = window.FOTO(B[wahl.branche].fotos[0], 90), b; if (r.dataset.url === url) return; r.dataset.url = url;
    b = el("img"); b.alt = ""; b.style.opacity = 0; r.append(b);
    b.onload = function () { b.offsetWidth; b.style.opacity = 1; setTimeout(function () { while (r.firstChild && r.firstChild !== b && b.parentNode) r.firstChild.remove(); }, 950); }; b.onerror = function () { b.remove(); }; b.src = url;
  }
  /* Der Glanz auf dem Glas folgt Finger oder Maus und erlischt danach */
  if (!ruhig) document.addEventListener("pointermove", function (e) {
    var g = e.target.closest && e.target.closest(".glas"); if (!g) return; var r = g.getBoundingClientRect();
    g.style.setProperty("--mx", (e.clientX - r.left).toFixed(0) + "px"); g.style.setProperty("--my", (e.clientY - r.top).toFixed(0) + "px"); g.classList.add("glanz"); clearTimeout(g.uhr); g.uhr = setTimeout(function () { g.classList.remove("glanz"); }, 420);
  }, { passive: true });

  /* ---------- Vorschau: alte Seite klappt wie zwei Flügel auf ---------- */
  function standbild(quelle) { var k = quelle.cloneNode(true), c = $("canvas", k); if (c) c.remove(); var f = SZ.foto(); if (f) { f.className = "szene"; $(".held", k).prepend(f); } $(".held", k).classList.add("fest"); return k; }
  function zeigen(animiert) {
    $$(".fluegel", buehne).forEach(function (f) { f.remove(); });
    var alt = $(".bsp", buehne), bild = null; if (alt && animiert && !ruhig) bild = [standbild(alt), standbild(alt)];
    var neu = beispiel(false); if (alt) alt.remove(); buehne.prepend(neu);
    $("[data-hin]", neu).addEventListener("click", function () { oeffnen(true); });
    raumlicht();
    aktualisieren(); szeneStart(neu); spaeterBauen();
    if (bild) bild.forEach(function (b, i) {
      var f = el("div", "fluegel " + (i ? "r" : "l")); f.setAttribute("aria-hidden", "true"); f.inert = true; f.append(b); buehne.append(f);
      f.animate([{ transform: "rotateY(0)", filter: "brightness(1)" }, { transform: "rotateY(" + (i ? 1 : -1) * 94 + "deg)", filter: "brightness(.55)" }], { duration: 800, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }).onfinish = function () { f.remove(); };
    });
  }
  function aktualisieren() { beschriften(buehne); $("#adresse").textContent = adresse(anzeigeName()); kontakt(); }
  function waehle(b) {
    if (b === wahl.branche) return; wahl.branche = b; wahl.option = 0; korb = anzahl = 0;
    $$("[data-wahl]").forEach(function (x) { var an = x.dataset.wahl === b; x.setAttribute("aria-pressed", an); if (an) { var l = x.parentNode; l.scrollTo({ left: x.offsetLeft - (l.clientWidth - x.offsetWidth) / 2, behavior: ruhig ? "auto" : "smooth" }); } });
    zeigen(true);
  }
  /* Restaurant steht vorn, der Rest in der Reihenfolge aus beispiele.js */
  ["restaurant"].concat(Object.keys(B).filter(function (k) { return k !== "restaurant"; })).forEach(function (k) { var b = el("button", "", B[k].titel); b.type = "button"; b.dataset.wahl = k; b.setAttribute("aria-pressed", k === wahl.branche); b.addEventListener("click", function () { waehle(k); }); $("#branchen").append(b); });
  feld.addEventListener("input", function () { wahl.name = feld.value; aktualisieren(); szeneName(buehne); spaeterBauen(); });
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

  /* Bauplan: In Ruhe steht die fertige Website da. Seitlich streichen fächert sie in ihre Schichten auf, loslassen setzt sie zusammen. */
  var modell = $("#modell");
  function faecher(e, r) { modell.style.setProperty("--e", e.toFixed(3)); modell.style.setProperty("--r", r.toFixed(3)); }
  wischen(modell, {
    zieh: function (w) { modell.classList.add("zieht"); var a = clamp(w / (modell.clientWidth * .42), -1, 1); faecher(Math.min(1, Math.abs(a) * 1.25), a); },
    los: function () { modell.classList.remove("zieht"); faecher(0, 0); },
    schwebt: function (e) { if (ruhig) return; modell.classList.add("benutzt"); var r = modell.getBoundingClientRect(), a = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1); faecher(1, Math.abs(a) < .3 ? (a < 0 ? -.3 : .3) : a); },
    weg: function () { modell.classList.remove("zieht"); faecher(0, 0); }
  });

  /* Arbeitsprobe: seitlich durch die echten Seiten wischen, das Telefon dreht sich mit */
  var telefon = $("#telefon"), band = $("#band"), punkte = $("#punkte"), seiten = band.children.length, seite = 0;
  function blaettern(n) {
    seite = clamp(n, 0, seiten - 1); telefon.classList.remove("zieht"); band.style.transform = "translateX(" + -100 * seite + "%)"; telefon.style.setProperty("--k", 0);
    $$("button", punkte).forEach(function (b, i) { b.setAttribute("aria-current", i === seite); });
  }
  Array.from(band.children).forEach(function (b, i) { var k = el("button"); k.type = "button"; k.setAttribute("aria-label", b.alt); k.addEventListener("click", function () { blaettern(i); }); punkte.append(k); });
  wischen(telefon, {
    zieh: function (w) { var b = band.clientWidth, a = w / b; if ((!seite && a > 0) || (seite === seiten - 1 && a < 0)) a *= .28; a = clamp(a, -1, 1); telefon.classList.add("zieht"); band.style.transform = "translateX(" + (a - seite) * 100 + "%)"; telefon.style.setProperty("--k", a.toFixed(3)); },
    los: function (w, v) { var a = w / band.clientWidth; blaettern(seite + (a < -.22 || v < -.35 ? 1 : a > .22 || v > .35 ? -1 : 0)); }
  });
  telefon.addEventListener("click", function () { if (!telefon.gezogen) blaettern((seite + 1) % seiten); });
  blaettern(0);

  /* Der Falter schlägt nur, wenn man über ihn streicht */
  function schlag(w) { falter.style.setProperty("--f", (.5 - .5 * Math.cos(w / 30)).toFixed(3)); }
  if (!ruhig) wischen(falter, { zieh: function (w) { schlag(w + 26); }, schwebt: function (e) { schlag(e.clientX); } });

  /* ---------- Preise ---------- */
  function preise() {
    $("#liste").replaceChildren.apply($("#liste"), CFG.pakete.map(function (p) {
      var a = el("article", "paket" + (p.empfohlen ? " gut" : "")); a.innerHTML = '<div class="paket-kopf"><h3></h3><p class="paket-preis"><b><small class="ab">ab </small><span></span> € <small class="mo">im Monat</small></b><i></i></p></div><div class="paket-inhalt"><p></p><ul></ul></div><button type="button" class="knopf"></button>';
      $("h3", a).innerHTML = p.name + (p.empfohlen ? "<small>Unsere Empfehlung</small>" : ""); var k = $("button", a); k.textContent = p.name + " anfragen";
      k.addEventListener("click", function () { wahl.paket = p.name + (wahl.modus === "monatlich" ? " monatlich" : " einmalig"); kontakt(); $("#kontakt").scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); });
      return a;
    })); preiseSetzen(false);
  }
  function preiseSetzen(animiert) {
    var abo = wahl.modus === "monatlich";
    $$(".paket").forEach(function (a, i) {
      var p = CFG.pakete[i], z = $("span", $("b", a)), soll = abo ? p.monatlich : p.einmalig, ist = parseInt((z.textContent || "0").replace(/\D/g, ""), 10) || 0, t0 = performance.now() + i * 70;
      $(".ab", a).hidden = abo || !p.einmaligAb; $(".mo", a).hidden = !abo; $("i", a).textContent = abo ? "plus " + euro(p.einrichtung) + " € Einrichtung, im ersten Jahr zusammen " + euro(p.monatlich * 12 + p.einrichtung) + "\u00a0€" : "einmalig, kein Abo";
      $(".paket-inhalt p", a).textContent = p.inhalt; $(".paket-inhalt ul", a).replaceChildren.apply($(".paket-inhalt ul", a), p.liste.concat(abo ? p.minuten + " Minuten Änderungen im Monat" : "30 Tage kleine Änderungen").map(function (t) { return el("li", "", t); }));
      if (!animiert || ruhig) { z.textContent = euro(soll); return; }
      a.lauf = (a.lauf || 0) + 1; var nr = a.lauf;
      (function zaehl(t) { if (a.lauf !== nr) return; var k = clamp((t - t0) / 650, 0, 1); k = 1 - Math.pow(1 - k, 4); z.textContent = euro(Math.round(ist + (soll - ist) * k)); if (k < 1) requestAnimationFrame(zaehl); })(performance.now());
    });
    $("#bedingung").textContent = abo
      ? "Hosting, Domain und Pflege sind enthalten. Das Abo läuft mindestens 12 Monate, danach kündigst du mit einem Monat Frist. Alle Preise zzgl. USt., nur für Unternehmen."
      : "Hosting und Domain sind im ersten Jahr enthalten, danach zahlst du beides direkt beim Anbieter. Die Hälfte zahlst du bei Auftrag, den Rest vor der Veröffentlichung. Alle Preise zzgl. USt., nur für Unternehmen.";
  }
  $$("[data-modus]").forEach(function (b) { b.addEventListener("click", function () { if (wahl.modus === b.dataset.modus) return; wahl.modus = b.dataset.modus; $$("[data-modus]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); preiseSetzen(true); }); });

  /* ---------- Kontakt: baut aus Vorschau, Paket und Formular eine fertige Nachricht ---------- */
  var aBetrieb = $("#aBetrieb"), aName = $("#aName"), aText = $("#aText");
  function kontakt() {
    var name = wahl.name.trim(); if (!aBetrieb.dataset.eigen) aBetrieb.value = name;
    var teile = []; if (name || wahl.gewaehlt) teile.push("Beispiel " + B[wahl.branche].titel); if (wahl.paket) teile.push("Paket " + wahl.paket);
    $("#auswahl").textContent = teile.length ? "Schicken wir mit: " + teile.join(", ") : "";
    var z = ["Hallo Dominik, ich möchte einen kostenlosen Website-Entwurf.", ""];
    if (aBetrieb.value.trim()) z.push("Betrieb: " + aBetrieb.value.trim()); if (aName.value.trim()) z.push("Name: " + aName.value.trim());
    if (name || wahl.gewaehlt) z.push("Beispiel, das mir gefällt: " + B[wahl.branche].titel); if (wahl.paket) z.push("Paket: " + wahl.paket); if (aText.value.trim()) z.push("", aText.value.trim());
    var text = encodeURIComponent(z.join("\n")), w = $("#whatsapp"), m = $("#mail"), da = !!(CFG.whatsapp || CFG.email);
    w.hidden = !CFG.whatsapp; m.hidden = !CFG.email; if (CFG.whatsapp) w.href = "https://wa.me/" + CFG.whatsapp + "?text=" + text;
    if (CFG.email) m.href = "mailto:" + CFG.email + "?subject=" + encodeURIComponent("Kostenloser Website-Entwurf" + (aBetrieb.value.trim() ? " für " + aBetrieb.value.trim() : "")) + "&body=" + text;
    $("#weg").textContent = !CFG.email ? "WhatsApp" : !CFG.whatsapp ? "Dein Mailprogramm" : "WhatsApp oder dein Mailprogramm"; $("#anfrage").hidden = !da; $("#bald").hidden = da;
  }
  aBetrieb.addEventListener("input", function () { aBetrieb.dataset.eigen = "1"; kontakt(); }); [aName, aText].forEach(function (x) { x.addEventListener("input", kontakt); });
  $("#anfrage").addEventListener("submit", function (e) { e.preventDefault(); });
  function zumKontakt() { wahl.gewaehlt = true; kontakt(); $("#kontakt").scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); }
  $("#genauso").addEventListener("click", function (e) { e.preventDefault(); zumKontakt(); });
  $("#vollAnfrage").addEventListener("click", function () { voll.close(); setTimeout(zumKontakt, 60); });

  /* Lange Namen in der Überschrift: Schrift kleiner statt Wort zerreißen */
  function titel() { var t = $("#titel"), g; t.style.fontSize = ""; t.style.overflowWrap = "normal"; g = parseFloat(getComputedStyle(t).fontSize); while (t.scrollWidth > t.clientWidth && g > 24) t.style.fontSize = (g -= 2) + "px"; if (g <= 24) t.style.overflowWrap = "anywhere"; }
  addEventListener("resize", titel); if (document.fonts) document.fonts.ready.then(titel);
  /* Persönlicher Link für Briefe und QR-Codes: .../seitenfalter/#fuer=Salon%20Luna&branche=friseur
     Mit &ansicht=ganz öffnet sich gleich die ganze Beispiel-Website.
     Alles hinter # bleibt im Browser und wird nicht an den Server geschickt. */
  (function () {
    var q = new URLSearchParams(location.hash.slice(1)), n = (q.get("fuer") || "").trim().slice(0, 32), b = q.get("branche");
    if (b && Object.prototype.hasOwnProperty.call(B, b)) { wahl.branche = b; $$("[data-wahl]").forEach(function (x) { var an = x.dataset.wahl === b, l = x.parentNode; x.setAttribute("aria-pressed", an); if (!an) return; function hin() { l.scrollLeft = x.offsetLeft - (l.clientWidth - x.offsetWidth) / 2; } requestAnimationFrame(hin); addEventListener("load", hin); if (document.fonts) document.fonts.ready.then(hin); }); }
    if (n) { wahl.name = n; feld.value = n; $("#titel").textContent = "So sieht " + n + " online aus."; titel(); }
  })();
  if (CFG.cunumaLinkAktiv) { $("#probeLink").hidden = false; $("#probeLink a").href = CFG.cunumaLink; }

  SZ.fertig = function () { spaeterBauen(); };
  preise(); zeigen(false);
  if (/(^|&)ansicht=ganz(&|$)/.test(location.hash.slice(1))) oeffnen(false);
})();
