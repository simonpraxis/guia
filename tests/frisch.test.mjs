// Ist das Gespräch groß geworden, erinnert eine Sperre Guia daran, eine neue Sitzung vorzuschlagen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gespraechsGroesse, SCHWELLE } from '../plugins/guia/scripts/frisch.mjs';

const WURZEL = resolve(import.meta.dirname, '..');
const SKRIPTE = join(WURZEL, 'plugins/guia/scripts');
const guia = (cwd, ...a) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...a], { cwd, encoding: 'utf8' });

function mitschrift(ordner, groesse) {
  const datei = join(ordner, 'mitschrift.jsonl');
  const zeilen = [
    { type: 'user', message: { content: 'hallo' } },
    { type: 'assistant', message: { usage: { input_tokens: 10, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 } } },
    { type: 'assistant', message: { usage: { input_tokens: 5, cache_read_input_tokens: groesse - 505, cache_creation_input_tokens: 500 } } },
    { type: 'user', message: { content: 'weiter' } },
  ];
  writeFileSync(datei, zeilen.map((z) => JSON.stringify(z)).join('\n') + '\nkaputte zeile\n');
  return datei;
}

function projekt() {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-frisch-'));
  guia(cwd, 'init', 'x');
  return cwd;
}

const hook = (eingabe) => spawnSync('node', [join(SKRIPTE, 'frisch.mjs')], { input: typeof eingabe === 'string' ? eingabe : JSON.stringify(eingabe), encoding: 'utf8' });

test('die Größe des Gesprächs ist der Umfang der letzten Antwort', () => {
  const cwd = projekt();
  assert.equal(gespraechsGroesse(mitschrift(cwd, 150000)), 150000);
  assert.equal(gespraechsGroesse(join(cwd, 'gibt-es-nicht.jsonl')), 0);
});

test('über der Schwelle kommt der Hinweis auf eine neue Sitzung, mit dem Satz zum Weitermachen', () => {
  const cwd = projekt();
  const r = hook({ cwd, hook_event_name: 'UserPromptSubmit', transcript_path: mitschrift(cwd, SCHWELLE + 1000), prompt: 'weiter' });
  assert.equal(r.status, 0);
  assert.match(r.stdout, /neue Sitzung/);
  assert.match(r.stdout, /\/clear/);
  assert.match(r.stdout, /\/guia:weiter/);
});

test('unter der Schwelle, ohne Projekt, bei fertigem Projekt und bei kaputter Eingabe: kein Hinweis', () => {
  const cwd = projekt();
  assert.equal(hook({ cwd, transcript_path: mitschrift(cwd, SCHWELLE - 1000) }).stdout, '');
  const leer = mkdtempSync(join(tmpdir(), 'guia-leer-'));
  assert.equal(hook({ cwd: leer, transcript_path: mitschrift(leer, SCHWELLE * 2) }).stdout, '');
  guia(cwd, 'phase', 'uebergabe');
  guia(cwd, 'phase', 'fertig');
  assert.equal(hook({ cwd, transcript_path: mitschrift(cwd, SCHWELLE * 2) }).stdout, '', 'fertig: dann gilt die allgemeine Regel, nicht Guia');
  const kaputt = hook('{');
  assert.equal(kaputt.status, 0);
  assert.equal(kaputt.stdout, '');
});

test('die Sperre ist eingehängt', () => {
  const hooks = JSON.parse(readFileSync(join(WURZEL, 'plugins/guia/hooks/hooks.json'), 'utf8')).hooks;
  const befehl = hooks.UserPromptSubmit?.[0]?.hooks?.[0]?.command ?? '';
  assert.match(befehl, /frisch\.mjs/);
  assert.ok(existsSync(join(SKRIPTE, 'frisch.mjs')));
});
