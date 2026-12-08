---
description: Zeigt in wenigen Zeilen, wie weit ein Guia-Projekt ist – Schritt, Fortschritt, fertige Bausteine, bisherige Kosten. Verwenden, wenn der Nutzer in einem Projekt mit .guia/ nach dem Stand fragt.
---

# Guia: Stand

Führe `node "${CLAUDE_PLUGIN_ROOT}/scripts/guia.mjs" anzeige` aus und lies `.guia/status.json`.

Antworte kurz und ohne Fachwörter, in der Sprache des Nutzers:

- die Statuszeile
- welche Bausteine fertig sind und welcher gerade dran ist
- ob gerade etwas auf eine Entscheidung des Nutzers wartet

Ändere dabei nichts am Projekt. Gibt es kein Projekt, sag das in einem Satz und nenne `/guia:start`.
