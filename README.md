# Seitenfalter

Verkaufswebsite für Websites an kleine Betriebe. Reines HTML, CSS und JavaScript, kein Build-Schritt. Inhaber: Dominik Böhm, Uttenreuth.

## Ändern
- Kontakt, Impressum-Angaben, Preise und Pakete: `assets/js/config.js`
- Texte der Hauptseite: `index.html`
- Texte, Preise und Farben der zwölf Beispiele: `assets/js/beispiele.js`
- „ab 39 €“ steht zusätzlich in `index.html` (Titel, Beschreibung, Einstieg)
- Nach jeder Änderung an CSS oder JavaScript in allen drei HTML-Dateien `?v=6` hochzählen, sonst zeigen Handys noch die alte Fassung

## Aufbau
1. Einstieg mit Live-Vorschau: Name und Branche wählen, das Beispiel klappt wie zwei Flügel auf. Solange niemand etwas berührt, blättert es einmal durch alle zwölf Branchen.
2. Bauplan: Die Schichten des gewählten Beispiels fügen sich beim Scrollen zur fertigen Seite.
3. Arbeitsprobe CUNUMA (eigene Marke, kein Kundenauftrag), läuft beim Scrollen im Telefon durch. Link per `cunumaLinkAktiv` einschaltbar.
4. Preise, Fragen, Kontakt mit Falter aus dem gewählten Beispiel.

## Szenen
`assets/js/szenen.js` zeichnet alle zwölf Motive in Echtzeit mit WebGL2, ohne fremde Bibliothek. Alle reagieren auf Finger oder Maus und im Vollbild auf das Scrollen.
- Ohne WebGL2 bleiben Name, Text und Knöpfe auf der Branchenfarbe stehen.
- Bei „Bewegung reduzieren“ zeigt die Seite Standbilder und normale Abschnitte.
- Auf langsamen Geräten sinkt die Auflösung automatisch, außerhalb des Bildschirms pausiert die Szene.

## Vor dem Start
- [ ] WhatsApp oder E-Mail in `config.js`. Bis dahin steht dort „Anfragen sind in Kürze möglich.“
- [ ] Straße in `config.js`, Umsatzsteuer-ID falls vorhanden
- [ ] Impressum und Datenschutz rechtlich prüfen lassen
- [ ] Danach `noindex` in `index.html` löschen, damit Google die Seite findet

## Quellen
- Schriften lokal, SIL Open Font License 1.1: Archivo, Cormorant Garamond, Fraunces, Fredoka
- Alle Motive der Beispiele: selbst programmiert, keine Fotos oder Stockbilder
- CUNUMA: eigene Bildschirmfotos
