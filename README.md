# Seitenfalter

Verkaufswebsite für Websites an kleine Betriebe. Reines HTML, CSS und JavaScript, kein Build-Schritt. Inhaber: Dominik Böhm, Uttenreuth.

## Ändern
- Kontakt, Impressum-Angaben, Preise und Pakete: `assets/js/config.js`
- Texte und die drei Beispiele: `index.html`
- „ab 39 €“ steht zusätzlich in `index.html` (Titel, Beschreibung, Einstieg)
- Nach jeder Änderung an CSS oder JavaScript in allen drei HTML-Dateien `?v=2` hochzählen, sonst zeigen Handys noch die alte Fassung

## Aufbau
1. Einstieg mit Live-Vorschau: Name und Branche eingeben, das Beispiel klappt wie zwei Flügel auf. Die Seite nimmt die Farbe der Branche an.
2. Arbeitsprobe CUNUMA (eigene Marke, kein Kundenauftrag). Link per `cunumaLinkAktiv` einschaltbar.
3. Preise, Fragen, Kontakt.

## Vor dem Start
- [ ] WhatsApp oder E-Mail in `config.js`. Bis dahin steht dort „Anfragen sind in Kürze möglich.“
- [ ] Straße in `config.js`, Umsatzsteuer-ID falls vorhanden
- [ ] Impressum und Datenschutz rechtlich prüfen lassen
- [ ] Danach `noindex` in `index.html` löschen, damit Google die Seite findet

## Quellen
- Schriften lokal, SIL Open Font License 1.1: Archivo, Cormorant Garamond, Fredoka
- Motive für Haar, Creme und Pommes: selbst berechnet, keine Fotos oder Stockbilder
- CUNUMA: eigene Bildschirmfotos
