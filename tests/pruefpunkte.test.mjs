// Prüfen nach Kosten: Tests bei jedem Baustein, der unabhängige Prüfer an den Stellen, wo er am meisten bringt,
// und vor der Übergabe (oder dem Ende einer Etappe) immer für das Ganze.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findeBrowser } from '../plugins/guia/scripts/projekt.mjs';
import {
  neuerStatus, setzePhase, setzeMeilensteine, setzeEtappen, schliesseEtappe, zaehleIteration, erledige,
  fuegeFeinschliffHinzu, brauchtPruefer, vermerkeGesamtpruefung, naechsterSchritt,
} from '../plugins/guia/scripts/lib.mjs';

const SKRIPTE = resolve(import.meta.dirname, '../plugins/guia/scripts');
const guia = (cwd, ...args) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
const beauftragePruefer = (cwd) => spawnSync('node', [join(SKRIPTE, 'helfer.mjs')], {
  input: JSON.stringify({ cwd, hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { subagent_type: 'guia:pruefer' } }), encoding: 'utf8',
});
const status = (cwd) => JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8'));

const projekt = (...namen) => setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), namen);

test('der erste Baustein und heikle Bausteine brauchen den Prüfer, gewöhnliche nicht', () => {
  const s = projekt('Datenspeicher', 'Liste und Eintragen', 'Anmeldung mit Einladungslink', 'Balken-Auswertung', 'Sportler löschen', 'Veröffentlichen');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((nr) => brauchtPruefer(s, nr)), [true, false, true, false, true, true]);
});

test('der Feinschliff braucht keinen eigenen Prüfer: Er wird von der Gesamtprüfung abgedeckt', () => {
  let s = erledige(zaehleIteration(projekt('A'), 1).status, 1);
  s = fuegeFeinschliffHinzu(s, 'Rückgängig-Knopf').status;
  assert.equal(brauchtPruefer(s, 2), false);
});

test('ein gewöhnlicher Baustein lässt sich ohne Prüfrunde abnehmen, der erste nicht', () => {
  let s = projekt('A', 'B');
  assert.throws(() => erledige(s, 1), /noch keine Runde gezählt/);
  s = erledige(zaehleIteration(s, 1).status, 1);
  assert.equal(erledige(s, 2).meilensteine[1].erledigt, true);
});

test('ohne Gesamtprüfung keine Übergabe', () => {
  let s = projekt('A', 'B');
  s = erledige(erledige(zaehleIteration(s, 1).status, 1), 2);
  assert.match(naechsterSchritt(s), /Gesamtprüfung/);
  assert.throws(() => setzePhase(s, 'uebergabe'), /Gesamtprüfung/);
  s = vermerkeGesamtpruefung(s);
  assert.equal(setzePhase(s, 'uebergabe').phase, 'uebergabe');
});

test('nach einer Gesamtprüfung macht jede weitere Änderung am Umfang eine neue nötig', () => {
  let s = erledige(zaehleIteration(projekt('A'), 1).status, 1);
  s = vermerkeGesamtpruefung(s);
  s = fuegeFeinschliffHinzu(s, 'Feinschliff').status;
  s = erledige(s, 2);
  assert.throws(() => setzePhase(s, 'uebergabe'), /Gesamtprüfung/);
});

test('die Gesamtprüfung lässt sich erst vermerken, wenn alle Bausteine abgenommen sind', () => {
  assert.throws(() => vermerkeGesamtpruefung(projekt('A')), /noch offen/);
});

test('zurück in eine frühere Phase geht immer', () => {
  const s = erledige(zaehleIteration(projekt('A'), 1).status, 1);
  assert.equal(setzePhase(s, 'steckbrief').phase, 'steckbrief');
  assert.equal(setzePhase(s, 'fertig').phase, 'fertig', 'Abbrechen und für fertig erklären bleibt möglich');
});

test('in großen Vorhaben braucht jede Etappe ihre Prüfung, bevor sie abgeschlossen wird', () => {
  let s = setzePhase(setzeEtappen(neuerStatus('groß'), ['Kern', 'Mehr']), 'bauen');
  s = setzeMeilensteine(s, ['A', 'B']);
  s = erledige(erledige(zaehleIteration(s, 1).status, 1), 2);
  assert.throws(() => schliesseEtappe(s), /prüf/i);
  s = schliesseEtappe(vermerkeGesamtpruefung(s)).status;
  s = setzeMeilensteine(s, ['C']);
  assert.equal(brauchtPruefer(s, 1), true, 'auch in der nächsten Etappe wird der erste Baustein geprüft');
});

test('wird der Prüfer beauftragt, wenn alle Bausteine abgenommen sind, gilt das als Gesamtprüfung', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-pruefpunkte-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'A', 'B');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  beauftragePruefer(cwd);
  assert.equal(guia(cwd, 'erledigt', '1').status, 0);
  const ohne = guia(cwd, 'erledigt', '2');
  assert.equal(ohne.status, 0, 'gewöhnlicher Baustein: Tests genügen');
  const zuFrueh = guia(cwd, 'phase', 'uebergabe');
  assert.equal(zuFrueh.status, 1);
  assert.match(zuFrueh.stderr, /Gesamtprüfung/);
  beauftragePruefer(cwd);
  assert.equal(status(cwd).gesamtGeprueft, false, 'vermerkt wird erst, wenn der Prüfer sich zurückmeldet');
  const laeuft = guia(cwd, 'phase', 'uebergabe');
  assert.equal(laeuft.status, 1, 'erst übergeben, wenn der Prüfer sich zurückgemeldet hat');
  assert.match(laeuft.stderr, /Gesamtprüfung läuft noch/);
  assert.equal(guia(cwd, 'phase', 'bauen').status, 0);
  assert.equal(guia(cwd, 'phase', 'uebergabe').status, 1, 'phase bauen umgeht die Sperre nicht');
  beauftragePruefer(cwd);
  spawnSync('node', [join(SKRIPTE, 'helfer.mjs')], { input: JSON.stringify({ cwd, hook_event_name: 'SubagentStop', agent_type: 'guia:pruefer' }), encoding: 'utf8' });
  assert.equal(status(cwd).gesamtGeprueft, true);
  assert.equal(guia(cwd, 'phase', 'uebergabe').status, 0);
});

