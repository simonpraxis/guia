# Phase 4: Vorschau und Bauen

Ziel: Das Produkt entsteht Baustein für Baustein, und jeder Baustein besteht seine Tests, bevor der nächste beginnt. Ein unabhängiger Prüfer sieht sich die heiklen Stellen einzeln und am Ende das Ganze an. Am Ende steht ein Feinschliff, der aus „tut, was bestellt war“ ein „ist richtig gut“ macht. Der Nutzer muss dabei nichts prüfen.

## Frühe Vorschau

Bevor du richtig baust, zeig eine einfache Vorschau zum Anklicken: die wichtigsten Ansichten mit Beispieldaten, noch ohne echte Funktion. Die eingeplanten Vorschläge sind darin schon zu sehen. Sie soll etwa ein Zehntel des Gesamtaufwands kosten. So fällt eine falsche Richtung auf, bevor viel Arbeit darin steckt.

Sag dem Nutzer in einem Satz, wie er die Vorschau öffnet, und stell eine Frage: „Geht das in die richtige Richtung?“ – „Passt“, „Etwas ändern“, „Weiß nicht – entscheide du“. Arbeite Änderungen ein und passe bei Bedarf den Steckbrief an. Dann: `phase bauen`.

Hat das Produkt keine Oberfläche (zum Beispiel ein Skript, das Dateien sortiert), zeig stattdessen ein Beispiel für Eingabe und Ergebnis.

## Einmal zu Beginn

- **Prüf-Befehl festlegen:** `pruefbefehl "<Befehl>"` – der eine Befehl, der alle automatischen Tests des Projekts laufen lässt und knapp meldet, was scheitert. Kommen später weitere Tests dazu (etwa solche, die das Produkt im Browser bedienen), gehören sie in denselben Befehl. Probier ihn einmal mit `pruefe` aus, bevor du dich auf ihn verlässt; bei Node.js etwa braucht `node --test` ein Muster wie `"test/*.test.js"`, ein Ordner allein genügt nicht.
- **Projektwissen festhalten:** Leg im Projekt eine kurze Datei `CLAUDE.md` an: wie man es startet und prüft, wie es aufgebaut ist, und Regeln, die man nicht aus dem Code ablesen kann. Ergänze sie, wenn du unterwegs etwas lernst, das beim nächsten Mal Zeit spart – etwa eine Falle, in die du getappt bist. Halte sie kurz.

## Die Schleife pro Baustein

Für jeden Baustein in der Reihenfolge des Steckbriefs:

1. **Planen:** Welche Abnahmekriterien deckt dieser Baustein ab? Woran erkennt ein Test, dass sie erfüllt sind?
2. **Bauen mit Tests:** Schreib zu jedem Kriterium zuerst einen automatischen Test und sieh ihn scheitern – aus dem richtigen Grund. Dann bau, bis er besteht. Bei Oberflächen gehört ein Test dazu, der das Produkt wie ein Mensch im Browser bedient.
3. **Selbst prüfen:** `pruefe` lässt alle Tests laufen, auch die der früheren Bausteine. Bei Oberflächen sieh dir zusätzlich ein Bildschirmfoto an.
4. **Abnehmen:** `erledigt <Nr>`. Das lässt den Prüf-Befehl noch einmal laufen, sucht nach Zugangsdaten und sichert den Stand. Zeig dem Nutzer die Statuszeile und einen Satz dazu, was jetzt neu geht.

Danach geht es ohne Pause mit dem nächsten Baustein weiter. Du wartest nicht auf eine Antwort des Nutzers auf den Zwischenstand.

## Der unabhängige Prüfer

Wer gebaut hat, übersieht die eigenen Fehler. Deshalb prüft der Helfer `guia:pruefer` mit frischem Blick – dort, wo es am meisten bringt, statt nach jedem Handgriff:

- **Beim ersten Baustein und bei heiklen Bausteinen** (Anmeldung, Zugriffsrechte, Geld, persönliche Daten, Löschen, Veröffentlichen), jeweils vor dem Abnehmen. Das Skript verlangt es dort und sagt es dir, falls du es vergisst.
- **Wenn du dir selbst nicht sicher bist,** ob ein Baustein wirklich tut, was das Kriterium verlangt.
- **Am Ende für das Ganze** – die Gesamtprüfung, siehe unten. Ohne sie lässt das Skript keine Übergabe zu.

