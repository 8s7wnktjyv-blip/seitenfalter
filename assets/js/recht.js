/* Füllt Impressum und Datenschutz aus config.js. Leere Angaben bleiben ausgeblendet. */
document.querySelectorAll("[data-cfg]").forEach(function (el) {
  var wert = window.SEITENFALTER[el.dataset.cfg];
  if (!wert) return;
  el.querySelector("span").textContent = wert;
  el.hidden = false;
});
(function () {
  var c = window.SEITENFALTER, offen = document.getElementById("offen");
  if (offen) offen.hidden = !!(c.strasse && (c.email || c.telefon || c.whatsapp));
})();
