# Security / Sicherheit

**English** · [Deutsch](#deutsch)

This page is for organizers and participants who want to know what Guia does on their computer, and for developers who want to check it. Every statement here is backed by the code. The [facts](#facts--fakten) at the end are generated from the code by a script.

## What gets installed

- Text instructions for Claude: skills and helpers as Markdown files.
- Small Node.js scripts in `plugins/guia/scripts/`. No third-party packages, no `package.json` with dependencies, no executable or binary files – this is checked automatically.
- Three skills are copied unchanged from Anthropic and Supabase (text only, with their own `LICENSE.txt`).
- Nothing runs during installation. The scripts only run as hooks during a session or when Claude calls them.

## Hooks

Claude Code starts the hooks in the [table below](#facts--fakten) at fixed moments. Each one reads the event data Claude Code passes to it (for example the question Claude is about to ask). They only act in a folder that contains a Guia project (`.guia/status.json`, in older projects `.lotse/status.json`); anywhere else they end without doing anything. If something goes wrong inside a hook, it lets Claude continue.

- Three hooks can send a step back to Claude with a short note: `eine-frage.mjs` (Guia's rules for questions to you, such as one question at a time), `helfer.mjs` (limit of review rounds per building block) and `weiterbauen.mjs` (Claude wants to stop although work is open and nobody is waiting for you).
- `helfer.mjs` switches a Guia helper that was started with the Fable model to Opus, because not every plan includes Fable.
- Two hooks give Claude text to read: the project status at the start of a session (`sitzungsstart.mjs`) and, in a long conversation, the suggestion to start a fresh one (`frisch.mjs`).
- `weiterbauen.mjs` sends Claude back as long as work is open. Claude Code itself limits how often this happens in a row, and `guia.mjs warte "<reason>"` ends it at once.
- A folder counts as a Guia project as soon as `.guia/status.json` exists. Guia saves `.guia/` in git with the rest of the project, so a copy of the project (for example a clone of your team's repository) is a Guia project too, and the hooks act there as well. Before you open someone else's project with Guia active, look at `.guia/status.json`.

## Programs the scripts start

- `git` in the project folder, to save every finished building block (`init` if there is no repository yet, `add -A`, `commit`, `tag`) and to read the state (`status`, `diff`, `rev-parse`, `config user.email`, `ls-files`). If no git name is set up, Guia commits as "Guia" without changing your settings.
- Your project's test command, which Claude sets with `pruefbefehl` (for example `npm test`) and which is stored in `.guia/status.json`. Guia starts it through a shell in the project folder, so it can do anything a terminal command can, including network access. Claude Code's permission prompt only shows the `node …/guia.mjs` call, not this command, so Guia prints the command before it runs it. It is stopped after 15 minutes; programs it started itself may keep running.

If your project folder is inside an existing git repository, Guia only adds and commits files inside the project folder; its tags go into that repository, and an existing tag with the same name stays where it is. Simplest: start Guia in a new, empty folder.

Claude itself runs further commands with Claude Code's own tools, under your permission settings – the same as without Guia.

## Where the scripts write

Only inside the project folder (the folder Claude Code runs in):

- `.guia/` – project status, log and notes
- `.gitignore` – adds lines so that `.env` files with passwords are never saved in git
- `LANDKARTE.html` – only when you ask for a map of your project
- git commits and tags, see above

Like any program, Guia follows links: if one of these paths is a symbolic link to somewhere else, the write goes there.

Claude itself writes your project's files with Claude Code's own tools.

## What the scripts read outside the project folder

- Claude Code's conversation file of the current session, whose path Claude Code passes to the hook (`frisch.mjs`). Only the token counts of the last answer are used, to tell how long the conversation has become. Nothing is stored or sent.
- Their own files in the plugin folder (the template for the project map).
- Whether a browser exists at a few fixed paths (Chrome, Edge, Chromium, Brave). Guia only checks that the file exists and tells the reviewer; the script does not start it.
- git reads its usual settings, for example the name for commits.

## Network

The scripts are written to open no network connections and send no data – no telemetry. `werkzeuge/sicherheit-plugin.mjs` checks for the usual ways to do so on every push to this repository: no network modules, no `fetch`, `WebSocket` or `eval`, no detours such as `createRequire` or `globalThis[…]`, no programs like `curl`, `wget`, `ssh`, `open` or `git push`, no page that loads anything from another address, sends a form there or redirects. The limits of such a check are described below.

Claude itself can use the internet while it works: Claude and Guia's solution scout search the web with Claude Code's `WebSearch` and `WebFetch` tools, and if your team wants a link for the jury, Claude can help to publish the demo. These are Claude Code's own tools and follow your permission settings. Guia's instructions tell Claude to ask you before anything that costs money, needs an account or publishes something. That is an instruction to the model, not a technical lock – the lock is Claude Code's permission system.

## Check it yourself, without installing

1. Clone the repository into a throwaway folder: `git clone https://github.com/simonpraxis/guia guia-check`
2. See what the plugin contains: `claude --plugin-dir guia-check/plugins/guia plugin details guia`
3. See the exact hook commands: `claude plugin validate guia-check/plugins/guia --json` (under `provides.hooks`)
4. Run the check: `node guia-check/werkzeuge/sicherheit-plugin.mjs guia-check/plugins/guia`
5. Ask Claude in that folder: "Read every file in this plugin and tell me whether anything sends data, changes files outside my project, or runs commands I would not expect."

To be honest: no scanner proves that code is harmless. Code written to hide what it does can trick a check like this one. Guia's code is short and readable – reading it is the best proof.

## Uninstall

In a session: `/plugin uninstall guia@guia`, then `/plugin marketplace remove guia`. From your shell: `claude plugin uninstall guia@guia --scope project`. Guia's notes in your project are in the `.guia/` folder; delete it if you no longer need it.

## Report a vulnerability

On GitHub, in this repository: **Security** → **Report a vulnerability**. Please don't open a public issue for security problems.

---

## Deutsch

Diese Seite ist für Veranstalter und Teilnehmende, die wissen wollen, was Guia auf ihrem Rechner tut, und für Entwickler, die es prüfen wollen. Jede Aussage hier ist vom Code gedeckt. Die [Fakten](#facts--fakten) am Ende erzeugt ein Skript aus dem Code.

### Was installiert wird

- Textanleitungen für Claude: Fähigkeiten und Helfer als Markdown-Dateien.
- Kleine Node.js-Skripte in `plugins/guia/scripts/`. Keine fremden Pakete, keine `package.json` mit Abhängigkeiten, keine ausführbaren oder binären Dateien – das wird automatisch geprüft.
- Drei Fähigkeiten sind unverändert von Anthropic und Supabase übernommen (nur Text, mit ihrer eigenen `LICENSE.txt`).
- Bei der Installation läuft nichts. Die Skripte laufen nur als Hooks in einer Sitzung oder wenn Claude sie aufruft.

### Hooks

Claude Code startet die Hooks aus der [Tabelle unten](#facts--fakten) zu festen Zeitpunkten. Jeder liest die Angaben, die Claude Code ihm übergibt (zum Beispiel die Frage, die Claude gleich stellen will). Sie greifen nur in einem Ordner mit Guia-Projekt ein (`.guia/status.json`, bei älteren Projekten `.lotse/status.json`); überall sonst enden sie, ohne etwas zu tun. Geht in einem Hook etwas schief, lässt er Claude weiterarbeiten.

- Drei Hooks können einen Schritt mit einem kurzen Hinweis an Claude zurückgeben: `eine-frage.mjs` (Guias Regeln für Fragen an dich, etwa immer nur eine Frage auf einmal), `helfer.mjs` (Obergrenze der Prüfrunden je Baustein) und `weiterbauen.mjs` (Claude will aufhören, obwohl noch Arbeit offen ist und niemand auf dich wartet).
- `helfer.mjs` stellt einen Guia-Helfer, der mit dem Modell Fable gestartet wird, auf Opus um, weil nicht jeder Tarif Fable enthält.
- Zwei Hooks geben Claude Text zum Lesen: den Projektstand beim Start einer Sitzung (`sitzungsstart.mjs`) und in einem langen Gespräch den Vorschlag, ein neues zu beginnen (`frisch.mjs`).
- `weiterbauen.mjs` schickt Claude zurück, solange Arbeit offen ist. Wie oft das hintereinander geht, begrenzt Claude Code selbst, und `guia.mjs warte "<Grund>"` beendet es sofort.
- Ein Ordner gilt als Guia-Projekt, sobald `.guia/status.json` darin liegt. Guia sichert `.guia/` mit dem übrigen Projekt in git. Eine Kopie des Projekts (etwa ein Klon des Team-Repositorys) ist also auch ein Guia-Projekt, und die Hooks greifen dort ebenfalls. Bevor ihr ein fremdes Projekt mit aktivem Guia öffnet, seht euch `.guia/status.json` an.

### Programme, die die Skripte starten

- `git` im Projektordner, um jeden fertigen Baustein zu sichern (`init`, wenn es noch kein Repository gibt, `add -A`, `commit`, `tag`) und um den Stand zu lesen (`status`, `diff`, `rev-parse`, `config user.email`, `ls-files`). Ist kein Name für git eingerichtet, sichert Guia unter dem Namen „Guia“, ohne deine Einstellungen zu ändern.
- Den Prüf-Befehl eures Projekts, den Claude mit `pruefbefehl` festlegt (zum Beispiel `npm test`) und der in `.guia/status.json` steht. Guia startet ihn über eine Shell im Projektordner. Er kann also alles, was ein Befehl im Terminal kann, auch ins Netz gehen. Die Erlaubnis-Abfrage von Claude Code zeigt nur den Aufruf `node …/guia.mjs`, nicht diesen Befehl; deshalb gibt Guia den Befehl aus, bevor er läuft. Er wird nach 15 Minuten abgebrochen; Programme, die er selbst gestartet hat, können weiterlaufen.

Liegt euer Projektordner in einem vorhandenen git-Repository, nimmt Guia nur Dateien aus dem Projektordner auf und sichert nur diese; seine Tags landen in diesem Repository, und ein vorhandener Tag gleichen Namens bleibt, wo er ist. Am einfachsten: Guia in einem neuen, leeren Ordner starten.

Claude selbst führt weitere Befehle mit den Werkzeugen von Claude Code aus, mit deinen Einstellungen für Erlaubnisse – wie ohne Guia.

### Wo die Skripte schreiben

Nur im Projektordner (dem Ordner, in dem Claude Code läuft):

- `.guia/` – Projektstand, Protokoll und Notizen
- `.gitignore` – ergänzt Zeilen, damit `.env`-Dateien mit Passwörtern nie in git landen
- `LANDKARTE.html` – nur, wenn ihr eine Landkarte des Projekts wollt
- git-Commits und -Tags, siehe oben

Wie jedes Programm folgt Guia Verknüpfungen: Ist einer dieser Pfade eine symbolische Verknüpfung an eine andere Stelle, landet das Geschriebene dort.

Die Dateien eures Projekts schreibt Claude selbst, mit den Werkzeugen von Claude Code.

### Was die Skripte außerhalb des Projektordners lesen

- Die Gesprächsdatei der laufenden Sitzung, deren Pfad Claude Code dem Hook übergibt (`frisch.mjs`). Genutzt werden nur die Token-Zahlen der letzten Antwort, um zu sehen, wie lang das Gespräch geworden ist. Nichts wird gespeichert oder gesendet.
- Ihre eigenen Dateien im Plugin-Ordner (die Vorlage für die Landkarte).
- Ob an ein paar festen Stellen ein Browser liegt (Chrome, Edge, Chromium, Brave). Guia prüft nur, ob die Datei existiert, und nennt sie dem Prüfer; das Skript startet ihn nicht.
- git liest seine üblichen Einstellungen, zum Beispiel den Namen für Commits.

### Netzwerk

Die Skripte sind so geschrieben, dass sie keine Netzwerkverbindungen aufbauen und keine Daten senden – keine Telemetrie. `werkzeuge/sicherheit-plugin.mjs` sucht bei jedem Push in dieses Repository nach den üblichen Wegen dafür: keine Netzwerk-Module, kein `fetch`, `WebSocket` oder `eval`, keine Umwege wie `createRequire` oder `globalThis[…]`, keine Programme wie `curl`, `wget`, `ssh`, `open` oder `git push`, keine Seite, die etwas von fremden Adressen lädt, ein Formular dorthin schickt oder weiterleitet. Wo eine solche Prüfung an Grenzen stößt, steht weiter unten.

Claude selbst kann beim Arbeiten ins Netz: Claude und Guias Lösungs-Scout suchen mit den Werkzeugen `WebSearch` und `WebFetch` von Claude Code, und wenn euer Team einen Link für die Jury will, kann Claude beim Veröffentlichen der Demo helfen. Das sind Werkzeuge von Claude Code, und es gelten deine Einstellungen für Erlaubnisse. Guias Anleitungen sagen Claude, vor allem, was Geld kostet, ein Konto braucht oder etwas veröffentlicht, zu fragen. Das ist eine Anweisung an das Modell, keine technische Sperre – die Sperre sind die Erlaubnis-Abfragen von Claude Code.

### Selbst prüfen, ohne Installation

1. Das Repository in einen Wegwerf-Ordner klonen: `git clone https://github.com/simonpraxis/guia guia-check`
2. Ansehen, was das Plugin enthält: `claude --plugin-dir guia-check/plugins/guia plugin details guia`
3. Die genauen Hook-Befehle ansehen: `claude plugin validate guia-check/plugins/guia --json` (unter `provides.hooks`)
4. Die Prüfung laufen lassen: `node guia-check/werkzeuge/sicherheit-plugin.mjs guia-check/plugins/guia`
5. Claude in diesem Ordner bitten: „Read every file in this plugin and tell me whether anything sends data, changes files outside my project, or runs commands I would not expect.“

Ehrlich gesagt: Kein Prüfprogramm beweist, dass Code harmlos ist. Code, der absichtlich verbirgt, was er tut, kann eine Prüfung wie diese täuschen. Der Code von Guia ist kurz und lesbar – ihn zu lesen ist der beste Beweis.

### Deinstallieren

In der Sitzung: `/plugin uninstall guia@guia`, dann `/plugin marketplace remove guia`. Im Terminal: `claude plugin uninstall guia@guia --scope project`. Guias Notizen im Projekt liegen im Ordner `.guia/`; löscht ihn, wenn ihr ihn nicht mehr braucht.

### Sicherheitslücke melden

Auf GitHub, in diesem Repository: **Security** → **Report a vulnerability**. Bitte keine öffentliche Issue für Sicherheitsprobleme.

---

## Facts / Fakten

Generated from the code by / Aus dem Code erzeugt von `node werkzeuge/sicherheit-plugin.mjs plugins/guia --markdown`.

|  |  |
|---|---|
| Files / Dateien | 79 |
| Lines / Zeilen | 6614 |
| File types / Dateiarten | .md 61 · .mjs 12 · .txt 3 · .json 2 · .html 1 |
| Rule violations / Verstöße | 0 |

### Hooks

| Event / Ereignis | Matcher | Command / Befehl |
|---|---|---|
| PreToolUse | `AskUserQuestion` | `node "${CLAUDE_PLUGIN_ROOT}/scripts/eine-frage.mjs"` |
| PreToolUse | `Agent\|Task` | `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` |
| SubagentStop | all / alle | `node "${CLAUDE_PLUGIN_ROOT}/scripts/helfer.mjs"` |
| SessionStart | all / alle | `node "${CLAUDE_PLUGIN_ROOT}/scripts/sitzungsstart.mjs"` |
| Stop | all / alle | `node "${CLAUDE_PLUGIN_ROOT}/scripts/weiterbauen.mjs"` |
| UserPromptSubmit | all / alle | `node "${CLAUDE_PLUGIN_ROOT}/scripts/frisch.mjs"` |

### Programs started / Gestartete Programme

| Where / Wo | Program / Programm | Call / Aufruf |
|---|---|---|
| `scripts/landkarte-lib.mjs:119` | `git` | `execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: wurzel, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], m…` |
| `scripts/landkarte-lib.mjs:309` | `git` | `listeDateien(wurzel)` |
| `scripts/sichern-lib.mjs:37` | `git` | `spawnSync('git', argumente, { cwd: wurzel, encoding: 'utf8' })` |
| `scripts/sichern-lib.mjs:40` | `git` | `git(wurzel, '--version')` |
| `scripts/sichern-lib.mjs:41` | `git` | `git(wurzel, 'rev-parse', '--is-inside-work-tree')` |
| `scripts/sichern-lib.mjs:46` | `git` | `git(wurzel, 'rev-parse', '--show-prefix')` |
| `scripts/sichern-lib.mjs:52` | `git` | `git(wurzel, 'status', '--porcelain', '-z', '--untracked-files=all', '--', '.')` |
| `scripts/sichern-lib.mjs:94` | `git` | `git(wurzel, 'init', '-q')` |
| `scripts/sichern-lib.mjs:106` | `git` | `git(wurzel, 'add', '-A', ...nurHier)` |
| `scripts/sichern-lib.mjs:107` | `git` | `git(wurzel, 'diff', '--cached', '--quiet', ...nurHier)` |
| `scripts/sichern-lib.mjs:110` | `git` | `git(wurzel, 'config', 'user.email')` |
| `scripts/sichern-lib.mjs:111` | `git` | `git(wurzel, ...absender, 'commit', '-q', '-m', nachricht, ...nurHier)` |
| `scripts/sichern-lib.mjs:114` | `git` | `git(wurzel, 'tag', ...(nurHier.length ? [] : ['-f']), marke)` |
| `scripts/sichern-lib.mjs:115` | `git` | `git(wurzel, 'rev-parse', '--short', 'HEAD')` |
| `scripts/sichern-lib.mjs:122` | from a variable / aus einer Variablen | `spawnSync(befehl, { cwd: wurzel, shell: true, encoding: 'utf8', timeout: 15 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 })` |

### Writes files / Schreibt Dateien

| Where / Wo | Call / Aufruf |
|---|---|
| `scripts/eine-frage.mjs:37` | `writeFileSync(erinnert, '')` |
| `scripts/eine-frage.mjs:52` | `writeFileSync(join(ordner, '.bauform-erinnert'), '')` |
| `scripts/eine-frage.mjs:69` | `` writeFileSync(join(ordner, 'status.json'), `${JSON.stringify({ ...status, ...aenderung }, null, 2)}\n`) `` |
| `scripts/guia.mjs:100` | `mkdirSync(ORDNER, { recursive: true })` |
| `scripts/guia.mjs:101` | `` writeFileSync(join(ORDNER, 'protokoll.md'), `# Protokoll: ${titel}\n\nEntscheidungen, Freigaben und Kosten in zeitlicher Reihenfolge.\n\n`) `` |
| `scripts/guia.mjs:138` | `rmSync(join(ORDNER, '.plan-erinnert'), { force: true })` |
| `scripts/guia.mjs:154` | `writeFileSync(datei, text)` |
| `scripts/landkarte.mjs:67` | `writeFileSync(ZIEL, seite)` |
| `scripts/projekt.mjs:46` | `` writeFileSync(statusDatei(wurzel), `${JSON.stringify(status, null, 2)}\n`) `` |
| `scripts/projekt.mjs:54` | `` appendFileSync(protokollDatei(wurzel), `- ${zeit} – ${text}\n`) `` |
| `scripts/sichern-lib.mjs:87` | `` writeFileSync(datei, `${inhalt}${inhalt && !inhalt.endsWith('\n') ? '\n' : ''}${fehlend.join('\n')}\n`) `` |

### Reads outside the project folder / Liest außerhalb des Projektordners

| Where / Wo | Call / Aufruf | Path comes from / Pfad stammt aus |
|---|---|---|
| `scripts/frisch.mjs:19` | `readFileSync(mitschrift, 'utf8')` | `transcript_path`: Claude Code's conversation file, named in the hook input / Gesprächsdatei, die Claude Code dem Hook nennt |
| `scripts/landkarte.mjs:66` | `readFileSync(join(hier, 'landkarte-vorlage.html'), 'utf8')` | `import.meta.dirname`: the plugin's own folder / Ordner des Plugins |
| `scripts/landkarte.mjs:66` | `readFileSync(join(hier, 'landkarte-ansicht.mjs'), 'utf8')` | `import.meta.dirname`: the plugin's own folder / Ordner des Plugins |
| `scripts/projekt.mjs:109` | `existsSync(pfad)` | `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome (+8 weitere feste Pfade)`: fixed path / fester Pfad |

