import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { anzeige, neuerStatus, restZeit, starteUhr, stoppeUhr, zeitText } from '../plugins/guia/scripts/lib.mjs';

const MIN = 60000;
const mitBausteinen = (dauern, offen) => ({
  ...neuerStatus('x'),
  phase: 'bauen',
  meilensteine: [
    ...dauern.map((d, i) => ({ name: `B${i + 1}`, erledigt: true, iterationen: 1, dauerMs: d * MIN })),
    ...Array.from({ length: offen }, (_, i) => ({ name: `O${i + 1}`, erledigt: false, iterationen: 0 })),
  ],
});

test('starteUhr und stoppeUhr halten die Dauer eines Bausteins fest, die Uhr läuft für den nächsten weiter', () => {
  let s = { ...neuerStatus('x'), phase: 'bauen', meilensteine: [{ name: 'A', erledigt: true, iterationen: 1 }, { name: 'B', erledigt: false, iterationen: 0 }] };
  s = starteUhr(s, 1000);
  s = stoppeUhr(s, 1, 1000 + 7 * MIN);
  assert.equal(s.meilensteine[0].dauerMs, 7 * MIN);
  assert.equal(s.bauUhr, 1000 + 7 * MIN);
});

test('stoppeUhr ohne laufende Uhr misst nichts (ältere Projekte)', () => {
  const s = stoppeUhr({ ...neuerStatus('x'), meilensteine: [{ name: 'A', erledigt: true }] }, 1, 5000);
  assert.equal(s.meilensteine[0].dauerMs, undefined);
});

test('restZeit: offene Bausteine mal Median der bisherigen Dauern, als Spanne', () => {
  assert.equal(restZeit(mitBausteinen([], 3)), null, 'vor dem ersten fertigen Baustein keine Schätzung');
  assert.equal(restZeit(mitBausteinen([10], 0)), null, 'nichts mehr offen');
  assert.deepEqual(restZeit(mitBausteinen([10], 3)), { von: 21, bis: 45 });
  assert.deepEqual(restZeit(mitBausteinen([8, 10, 60], 2)), { von: 14, bis: 30 }, 'ein Ausreißer (Warten) zählt kaum');
});

test('restZeit zählt Feinschliff und gestrichene Bausteine nicht als offen', () => {
  const s = mitBausteinen([10], 1);
  s.meilensteine.push({ name: 'F', erledigt: false, iterationen: 0, feinschliff: true });
  s.meilensteine.push({ name: 'G', erledigt: false, iterationen: 0, gestrichen: true });
  assert.deepEqual(restZeit(s), { von: 7, bis: 15 });
});

test('zeitText rundet verständlich', () => {
  assert.equal(zeitText({ von: 1, bis: 3 }), 'noch wenige Minuten');
  assert.equal(zeitText({ von: 7, bis: 15 }), 'noch etwa 5 bis 15 Minuten');
  assert.equal(zeitText({ von: 21, bis: 45 }), 'noch etwa 20 bis 45 Minuten');
  assert.equal(zeitText({ von: 84, bis: 180 }), 'noch etwa 1,5 bis 3 Stunden');
});

test('die Statuszeile zeigt die Schätzung beim Bauen', () => {
  assert.match(anzeige(mitBausteinen([10], 3)), /Baustein 2 von 4 · noch etwa 20 bis 45 Minuten/);
  assert.doesNotMatch(anzeige(mitBausteinen([], 3)), /noch etwa/);
});

test('guia.mjs: phase bauen startet die Uhr, erledigt hält die Dauer fest', () => {
  const SKRIPTE = join(import.meta.dirname, '../plugins/guia/scripts');
  const guia = (cwd, ...a) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...a], { cwd, encoding: 'utf8' });
  const cwd = mkdtempSync(join(tmpdir(), 'guia-zeit-'));
  spawnSync('git', ['init', '-q'], { cwd });
  guia(cwd, 'init', 'x');
  guia(cwd, 'bausteine', 'A', 'B');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  const status = () => JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8'));
  assert.equal(typeof status().bauUhr, 'number');
  guia(cwd, 'iteration', '1');
  const r = guia(cwd, 'erledigt', '1');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(typeof status().meilensteine[0].dauerMs, 'number');
  assert.match(r.stdout, /noch wenige Minuten/);
});