test('kam die Rückmeldung des Prüfers nicht an: gesamt-geprueft vermerkt sie und löst die Sperre', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-pruefpunkte-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'A');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  beauftragePruefer(cwd);
  assert.equal(guia(cwd, 'erledigt', '1').status, 0);
  beauftragePruefer(cwd);
  const laeuft = guia(cwd, 'phase', 'uebergabe');
  assert.match(laeuft.stderr, /gesamt-geprueft/);
  assert.match(laeuft.stderr, /erneut/);
  assert.equal(guia(cwd, 'gesamt-geprueft').status, 0);
  assert.equal(status(cwd).helferLaeuft, null);
  assert.equal(guia(cwd, 'phase', 'uebergabe').status, 0);
});

test('der Prüfauftrag für die Gesamtprüfung nennt, was noch niemand unabhängig gesehen hat', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-pruefpunkte-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Speicher', 'Liste', 'Auswertung');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  beauftragePruefer(cwd);
  for (const nr of ['1', '2', '3']) guia(cwd, 'erledigt', nr);
  const r = guia(cwd, 'pruefauftrag');
  assert.match(r.stdout, /Gesamtprüfung/);
  assert.match(r.stdout, /Noch nicht unabhängig geprüft: .*Liste.*Auswertung/);
  assert.doesNotMatch(r.stdout, /Noch nicht unabhängig geprüft: .*Speicher/);
});

test('der Prüfauftrag nennt einen vorhandenen Browser, damit der Prüfer nicht danach suchen muss', () => {
  assert.equal(findeBrowser(['/gibt/es/nicht', process.execPath]), process.execPath);
  assert.equal(findeBrowser(['/gibt/es/nicht']), null);
});

// Drittes Gegenlesen (08.12.2026): Nur die Rückmeldung des Prüfers selbst zählt, und der Auftrag übersteht Befehle dazwischen.
const helferHook = (cwd, ereignis, art) => spawnSync('node', [join(SKRIPTE, 'helfer.mjs')], {
  input: JSON.stringify(ereignis === 'PreToolUse'
    ? { cwd, hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { subagent_type: art } }
    : { cwd, hook_event_name: 'SubagentStop', agent_type: art }), encoding: 'utf8',
});
function abgenommen() {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-pruefpunkte-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'A');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  beauftragePruefer(cwd);
  helferHook(cwd, 'SubagentStop', 'guia:pruefer');
  assert.equal(guia(cwd, 'erledigt', '1').status, 0);
  return cwd;
}

test('meldet sich ein anderer Helfer zurück, zählt das nicht als Gesamtprüfung', () => {
  const cwd = abgenommen();
  helferHook(cwd, 'PreToolUse', 'guia:ideengeber');
  helferHook(cwd, 'PreToolUse', 'guia:pruefer');
  helferHook(cwd, 'SubagentStop', 'guia:ideengeber');
  assert.equal(status(cwd).gesamtGeprueft, false);
  const r = guia(cwd, 'phase', 'uebergabe');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /läuft noch/);
  helferHook(cwd, 'SubagentStop', 'guia:pruefer');
  assert.equal(status(cwd).gesamtGeprueft, true);
  assert.equal(guia(cwd, 'phase', 'uebergabe').status, 0);
});

test('ein Befehl, der den wartenden Helfer wegräumt, nimmt der Gesamtprüfung ihren Vermerk nicht', () => {
  const cwd = abgenommen();
  beauftragePruefer(cwd);
  guia(cwd, 'helfer', 'irgendwer');
  guia(cwd, 'warte', 'kurz');
  helferHook(cwd, 'SubagentStop', 'guia:pruefer');
  assert.equal(status(cwd).gesamtGeprueft, true);
});

// Viertes Gegenlesen (08.12.2026).
test('ein zweiter Lauf der Gesamtprüfung sperrt die Übergabe, bis er sich zurückmeldet', () => {
  const cwd = abgenommen();
  beauftragePruefer(cwd);
  helferHook(cwd, 'SubagentStop', 'guia:pruefer');
  beauftragePruefer(cwd);
  const r = guia(cwd, 'phase', 'uebergabe');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /läuft noch/);
});

test('in einer neuen Sitzung gilt ein abgebrochener Gesamt-Auftrag als erledigt: der Hinweis führt zu einem neuen Auftrag', () => {
  const cwd = abgenommen();
  beauftragePruefer(cwd);
  spawnSync('node', [join(SKRIPTE, 'sitzungsstart.mjs')], { input: JSON.stringify({ cwd, hook_event_name: 'SessionStart', source: 'startup' }), encoding: 'utf8' });
  assert.equal(status(cwd).gesamtAuftrag, false);
  assert.match(naechsterSchritt(status(cwd)), /Gesamtprüfung durch den Prüfer/);
});

test('der Hinweis bei laufender Gesamtprüfung nennt auch den Ausweg nach einem Abbruch', () => {
  assert.match(naechsterSchritt({ ...projekt('A'), meilensteine: [{ name: 'A', erledigt: true, iterationen: 1 }], gesamtAuftrag: true }), /erneut/);
});
