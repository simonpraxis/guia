// Seit 0.6 heißt das Plugin „Guia“ und der Projektordner .guia/. Projekte, die noch mit „Lotse“ begonnen
// wurden, haben .lotse/ – sie sollen ohne Umzug weiterlaufen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SKRIPTE = resolve(import.meta.dirname, '../plugins/guia/scripts');
const guia = (cwd, ...args) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
const hook = (skript, eingabe) => spawnSync('node', [join(SKRIPTE, skript)], { input: JSON.stringify(eingabe), encoding: 'utf8' });

function altesProjekt() {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-alt-'));
  guia(cwd, 'init', 'Trainings-App');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Startseite');
  renameSync(join(cwd, '.guia'), join(cwd, '.lotse'));
  return cwd;
}

test('ein neues Projekt bekommt den Ordner .guia/', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-neu-'));
  assert.equal(guia(cwd, 'init', 'x').status, 0);
  assert.ok(existsSync(join(cwd, '.guia/status.json')));
  assert.equal(existsSync(join(cwd, '.lotse')), false);
});

test('ein altes Projekt mit .lotse/ wird weiter erkannt und bleibt dort', () => {
  const cwd = altesProjekt();
  const anzeige = guia(cwd, 'anzeige');
  assert.equal(anzeige.status, 0, anzeige.stderr);
  assert.match(anzeige.stdout, /Bauen · .* Baustein 1 von 1/);
  assert.equal(guia(cwd, 'log', 'weiter geht es').status, 0);
  assert.equal(existsSync(join(cwd, '.guia')), false, 'kein zweiter Ordner neben dem alten');
});

test('die Sperren greifen auch in einem alten Projekt', () => {
  const cwd = altesProjekt();
  const stopp = hook('weiterbauen.mjs', { cwd, hook_event_name: 'Stop' });
  assert.notEqual(stopp.status, 0, 'mit offenem Baustein darf nicht aufgehört werden');
  const start = hook('sitzungsstart.mjs', { cwd, hook_event_name: 'SessionStart', source: 'startup' });
  assert.match(start.stdout, /Trainings-App/);
});
