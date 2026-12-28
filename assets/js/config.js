/* SEITENFALTER: Alles Wichtige zum Ändern steht hier an einer Stelle. */
window.SEITENFALTER = {
  /* Kontakt. Solange beides leer ist, steht auf der Seite "Anfragen sind in Kürze möglich." */
  whatsapp: "",     /* z. B. "491701234567" (ohne + und ohne Leerzeichen) */
  email: "",        /* z. B. "hallo@seitenfalter.de" */

  /* Impressum. Leere Angaben werden dort nicht angezeigt. */
  strasse: "",
  telefon: "",
  ustId: "",

  /* Link zur Arbeitsprobe, vorerst ausgeschaltet */
  cunumaLinkAktiv: false,
  cunumaLink: "https://8s7wnktjyv-blip.github.io/cunuma-bike-parts/",

  /* Preise in Euro, zzgl. USt. Der Preis "ab 39 €" im Einstieg steht zusätzlich in index.html. */
  pakete: [
    { name: "Start", empfohlen: false, monatlich: 39, einrichtung: 99, einmalig: 690, einmaligAb: false,
      minuten: 30, inhalt: "Eine Seite mit Kontakt und Öffnungszeiten." },
    { name: "Plus", empfohlen: true, monatlich: 69, einrichtung: 149, einmalig: 1290, einmaligAb: false,
      minuten: 60, inhalt: "Bis zu 5 Seiten mit Terminbuchung und Galerie." },
    { name: "Premium", empfohlen: false, monatlich: 119, einrichtung: 299, einmalig: 2490, einmaligAb: true,
      minuten: 120, inhalt: "Individuelles Design mit 3D und Animationen, wie in den Beispielen oben." }
  ]
};
