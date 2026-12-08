// Sperren, die dem Modell Buchhaltung abnehmen: Helfer erkennen, Prüfrunden zählen, Stand beim Sitzungsstart einspielen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const WURZEL = resolve(import.meta.dirname, '..');
const SKRIPTE = join(WURZEL, 'plugins/guia/scripts');
const guia = (cwd, ...args) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
const hook = (skript, eingabe) => spawnSync('node', [join(SKRIPTE, skript)], { input: JSON.stringify(eingabe), encoding: 'utf8' });
const status = (cwd) => JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8'));
const beauftrage = (cwd, helfer) => hook('helfer.mjs', { cwd, hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { subagent_type: helfer, prompt: 'x' } });
const helferFertig = (cwd, helfer) => hook('helfer.mjs', { cwd, hook_event_name: 'SubagentStop', agent_type: helfer });
const darfAufhoeren = (cwd) => hook('weiterbauen.mjs', { cwd, hook_event_name: 'Stop' }).status === 0;

function bauprojekt() {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Startseite', 'Warenkorb');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  return cwd;
}

test('wird der Prüfer beauftragt, zählt das die Runde und merkt vor, dass auf ihn gewartet wird', () => {
  const cwd = bauprojekt();
  assert.equal(darfAufhoeren(cwd), false);
  assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0);
  assert.equal(status(cwd).meilensteine[0].iterationen, 1);
  assert.match(status(cwd).helferLaeuft, /Prüfer für Baustein 1/);
  assert.equal(darfAufhoeren(cwd), true, 'solange der Prüfer arbeitet, darf die Antwort enden');
  assert.equal(guia(cwd, 'erledigt', '1').status, 0, 'nach einer Prüfrunde lässt sich der Baustein abnehmen');
});

test('ist der Helfer fertig, gilt die Weiterbau-Sperre wieder', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer');
  assert.equal(helferFertig(cwd, 'guia:pruefer').status, 0);
  assert.equal(status(cwd).helferLaeuft, null);
  assert.equal(darfAufhoeren(cwd), false);
});

test('auch ohne Angabe, welcher Helfer fertig ist, wird der Vermerk gelöscht', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer');
  hook('helfer.mjs', { cwd, hook_event_name: 'SubagentStop' });
  assert.equal(status(cwd).helferLaeuft, null);
});

test('nach der Obergrenze an Runden wird ein weiterer Prüfer abgelehnt: erst entscheidet der Nutzer', () => {
  const cwd = bauprojekt();
  for (let i = 0; i < 3; i++) {
    assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0);
    helferFertig(cwd, 'guia:pruefer');
  }
  const r = beauftrage(cwd, 'guia:pruefer');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /STOPP/);
  assert.equal(status(cwd).meilensteine[0].iterationen, 3);
  assert.match(status(cwd).wartetAuf, /Obergrenze/);
  assert.match(readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8'), /STOPP/);
});

test('andere Guia-Helfer werden vorgemerkt, zählen aber keine Runde', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:ideengeber');
  assert.equal(status(cwd).meilensteine[0].iterationen, 0);
  assert.match(status(cwd).helferLaeuft, /ideengeber/i);
});

test('außerhalb der Bauphase zählt auch der Prüfer keine Runde, etwa wenn er den Bauplan prüft', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'prototyp');
  assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0);
  assert.ok(status(cwd).helferLaeuft);
});

test('fremde Helfer und Ordner ohne Guia-Projekt bleiben unberührt', () => {
  const cwd = bauprojekt();
  const vorher = readFileSync(join(cwd, '.guia/status.json'), 'utf8');
  assert.equal(beauftrage(cwd, 'Explore').status, 0);
  assert.equal(helferFertig(cwd, 'Explore').status, 0);
  assert.equal(readFileSync(join(cwd, '.guia/status.json'), 'utf8'), vorher);
  const leer = mkdtempSync(join(tmpdir(), 'guia-leer-'));
  assert.equal(beauftrage(leer, 'guia:pruefer').status, 0);
  assert.equal(existsSync(join(leer, '.guia')), false);
  assert.equal(spawnSync('node', [join(SKRIPTE, 'helfer.mjs')], { input: 'kaputt', encoding: 'utf8' }).status, 0);
});

