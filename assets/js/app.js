/* SEITENFALTER: Live-Vorschau, Preise, Kontakt. Einstellungen stehen in config.js. */
(function () {
  "use strict";
  var CFG = window.SEITENFALTER;
  var ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var euro = function (n) { return n.toLocaleString("de-DE"); };

  var BRANCHEN = {
    friseur: { titel: "Friseur", muster: "Salon Kante" },
    kosmetik: { titel: "Kosmetik", muster: "Studio Mira" },
    imbiss: { titel: "Imbiss", muster: "Heiß & Fettig" },
    handwerk: { titel: "Handwerk", muster: "Meisterbetrieb Wolf" },
    cafe: { titel: "Café", muster: "Café Sonnenschein" },
    hund: { titel: "Hundesalon", muster: "Fell & Fein" },
    praxis: { titel: "Praxis", muster: "Praxis Bewegt" },
    fahrrad: { titel: "Fahrradladen", muster: "Radhaus Nord" },
    restaurant: { titel: "Restaurant", muster: "Gasthaus zur Linde" },
    baeckerei: { titel: "Bäckerei", muster: "Bäckerei Krume" },
    auto: { titel: "Autowerkstatt", muster: "Werkstatt Adler" },
    blumen: { titel: "Blumenladen", muster: "Blumen & Blatt" }
  };
  var wahl = { name: "", branche: "friseur", paket: "", modus: "monatlich" };
  var buehne = $("#buehne"), feld = $("#name"), voll = $("#voll"), vollInhalt = $("#vollInhalt");

  function anzeigeName() { return wahl.name.trim() || BRANCHEN[wahl.branche].muster; }
  function adresse(n) {
    return (n.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/&/g, " und ").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "dein-betrieb") + ".de";
  }

  /* Der Name füllt die Breite. Lange Namen brechen um, statt winzig zu werden. */
  function einpassen(el) {
    var breite = el.clientWidth, hoehe = el.closest(".bsp").clientWidth;
    if (!breite) return;
    el.style.whiteSpace = "nowrap"; el.style.width = "max-content"; el.style.fontSize = "100px";
    var passt = 100 * breite / el.offsetWidth;
    el.style.width = "";
    var max = Math.min(hoehe * .34, 230), min = Math.min(breite * .15, 96);
    if (passt < min) {
      el.style.whiteSpace = "normal"; passt = min;
      el.style.fontSize = passt + "px";
      while (el.scrollWidth > breite + 1 && passt > 18) { passt -= 2; el.style.fontSize = passt + "px"; }
    }
    el.style.fontSize = Math.min(max, passt) + "px";
    /* Friseur: Das Haar berührt den Namen nur, statt ihn zu verdecken */
    var held = el.closest(".fr-held");
    if (held) {
      var bild = $("img", held), oben = el.offsetTop + el.offsetHeight - parseFloat(el.style.fontSize) * .1;
      bild.style.top = oben + "px";
      bild.style.height = Math.max(180, $(".fr-fuss", held).offsetTop + 10 - oben) + "px";
    }
  }
  function beschriften(wurzel) {
    $$("[data-name]", wurzel).forEach(function (el) {
      el.textContent = anzeigeName();
      if (el.hasAttribute("data-fit")) einpassen(el);
    });
  }
  function neuesBeispiel() { return $("#tpl-" + wahl.branche).content.firstElementChild.cloneNode(true); }

  function zeigen(animiert) {
    $$(".fluegel", buehne).forEach(function (f) { f.remove(); });
    var alt = $(".bsp", buehne), neu = neuesBeispiel();
    neu.querySelectorAll("button").forEach(function (b) { b.addEventListener("click", oeffnen); });
    if (alt) alt.remove();
    buehne.appendChild(neu);
    document.body.dataset.branche = wahl.branche;
    $("meta[name=theme-color]").content = getComputedStyle(document.body).getPropertyValue("--ton").trim();
    aktualisieren();
    if (!alt || !animiert || ruhig) return;
    [["l", -1], ["r", 1]].forEach(function (s) {
      var f = document.createElement("div");
      f.className = "fluegel " + s[0]; f.setAttribute("aria-hidden", "true"); f.inert = true;
      f.appendChild(alt.cloneNode(true));
      buehne.appendChild(f);
      f.animate([{ transform: "rotateY(0)", filter: "brightness(1)" }, { transform: "rotateY(" + s[1] * 92 + "deg)", filter: "brightness(.6)" }],
        { duration: 750, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }).onfinish = function () { f.remove(); };
    });
  }
  function aktualisieren() {
    beschriften(buehne);
    $("#adresse").textContent = adresse(anzeigeName());
    feld.placeholder = "z. B. " + BRANCHEN[wahl.branche].muster;
    kontakt();
  }

  feld.addEventListener("input", function () { wahl.name = feld.value; aktualisieren(); });
  $("#eingabe").addEventListener("submit", function (e) { e.preventDefault(); feld.blur(); });
  $$("[data-wahl]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (b.dataset.wahl === wahl.branche) return;
      wahl.branche = b.dataset.wahl;
      $$("[data-wahl]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      zeigen(true);
    });
  });
  addEventListener("resize", function () { beschriften(buehne); if (voll.open) beschriften(vollInhalt); });
  if (document.fonts) {
    Promise.all(["900 40px Archivo", "700 40px Fredoka", "500 40px Cormorant"].map(function (f) { return document.fonts.load(f); }))
      .then(function () { beschriften(buehne); }, function () {});
  }

  /* Ganze Beispiel-Website */
  function oeffnen(e) {
    var zumTermin = e && e.currentTarget.hasAttribute("data-termin");
    var seite = neuesBeispiel();
    vollInhalt.replaceChildren(seite);
    voll.showModal();
    document.documentElement.style.overflow = "hidden";
    beschriften(vollInhalt);
    var kal = $("[data-kalender]", seite);
    if (kal) kalender(kal);
    function hin() { $(".termin", seite).scrollIntoView({ behavior: ruhig ? "auto" : "smooth" }); }
    $$("[data-termin]", seite).forEach(function (b) { b.addEventListener("click", hin); });
    vollInhalt.scrollTop = 0;
    if (zumTermin) hin();
  }
  $("#oeffnen").addEventListener("click", oeffnen);
  $("#schliessen").addEventListener("click", function () { voll.close(); });
  voll.addEventListener("close", function () { document.documentElement.style.overflow = ""; vollInhalt.replaceChildren(); });

  function kalender(ort) {
    var tag = "", zeit = "", text = document.createElement("p");
    text.className = "kal-text"; text.setAttribute("aria-live", "polite");
    function melden() {
      text.textContent = tag && zeit ? tag + " um " + zeit + " Uhr. Hier würde jetzt deine Terminanfrage ankommen."
        : tag ? "Und welche Uhrzeit?" : zeit ? "Und an welchem Tag?" : "Such dir Tag und Uhrzeit aus.";
    }
    function zeile(werte, setzen) {
      var z = document.createElement("div"); z.className = "kal-zeile";
      werte.forEach(function (w) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = w; b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", function () {
          $$("button", z).forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); setzen(w); melden();
        });
        z.appendChild(b);
      });
      ort.appendChild(z);
    }
    var tage = [], d = new Date();
    while (tage.length < 4) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() > 1 && !(d.getMonth() === 0 && d.getDate() === 1)) tage.push(["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()] + " " + d.getDate() + "." + (d.getMonth() + 1) + ".");
    }
    zeile(tage, function (w) { tag = w; });
    zeile(["9:00", "10:30", "12:00", "13:30"], function (w) { zeit = w; });
    ort.appendChild(text); melden();
  }

  /* Preise */
  function preise() {
    var abo = wahl.modus === "monatlich";
    $("#liste").replaceChildren.apply($("#liste"), CFG.pakete.map(function (p) {
      var a = document.createElement("article"); a.className = "paket";
      a.innerHTML = '<div class="paket-kopf"><h3></h3><p class="paket-preis"></p></div><p class="paket-inhalt"></p><button type="button" class="knopf"></button>';
      $("h3", a).innerHTML = p.name + (p.empfohlen ? "<small>Unsere Empfehlung</small>" : "");
      $(".paket-preis", a).innerHTML = abo
        ? "<b>" + euro(p.monatlich) + " € <small>im Monat</small></b>plus " + euro(p.einrichtung) + " € Einrichtung"
        : "<b>" + (p.einmaligAb ? "<small>ab</small> " : "") + euro(p.einmalig) + " €</b>einmalig";
      $(".paket-inhalt", a).textContent = p.inhalt + " " + (abo ? p.minuten + " Minuten Änderungen im Monat." : "30 Tage kleine Änderungen.");
      var k = $("button", a); k.textContent = p.name + " anfragen";
      k.addEventListener("click", function () {
        wahl.paket = p.name + (abo ? " monatlich" : " einmalig"); kontakt();
        $("#kontakt").scrollIntoView({ behavior: ruhig ? "auto" : "smooth" });
      });
      return a;
    }));
    $("#bedingung").textContent = abo
      ? "Hosting, Domain und Pflege sind enthalten. Das Abo läuft mindestens 12 Monate, danach kündigst du mit einem Monat Frist. Alle Preise zzgl. USt., nur für Unternehmen."
      : "Hosting und Domain sind im ersten Jahr enthalten, danach zahlst du beides direkt beim Anbieter. Die Hälfte zahlst du bei Auftrag, den Rest vor der Veröffentlichung. Alle Preise zzgl. USt., nur für Unternehmen.";
  }
  $$("[data-modus]").forEach(function (b) {
    b.addEventListener("click", function () {
      wahl.modus = b.dataset.modus;
      $$("[data-modus]").forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      preise();
    });
  });

  /* Kontakt */
  function kontakt() {
    var teile = [];
    if (wahl.name.trim()) teile.push("Betrieb: " + wahl.name.trim(), "Branche: " + BRANCHEN[wahl.branche].titel);
    if (wahl.paket) teile.push("Paket: " + wahl.paket);
    $("#auswahl").textContent = teile.join(", ");
    var text = encodeURIComponent(["Hallo Dominik, ich möchte einen kostenlosen Website-Entwurf."].concat(teile).join("\n"));
    var w = $("#whatsapp"), m = $("#mail");
    w.hidden = !CFG.whatsapp; m.hidden = !CFG.email;
    if (CFG.whatsapp) w.href = "https://wa.me/" + CFG.whatsapp + "?text=" + text;
    if (CFG.email) m.href = "mailto:" + CFG.email + "?subject=" + encodeURIComponent("Kostenloser Website-Entwurf") + "&body=" + text;
    $("#bald").hidden = !!(CFG.whatsapp || CFG.email);
  }
  if (CFG.cunumaLinkAktiv) { $("#probeLink").hidden = false; $("#probeLink a").href = CFG.cunumaLink; }

  preise();
  zeigen(false);

  /* Sanftes Einblenden beim Scrollen */
  if (!ruhig && "IntersectionObserver" in window) {
    var ziele = $$(".probe-text, .probe-bild, .pakete-kopf, .paket, .fragen h2, .fragen details, .kontakt h2, .kontakt p");
    ziele.forEach(function (el) { el.classList.add("auftritt"); });
    var beobachter = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("da"); beobachter.unobserve(e.target); } });
    }, { threshold: 0.1 });
    ziele.forEach(function (el) { beobachter.observe(el); });
  }
})();
