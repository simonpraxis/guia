# Phase 5: Übergabe

Ziel: Der Nutzer hat ein lauffähiges Produkt, weiß, wie er es benutzt, kann nachsehen, wie es aufgebaut ist, weiß ehrlich, was geprüft ist und was nicht – und kennt den nächsten lohnenden Schritt.

## Abnahme

Geh die Abnahmekriterien aus dem Steckbrief einzeln durch und halte zu jedem fest, wodurch es belegt ist (Test, Prüfbericht, Bildschirmfoto). Ein Kriterium ohne Beleg gilt als offen. Offene Punkte verschweigst du nicht.

## Veröffentlichen

Nur wenn es im Steckbrief steht. Veröffentlichen ist nach außen sichtbar und kann Geld kosten, deshalb fragst du unmittelbar davor noch einmal, mit einem Satz dazu, was genau passiert und was es kostet.

Sag vor dem Veröffentlichen klar: Die automatischen Prüfungen finden viele, aber nicht alle Schwachstellen. Verarbeitet das Produkt persönliche Daten fremder Menschen oder Zahlungen, empfiehl eine Durchsicht durch eine fachkundige Person, bevor echte Nutzer es verwenden. Im Unternehmensmodus gilt der Freigabeweg aus den Richtlinien.

## Anleitung

Schreibe eine kurze Anleitung `ANLEITUNG.md` in Alltagssprache:

- So startest und benutzt du es.
- Hier liegen deine Zugangsdaten, und so änderst du sie. Die Zugangsdaten selbst stehen nicht in der Anleitung und nicht im Gespräch.
- Das ist geprüft, das ist nicht geprüft.
- So siehst du, wie es aufgebaut ist: `LANDKARTE.html` per Doppelklick öffnen.
- Das fällt regelmäßig an: Kosten, Aktualisierungen, Datensicherung – und woran man merkt, dass etwas nicht mehr läuft.
- So lässt du es später erweitern: `/guia:weiter` im selben Ordner.

Räum auf, was nur für den Bau gebraucht wurde, etwa die Vorschau, und bring die `CLAUDE.md` des Projekts auf den letzten Stand.

## Landkarte

Die Landkarte entsteht als Letztes, damit sie alle Dateien enthält, auch die Anleitung. Rufe dafür die Fähigkeit `guia:landkarte` auf. Sie erstellt `LANDKARTE.html`: eine aufklappbare Übersicht, welche Dateien das Programm hat, wofür jede da ist und wie sie zusammenhängen. Damit kann der Nutzer nachvollziehen, was entstanden ist, auch ohne Code zu lesen.

## Abschlussbericht

Der Abschlussbericht steht im Gespräch, kurz und in dieser Reihenfolge:

- was entstanden ist und wie man es öffnet
- was du über den Wunsch hinaus eingebaut hast und was es bringt (aus `.guia/ideen.md`), mit dem Hinweis, dass jedes davon auf Zuruf wieder herauskommt
- was geprüft ist und was nicht, was es gekostet hat und was offen ist

## Der nächste Schritt

Lass den Nutzer nicht mit einem fertigen Produkt und der Frage „und jetzt?“ allein. Stell direkt nach dem Abschlussbericht eine Frage: „Was soll als Nächstes passieren?“ Die Antworten sind die zwei Ideen aus „Für später“, die sich für ihn am meisten lohnen – je mit einem Satz, was sie bringen und wie aufwendig sie sind –, dazu „Erst einmal benutzen“. Gibt es keine lohnende Idee, entfällt die Frage.

- „Erst einmal benutzen“ oder keine Frage: `sichern "Übergeben"` und `phase fertig`.
- Eine Idee: `sichern "Übergeben"`, dann geht es weiter wie bei einer Erweiterung – Steckbrief um das Neue samt Abnahmekriterien ergänzen, neue Bausteine festlegen, `phase bauen`.