test('beim Sitzungsstart wird der Projektstand eingespielt', () => {
  const cwd = bauprojekt();
  const r = hook('sitzungsstart.mjs', { cwd, hook_event_name: 'SessionStart', source: 'startup' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Guia-Projekt „x“/);
  assert.match(r.stdout, /Nächster offener Baustein: "Startseite"/);
  assert.match(r.stdout, /guia:weiter/);
  assert.ok(r.stdout.length < 3000);
});

test('nach dem Zusammenfassen eines langen Gesprächs kommt der Stand mit dem Hinweis, einfach weiterzuarbeiten', () => {
  const cwd = bauprojekt();
  const r = hook('sitzungsstart.mjs', { cwd, hook_event_name: 'SessionStart', source: 'compact' });
  assert.match(r.stdout, /zusammengefasst/);
  assert.match(r.stdout, /SKILL\.md/);
});

test('eine neue Sitzung räumt einen liegengebliebenen Helfer-Vermerk auf, das Zusammenfassen nicht', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer');
  hook('sitzungsstart.mjs', { cwd, hook_event_name: 'SessionStart', source: 'compact' });
  assert.ok(status(cwd).helferLaeuft, 'beim Zusammenfassen läuft der Helfer weiter');
  hook('sitzungsstart.mjs', { cwd, hook_event_name: 'SessionStart', source: 'startup' });
  assert.equal(status(cwd).helferLaeuft, null);
});

test('der Sitzungsstart schweigt ohne Projekt, bei fertigem Projekt und bei kaputter Eingabe', () => {
  const leer = mkdtempSync(join(tmpdir(), 'guia-leer-'));
  assert.equal(hook('sitzungsstart.mjs', { cwd: leer, source: 'startup' }).stdout, '');
  const cwd = bauprojekt();
  guia(cwd, 'phase', 'fertig');
  assert.equal(hook('sitzungsstart.mjs', { cwd, source: 'startup' }).stdout, '');
  const kaputt = spawnSync('node', [join(SKRIPTE, 'sitzungsstart.mjs')], { input: '{', encoding: 'utf8' });
  assert.equal(kaputt.status, 0);
  assert.equal(kaputt.stdout, '');
});

test('alle Sperren sind eingehängt und zeigen auf vorhandene Skripte', () => {
  const hooks = JSON.parse(readFileSync(join(WURZEL, 'plugins/guia/hooks/hooks.json'), 'utf8')).hooks;
  const befehl = (eintrag) => eintrag.hooks[0].command;
  assert.match(befehl(hooks.PreToolUse.find((h) => /Agent/.test(h.matcher))), /helfer\.mjs/);
  assert.match(befehl(hooks.SubagentStop[0]), /helfer\.mjs/);
  assert.match(befehl(hooks.SessionStart[0]), /sitzungsstart\.mjs/);
  for (const ereignis of Object.values(hooks)) for (const eintrag of ereignis) {
    const skript = befehl(eintrag).match(/\$\{CLAUDE_PLUGIN_ROOT\}\/(scripts\/[\w.-]+)/)[1];
    assert.ok(existsSync(join(WURZEL, 'plugins/guia', skript)), `${skript} fehlt`);
  }
});

// Aus dem Lauf mit 0.5.0: Zwei Prüfer blieben hängen und wurden abgebrochen. Beide zählten als Runde,
// obwohl nichts geprüft war. Ein abgebrochener Prüfer meldet sich nie zurück – daran ist er zu erkennen.
test('ein Prüfer, der sich nie zurückmeldet, verbraucht keine Runde: der nächste ersetzt ihn', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer');
  helferFertig(cwd, 'guia:pruefer'); // Runde 1 hat stattgefunden
  beauftrage(cwd, 'guia:pruefer'); // Runde 2 wird abgebrochen: keine Rückmeldung
  assert.equal(status(cwd).meilensteine[0].iterationen, 2);
  assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0);
  assert.equal(status(cwd).meilensteine[0].iterationen, 2, 'der Ersatz zählt nicht noch einmal');
  assert.match(status(cwd).helferLaeuft, /Prüfer für Baustein 1/);
  assert.match(readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8'), /nicht zurückgemeldet/);
});