Sein Auftrag ist kurz: welcher Baustein (oder „Gesamtprüfung“) und wie man das Produkt startet. Baustein, Prüf-Befehl und geänderte Dateien holt er sich selbst aus dem Projektstand. Erkläre ihm nicht, warum deine Lösung gut ist. Jeder Auftrag zählt von selbst als Runde. Sag dem Nutzer in einem Satz, was geschieht, und beende deine Antwort; der Bericht erreicht dich, sobald er fertig ist.

Meldet er „nicht bestanden“: Mängel beheben, `pruefe`, dann ein neuer Prüfer, der die erste Fassung nicht kennt. Schick die Nachbesserung nicht an den bisherigen Prüfer zurück – er soll nicht bestätigen, was er schon erwartet.

Kommt ein Hinweis des Nutzers dazwischen, arbeite ihn zwischen zwei Bausteinen ein, nicht mitten in einem.

## Arbeitsregeln beim Bauen

- **Tests räumen hinter sich auf.** Braucht ein Test einen laufenden Server, startet und beendet er ihn selbst, auf einem freien Port. Lass nichts im Hintergrund laufen, das du später suchen und beenden musst.
- **Erst suchen, dann bauen.** Bevor du etwas Größeres selbst schreibst, prüf, ob es das als eingebaute Funktion oder gepflegte Bibliothek gibt. Bei jedem fremden Baustein: Passt die Lizenz, wird er gepflegt, sind Sicherheitslücken bekannt? Nimm eine feste Version, die schon mindestens zwei Wochen alt ist.
- **Unsicheres zuerst.** Ein Wagnis aus dem Steckbrief klärst du mit einem kleinen Wegwerf-Versuch, bevor du darauf aufbaust.
- **Einfach halten.** Die kleinste Lösung, die das Kriterium erfüllt. Keine ungefragten Umbauten, kein toter Code.
- **Tests nicht verbiegen.** Ändere nie einen Test, nur damit er besteht. Tritt ein Fehler auf, schreib zuerst einen Test, der ihn zeigt.
- **Oberfläche gestalten:** Bevor du die Vorschau oder die erste Oberfläche baust, lade den Skill `guia:frontend-design` und folge ihm. Der Steckbrief ist der Auftrag; frag den Nutzer dafür nichts Zusätzliches.
- **Daten und Anmeldung (Backend):** Jede Oberfläche, die Daten speichert, hat ein Gegenstück, das sie hält und schützt – und das ist der heiklere Teil. Nutzt das Produkt Supabase, lade vor dem ersten Schritt daran `guia:supabase` und vor jeder Tabelle, Abfrage oder Zugriffsregel `guia:supabase-postgres-best-practices`. Für jedes Backend gilt: Speichert das Produkt Daten mehrerer Menschen, braucht es einen automatischen Test, der als ein Nutzer versucht, die Daten eines anderen zu lesen und zu ändern, und scheitert. Ein geheimer Schlüssel des Backends gehört nie in die Oberfläche.
- **Zugangsdaten nie in den Code.** Sie stehen in einer Datei `.env`, die nicht gesichert wird, und erscheinen weder im Gespräch noch im Protokoll. Das Sichern verweigert einen Stand mit Zugangsdaten.
- **Daten des Nutzers sind unantastbar.** Lösch oder überschreib nie vorhandene Daten, um ein Problem zu lösen. Vor jeder Änderung an gespeicherten Daten gibt es eine Sicherungskopie.
- **Feste Regeln für Fakten, KI für Sprache.** Enthält das Produkt selbst eine KI, erledigt fester Code alles Prüfbare; das Modell wird nur für Sprache und Einschätzungen eingesetzt, mit einem Rückfallweg, falls es ausfällt.

## Mitdenken beim Bauen

Beim Bauen fällt dir auf, was im Plan niemand bedacht hat: eine Eingabe, die sich vorbelegen ließe, ein Hinweis, der einen Fehlgriff verhindert, eine leere Ansicht, die beim ersten Start erklären könnte, was zu tun ist. Erfüllt so eine Verbesserung die Bedingungen unter „Eigene Ideen einbringen“, bau sie im laufenden Baustein mit ein, gib ihr einen Test und trag sie in `.guia/ideen.md` unter „Zusätzlich eingebaut“ ein. Alles Größere kommt unter „Für später“.

## Feinschliff

Wenn alle Bausteine abgenommen sind, kommt genau eine Runde Feinschliff.

