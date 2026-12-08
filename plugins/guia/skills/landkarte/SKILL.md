---
description: Erstellt eine aufklappbare Landkarte eines Programms (LANDKARTE.html) – welche Dateien es gibt, wofür jede da ist und wie sie zusammenhängen, in Alltagssprache. Verwenden bei der Übergabe eines Guia-Projekts oder wenn jemand wissen möchte, wie sein Programm aufgebaut ist.
---

# Guia: Landkarte

Die Landkarte zeigt jemandem ohne Programmierkenntnisse, wie sein Programm aufgebaut ist: links das Programm, daneben seine Bereiche, dahinter jede Datei mit ihrer Aufgabe und Pfeilen zu den Dateien, die sie benutzt. Sie lässt sich auch nach Dateityp gliedern („15 JavaScript, 3 Python“) und als Liste zeigen. Sie funktioniert für jedes Projekt, nicht nur für solche, die mit Guia gebaut wurden.

Dateien, Dateitypen, Zeilenzahlen und Verknüpfungen liest ein Skript aus dem Projekt aus – die erfindest du nicht. Von dir kommt, was sich nicht auslesen lässt: wofür etwas da ist.

## So gehst du vor

1. Fakten holen:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/landkarte.mjs" sammeln
   ```

   Das zeigt jede Datei mit Typ, Zeilenzahl und dem, was sie benutzt, und nennt alle Dateien, die noch keine Beschreibung haben.

2. Beschreibungen in `.guia/landkarte.json` schreiben (Aufbau unten). Lies jede Datei, deren Aufgabe du nicht sicher kennst. Eine geratene Beschreibung ist schlechter als eine fehlende, weil der Nutzer sie nicht überprüfen kann.

3. Karte bauen:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/landkarte.mjs" bauen
   ```

   Das Skript prüft, ob jede Datei beschrieben ist und alle Angaben zum Projekt passen. Nennt es Lücken oder veraltete Einträge, berichtige sie und bau erneut.

4. Sag dem Nutzer in zwei Sätzen, dass `LANDKARTE.html` im Projektordner liegt, sich per Doppelklick öffnet und wie man sie liest: einen Teil anklicken klappt seine Dateien auf, eine Datei anklicken zeigt ihre Aufgabe und ihre Verknüpfungen.

Ändert sich das Programm später, erneuerst du die Karte mit denselben Schritten. Das Skript nennt dann nur, was neu ist oder nicht mehr stimmt.

## Aufbau von `.guia/landkarte.json`

```json
{
  "titel": "Haushaltsbuch",
  "zusammenfassung": "Ein bis zwei Sätze: was das Programm tut und woraus es im Groben besteht.",
  "bereiche": [
    { "name": "Was man sieht", "aufgabe": "Die Seite, ihr Aussehen und alles, was man anklickt." },
    { "name": "Rechnen und Regeln", "aufgabe": "Rechnet Summen aus und prüft Eingaben." }
  ],
  "dateien": {
    "index.html": { "bereich": "Was man sieht", "aufgabe": "Die Seite selbst: legt fest, was wo steht, und lädt alles andere." }
  },
  "ordner": {
    "bilder": { "bereich": "Was man sieht", "aufgabe": "Bilder und Symbole der Oberfläche." }
  },
  "verbindungen": [
    { "von": "js/app.js", "nach": "server/haupt.py", "art": "holt die gespeicherten Einträge über das Netz" }
  ],
  "ablauf": [
    { "schritt": "Du öffnest die Seite. Die gespeicherten Einträge werden geladen.", "dateien": ["index.html", "js/app.js"] }
  ]
}
```

- **bereiche:** drei bis sieben, höchstens acht. Die Reihenfolge bestimmt die Reihenfolge auf der Karte: vom Sichtbaren zum Inneren.
- **dateien:** jede Datei mit Bereich und Aufgabe. Pfade so, wie das Skript sie nennt.
- **ordner:** für viele gleichartige Dateien, etwa Bilder. Die Beschreibung gilt für alle Dateien darin, die keine eigene haben.
- **verbindungen:** nur Zusammenarbeit, die das Skript nicht sehen kann, zum Beispiel über das Netz oder über eine gemeinsame Datei. Was das Skript schon unter „benutzt“ nennt, wiederholst du nicht. Darf fehlen.
- **ablauf:** drei bis sieben Schritte, die erzählen, was bei der wichtigsten Benutzung der Reihe nach passiert, je mit den beteiligten Dateien. Auf der Karte lässt sich jeder Schritt anklicken.

Automatisch erzeugte Dateien wie `package-lock.json` brauchen keine Beschreibung.

## Wie die Texte klingen sollen

- **Eine Aufgabe ist ein Satz in Alltagssprache.** Er sagt, wofür die Datei da ist, aus Sicht dessen, der das Programm benutzt – nicht, wie sie geschrieben ist. „Prüft, ob ein neuer Eintrag vollständig ist“ statt „Validierungsfunktionen für das Entry-Objekt“.
- **Bereiche heißen nach ihrer Aufgabe, nicht nach der Technik:** „Was man sieht“, „Rechnen und Regeln“, „Speichern“, „Prüfungen“ statt „Frontend“, „Utils“, „Tests“.
- **Fachwörter**, die sich nicht vermeiden lassen, erklärst du im selben Satz.
- **Sprache des Nutzers.** Die festen Beschriftungen der Karte sind deutsch.
