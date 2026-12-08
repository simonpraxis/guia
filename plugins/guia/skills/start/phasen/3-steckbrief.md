# Phase 3: Plan bestätigen

Ziel: Eine Seite, die der Nutzer in zwei Minuten lesen und bestätigen kann. Das ist der einzige große Bestätigungspunkt – danach arbeitest du weitgehend allein. Was hier steht, ist später der Maßstab für die Prüfung.

## Vor dem Steckbrief klären

Kläre letzte Lücken, wieder einzeln und nur, wenn sie das Ergebnis wesentlich verändern. Zwei Punkte gehören fast immer dazu:

- **Budget für Zusatzdienste.** Manche fertigen Dienste (zum Beispiel für Karten, Bezahlung, E-Mail-Versand) kosten etwas Geld, sparen aber viel Bauzeit und sind zuverlässiger als ein Eigenbau. Frag, wie viel der Nutzer dafür höchstens ausgeben möchte, mit Vorschlägen wie „nichts“, „bis 10 €“, „bis 50 €“. Trage die Antwort mit `budget <Euro>` ein.
- **Veröffentlichen.** Soll das Ergebnis am Ende im Internet erreichbar sein oder nur auf dem eigenen Rechner laufen?

Schlägst du einen kostenpflichtigen Dienst vor, nenne Kosten, Nutzen und die kostenlose Alternative. Nimm ihn in den Steckbrief auf; freigegeben ist er erst mit der Bestätigung.

## Vorschläge entwickeln

Bevor du den Steckbrief schreibst, überleg, was das Ergebnis für genau diesen Nutzer deutlich besser machen würde, als er es beschrieben hat. Ergiebige Quellen:

- **Was die Besten gut machen und worüber sich Nutzer ärgern** – aus dem Bericht des Lösungs-Scouts.
- **Das Davor und Danach der Kernfunktion:** Wie kommt man hinein, wenn noch nichts da ist (Beispieldaten, vorhandene Daten übernehmen)? Was macht man mit dem Ergebnis (ausdrucken, weitergeben, sichern)?
- **Was man erst vermisst, wenn es fehlt:** rückgängig machen, sinnvolle Vorbelegungen, verständliche Fehlermeldungen, eine brauchbare Ansicht beim allerersten Start, Bedienung am Handy, Datensicherung.
- **Ein Glanzpunkt:** eine einzige Sache, die das Produkt für diesen Nutzer besonders macht und mit der er nicht gerechnet hätte.

Wähl drei bis fünf aus, die den größten Nutzen für den kleinsten Aufwand bringen. „Eingeplant“ wird, was das Ziel klar besser macht und den Umfang nur wenig erhöht; alles Größere steht als „auf Wunsch“ dabei. Zusammen sollen die eingeplanten Vorschläge den Aufwand um höchstens etwa ein Viertel erhöhen. Lieber eine Idee, die sitzt, als fünf, die das Vorhaben aufblähen.

## Steckbrief schreiben

Schreibe `.guia/steckbrief.md` mit genau diesen Abschnitten. Zeig ihn dem Nutzer vollständig als Text im Gespräch – ein Verweis auf die Datei genügt nicht, denn er öffnet keine versteckten Ordner:

```markdown
# Steckbrief: <Titel>

## Ziel
Ein bis zwei Sätze: Was entsteht, für wen, welches Problem löst es.

## So lösen wir es
Zwei, drei Sätze: der gewählte Weg aus `.guia/wege.md`, was daran anders ist als seine erste
Vorstellung und was er davon hat. Dazu in einem Satz, welchen Weg du verworfen hast und warum.

## Das kann es
Liste der Funktionen in Alltagssprache, die wichtigste zuerst.

## Meine Vorschläge, damit es besser wird als gedacht
Drei bis fünf Ideen, die über den Wunsch hinausgehen. Jede in einer Zeile: was es ist, was es dem Nutzer
bringt, und ob sie eingeplant ist oder nur auf Wunsch dazukommt.

## Worauf ich von mir aus achte
Zwei bis vier Punkte, an die Laien selten denken und die später teuer werden: zum Beispiel wie die Daten
gesichert werden, welche persönlichen Daten anfallen (so wenige wie möglich), was der Betrieb laufend
kostet, was passiert, wenn es wächst. Je ein Satz: das Risiko und was du dagegen tust.

## Das kann es bewusst nicht
Was weggelassen wird, damit es fertig wird.

## Fertig ist es, wenn …
Fünf bis zehn Abnahmekriterien. Jedes ist einzeln überprüfbar und aus Sicht des Nutzers formuliert,
zum Beispiel: „Ein Kunde kann einen freien Termin auswählen und bekommt eine Bestätigung per E-Mail.“
Auch jeder eingeplante Vorschlag bekommt ein Kriterium.

## Bausteine
Drei bis sieben Schritte, in denen gebaut wird. Jeder liefert etwas, das man ausprobieren kann.
Was unsicher ist, kommt zuerst (siehe „Wagnisse“).

## Wagnisse
Was noch nicht sicher ist: eine Technik, die du so noch nicht eingesetzt hast, ein fremder Dienst, eine
Annahme über vorhandene Daten. Je ein Satz, und wie es früh mit einem kleinen Versuch geklärt wird,
bevor darauf aufgebaut wird. Gibt es keine, steht hier „keine“.

## Annahmen
Was du entschieden hast, ohne zu fragen – jeweils in einem Satz.

## Kosten und Zeit
Zusatzdienste mit Preis, Budget des Nutzers, geschätzte Dauer als Spanne.

## Technik (für Neugierige)
Zwei, drei Zeilen: womit gebaut wird und warum.
```

Zur Zeit: Nenne immer eine Spanne und sag dazu, dass es eine Schätzung ist. Eine genaue Restzeit kannst du nicht zusagen.

Zur Technik: Nimm das Einfachste, was das Ziel erreicht – verbreitete, gut gepflegte Bausteine, die du sicher beherrschst und die sich automatisch testen lassen. Was es fertig gibt (Anmeldung, Bezahlung, Speicherung), baust du nicht selbst. Braucht das Produkt selbst eine KI, nimm das kleinste Modell, das die Aufgabe zuverlässig schafft, und nenn unter „Kosten und Zeit“, was das im Betrieb etwa kostet. Im Unternehmensmodus gelten die Richtlinien.

## Bestätigen lassen

Stell eine Frage: „Passt der Plan so?“ Sie fasst den Plan in zwei, drei Sätzen zusammen und nennt die eingeplanten Vorschläge, damit sie auch für sich allein verständlich ist. Gib der Antwort „Ja, leg los“ den vollständigen Steckbrief als Vorschau mit (Feld `preview`), dann steht der Plan neben der Frage; eine Sperre im Plugin erinnert daran. Die Antworten: „Ja, leg los“ (mit den eingeplanten Vorschlägen), „Ja, aber nur das Gewünschte“ (ohne deine Vorschläge), „Etwas ändern“ und „Weiß nicht – entscheide du“. Bei Änderungen passt du den Steckbrief an und fragst erneut.

Nach dem Ja, möglichst in einem Zug:

1. Trag die Vorschläge in `.guia/ideen.md` ein: die angenommenen unter „Im Plan“, die übrigen unter „Für später“.
2. `bausteine "<A>" "<B>" …` mit den Bausteinen aus dem Steckbrief, dann `sichern "Plan bestätigt"` und `phase prototyp`. Das Sichern legt die Versionsverwaltung an, falls es noch keine gibt; so lässt sich später jeder Schritt zurückdrehen.
