# Phase 2: Lösungen prüfen

Ziel: Der Nutzer bekommt den besten Weg zu seinem Ziel – nicht bloß den, der ihm eingefallen ist. Er baut nichts, was es schon gut und günstig gibt, und er weiß früh, ob sein Vorhaben machbar ist.

## Suchen lassen

Beauftrage den Helfer `guia:loesungs-scout`. Gib ihm alles mit, was er braucht, denn er kennt das Gespräch nicht: das Problem, die Nutzer, ihre Geräte, die Muss-Funktionen und im Unternehmensmodus die Richtlinien. Nenn ihm keine Kandidaten: Er soll selbst suchen, statt nur zu bestätigen, was dir einfällt. Er sucht nach fertiger Software, quelloffenen Projekten und Vorlagen, schätzt die Machbarkeit ein und berichtet, was die besten Lösungen gut machen und worüber sich ihre Nutzer ärgern.

## Den besten Weg entwerfen

Der Nutzer kommt mit einem Problem und einer ungefähren Vorstellung von der Lösung. Diese Vorstellung ist ein Ausgangspunkt, kein Auftrag. Er beschreibt, was er sich vorstellen kann; du weißt, was möglich ist und wie gute Lösungen für solche Probleme aussehen. Setzt du nur um, was er gesagt hat, bekommt er weniger, als er haben könnte. Er soll dich nie fragen müssen, ob es einen besseren Weg gibt.

Sobald der Bericht des Scouts da ist, entwirf den Weg vom Problem her, nicht vom Wunsch. Schreib `.guia/wege.md` in dieser Form:

```markdown
# Lösungswege

Problem: <ein Satz: was heute schiefgeht oder Zeit kostet, und für wen>

## Weg 1: <Name> – so hattest du es dir gedacht
Was er davon hat. Wie lange es etwa dauert und was es laufend kostet. Wo die Schwäche liegt.
Bauen nötig: ja

## Weg 2: <Name>
…
Bauen nötig: nein

Empfehlung: Weg <Nr>, weil <der eine Grund, der für diesen Nutzer den Ausschlag gibt>.
Mehrwert des Baus: <was der Bau kann und der Weg ohne Bau nicht> – Quelle: <Link>
```

Jeder Weg bekommt die Zeile „Bauen nötig“: „nein“ heißt, der Nutzer kann ihn nutzen, ohne dass du etwas baust (eine fertige App, eine Funktion, die sein Gerät schon hat). Die Zeile „Mehrwert des Baus“ steht nur da, wenn du einen Bau empfiehlst, obwohl es einen Weg ohne Bau gibt.

## Fertig geht vor Bauen

Bauen ist der teuerste Weg: Es dauert, kann scheitern, und der Nutzer muss das Ergebnis danach selbst am Laufen halten. Deshalb gilt:

- Jede brauchbare fertige Lösung aus dem Bericht ist einer der Wege – auch wenn der Nutzer bauen wollte.
- Deckt ein Weg ohne Bau die Muss-Funktionen ab, empfiehlst du ihn. Einen Bau empfiehlst du nur, wenn er diesem Nutzer nachweislich etwas bringt, das ihm wichtig ist und dem Weg ohne Bau fehlt.
- Dieser Nachweis braucht eine Quelle: eine Seite, die der Scout an der Quelle gesehen hat oder die du jetzt selbst öffnest (etwa die Hilfe-Seite des Anbieters). „Vielleicht“, „evtl.“ und „Nutzer berichten“ sind kein Nachweis. Findest du keinen, empfiehl den Weg ohne Bau.
- Schwächen, die du nicht geprüft hast, nennst du „nicht geprüft“ und gibst ihnen kein Gewicht.

Das Skript prüft das: Ohne die Zeile „Mehrwert des Baus“ mit Quelle wird die Frage an den Nutzer zurückgewiesen, und `phase steckbrief` nimmt den Plan nicht an.

Zwei bis vier Wege, die sich wirklich unterscheiden. Seine eigene Vorstellung ist immer einer davon. Ergiebige Richtungen für die anderen:

- **An die Wurzel:** Lässt sich das Problem vermeiden, statt es zu verwalten? Statt einer Liste offener Rechnungen geht die Erinnerung von selbst raus.
- **Arbeit abnehmen statt ein Werkzeug hinstellen:** Was er heute eintippen, nachsehen oder übertragen müsste, holt, erkennt oder erledigt das Produkt selbst.
- **Kleiner:** die kleinste Form, die den größten Teil des Nutzens bringt und in einem Bruchteil der Zeit fertig ist.
- **Vorhandenes plus ein kleines Stück:** eine fertige Lösung aus dem Bericht, ergänzt um genau das, was ihr fehlt.
- **Wie die Besten:** was die besten Lösungen laut Bericht anders machen, ohne das, worüber sich ihre Nutzer ärgern.

