/* ============================================================
   SEITENFALTER · Studio
   Handgebauter Scroll-Motor: nur transform/opacity, ein
   rAF-Loop, Szenen pausieren außerhalb des Bildschirms.
   ============================================================ */
(function () {
  "use strict";
  var CFG = window.SEITENFALTER || {};
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function seg(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function ease(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOut(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function euro(n) { return n.toLocaleString("de-DE"); }

  /* ---------- Kopfleiste + Fortschritt ---------- */
  var topbar = $("#topbar"), progress = $("#progress");
  function drawChrome() {
    topbar.classList.toggle("scrolled", window.scrollY > 40);
    var max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.transform = "scaleX(" + (max > 0 ? clamp(window.scrollY / max, 0, 1) : 0) + ")";
  }

  /* ---------- Scroll-Szenen ---------- */
  var scenes = $$("[data-scene]").map(function (el) {
    return { el: el, name: el.dataset.scene, active: true, last: -1 };
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        scenes.forEach(function (s) { if (s.el === en.target) s.active = en.isIntersecting; });
      });
      requestTick();
    }, { rootMargin: "20% 0px" });
    scenes.forEach(function (s) { io.observe(s.el); });
  }
  function sceneProgress(el) {
    var r = el.getBoundingClientRect();
    var total = el.offsetHeight - window.innerHeight;
    return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
  }

  /* ---------- 1 · Einstieg: Glasflügel öffnen sich ---------- */
  var screenL = $(".screen-l"), screenR = $(".screen-r"), wings = $("#wings");
  var miniSites = $$(".screen-site"), shines = $$(".screen-shine");
  var heroCopy = $(".hero-copy"), stats = $(".stats");
  function heroScene(p) {
    /* Flügel: fast geschlossen (58°) -> offen (8°), dann Kamera hinein */
    var open = easeInOut(seg(p, .04, .52));
    var angle = 46 - 38 * open;
    var zoom = easeInOut(seg(p, .55, 1));
    screenL.style.transform = "rotateY(" + angle + "deg)";
    screenR.style.transform = "rotateY(" + (-angle) + "deg)";
    wings.style.transform = "translateX(-50%) scale(" + (1 + zoom * 1.9) + ") translateY(" + (zoom * 12) + "%)";
    wings.style.opacity = 1 - seg(p, .9, 1);
    var wake = .22 + .78 * ease(seg(p, .22, .58));
    miniSites.forEach(function (s) { s.style.opacity = wake; });
    /* Lichtstreifen beim Laden + beim Öffnen */
    var sweep = seg(p, -.02, .3);
    shines.forEach(function (s) {
      s.style.transform = "translateX(" + (-70 + sweep * 150) + "%)";
      s.style.opacity = Math.sin(sweep * Math.PI);
    });
    /* Text bleibt, weicht erst der Kamera */
    var fade = 1 - seg(p, .62, .92);
    heroCopy.style.opacity = fade;
    heroCopy.style.transform = "translateY(" + ((1 - fade) * -34) + "px)";
    stats.style.opacity = fade;
  }

  /* ---------- Arbeitsprobe: CUNUMA läuft durch ---------- */
  var workImg = $("#workImg");
  function workScene(p) {
    if (!workImg) return;
    var glass = workImg.parentElement;
    var maxShift = Math.max(0, workImg.offsetHeight - glass.clientHeight);
    workImg.style.transform = "translateY(" + (-maxShift * easeInOut(p)) + "px)";
  }

  /* ---------- 5 · Kontakt: Licht geht aus, Kante leuchtet ---------- */
  var edgeLine = $("#edgeLine"), kontaktCopy = $(".kontakt-copy");
  function kontaktScene(p) {
    edgeLine.style.transform = "scaleX(" + ease(seg(p, .25, .8)) + ")";
    kontaktCopy.style.opacity = .25 + .75 * ease(seg(p, 0, .45));
  }

  var ticking = false;
  function tick() {
    ticking = false;
    drawChrome();
    if (reduced) return;
    scenes.forEach(function (s) {
      if (!s.active) return;
      var p = sceneProgress(s.el);
      if (Math.abs(p - s.last) < .0004) return;
      s.last = p;
      if (s.name === "hero") heroScene(p);
      else if (s.name === "work") workScene(p);
      else if (s.name === "kontakt") kontaktScene(p);
    });
  }
  function requestTick() {
    if (!ticking) { ticking = true; requestAnimationFrame(tick); }
  }
  window.addEventListener("scroll", requestTick, { passive: true });
  window.addEventListener("resize", function () {
    scenes.forEach(function (s) { s.last = -1; });
    requestTick();
  });
  if (reduced) {
    miniSites.forEach(function (s) { s.style.opacity = 1; });
    screenL.style.transform = "rotateY(10deg)";
    screenR.style.transform = "rotateY(-10deg)";
    edgeLine.style.transform = "scaleX(1)";
  }
  tick();

  /* ---------- 2 · Live-Generator ---------- */
  var BRANCHES = {
    kosmetik: { label: "Kosmetik & Fußpflege", fallback: "Dein Studio" },
    friseur: { label: "Friseur", fallback: "Dein Salon" },
    imbiss: { label: "Imbiss", fallback: "Dein Imbiss" }
  };
  var state = { name: "", branch: "kosmetik", paket: null, modus: "monatlich" };
  var genName = $("#genName"), genUrl = $("#genUrl"), genFold = $("#genFold");
  var genSummary = $("#genSummary"), kontaktSummary = $("#kontaktSummary");
  var currentExample = null, foldBusy = false;

  function slug(name) {
    return name.toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);
  }
  function displayName() {
    return state.name.trim() || BRANCHES[state.branch].fallback;
  }
  function applyName(root) {
    var name = displayName();
    $$("[data-name]", root).forEach(function (el) {
      el.textContent = name;
      el.style.fontSize = name.length > 26 ? ".62em" : name.length > 18 ? ".78em" : "";
    });
    genUrl.textContent = (slug(state.name) || "dein-betrieb") + ".de";
    updateSummary();
  }
  function updateSummary() {
    var parts = [];
    if (state.name.trim()) parts.push("Betrieb: " + state.name.trim());
    parts.push("Branche: " + BRANCHES[state.branch].label);
    if (state.paket) parts.push("Paket: " + state.paket);
    genSummary.textContent = parts.join(" · ");
    kontaktSummary.textContent = parts.length > 1 || state.name.trim()
      ? "Deine Auswahl: " + parts.join(" · ") : "";
  }

  function bindExample(root) {
    applyName(root);
    $$("[data-book]", root).forEach(function (btn) {
      btn.addEventListener("click", openBooking);
    });
    $$("[data-route]", root).forEach(function (btn) {
      btn.addEventListener("click", function () {
        btn.textContent = "Route: Beispiel – im echten Betrieb führt sie direkt zu dir";
        setTimeout(function () { btn.textContent = "Route anzeigen"; }, 3200);
      });
    });
    var scroller = root;
    function onScroll() {
      var max = scroller.scrollHeight - scroller.clientHeight;
      var p = max > 0 ? clamp(scroller.scrollTop / max, 0, 1) : 0;
      /* Kosmetik: Cremestrich gibt Behandlungen frei */
      $$(".cream-path", root).forEach(function (path) {
        var len = path.getTotalLength();
        path.style.strokeDasharray = len;
        path.style.strokeDashoffset = len * (1 - clamp(p * 2.2, 0, 1));
      });
      /* Imbiss: Schichten setzen sich zusammen */
      $$(".b-layer", root).forEach(function (layer, i) {
        var t = ease(seg(p, i * .07, .45 + i * .07));
        layer.style.transform = "translateX(-50%) translateY(" + ((1 - t) * -46 * (6 - i)) + "px)";
        layer.style.opacity = .25 + .75 * t;
      });
    }
    scroller.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    if (state.branch === "friseur") initStrands(root);
  }

  function showExample(branch, animate) {
    var tpl = $("#tpl-" + branch);
    if (!tpl) return;
    var node = tpl.content.firstElementChild.cloneNode(true);
    function swap() {
      genFold.innerHTML = "";
      genFold.appendChild(node);
      currentExample = node;
      bindExample(node);
    }
    if (!animate || reduced || !currentExample) { swap(); return; }
    if (foldBusy) { swap(); return; }
    foldBusy = true;
    var out = genFold.animate([
      { transform: "rotateX(0deg)", opacity: 1 },
      { transform: "rotateX(-72deg)", opacity: .15 }
    ], { duration: 340, easing: "cubic-bezier(.5,0,.8,.4)" });
    out.onfinish = function () {
      swap();
      var into = genFold.animate([
        { transform: "rotateX(72deg)", opacity: .15 },
        { transform: "rotateX(0deg)", opacity: 1 }
      ], { duration: 520, easing: "cubic-bezier(.22,1,.36,1)" });
      into.onfinish = function () { foldBusy = false; };
    };
  }

  genName.addEventListener("input", function () {
    state.name = genName.value.slice(0, 40);
    if (currentExample) applyName(currentExample);
    if (fullscreenExample) applyName(fullscreenExample);
  });
  $$(".branch").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (btn.dataset.branch === state.branch) return;
      state.branch = btn.dataset.branch;
      $$(".branch").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on);
      });
      showExample(state.branch, true);
      updateSummary();
    });
  });
  showExample(state.branch, false);

  /* Friseur: Haarsträhnen reagieren auf den Finger */
  function initStrands(root) {
    var canvas = $(".exf-strands", root);
    if (!canvas || reduced) return;
    var ctx = canvas.getContext("2d");
    var pointer = { x: .5, y: .4 }, raf = null, running = true;
    function resize() {
      canvas.width = canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1);
      canvas.height = canvas.clientHeight * Math.min(2, window.devicePixelRatio || 1);
    }
    function draw(time) {
      if (!running || !canvas.isConnected) return;
      var w = canvas.width, h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < 46; i++) {
        var baseY = (i / 46) * h * 1.15 - h * .08;
        var sway = Math.sin(time / 1400 + i * .55) * h * .03;
        var pull = (pointer.y - baseY / h) * h * .22;
        ctx.beginPath();
        ctx.moveTo(-w * .05, baseY);
        ctx.bezierCurveTo(
          w * .35, baseY + sway + pull * pointer.x,
          w * .65, baseY - sway + pull * (1 - pointer.x),
          w * 1.05, baseY + sway * 1.6
        );
        ctx.strokeStyle = i % 7 === 0 ? "rgba(255,214,10,.5)" : "rgba(255,255,255,.20)";
        ctx.lineWidth = i % 7 === 0 ? 1.6 : 1;
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    }
    resize();
    raf = requestAnimationFrame(draw);
    root.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect();
      pointer.x = clamp((e.clientX - r.left) / r.width, 0, 1);
      pointer.y = clamp((e.clientY - r.top) / r.height, 0, 1);
    }, { passive: true });
    new IntersectionObserver(function (en) {
      running = en[0].isIntersecting;
      if (running && canvas.isConnected) raf = requestAnimationFrame(draw);
      else if (raf) cancelAnimationFrame(raf);
    }).observe(canvas);
  }

  /* ---------- Vollbild ---------- */
  var fullscreen = $("#fullscreen"), fsBody = $("#fsBody"), fsTitle = $("#fsTitle");
  var fullscreenExample = null, lastFocus = null;
  $("#genFull").addEventListener("click", function () {
    lastFocus = document.activeElement;
    var tpl = $("#tpl-" + state.branch);
    fullscreenExample = tpl.content.firstElementChild.cloneNode(true);
    fsBody.innerHTML = "";
    fsBody.appendChild(fullscreenExample);
    bindExample(fullscreenExample);
    fsTitle.textContent = displayName() + " · " + BRANCHES[state.branch].label;
    fullscreen.hidden = false;
    document.body.style.overflow = "hidden";
    $("#fsClose").focus();
  });
  function closeFullscreen() {
    fullscreen.hidden = true;
    fsBody.innerHTML = "";
    fullscreenExample = null;
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  $("#fsClose").addEventListener("click", closeFullscreen);
  $$(".fs-device").forEach(function (btn) {
    btn.addEventListener("click", function () {
      $$(".fs-device").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on);
      });
      fsBody.classList.toggle("device-computer", btn.dataset.device === "computer");
    });
  });

  /* ---------- Termin-Beispiel ---------- */
  var booking = $("#booking"), bookingDays = $("#bookingDays"),
      bookingTimes = $("#bookingTimes"), bookingResult = $("#bookingResult");
  var selDay = null, selTime = null;
  function chip(label, group, onPick) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "booking-chip"; b.textContent = label;
    b.addEventListener("click", function () {
      $$(".booking-chip", group).forEach(function (c) { c.classList.remove("is-active"); });
      b.classList.add("is-active");
      onPick(label);
    });
    group.appendChild(b);
    return b;
  }
  function openBooking() {
    lastFocus = document.activeElement;
    selDay = selTime = null;
    bookingResult.textContent = "";
    bookingDays.innerHTML = ""; bookingTimes.innerHTML = "";
    var days = ["Di", "Mi", "Do", "Fr", "Sa"];
    var today = new Date();
    for (var i = 1; i <= 5; i++) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      (function (date) {
        chip(days[(date.getDay() + 5) % 7] + " " + date.getDate() + "." + (date.getMonth() + 1) + ".",
          bookingDays, function (label) { selDay = label; });
      })(d);
    }
    ["9:00", "10:30", "13:00", "15:30", "17:00"].forEach(function (t) {
      chip(t + " Uhr", bookingTimes, function (label) { selTime = label; });
    });
    booking.hidden = false;
    $("#bookingClose").focus();
  }
  function closeBooking() {
    booking.hidden = true;
    if (lastFocus) lastFocus.focus();
  }
  $("#bookingClose").addEventListener("click", closeBooking);
  $("#bookingConfirm").addEventListener("click", function () {
    if (!selDay || !selTime) {
      bookingResult.textContent = "Wähle bitte einen Tag und eine Uhrzeit.";
      return;
    }
    bookingResult.textContent = "Beispiel: " + selDay + " um " + selTime +
      " wäre vorgemerkt. Es wurde nichts gebucht.";
  });

  /* ---------- 3 · Pakete ---------- */
  var tiersEl = $("#tiers");
  function renderTiers(animate) {
    tiersEl.innerHTML = "";
    (CFG.pakete || []).forEach(function (p) {
      var card = document.createElement("article");
      card.className = "tier" + (p.empfohlen ? " tier-featured" : "");
      var price, sub;
      if (state.modus === "monatlich") {
        price = euro(p.monatlich) + " € <small>/ Monat</small>";
        sub = "Einrichtung einmalig " + euro(p.einrichtung) + " € zzgl. USt.";
      } else {
        price = (p.einmaligAb ? "ab " : "") + euro(p.einmalig) + " €";
        sub = "Einmalig zzgl. USt. · 1 Jahr Hosting und Domain enthalten";
      }
      card.innerHTML =
        (p.empfohlen ? '<span class="tier-badge">Empfohlen</span>' : "") +
        '<h3 class="tier-name"></h3>' +
        '<div class="tier-pricewrap"><p class="tier-price">' + price + "</p></div>" +
        '<p class="tier-sub"></p><ul class="tier-list"></ul>' +
        '<button type="button" class="btn btn-dark"></button>';
      $(".tier-name", card).textContent = p.name;
      $(".tier-sub", card).textContent = sub;
      var list = $(".tier-list", card);
      p.leistungen.forEach(function (l) {
        var li = document.createElement("li");
        li.textContent = l;
        list.appendChild(li);
      });
      var btn = $(".btn", card);
      btn.textContent = p.name + " anfragen";
      btn.addEventListener("click", function () {
        state.paket = p.name + " (" + (state.modus === "monatlich"
          ? euro(p.monatlich) + " €/Monat + " + euro(p.einrichtung) + " € Einrichtung"
          : (p.einmaligAb ? "ab " : "") + euro(p.einmalig) + " € einmalig") + ")";
        updateSummary();
        updateContactLinks();
        document.getElementById("kontakt").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
      });
      tiersEl.appendChild(card);
      if (animate && !reduced) {
        $(".tier-price", card).animate([
          { transform: "rotateX(88deg)", opacity: 0 },
          { transform: "rotateX(0deg)", opacity: 1 }
        ], { duration: 560, easing: "cubic-bezier(.22,1,.36,1)" });
      }
    });
  }
  $$(".toggle-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (btn.dataset.modus === state.modus) return;
      state.modus = btn.dataset.modus;
      $$(".toggle-btn").forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on);
      });
      renderTiers(true);
    });
  });
  renderTiers(false);

  /* ---------- Kontakt ---------- */
  function anfrageText() {
    var lines = ["Hallo Seitenfalter, wir möchten einen kostenlosen Website-Entwurf."];
    if (state.name.trim()) lines.push("Betrieb: " + state.name.trim());
    lines.push("Branche: " + BRANCHES[state.branch].label);
    if (state.paket) lines.push("Paket: " + state.paket);
    return lines.join("\n");
  }
  var ctaWhatsApp = $("#ctaWhatsApp"), ctaMail = $("#ctaMail"), kontaktHint = $("#kontaktHint");
  function updateContactLinks() {
    var text = encodeURIComponent(anfrageText());
    var hasWhats = !!CFG.whatsapp, hasMail = !!CFG.email;
    ctaWhatsApp.href = hasWhats ? "https://wa.me/" + CFG.whatsapp + "?text=" + text : "#kontakt";
    ctaMail.href = hasMail
      ? "mailto:" + CFG.email + "?subject=" + encodeURIComponent("Kostenloser Website-Entwurf") + "&body=" + text
      : "#kontakt";
    if (!hasWhats && !hasMail) {
      kontaktHint.hidden = false;
      kontaktHint.textContent = "Hinweis für dich: WhatsApp-Nummer und E-Mail-Adresse noch in assets/js/config.js eintragen – dann führen diese Buttons direkt zu dir.";
    } else {
      kontaktHint.hidden = true;
    }
  }
  [ctaWhatsApp, ctaMail].forEach(function (a) {
    a.addEventListener("click", function (e) {
      updateContactLinks();
      if (a.getAttribute("href") === "#kontakt") {
        e.preventDefault();
        kontaktHint.hidden = false;
        kontaktHint.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      }
    });
  });
  $("#genAsk").addEventListener("click", function () {
    updateSummary();
    updateContactLinks();
    document.getElementById("kontakt").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
  });
  updateContactLinks();
  updateSummary();

  /* ---------- Rechtstexte ---------- */
  var legal = $("#legal"), legalBody = $("#legalBody");
  $$("[data-legal]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var tpl = $("#tpl-" + btn.dataset.legal);
      if (!tpl) return;
      lastFocus = document.activeElement;
      legalBody.innerHTML = "";
      legalBody.appendChild(tpl.content.cloneNode(true));
      legal.hidden = false;
      document.body.style.overflow = "hidden";
      $("#legalClose").focus();
    });
  });
  function closeLegal() {
    legal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus) lastFocus.focus();
  }
  $("#legalClose").addEventListener("click", closeLegal);
  legal.addEventListener("click", function (e) { if (e.target === legal) closeLegal(); });
  booking.addEventListener("click", function (e) { if (e.target === booking) closeBooking(); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!fullscreen.hidden) closeFullscreen();
    else if (!booking.hidden) closeBooking();
    else if (!legal.hidden) closeLegal();
  });

  /* Sanftes Einblenden beim Scrollen */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    var revealEls = $$(".generator h2, .generator .lead, .gen-controls, .work h2, .work .lead, .light h2, .tier, .faq-list details, .kontakt h2, .kontakt .lead");
    revealEls.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* Sanftes Einblenden beim Scrollen */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    var revealEls = $$(".generator h2, .generator .lead, .gen-controls, .work h2, .work .lead, .light h2, .tier, .faq-list details, .kontakt h2, .kontakt .lead");
    revealEls.forEach(function (el) { el.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    revealEls.forEach(function (el) { io.observe(el); });
  }
})();
