# Seitenfalter – Verkaufswebsite (Neubau)

Marke: **Seitenfalter** · Slogan: „Entfaltet dein Geschäft.“ ·
Inhaber: Dominik Böhm, 91080 Uttenreuth.
Logo (Schmetterling aus zwei Browserfenstern, eine Linie):
`assets/img/logo.svg`, App-Symbol: `assets/img/app-icon.svg` / `.png`.

Die alte Version liegt gesichert in `../website-abo-version-1/`.

## Aufbau
1. Einstieg: dunkles Studio, zwei Glasbildschirme als Flügel öffnen sich,
   Kamera fährt hinein in den Generator. Zahlenleiste wie ein Datenblatt.
2. Live-Generator: Name + 3 Branchen, drei eigenständige Beispiel-Websites
   (Kosmetik & Fußpflege, Friseur, Imbiss), Vollbild, Termin-Beispiel.
3. Arbeitsprobe: CUNUMA (eigene Marke, kein Kundenauftrag), Link in
   `config.js` vorerst ausgeschaltet (`cunumaLinkAktiv: false`).
4. Pakete (warmweiß): Monatlich/Einmalig-Umschalter, Preisfläche klappt um.
5. Häufige Fragen (9, inkl. „Welche Kosten kommen nach dem Kauf?“).
6. Kontakt: Licht aus, Eisblau-Kante wird zur Linie unter dem Button.

## Preise (zentral in assets/js/config.js)
- Start: 39 €/Monat + 99 € Einrichtung, oder 690 € einmalig
- Plus (Empfohlen): 69 € + 149 €, oder 1.290 €
- Premium: 119 € + 299 €, oder ab 2.490 €
Alles zzgl. USt., nur Unternehmen. Abo: Hosting, Domain, Pflege enthalten,
12 Monate Mindestlaufzeit, danach monatlich mit 1 Monat Frist.
Kleine Änderungen Start 30 / Plus 60 / Premium 120 Min. pro Monat
(verfällt), weitere 60 €/Std. zzgl. USt. nur nach Freigabe, Antwort
i. d. R. 2 Werktage. Einmalkauf: 1 Jahr Hosting/Domain + 30 Tage kleine
Änderungen, danach Hosting/Domain direkt beim Anbieter,
50 % bei Auftrag, 50 % vor Veröffentlichung.

## Quellen & Lizenzen
- Schriften (lokal, SIL Open Font License 1.1, via Google Fonts):
  Archivo (Überschriften + Friseur), Inter (Text), Fraunces,
  Cormorant Garamond (Kosmetik), Fredoka (Imbiss).
- Bilder: keine Stockfotos. Die drei Beispiele sind über Schrift, Fläche
  und eigene CSS-Motive gestaltet (Cremestrich, Haarsträhnen, Burger).
  `assets/img/cunuma-shop.jpg` sind eigene Screenshots der CUNUMA-Website.
- Keine Tracker, keine Cookies, keine externen Inhalte.

## Noch offen (Platzhalter)
- WhatsApp-Nummer und E-Mail in `assets/js/config.js` (leer = Hinweis)
- Impressum: Straße/Hausnummer, Telefon/WhatsApp, E-Mail, USt-ID
- Datenschutz ist ein Entwurf: Hosting-Anbieter, Aufsichtsbehörde
  ersetzen und rechtlich prüfen lassen

## Vorschau
`python3 tools/build-preview.py` erzeugt `vorschau.html` als eine Datei
(Schriften + Bild eingebettet). Nicht veröffentlicht.
