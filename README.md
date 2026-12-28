# Seitenfalter

Verkaufswebsite für Websites an kleine Betriebe. Reines HTML, CSS und JavaScript, kein Build-Schritt. Inhaber: Dominik Böhm, Uttenreuth.

## Ändern
- Kontakt, Impressum-Angaben, Preise und Pakete: `assets/js/config.js`
- Texte der Hauptseite: `index.html`
- Texte, Preise und Farben der zwölf Beispiele: `assets/js/beispiele.js`
- „ab 39 €“ steht zusätzlich in `index.html` (Titel, Beschreibung, Einstieg)
- Nach jeder Änderung an CSS oder JavaScript in allen drei HTML-Dateien `?v=10` hochzählen, sonst zeigen Handys noch die alte Fassung

## Aufbau
1. Einstieg mit Live-Vorschau: Name und Branche wählen, das Beispiel klappt wie zwei Flügel auf. Von allein bewegt sich nichts, erst beim Streichen oder Tippen.
2. Bauplan: Das gewählte Beispiel steht fertig da und fächert sich beim seitlichen Streichen in seine Schichten auf.
3. Arbeitsprobe CUNUMA (eigene Marke, kein Kundenauftrag), seitlich durch die echten Seiten wischen (`cunuma-1.webp` bis `cunuma-5.webp`). Link per `cunumaLinkAktiv` einschaltbar.
4. Preise, Fragen, Kontakt mit Falter aus dem gewählten Beispiel.

## Szenen
`assets/js/szenen.js` zeichnet alle zwölf Motive in Echtzeit mit WebGL2, ohne fremde Bibliothek. Sie bewegen sich nur, solange jemand darüber streicht oder tippt, laufen kurz aus und stehen dann still. Dreht der Finger nach oben oder unten ab, scrollt die Seite weiter.
- Ohne WebGL2 erscheinen Standbilder aus `assets/img/standbild/`.
- Bei „Bewegung reduzieren“ zeigt die Seite Standbilder und normale Abschnitte.
- Auf langsamen Geräten sinkt die Auflösung automatisch, außerhalb des Bildschirms pausiert die Szene.

## Vor dem Start
- [ ] WhatsApp oder E-Mail in `config.js`. Bis dahin steht dort „Anfragen sind in Kürze möglich.“
- [ ] Straße in `config.js`, Umsatzsteuer-ID falls vorhanden
- [ ] Impressum und Datenschutz rechtlich prüfen lassen
- [ ] Danach `noindex` in `index.html` löschen, damit Google die Seite findet

## Quellen
- Schriften lokal, SIL Open Font License 1.1: Archivo, Cormorant Garamond, Fraunces, Fredoka
- 3D-Motive der Beispiele: selbst programmiert
- Fotos der Beispiele: unsplash.com, freie Unsplash-Lizenz, IDs in `assets/js/beispiele.js`. Sie werden direkt von `images.unsplash.com` geladen. Besser vor dem Start lokal ablegen, dann fließen keine Besucherdaten an Unsplash.
- CUNUMA: eigene Bildschirmfotos

Regel für Animationen: Keine hängt am Scrollen. Seitliches Streichen bewegt (`wischen()` in `app.js`), senkrechtes scrollt immer die Seite. Einstiegsfotos lassen sich umblättern und werden nie ineinander geblendet.

## Persönliche Links für Briefe und QR-Codes

`https://8s7wnktjyv-blip.github.io/seitenfalter/#fuer=Salon%20Luna&branche=friseur` öffnet die Seite mit Name und Branche. Kürzel der Branchen: friseur, kosmetik, imbiss, handwerk, cafe, hund, praxis, fahrrad, restaurant, baeckerei, auto, blumen.

## Vor dem Start

1. In `assets/js/config.js` WhatsApp oder E-Mail, Straße und Telefon eintragen. Das Anfrageformular erscheint dann von selbst.
2. In `index.html` die Zeile mit `noindex` löschen, damit Google die Seite aufnimmt.
