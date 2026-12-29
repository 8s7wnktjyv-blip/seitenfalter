# Seitenfalter

Verkaufswebsite für Websites an kleine Betriebe. Reines HTML, CSS und JavaScript, kein Build-Schritt. Inhaber: Dominik Böhm, Uttenreuth.

## Ändern
- Kontakt, Impressum-Angaben, Preise und Pakete: `assets/js/config.js`
- Texte der Hauptseite: `index.html`
- Texte, Preise und Farben der zwölf Beispiele: `assets/js/beispiele.js`
- „ab 39 €“ steht zusätzlich in `index.html` (Titel, Beschreibung, Einstieg)
- Nach jeder Änderung an CSS oder JavaScript in allen HTML-Dateien die Zahl hinter `?v=` hochzählen, sonst zeigen Handys noch die alte Fassung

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

## Persönliche Links für Briefe und QR-Codes
`https://8s7wnktjyv-blip.github.io/seitenfalter/#fuer=Salon%20Luna&branche=friseur` öffnet die Seite mit Name und Branche, mit `&ansicht=ganz` am Ende gleich die ganze Beispiel-Website.
Branchen: friseur, kosmetik, imbiss, handwerk, cafe, hund, praxis, fahrrad, restaurant, baeckerei, auto, blumen.

## Noch offen

E-Mail-Adresse in `assets/js/config.js` eintragen (gehört ins Impressum). Knopf und Impressum zeigen sie dann von selbst.

## Design (Stand v22)
- Glas: Klasse `.glas`. Dahinter liegt das Raumlicht (`.raum`): unscharfes Foto der Branche plus drei Farben aus `LICHT` in `assets/js/app.js`.
- `body` darf keinen Hintergrund bekommen, sonst verschwindet das Raumlicht.
- Die Seite startet mit `restaurant` (`wahl.branche` in `app.js`).
