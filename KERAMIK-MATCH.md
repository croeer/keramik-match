# Keramik Match

Die eigenständige Astro-App für Gäste im Café läuft unter `/` und `/keramik-match`. Zur Vorschau im Projektordner `npm run dev` starten. Mit `node --test tests/keramik-match.test.mjs` die Tests und mit `npm run build` den statischen Build ausführen. Der Inhalt von `dist/` kann unabhängig von der Website an der Wurzel einer Domain bereitgestellt werden.

## Sortiment pflegen

Die 21 Einträge in `src/match/catalog.json` sind Beispiele. Die Fotos stammen aus der [Café-Galerie](https://kunstwerke.kreativcafe-kleineauszeit.de/). Sie zeigen bemalte Stücke. Formen, Preise, Verfügbarkeit und Bildfreigaben für die Weitergabe in Stories vor Veröffentlichung prüfen. Erst dann `demo` auf `false` setzen. Bei Änderungen am Bestand neu bauen, da keine Live-Abfrage stattfindet.

Pro Zeile einer späteren CSV-Datei ein Produkt mit den gleichnamigen Feldern in JSON überführen. Zahlen und Wahrheitswerte typisieren, Listen beispielsweise am Zeichen `|` trennen. Es gibt keinen CSV-Parser im Browser.

- `id` ist ein stabiler öffentlicher Schlüssel aus Kleinbuchstaben, Ziffern und Bindestrichen. `name` und `category` bezeichnen das Stück und seine Formgruppe. Ähnliche Formen derselben Gruppe zuordnen.
- `price` ist der Endpreis in Euro als Zahl. Nur `available: true` wird ausgespielt. `popularity` liegt zwischen 0 und 1, neutral ist 0,5.
- `image` und die optionale Liste `inspiration` (sonst `[]`) nutzen lokale Pfade wie `/keramik-match/herzbecher.webp`. Dateien unter `public/keramik-match/` ablegen. Erlaubt sind WebP, JPG und PNG mit einfachen Kleinbuchstaben, Ziffern und Bindestrichen im Namen. Für das Titelbild werden blumenteller.webp und blumenteller-2.webp auch unabhängig vom Sortiment verwendet.
- `styles` enthält mindestens einen der Werte `schlicht`, `bunt`, `natur`, `kreativ`. Dazu kommen `gift` als Wahrheitswert, `difficulty` (leicht, mittel, knifflig) und `size` (S, M, L). `why` erklärt den Reiz der Form, `idea` gibt einen konkreten Maltipp.

## Reihenfolge und interne Daten

In `src/match/ranking.mjs` steuert `weights` die Gewichte. Voreingestellt sind 45 % für Stil und Anlass, 25 % für Wischentscheidungen und Ähnlichkeit, 20 % für Priorität und 10 % für Beliebtheit. Eigene Favoriten kommen zuerst. Bei gleicher Kundenrelevanz entscheidet der gewichtete Gesamtwert. Für „Für mich“ erhalten Alltagsformen einen Bonus. Ähnlichkeit berücksichtigt Form, Stil, Größe und Schwierigkeit. Die Auswahl bevorzugt verschiedene Kategorien und zeigt höchstens zwei Stücke derselben Kategorie. Budget, Bestand und übersprungene Stücke bleiben harte Grenzen. Dadurch kann die Auswahl weniger als drei Treffer enthalten.

Ohne private Daten beträgt die Priorität 0,5. Für echte Werte eine JSON-Liste außerhalb des Projekts vorbereiten. Jede Zeile des internen Exports liefert `id`, `contribution` (absoluter Stückdeckungsbeitrag), `space` (positive Ofenplatzeinheiten), `sales` (Absatz im gleichen Zeitraum) und `strategy` (0 bis 1). Keine internen Dateien in Git, öffentliche Produktdaten oder `public/` legen.

```sh
MATCH_PRIVATE_FILE=/absoluter/pfad/intern.json npm run build
```

`src/match/catalog.mjs` normiert beim Build Stückbeitrag, Beitrag je Ofenplatz, Absatz und Bestandspriorität jeweils auf 0 bis 1 und gewichtet sie mit 35/35/20/10 %. Nur der gerundete Gesamtwert gelangt als `priority` zum Browser. Ohne die Umgebungsvariable verwendet auch ein CI-Build neutrale Werte.

## Bedienung und Messung

Nach links überspringen, nach rechts merken. Alternativ die Tasten ← und → oder die Schaltflächen verwenden. Rücktaste macht die letzte Wahl rückgängig. Die Story entsteht lokal als PNG mit 1080 × 1920 Pixeln. Geräte ohne Dateifreigabe laden sie herunter.

`src/match/analytics.js` sendet und speichert standardmäßig nichts. Für eine spätere eigene Integration kann `analytics()` in `game.js` eine Empfangsfunktion erhalten. Ereignisse enthalten nur die vorgesehenen Auswahlwerte, öffentliche Produkt-IDs, Anzahl oder Freigabemethode.
