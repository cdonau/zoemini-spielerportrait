# Spielerkarte für Canon Zoemini

Statische Web-App: Foto aufnehmen/hochladen → Karte im Sammelkarten-Stil mit Vorname,
Vereinswappen und Mannschaft → als 2:3-JPEG (1200 × 1800 px) sichern → in der Canon-App drucken.
Alle Bilder werden ausschließlich lokal im Browser verarbeitet.

## Lokal starten

    python3 -m http.server 8000

Dann http://localhost:8000 öffnen (oder vom iPhone im selben WLAN: http://<IP-des-Macs>:8000).
Hinweis: Das Teilen-Menü (Web Share) funktioniert nur über HTTPS. Lokal wird stattdessen das
Bild angezeigt und kann per langem Drücken in Fotos gesichert werden.

## Anpassen

- Wappen: `assets/wappen.svg` ablegen (oder in der App unter Einstellungen hochladen)
- Standardwerte (Mannschaft, Farben): `js/config.js`
- Neues Design: Datei nach Muster `js/designs/classic.js` anlegen und in `js/designs/index.js` eintragen

## Hintergrund ersetzen

Schalter „Hintergrund ersetzen“: Das Kind wird per MediaPipe Image Segmenter
(Modell `selfie_multiclass_256x256`) im Browser freigestellt und vor den Design-Hintergrund
(`backdrop()` im Design) gesetzt. Bibliothek und Modell liegen lokal unter `vendor/` bzw.
`assets/models/` (ca. 37 MB, werden beim ersten Einschalten geladen und dann vom Browser gecacht).

## Lizenzen

MediaPipe Tasks Vision 0.10.35: Apache-2.0 (`vendor/mediapipe/VERSION.txt`).


Schrift Bebas Neue: SIL Open Font License (`assets/fonts/OFL.txt`).