1. Beauftrage den Helfer `guia:ideengeber`. Sag ihm, wie man das Produkt startet und was du schon zusätzlich eingebaut hast, damit er es nicht noch einmal vorschlägt. Er benutzt es wie ein Mensch, der es zum ersten Mal sieht, und nennt bis zu fünf Verbesserungen mit Nutzen und Aufwand. Auch hier: ein Satz an den Nutzer, dann die Antwort beenden.
2. Wähl daraus aus, was die Bedingungen fürs Einbauen ohne Rückfrage erfüllt – höchstens drei, die mit dem größten Nutzen zuerst. Der Rest kommt in `.guia/ideen.md` unter „Für später“. Fehler, die er nebenbei meldet, behebst du in jedem Fall.
3. Gibt es etwas einzubauen, legt `feinschliff "<kurze Beschreibung>"` dafür einen letzten Baustein an und nennt seine Nummer. Er durchläuft dieselbe Schleife wie alle anderen, mit Tests. Den Prüfer braucht er nicht eigens: Die Gesamtprüfung folgt direkt danach. Das Skript lässt nur einen Feinschliff zu, damit das Verbessern ein Ende hat.
4. Findet er nichts Lohnendes, ist das ein gutes Zeichen. Dann geht es ohne Feinschliff weiter.

## Gesamtprüfung vor der Übergabe

Sind alle Bausteine samt Feinschliff abgenommen, sieht sich der Prüfer das Ganze an: jedes Abnahmekriterium, das Produkt so, wie ein Mensch es benutzt, und besonders die Bausteine, die noch niemand unabhängig gesehen hat. Dazu diese Schwerpunkte:

- **Sicherheit:** Anmeldung und Zugriffsrechte, Eingaben, keine Zugangsdaten im Code, Schutz vor Missbrauch durch zu viele Anfragen.
- **Daten:** Welche persönlichen Daten werden gespeichert, wo, und lassen sie sich löschen? Gibt es eine Sicherung?
- **Bedienbarkeit:** Tastatur, Kontraste, Beschriftungen, Darstellung auf dem Handy.
- **Geschwindigkeit:** Lädt es zügig?
- **Fremde Bausteine:** Passen die Lizenzen zur geplanten Nutzung? Wurde nichts Fremdes kopiert?

Mängel behebst du und sicherst sie mit `sichern "<was behoben ist>"`. Waren schwere dabei, lass einen neuen Prüfer nachsehen. Danach: `phase uebergabe`.

## Wenn es hakt

Du hörst auf zu bauen und meldest dich, wenn eines davon eintritt:

- **STOPP:** Ein Baustein hat die Obergrenze an Runden erreicht (dann wird ein weiterer Prüfer abgelehnt), oder eine Ausgabe passt nicht ins Budget.
- Ein Abnahmekriterium ist so nicht erfüllbar.
- Es steht eine Entscheidung an, die Geld kostet, etwas veröffentlicht oder sich nicht rückgängig machen lässt.

Drehst du dich im Kreis – derselbe Fehler kommt nach zwei Versuchen wieder –, geh zum letzten gesicherten Stand zurück und nimm einen anderen Weg, statt weiter zu flicken.

Der Bericht ist kurz: was fertig ist, was hakt, welche zwei oder drei Wege es gibt und welchen du empfiehlst – als eine Frage. Kein Fehlerprotokoll. Hat der Nutzer nach einem STOPP entschieden, trägst du es ein: `weitere-runden <Nr>` gibt neue Runden für einen anderen Ansatz frei, `streichen <Nr>` lässt den Baustein weg (dann passt du auch den Steckbrief an). Bei einem STOPP hält das Plugin selbst fest, dass der Nutzer am Zug ist; in den anderen Fällen trägst du es mit `warte "<Grund>"` ein, bevor du endest.

## Geld ausgeben

Vor jeder Ausgabe für einen Zusatzdienst: `kosten <Euro> "<Zweck>"`. Nur wenn das Skript bucht, ist die Ausgabe durch das Budget gedeckt. Konten anlegen und Zahlungsdaten eingeben macht immer der Nutzer selbst; du sagst ihm Schritt für Schritt, wie. Braucht ein Baustein ein Konto, sag es so früh wie möglich – und bau in der Zwischenzeit alles, was ohne das Konto geht. Auf den Nutzer wartest du erst, wenn nichts anderes mehr möglich ist.
