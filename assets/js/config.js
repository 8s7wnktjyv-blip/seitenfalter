/* SEITENFALTER: Alles Wichtige zum Ändern steht hier an einer Stelle. */
window.SEITENFALTER = {
  /* Kontakt. Solange beides leer ist, steht auf der Seite "Anfragen sind in Kürze möglich." */
  whatsapp: "4915754806152",     /* z. B. "491701234567" (ohne + und ohne Leerzeichen) */
  email: "",        /* z. B. "hallo@seitenfalter.de" */

  /* Impressum. Leere Angaben werden dort nicht angezeigt. */
  strasse: "Waldstraße 30",
  whatsappAnzeige: "01575 4806152",
  telefon: "",
  ustId: "",

  /* Link zur Arbeitsprobe, vorerst ausgeschaltet */
  cunumaLinkAktiv: false,
  cunumaLink: "https://8s7wnktjyv-blip.github.io/cunuma-bike-parts/",

  /* Preise in Euro, zzgl. USt. Der Preis "ab 39 €" im Einstieg steht zusätzlich in index.html. */
  pakete: [
    { name: "Start", empfohlen: false, monatlich: 39, einrichtung: 99, einmalig: 690, einmaligAb: false, minuten: 30,
      inhalt: "Für Betriebe, die man einfach finden und anrufen soll.",
      liste: ["Eine Seite mit Angebot, Öffnungszeiten und Anfahrt", "Knöpfe für Anruf, WhatsApp oder E-Mail", "Texte schreiben wir für dich"] },
    { name: "Plus", empfohlen: true, monatlich: 69, einrichtung: 149, einmalig: 1290, einmaligAb: false, minuten: 60,
      inhalt: "Für Betriebe, die Termine vergeben oder viel zu zeigen haben.",
      liste: ["Alles aus Start, auf bis zu 5 Seiten", "Terminbuchung", "Bildergalerie"] },
    { name: "Premium", empfohlen: false, monatlich: 119, einrichtung: 299, einmalig: 2490, einmaligAb: true, minuten: 120,
      inhalt: "Für Betriebe, an die man sich erinnern soll.",
      liste: ["Alles aus Plus", "Eigenes Design nur für deinen Betrieb", "3D und Animationen wie in den Beispielen"] }
  ]
};