test('bricht auch der Ersatz ab, zählt der nächste Auftrag wieder: so bleibt die Obergrenze eine Grenze', () => {
  const cwd = bauprojekt();
  for (let i = 0; i < 6; i++) assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0, `Auftrag ${i + 1}`);
  assert.equal(status(cwd).meilensteine[0].iterationen, 3);
  assert.equal(beauftrage(cwd, 'guia:pruefer').status, 2, 'nach drei gezählten Runden und drei Ersatz-Aufträgen ist Schluss');
});

test('der Verlauf aus dem Lauf mit 0.5.0 endet ohne STOPP: geprüft, zweimal abgebrochen, geprüft', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer');
  helferFertig(cwd, 'guia:pruefer');
  beauftrage(cwd, 'guia:pruefer'); // abgebrochen
  beauftrage(cwd, 'guia:pruefer'); // abgebrochen
  assert.equal(beauftrage(cwd, 'guia:pruefer').status, 0);
  helferFertig(cwd, 'guia:pruefer');
  assert.equal(status(cwd).meilensteine[0].iterationen, 3);
  assert.equal(status(cwd).wartetAuf, null);
});

test('nach freigegebenen Runden zählt der nächste Prüfer wieder, auch wenn der letzte abgebrochen war', () => {
  const cwd = bauprojekt();
  beauftrage(cwd, 'guia:pruefer'); // abgebrochen
  guia(cwd, 'weitere-runden', '1');
  beauftrage(cwd, 'guia:pruefer');
  assert.equal(status(cwd).meilensteine[0].iterationen, 1);
});

// Aus dem Lauf mit 0.5.0: Nach der Wahl des Nutzers wurde die Empfehlung umgeschrieben.
// Deshalb wird sie festgehalten, sobald sie dem Nutzer als Frage gezeigt wird.
test('wird in der Phase „Lösungen prüfen“ gefragt, ist die Empfehlung aus wege.md festgehalten', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  writeFileSync(join(cwd, '.guia/wege.md'), 'Problem: x.\n## Weg 1: Selbst bauen\nBauen nötig: ja\n## Weg 2: Fertige App\nBauen nötig: nein\nEmpfehlung: Weg 2, weil es sie schon gibt.\n');
  const r = hook('eine-frage.mjs', { cwd, tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Was möchtest du?', options: [] }] } });
  assert.equal(r.status, 0);
  assert.equal(status(cwd).empfehlung, 'Empfehlung: Weg 2, weil es sie schon gibt.');
});

// Aus dem Lauf mit 0.5.1: Schon die erste Frage bot „Web-App mit Mitteilungen (empfohlen)“ an, bevor der Scout gesucht hatte,
// und empfohlen wurde ein Bau, obwohl ein Weg ohne Bau dasselbe Problem löste.
const frage = (cwd, ...labels) =>
  hook('eine-frage.mjs', { cwd, tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'x?', options: labels.map((label) => ({ label, description: 'y' })) }] } });

test('beim Verstehen wird eine Frage nach der Bauform einmal zurückgewiesen', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  assert.equal(frage(cwd, 'Nur ich', 'Meine Familie').status, 0, 'andere Fragen gehen durch');
  const r = frage(cwd, 'Web-App mit Mitteilungen', 'Weiß nicht – entscheide du');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Scout/);
  assert.equal(frage(cwd, 'Web-App mit Mitteilungen', 'Weiß nicht – entscheide du').status, 0, 'nur einmal, damit die Regel nie zur Sackgasse wird');
  const spaeter = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(spaeter, 'init', 'x');
  guia(spaeter, 'phase', 'loesungscheck');
  assert.equal(frage(spaeter, 'Web-App', 'Fertige App nutzen').status, 0, 'nach dem Scout ist die Bauform das Thema');
});

