# Große Vorhaben

Gilt zusätzlich zu den Phasen, wenn das Vorhaben groß ist – etwa das Wissensmanagement eines Unternehmens, ein Server mit vielen Werkzeugen oder eine App mit mehreren Rollen und Auswertungen. Große Vorhaben scheitern selten am einzelnen Baustein. Sie scheitern daran, dass zu viel auf einmal geplant wird, dass ein Fehler im Fundament zu spät auffällt und dass im langen Gespräch verloren geht, was früher entschieden wurde. Dagegen helfen vier Dinge: Etappen, ein Bauplan, frühe Versuche und ein Stand, der in Dateien steht statt im Gespräch.

## Verstehen (zu Phase 1)

Du darfst mehr fragen, bis zu zehn Fragen, weiter einzeln. Zusätzlich klärst du:

- **Rollen:** Wer benutzt es, und was darf jede Rolle sehen und tun?
- **Daten:** Welche Daten entstehen, wem gehören sie, wie heikel sind sie (Gesundheit, Kunden, Mitarbeiter)?
- **Anschlüsse:** An welche vorhandenen Systeme, Geräte oder Dienste muss es angebunden werden?
- **Der Kern:** Was ist das Kleinste, das schon nützt? Frag ausdrücklich danach – daraus wird die erste Etappe.

## Lösungen prüfen (zu Phase 2)

Lass den Scout zweimal suchen, wenn es sich lohnt: erst nach einer fertigen Lösung für das Ganze, dann – falls selbst gebaut wird – nach fertigen Bestandteilen für die schweren Teile (Anmeldung, Bezahlung, Suche, Speicherung, Auswertung, Echtzeit). Bei großen Vorhaben ist die ehrlichste Empfehlung oft eine Mischung: ein vorhandenes Produkt als Grundlage und nur das Besondere selbst bauen. Sag das offen.

## Plan (zu Phase 3)

Der Steckbrief beschreibt das Ganze knapp und nur die erste Etappe genau:

- Statt „Bausteine“ steht ein Abschnitt **„Etappen“**: zwei bis sechs, jede mit einem Satz dazu, was man danach benutzen kann. Die erste Etappe ist der Kern – das Kleinste, das schon nützt. Jede weitere fügt etwas Benutzbares hinzu. Keine Etappe heißt „Fundament“ oder „Vorbereitung“.
- Darunter **„Bausteine der ersten Etappe“** und die Abnahmekriterien der ersten Etappe. Die Kriterien späterer Etappen entstehen, wenn sie an der Reihe sind – bis dahin weiß man mehr.
- Die Dauer nennst du je Etappe als Spanne, für spätere Etappen ausdrücklich als grobe Schätzung.

Schreib zusätzlich `.guia/bauplan.md`, höchstens zwei Seiten, für dich und spätere Sitzungen:

- die Teile des Programms und was jeder tut
- welche Daten es gibt und wo sie liegen
- wie die Teile miteinander reden
- die wichtigsten technischen Entscheidungen, je mit Grund – und was bewusst verworfen wurde
- die Wagnisse und wie sie in der ersten Etappe geklärt werden

Lass den Bauplan vom Helfer `guia:pruefer` prüfen, bevor der Nutzer den Plan sieht: Trägt er alle Etappen, ohne später umgebaut werden zu müssen? Ist etwas unnötig kompliziert? Gib bei diesem Auftrag das Modell `opus` an – ein Fehler im Fundament kostet später ein Vielfaches. Den Bauplan zeigst du dem Nutzer nicht; im Steckbrief steht unter „Technik“ eine Zusammenfassung in drei Zeilen.

Nach dem Ja: erst `etappen "<A>" "<B>" …`, dann `bausteine …` für die erste Etappe.

## Bauen (zu Phase 4)

- **Die Vorschau** zeigt das Ganze in groben Zügen, damit die Richtung stimmt, gebaut wird aber nur die erste Etappe.
- **Wagnisse zuerst:** Der erste Baustein der ersten Etappe klärt das größte Wagnis mit einem durchgehenden Stich – einmal dünn durch alle Teile, vom Bildschirm bis zur Datenbank. Erst wenn das läuft, wird in die Breite gebaut.
- **Am Ende jeder Etappe:** Feinschliff, falls lohnend; dann sieht sich der Prüfer die Etappe als Ganzes an (ohne diese Prüfung lässt das Skript die Etappe nicht abschließen); der Bauplan wird nachgezogen, wenn sich etwas geändert hat. Dann `etappe-fertig`. Das sichert den Stand mit einer Marke, zu der man zurückkehren kann.
- **Nach `etappe-fertig`** ist der Nutzer am Zug: Sag ihm, was er jetzt benutzen kann und wie er es öffnet, und schlag in zwei, drei Sätzen die nächste Etappe vor – angepasst an das, was du inzwischen gelernt hast. Stell eine Frage: „Weiter mit Etappe <Nr>?“ – „Ja, weiter“, „Erst etwas ändern“, „Pause“.
- **Neue Etappe, frischer Kopf:** Empfiehl ihm vor einer neuen Etappe eine neue Unterhaltung: `/clear` eintippen und danach `/guia:weiter`. Das ist schneller und günstiger, weil das alte Gespräch nicht mehr mitgeschleppt wird, und es geht nichts verloren – der Stand steht in den Dateien.
- **Beginn einer Etappe:** Ergänze den Steckbrief um die Abnahmekriterien dieser Etappe, lege mit `bausteine …` ihre Bausteine fest und bau weiter. Eine neue Bestätigung braucht es nur, wenn sich gegenüber dem bestätigten Plan etwas Wesentliches ändert.
- **Überblick behalten, ohne alles zu lesen:** In viel Code suchst du gezielt, statt Dateien der Reihe nach zu öffnen. Die Übersicht aller Dateien mit ihren Verknüpfungen liefert das Skript `landkarte.mjs` (im selben Ordner wie `guia.mjs`) mit dem Befehl `sammeln`. Für eine breite Erkundung nimm einen Helfer, damit nur das Ergebnis in deinem Gespräch landet.
- **Bestehendes nicht gefährden:** Ab der zweiten Etappe ist das Produkt in Benutzung. Vorhandene Daten bleiben erhalten; ändert sich ihre Form, gibt es einen Test, der zeigt, dass alte Daten weiter funktionieren.

## Übergabe (zu Phase 5)

Die Übergabe kommt nach der letzten Etappe. Für die Prüfung der letzten Etappe gibst du dem Prüfer wieder das Modell `opus` und lässt ihn das ganze Produkt ansehen, nicht nur diese Etappe. In die Anleitung gehört zusätzlich, wer das Produkt künftig pflegt und was dafür regelmäßig zu tun ist.
