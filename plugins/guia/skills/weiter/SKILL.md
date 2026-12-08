---
description: Setzt ein angefangenes Guia-Projekt nach einer Pause, einem Abbruch oder in einer neuen Unterhaltung fort, oder erweitert ein fertiges. Verwenden, wenn im Projektordner ein Ordner .guia/ liegt und der Nutzer weitermachen möchte.
argument-hint: "[Hinweis oder Änderungswunsch]"
---

# Guia: weitermachen

Hinweis des Nutzers (kann leer sein): $ARGUMENTS

1. Hol den Stand: `node "${CLAUDE_PLUGIN_ROOT}/scripts/guia.mjs" stand`. Steht er schon am Anfang dieses Gesprächs, genügt das. Gibt es kein Projekt, sag das in einem Satz und biete `/guia:start` an.
2. Lies, was der Stand unter „Regeln dazu“ nennt: die Arbeitsregeln (beim normalen Ablauf `${CLAUDE_PLUGIN_ROOT}/skills/start/SKILL.md`, bei einem Hackathon `${CLAUDE_PLUGIN_ROOT}/skills/hackathon/SKILL.md`) und die Datei zur aktuellen Phase. Sie gelten hier genauso. Lies außerdem `.guia/steckbrief.md` und, falls vorhanden, `.guia/bauplan.md` und `.guia/richtlinien.md`. Mehr brauchst du zum Einstieg nicht – der Stand nennt den nächsten Schritt, die letzten Entscheidungen und ob es ungesicherte Änderungen gibt.
3. Sag dem Nutzer in zwei Sätzen, wo ihr steht und was du als Nächstes tust, und zeig die Statuszeile. Dann mach an der Stelle weiter, an der es aufgehört hat. Ungesicherte Änderungen aus einem abgebrochenen Baustein prüfst du mit `pruefe`, bevor du auf ihnen weiterbaust.

Ist das Projekt schon fertig und der Nutzer möchte etwas ändern oder ergänzen: Ergänze den Steckbrief um das Neue samt Abnahmekriterien, lass ihn das mit einer Frage bestätigen, geh zurück in die Bauphase (`phase bauen`) und lege dann die neuen Bausteine fest. Die Übergabe am Ende erneuert auch die Landkarte. Bei einem Hackathon-Projekt nach der Abgabezeit beendet `phase bauen` die Uhr: Danach ist es ein normales Guia-Projekt, und es gelten die Regeln aus `${CLAUDE_PLUGIN_ROOT}/skills/start/SKILL.md`.

Hat der Nutzer einen Hinweis mitgegeben, prüfe ihn gegen den Steckbrief. Bau ihn ein oder erkläre kurz, warum nicht, und halte beides im Protokoll fest.
