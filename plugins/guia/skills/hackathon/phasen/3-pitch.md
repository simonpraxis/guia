# Phase 3: Pitch und Abgabe

Ziel: Das Team geht mit einer Demo, die läuft, einem Pitch, der sie erzählt, und einer README für die Abgabe auf die Bühne – und weiß ehrlich, was geprüft ist und was nur gespielt.

## Abnahme

Geh die Kriterien aus „Fertig ist es, wenn …“ im Sprint-Plan einzeln durch und halte zu jedem fest, wodurch es belegt ist (Test, Prüfbericht, Bildschirmfoto). Ein Kriterium ohne Beleg gilt als offen. Offenes nennst du ehrlich.

## Pitch schreiben

Schreibe `PITCH.md` im Projektordner (nicht in `.guia/`), in der Sprache des Pitches, Überschriften eingeschlossen. Die Länge gibt die Orga vor, sonst 3 Minuten; die Sekunden aller Teile ergeben zusammen genau diese Länge. Die Dank-Zeile holst du mit `dank`. Was du nicht weißt (Namen im Team), steht als Platzhalter da.

```markdown
# <Titel> – Pitch

## Ein Satz
Was es ist und für wen – so, dass man es nach einmal Hören weitererzählen kann.

## Ablauf
1. Problem (… s) – mit einer konkreten Person oder Zahl
2. Lösung (… s) – in einem Satz
3. Live-Demo (… s) – als Klickpfad: was ihr klickt und was ihr dabei sagt (die Geschichte aus „Demo“)
4. Zielgruppe, Markt und Geschäftsmodell (… s) – wer zahlt wofür; nur bei einer Jury aus Gründern oder Investoren
5. So haben wir es gebaut (… s) – ein Satz Technik; gebaut mit Claude Code und Guia in geprüften Bausteinen,
   mit automatischen Tests und unabhängiger Prüfung
6. Was es schon gibt (… s) – und euer Unterschied
7. Nächste Schritte (… s)
8. Team (… s)

## Plan B
Was ihr tut, wenn die Live-Demo hängt: das Bildschirmvideo zeigen.

## Fragen der Jury
Fünf wahrscheinliche Fragen mit kurzen, ehrlichen Antworten. Immer dabei: Was ist davon nur gespielt?

## Danke
<genau die Zeile aus `dank` in der Sprache des Pitches>
```

Die Dank-Zeile prüft das Skript: Ohne sie nimmt `phase fertig` nicht an und sagt, was fehlt. In `PITCH.md` steht sie immer; ob das Team sie im Pitch sagt, entscheidet es selbst.

## README für die Abgabe

Schreibe `README.md` in der Sprache des Pitches: was es ist, wie man es startet, Technik in zwei, drei Zeilen, ein Platzhalter für das Team und die Dank-Zeile. Gibt es schon eine README (etwa aus einer Vorlage), ergänzt du sie, statt sie zu überschreiben.

## Folien (auf Wunsch)

Nur wenn bis zur Abgabe noch mindestens 45 Minuten bleiben, stellst du eine Frage: „Wollt ihr noch etwas zum Zeigen?“ (Empfehlung: Folien, falls das Team noch keine hat) – „Einfache Pitch-Folien“ (eine HTML-Datei; lade dafür den Skill `guia:frontend-design`), „Eine Landkarte des Programms“ (die Fähigkeit `guia:landkarte`), „Nein, danke“, „Weiß nicht – entscheide du“. Sonst entfällt die Frage.

## Abschluss

1. Zeig `PITCH.md` im Gespräch vollständig.
2. Sag in drei Zeilen: wie man die Demo startet, was geprüft ist und was nur gespielt oder offen ist.
3. `sichern "Pitch fertig"`, dann `phase fertig`.

Gelingt `phase fertig`, gibt das Skript einen Abschluss aus. Sag ihn dem Team in seiner Sprache, kurz und freundlich, ohne zu drängeln – und dann ist Schluss.