test('eine Bau-Empfehlung ohne Beleg wird dem Nutzer nicht gezeigt, wenn es einen Weg ohne Bau gibt', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  const datei = join(cwd, '.guia/wege.md');
  const wege = 'Problem: x.\n## Weg 1: Selbst bauen\nBauen nötig: ja\n## Weg 2: Fertige App\nBauen nötig: nein\nEmpfehlung: Weg 1, weil es schöner wird.\n';
  writeFileSync(datei, wege);
  const r = frage(cwd, 'Selbst bauen (empfohlen)', 'Fertige App');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Mehrwert des Baus/);
  assert.equal(status(cwd).empfehlung, undefined, 'festgehalten wird nur, was der Nutzer gesehen hat');
  assert.equal(frage(cwd, 'Selbst bauen (empfohlen)', 'Fertige App').status, 2, 'gilt, bis der Beleg da ist oder die Empfehlung sich ändert');
  writeFileSync(datei, `${wege}Mehrwert des Baus: Die App kann keine Serien – Quelle: https://example.org/hilfe\n`);
  assert.equal(frage(cwd, 'Selbst bauen (empfohlen)', 'Fertige App').status, 0);
  assert.equal(status(cwd).empfehlung, 'Empfehlung: Weg 1, weil es schöner wird.');
});

// Die erste Frage im Lauf mit 0.5.1 hieß wörtlich so: Die Bauform stand in der Beschreibung, die Empfehlung in der Beschriftung.
test('beim Verstehen gibt es keine Empfehlung: Gefragt wird nach Tatsachen, nicht nach der Lösung', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sperren-'));
  guia(cwd, 'init', 'x');
  const r = frage(cwd, 'Mitteilung am Handy/Mac (empfohlen)', 'Kalender-Datei', 'E-Mail', 'Weiß nicht – entscheide du');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /empfohlen/);
  assert.equal(frage(cwd, 'Mitteilung am Handy/Mac (empfohlen)', 'Kalender-Datei').status, 2, 'gilt jedes Mal: Die Markierung lässt sich immer weglassen');
  assert.equal(frage(cwd, 'Nur ich', 'Meine Familie', 'Weiß nicht – entscheide du').status, 0);
  guia(cwd, 'phase', 'loesungscheck');
  assert.equal(frage(cwd, 'Kalender nutzen (empfohlen)', 'Selbst bauen').status, 0, 'nach dem Scout wird empfohlen');
});

// Lauf „gross“ am 24.11.2026 mit Claude Pro: Das „stärkste verfügbare Modell“ war gesperrt („requires usage credits“), der Auftrag scheiterte.
test('ein Helfer bekommt nie ein Modell, das nicht jeder Tarif enthält', () => {
  const cwd = bauprojekt();
  const auftrag = (tool_input) => hook('helfer.mjs', { cwd, hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input });
  const r = auftrag({ subagent_type: 'guia:loesungs-scout', model: 'fable', prompt: 'suche', description: 'd' });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout).hookSpecificOutput, { hookEventName: 'PreToolUse', updatedInput: { subagent_type: 'guia:loesungs-scout', model: 'opus', prompt: 'suche', description: 'd' } });
  assert.equal(auftrag({ subagent_type: 'guia:loesungs-scout', prompt: 'suche' }).stdout, '');
  assert.equal(auftrag({ subagent_type: 'guia:loesungs-scout', model: 'opus', prompt: 'suche' }).stdout, '');
  assert.equal(auftrag({ subagent_type: 'general-purpose', model: 'fable', prompt: 'x' }).stdout, '', 'fremde Helfer bleiben unberührt');
  guia(cwd, 'phase', 'fertig');
});
