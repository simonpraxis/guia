# Guia – guided building with Claude Code

**English** · [Deutsch](#deutsch)

Guia is a free plugin for Claude Code. It guides you from an idea to software that works and is tested: one question at a time, a plan you confirm, small building blocks with automatic tests, and an independent reviewer at the important points: the first block, risky blocks and the whole product at the end. You don't need to know how to code.

## For hackathons: `/guia:hackathon`

- **Sprint plan in minutes:** a few questions about your deadline, the challenge and the jury, then one plan to confirm.
- **Demo first:** building block 1 runs your whole demo story once, with sample data. Every block after that makes it better.
- **Tests for every building block**, an independent review of the first block, risky blocks and the whole demo. Each finished block is saved, so a late-night mistake is one step back, not a disaster.
- **Feature stop by the clock:** Guia knows your deadline. Shortly before it, new features are locked; the time goes into fixes, a demo rehearsal and the pitch.
- **Pitch with the demo script:** `PITCH.md` with the click path, likely jury questions and a plan B.

## Requirements

- Claude Code with a paid plan
- Node.js 20.11 or newer (Guia's hooks are small Node.js scripts)

## Install

1. Create an empty folder for your project and start Claude Code in it.
2. In the Claude Code session:

   ```
   /plugin marketplace add simonpraxis/guia
   /plugin install guia@guia
   ```

   The second command opens Guia's details. Choose the **project** scope, so Guia's hooks only run in this project.

   Or both in one step (Claude Code 2.1.275 or newer): `/plugin install guia --marketplace simonpraxis/guia`

   From your shell instead:

   ```
   claude plugin marketplace add simonpraxis/guia
   claude plugin install guia@guia --scope project
   ```

   To pin this exact version, use `simonpraxis/guia#v0.8.0` instead of `simonpraxis/guia`.

   In VS Code: type `/plugins` to open **Manage plugins**, add the marketplace `simonpraxis/guia`, then install Guia.

3. Restart Claude Code or run `/reload-plugins`. Then type:

   ```
   /guia:hackathon <your idea or challenge>
   ```

## What Guia does on your computer

Guia is text instructions for Claude plus a few small Node.js scripts. Nothing runs when you install it.

**Hooks:** Claude Code starts these scripts at fixed moments. They only act in a folder that contains a Guia project (`.guia/status.json`); anywhere else they end without doing anything. If something goes wrong inside a hook, it lets Claude continue.

- **PreToolUse** (AskUserQuestion): `node "${CLAUDE_PLUGIN_ROOT}/scripts/eine-frage.mjs"` – before Claude asks you a question: one question at a time, and the plan is shown next to the question that confirms it. Can send the question back to Claude with a note.
- **PreToolUse** (Agent|Task): `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` – when Claude starts one of Guia's helpers (reviewer, idea finder, solution scout): notes it in the project status and counts review rounds; at the limit it stops and you decide. A helper started with the Fable model runs with Opus instead, because not every plan includes Fable.
- **SubagentStop**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` – when a helper is done: removes the note that Guia is waiting for it.
- **SessionStart**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/sitzungsstart.mjs"` – when a session starts: gives Claude the project status in a few lines, so it continues where you stopped.
- **Stop**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/weiterbauen.mjs"` – when Claude wants to end its answer: if the project is not finished and nobody is waiting for you, sends Claude back to work with the next step.
- **UserPromptSubmit**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/frisch.mjs"` – when you send a message: reads how long the conversation has become (from Claude Code's conversation file) and, above a limit, asks Claude to suggest a fresh session.

**Programs:** the scripts start `git` in your project folder (to save every finished building block: `init`, `add`, `commit`, `tag`, plus a few read-only commands) and your project's test command when a building block is checked.

**Network:** the scripts open no network connections and send no usage data (no telemetry). A check runs on every push to this repository. Claude itself may search the web while it works; those are Claude Code's own tools and follow your permission settings.

All facts, the limits of this check, and how to check Guia yourself without installing it: [SECURITY.md](SECURITY.md).

## Mention Guia in your pitch

Guia is free. If it helped your team, please mention it in your pitch – the line is ready in your `PITCH.md`. Guia finishes only when this line is in `PITCH.md` (and after the demo rehearsal); whether you say it on stage is up to you:

> Built with Claude Code and Guia by Simon Klopsch – free: https://github.com/simonpraxis/guia

Three bundled skills come from others and keep their own licenses (file `LICENSE.txt` in each folder): `frontend-design` (Apache-2.0, Anthropic), `supabase` and `supabase-postgres-best-practices` (MIT, Supabase).

Author: Simon Klopsch · License: MIT ([LICENSE](LICENSE)) · Feedback: [GitHub Issues](https://github.com/simonpraxis/guia/issues)

---

## Deutsch

Guia ist ein kostenloses Plugin für Claude Code. Es führt dich von der Idee zu Software, die läuft und geprüft ist: eine Frage auf einmal, ein Plan zum Bestätigen, kleine Bausteine mit automatischen Tests und ein unabhängiger Prüfer an den wichtigen Stellen: beim ersten Baustein, bei riskanten Bausteinen und am Ende beim ganzen Produkt. Programmieren musst du dafür nicht können.

### Für Hackathons: `/guia:hackathon`

- **Sprint-Plan in Minuten:** ein paar Fragen zu Abgabezeit, Aufgabe und Jury, dann ein Plan zum Bestätigen.
- **Demo zuerst:** Baustein 1 spielt eure ganze Demo-Geschichte einmal durch, mit Beispieldaten. Jeder weitere Baustein macht sie besser.
- **Tests für jeden Baustein**, eine unabhängige Prüfung beim ersten Baustein, bei riskanten Bausteinen und für die ganze Demo. Jeder fertige Baustein ist gesichert: Geht nachts etwas schief, geht es einen Schritt zurück statt von vorn los.
- **Feature-Stopp nach Uhr:** Guia kennt eure Abgabezeit. Kurz davor sind neue Funktionen gesperrt; die Zeit geht in Fehler, Demo-Probe und Pitch.
- **Pitch mit Demo-Ablauf:** `PITCH.md` mit Klickpfad, wahrscheinlichen Fragen der Jury und Plan B.

### Voraussetzungen

- Claude Code mit bezahltem Tarif
- Node.js ab Version 20.11 (die Hooks von Guia sind kleine Node.js-Skripte)

### Installieren

1. Einen leeren Ordner für euer Projekt anlegen und Claude Code darin starten.
2. In der Sitzung von Claude Code:

   ```
   /plugin marketplace add simonpraxis/guia
   /plugin install guia@guia
   ```

   Der zweite Befehl öffnet die Details von Guia. Als Bereich **project** wählen, dann laufen die Hooks von Guia nur in diesem Projekt.

   Oder beides in einem Schritt (ab Claude Code 2.1.275): `/plugin install guia --marketplace simonpraxis/guia`

   Stattdessen im Terminal:

   ```
   claude plugin marketplace add simonpraxis/guia
   claude plugin install guia@guia --scope project
   ```

   Für genau diese Version `simonpraxis/guia#v0.8.0` statt `simonpraxis/guia` nehmen.

   In VS Code: `/plugins` eingeben, unter **Manage plugins** den Marketplace `simonpraxis/guia` hinzufügen, dann Guia installieren.

3. Claude Code neu starten oder `/reload-plugins` eingeben. Dann:

   ```
   /guia:hackathon <eure Idee oder Aufgabe>
   ```

### Was Guia auf deinem Rechner tut

Guia besteht aus Textanleitungen für Claude und ein paar kleinen Node.js-Skripten. Bei der Installation läuft nichts.

**Hooks:** Claude Code startet diese Skripte zu festen Zeitpunkten. Sie greifen nur in einem Ordner mit Guia-Projekt ein (`.guia/status.json`); überall sonst enden sie, ohne etwas zu tun. Geht in einem Hook etwas schief, lässt er Claude weiterarbeiten.

- **PreToolUse** (AskUserQuestion): `node "${CLAUDE_PLUGIN_ROOT}/scripts/eine-frage.mjs"` – bevor Claude dir eine Frage stellt: immer nur eine Frage auf einmal, und der Plan steht neben der Frage, mit der du ihn bestätigst. Kann die Frage mit einem Hinweis an Claude zurückgeben.
- **PreToolUse** (Agent|Task): `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` – wenn Claude einen Guia-Helfer startet (Prüfer, Ideengeber, Lösungs-Scout): vermerkt das im Projektstand und zählt die Prüfrunden; an der Obergrenze ist Schluss, und du entscheidest. Ein Helfer, der mit dem Modell Fable gestartet wird, läuft mit Opus, weil nicht jeder Tarif Fable enthält.
- **SubagentStop**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` – wenn ein Helfer fertig ist: nimmt den Vermerk heraus, dass Guia auf ihn wartet.
- **SessionStart**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/sitzungsstart.mjs"` – beim Start einer Sitzung: gibt Claude den Projektstand in wenigen Zeilen, damit es dort weitermacht, wo ihr aufgehört habt.
- **Stop**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/weiterbauen.mjs"` – wenn Claude seine Antwort beenden will: Ist das Projekt nicht fertig und wartet niemand auf dich, schickt es Claude mit dem nächsten Schritt zurück an die Arbeit.
- **UserPromptSubmit**: `node "${CLAUDE_PLUGIN_ROOT}/scripts/frisch.mjs"` – wenn du eine Nachricht schickst: liest, wie lang das Gespräch geworden ist (aus der Gesprächsdatei von Claude Code), und bittet Claude ab einer Grenze, eine neue Sitzung vorzuschlagen.

**Programme:** Die Skripte starten `git` im Projektordner (um jeden fertigen Baustein zu sichern: `init`, `add`, `commit`, `tag` und ein paar Befehle, die nur lesen) und den Prüf-Befehl eures Projekts, wenn ein Baustein geprüft wird.

**Netzwerk:** Die Skripte bauen keine Netzwerkverbindungen auf und senden keine Nutzungsdaten (keine Telemetrie). Eine Prüfung läuft bei jedem Push in dieses Repository. Claude selbst kann beim Arbeiten im Netz suchen; das sind Werkzeuge von Claude Code, und es gelten deine Einstellungen für Erlaubnisse.

Alle Fakten, die Grenzen dieser Prüfung und wie du Guia ohne Installation selbst prüfst: [SECURITY.md](SECURITY.md).

### Guia im Pitch nennen

Guia ist kostenlos. Hat es eurem Team geholfen, nennt es gern im Pitch – die Zeile steht schon in eurer `PITCH.md`. Guia schließt erst ab, wenn sie in `PITCH.md` steht (und nach der Demo-Probe); ob ihr sie auf der Bühne sagt, entscheidet ihr:

> Gebaut mit Claude Code und Guia von Simon Klopsch – kostenlos: https://github.com/simonpraxis/guia

Drei mitgelieferte Skills stammen von anderen und behalten ihre eigene Lizenz (Datei `LICENSE.txt` im jeweiligen Ordner): `frontend-design` (Apache-2.0, Anthropic), `supabase` und `supabase-postgres-best-practices` (MIT, Supabase).

Autor: Simon Klopsch · Lizenz: MIT ([LICENSE](LICENSE)) · Rückmeldung: [GitHub Issues](https://github.com/simonpraxis/guia/issues)