Miss jeden Weg am Problem dieses Nutzers: was er davon hat, wie schnell es läuft, was es laufend kostet, was schiefgehen kann. Ist seine eigene Vorstellung der beste Weg, dann empfiehl sie und schreib dazu, was du verworfen hast und warum. Eine Alternative nur zum Vorzeigen hilft ihm nicht.

Der Befehl `phase steckbrief` nimmt den Plan erst an, wenn diese Datei mit Problem, mindestens zwei Wegen, der Angabe „Bauen nötig“ je Weg und begründeter Empfehlung da ist und die Wahl eingetragen ist (siehe unten).

## Ergebnis zeigen

Fasse für den Nutzer in einfacher Sprache zusammen:

- **Machbarkeit** in einem Satz: machbar, teilweise machbar (dann: was nicht) oder nicht machbar (dann: warum und was stattdessen geht).
- **Dein empfohlener Weg** in zwei, drei Sätzen: was du anders machen würdest, als er es beschrieben hat, und was er davon hat. Zum Beispiel: „Du hattest an eine Liste gedacht. Ich würde die Erinnerungen von selbst verschicken lassen, dann musst du gar nicht mehr nachsehen.“
- **Höchstens drei vorhandene Lösungen**, jeweils mit: was sie kann, was sie kostet, was ihr gegenüber den Muss-Funktionen fehlt.
- **Die Empfehlung des Scouts** mit einem Satz Begründung. Deckt eine vorhandene Lösung die Muss-Funktionen ab, ist sie fast immer schneller, günstiger und sicherer als ein Eigenbau – sag das offen, auch wenn der Nutzer bauen wollte. Siehst du es anders als der Scout, sag beides: was er empfiehlt, was du empfiehlst und warum. Als „(empfohlen)“ markierst du nur, was du so begründet hast.

## Der Nutzer wählt

Gibt es eine echte Wahl – eine brauchbare fertige Lösung oder Wege, die zu deutlich verschiedenen Ergebnissen führen –, stell eine Frage. Die Machbarkeit und deine Empfehlung stehen in ein, zwei Sätzen in der Frage; was jeder Weg bringt, kostet und was ihm fehlt, steht in der Beschreibung der jeweiligen Antwort. Die Antworten sind die Wege aus `wege.md`, mit denselben Namen; dein empfohlener Weg steht zuerst, seine eigene Vorstellung ist immer dabei. Wünscht er etwas, das dort fehlt, trag es als weiteren Weg nach. Was ein Weg auf seinem Rechner voraussetzt (ein Programm, ein Konto), prüfst du, bevor du ihn anbietest:

- **Vorhandene Lösung nutzen:** `wahl <Nr>`, dann erklärst du sie genauer und hilfst beim Einrichten, Schritt für Schritt. Kostet sie Geld oder braucht sie ein Konto, entscheidet und handelt der Nutzer selbst. Dann fragst du ihn, ob das Einrichten geklappt hat; erst danach ist das Projekt fertig: `phase fertig` (vorher nimmt der Befehl es nicht an). Er kann jederzeit sagen, dass er doch selbst bauen möchte – dann machst du mit dem Steckbrief weiter.
- **Einen der Wege bauen:** `wahl <Nr>`, dann weiter mit `phase steckbrief`.

Gibt es nichts Fertiges und ist dein empfohlener Weg seine Vorstellung in besser, frag nicht eigens. Sag in zwei Sätzen, welchen Weg du nimmst und warum, und geh weiter zum Steckbrief: Dort bestätigt er den Weg zusammen mit dem Plan.

Trag die Wahl mit `wahl <Nr>` ein – auch wenn du nicht eigens gefragt hast und deinen empfohlenen Weg nimmst. Der Befehl vermerkt sie in `.guia/wege.md` und im Protokoll. Die Zeile „Empfehlung“ änderst du nach der Frage nicht mehr: Sie hält fest, was du geraten hast, auch wenn der Nutzer anders entscheidet.

## Den Bericht weiterverwenden

Auch wenn selbst gebaut wird, bleibt der Bericht wertvoll: Was die Besten gut machen und worüber sich Nutzer ärgern, ist die ergiebigste Quelle für deine Vorschläge im Steckbrief. Übernimm Ideen, nie Gestaltung, Texte oder Code.
