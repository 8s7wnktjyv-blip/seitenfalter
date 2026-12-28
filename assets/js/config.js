/* ============================================================
   SEITENFALTER · ZENTRALE EINSTELLUNGEN & PREISLISTE
   Hier änderst du alles Wichtige an einer Stelle.
   ============================================================ */
window.SEITENFALTER = {
  firmenname: "Seitenfalter",
  slogan: "Entfaltet dein Geschäft.",
  inhaber: "Dominik Böhm",
  ort: "91080 Uttenreuth",

  /* Kontakt – leer lassen, solange es keine echte Nummer/Adresse gibt.
     Dann zeigt die Seite einen Hinweis statt eines toten Buttons. */
  whatsapp: "",          /* z. B. "491701234567" (ohne +, ohne Leerzeichen) */
  email: "",             /* z. B. "hallo@seitenfalter.de" */

  /* CUNUMA-Link in der Arbeitsprobe: vorerst ausgeschaltet */
  cunumaLinkAktiv: false,
  cunumaLink: "https://8s7wnktjyv-blip.github.io/cunuma-bike-parts/",

  preisAb: 39,

  pakete: [
    {
      id: "start", name: "Start", empfohlen: false,
      monatlich: 39, einrichtung: 99, einmalig: 690, einmaligAb: false,
      leistungen: [
        "Eine Seite",
        "Kontakt und Öffnungszeiten",
        "30 Minuten Änderungen im Monat"
      ]
    },
    {
      id: "plus", name: "Plus", empfohlen: true,
      monatlich: 69, einrichtung: 149, einmalig: 1290, einmaligAb: false,
      leistungen: [
        "Bis 5 Seiten",
        "Terminbuchung",
        "Galerie",
        "60 Minuten Änderungen im Monat"
      ]
    },
    {
      id: "premium", name: "Premium", empfohlen: false,
      monatlich: 119, einrichtung: 299, einmalig: 2490, einmaligAb: true,
      leistungen: [
        "Individuelles Design",
        "3D und Animationen",
        "120 Minuten Änderungen im Monat"
      ]
    }
  ]
};
