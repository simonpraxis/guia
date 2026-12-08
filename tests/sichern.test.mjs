// Abnehmen heißt: Prüf-Befehl grün, keine Zugangsdaten im Stand, Stand gesichert. Alles in einem Schritt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findeGeheimnisse, sichere } from '../plugins/guia/scripts/sichern-lib.mjs';

const SKRIPTE = resolve(import.meta.dirname, '../plugins/guia/scripts');
const guia = (cwd, ...args) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' }).stdout.trim();

// Schlüssel werden erst zur Laufzeit zusammengesetzt, damit in dieser Datei selbst nichts steht, was wie einer aussieht.
const FALSCHER_SCHLUESSEL = ['sk', 'ant', 'api03', 'A'.repeat(40)].join('-');

function projekt({ pruefbefehl = 'node -e 0' } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-sichern-'));
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Startseite', 'Warenkorb');
  if (pruefbefehl) guia(cwd, 'pruefbefehl', pruefbefehl);
  return cwd;
}

test('Schlüssel bekannter Dienste und fest eingetragene Passwörter werden erkannt', () => {
  const text = [
    'const a = 1;',
    `const schluessel = "${FALSCHER_SCHLUESSEL}";`,
    `aws = "${'AKIA' + 'ABCDEFGHIJKLMNOP'}"`,
    `password = "${'geheim'.repeat(4)}"`,
    `-----BEGIN ${'RSA'} PRIVATE KEY-----`,
  ].join('\n');
  const funde = findeGeheimnisse(text);
  assert.deepEqual(funde.map((f) => f.zeile), [2, 3, 4, 5]);
  assert.ok(funde.every((f) => f.art && !JSON.stringify(f).includes('AAAA')), 'der Fund nennt die Art, nie den Schlüssel selbst');
});

test('Platzhalter, Umgebungsvariablen und ausdrücklich freigegebene Zeilen sind keine Funde', () => {
  const text = [
    'const key = process.env.API_KEY;',
    'API_KEY="dein-schluessel-hier-eintragen"',
    'token: "<TOKEN_HIER_EINTRAGEN_BITTE>"',
    `beispiel = "${FALSCHER_SCHLUESSEL}" // guia:kein-geheimnis`,
    'const passwortFeld = document.querySelector("#passwort-eingabe-feld");',
  ].join('\n');
  assert.deepEqual(findeGeheimnisse(text), []);
});

test('pruefe meldet knapp, ob der Prüf-Befehl besteht, und zeigt bei Fehlern nur das Ende der Ausgabe', () => {
  const cwd = projekt({ pruefbefehl: 'node -e 0' });
  const gut = guia(cwd, 'pruefe');
  assert.equal(gut.status, 0);
  assert.match(gut.stdout, /Prüfung bestanden/);

  const laut = `node -e "for (let i = 0; i < 500; i++) console.log('Zeile ' + i); console.error('FEHLER am Ende'); process.exit(1)"`;
  guia(cwd, 'pruefbefehl', laut);
  const schlecht = guia(cwd, 'pruefe');
  assert.equal(schlecht.status, 4);
  assert.match(schlecht.stdout, /NICHT bestanden/);
  assert.match(schlecht.stdout, /FEHLER am Ende/);
  assert.doesNotMatch(schlecht.stdout, /Zeile 10\n/, 'der Anfang einer langen Ausgabe wird weggelassen');
  assert.ok(schlecht.stdout.length < 6000);
});

test('pruefe ohne festgelegten Prüf-Befehl erklärt, was fehlt', () => {
  const r = guia(projekt({ pruefbefehl: null }), 'pruefe');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /pruefbefehl/);
});

test('erledigt nimmt nur ab, wenn der Prüf-Befehl besteht – und sichert dann den Stand', () => {
  const cwd = projekt();
  writeFileSync(join(cwd, 'index.html'), '<h1>Hallo</h1>\n');
  guia(cwd, 'iteration', '1');
  guia(cwd, 'pruefbefehl', 'node -e "process.exit(1)"');
  const rot = guia(cwd, 'erledigt', '1');
  assert.equal(rot.status, 4);
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).meilensteine[0].erledigt, false);

  guia(cwd, 'pruefbefehl', 'node -e 0');
  const gruen = guia(cwd, 'erledigt', '1');
  assert.equal(gruen.status, 0, gruen.stderr);
  assert.match(gruen.stdout, /gesichert/i);
  assert.match(git(cwd, 'log', '--oneline'), /Baustein 1: Startseite/);
  assert.equal(git(cwd, 'status', '--porcelain'), '', 'nach dem Abnehmen ist alles gesichert, auch der Projektstand');
  assert.match(git(cwd, 'show', '--stat', '--format=', 'HEAD'), /index\.html/);
});

test('erledigt ohne Prüf-Befehl wird abgelehnt', () => {
  const cwd = projekt({ pruefbefehl: null });
  guia(cwd, 'iteration', '1');
  const r = guia(cwd, 'erledigt', '1');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /pruefbefehl/);
});

test('ein Schlüssel im Code verhindert das Sichern und das Abnehmen, bis er entfernt ist', () => {
  const cwd = projekt();
  writeFileSync(join(cwd, 'server.js'), `const key = "${FALSCHER_SCHLUESSEL}";\n`);
  guia(cwd, 'iteration', '1');
  const r = guia(cwd, 'erledigt', '1');
  assert.equal(r.status, 4);
  assert.match(r.stdout, /server\.js:1/);
  assert.doesNotMatch(r.stdout + r.stderr, /AAAAAAAA/, 'der Schlüssel selbst erscheint nicht in der Ausgabe');
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).meilensteine[0].erledigt, false);

  writeFileSync(join(cwd, 'server.js'), 'const key = process.env.API_KEY;\n');
  assert.equal(guia(cwd, 'erledigt', '1').status, 0);
});

test('sichern legt bei Bedarf die Versionsverwaltung an und hält .env-Dateien heraus', () => {
  const cwd = projekt();
  writeFileSync(join(cwd, '.env'), `API_KEY=${FALSCHER_SCHLUESSEL}\n`);
  writeFileSync(join(cwd, 'app.js'), 'console.log(1);\n');
  const r = guia(cwd, 'sichern', 'Plan', 'bestätigt');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(existsSync(join(cwd, '.git')));
  assert.match(readFileSync(join(cwd, '.gitignore'), 'utf8'), /^\.env$/m);
  const dateien = git(cwd, 'ls-files');
  assert.match(dateien, /app\.js/);
  assert.doesNotMatch(dateien, /^\.env$/m);
  assert.match(git(cwd, 'log', '--format=%s'), /Plan bestätigt/);
  assert.equal(guia(cwd, 'sichern', 'nichts Neues').status, 0, 'ohne Änderungen ist Sichern kein Fehler');
});

test('eine vorhandene .gitignore bleibt erhalten und wird nur ergänzt', () => {
  const cwd = projekt();
  writeFileSync(join(cwd, '.gitignore'), 'node_modules/\n');
  guia(cwd, 'sichern', 'Start');
  const inhalt = readFileSync(join(cwd, '.gitignore'), 'utf8');
  assert.match(inhalt, /^node_modules\/$/m);
  assert.match(inhalt, /^\.env$/m);
  guia(cwd, 'sichern', 'noch einmal');
  assert.equal(readFileSync(join(cwd, '.gitignore'), 'utf8').match(/^\.env$/gm).length, 1);
});

test('etappe-fertig schließt die Etappe ab und setzt eine Marke zum Zurückkehren', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'guia-etappe-'));
  guia(cwd, 'init', 'Groß');
  assert.equal(guia(cwd, 'etappen', 'Kern', 'Auswertung').status, 0);
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  guia(cwd, 'bausteine', 'A');
  assert.equal(guia(cwd, 'etappe-fertig').status, 1, 'mit offenem Baustein geht es nicht');
  guia(cwd, 'iteration', '1');
  guia(cwd, 'erledigt', '1');
  assert.equal(guia(cwd, 'etappe-fertig').status, 1, 'ohne Prüfung der ganzen Etappe geht es nicht');
  guia(cwd, 'gesamt-geprueft');
  const r = guia(cwd, 'etappe-fertig');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Etappe 2 von 2/);
  assert.match(r.stdout, /wartet auf dich/);
  assert.match(git(cwd, 'tag'), /guia-etappe-1/);
});

test('stand fasst für den Wiedereinstieg zusammen: Stand, nächster Schritt, Prüf-Befehl, Regeln', () => {
  const cwd = projekt();
  guia(cwd, 'log', 'Entscheidung: Daten bleiben auf dem Rechner');
  const r = guia(cwd, 'stand');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Schritt 5 von 6: Bauen/);
  assert.match(r.stdout, /Nächster offener Baustein: "Startseite"/);
  assert.match(r.stdout, /node -e 0/);
  assert.match(r.stdout, /Daten bleiben auf dem Rechner/);
  assert.match(r.stdout, /phasen[\\/]4-bauen\.md/);
  assert.ok(r.stdout.length < 2500, 'der Stand bleibt kurz');
});

test('pruefauftrag gibt dem Prüfer die Fakten: Baustein, Runde, Prüf-Befehl, geänderte Dateien', () => {
  const cwd = projekt();
  guia(cwd, 'sichern', 'Start');
  writeFileSync(join(cwd, 'neu.js'), 'console.log(1);\n');
  guia(cwd, 'iteration', '1');
  const r = guia(cwd, 'pruefauftrag');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Baustein 1: Startseite/);
  assert.match(r.stdout, /Runde 1/);
  assert.match(r.stdout, /node -e 0/);
  assert.match(r.stdout, /neu\.js/);
  assert.match(r.stdout, /steckbrief\.md/);
});

// Befund der Prüfung vor der Veröffentlichung (08.12.2026): Projekt in einem Unterordner eines anderen Repositorys.
test('liegt das Projekt in einem Unterordner eines anderen Repositorys, prüft und sichert Guia nur den Projektordner', () => {
  const oben = mkdtempSync(join(tmpdir(), 'guia-oben-'));
  git(oben, 'init', '-q');
  writeFileSync(join(oben, 'fremd.txt'), 'nicht von Guia\n');
  const cwd = join(oben, 'projekt');
  mkdirSync(cwd);
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'A');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  writeFileSync(join(cwd, 'config.js'), `const key = "${FALSCHER_SCHLUESSEL}";\n`);
  const gesperrt = guia(cwd, 'sichern', 'Probe');
  assert.notEqual(gesperrt.status, 0);
  assert.match(gesperrt.stdout, /config\.js:1/);
  writeFileSync(join(cwd, 'config.js'), 'const key = process.env.KEY;\n');
  const r = guia(cwd, 'sichern', 'Probe');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(git(oben, 'status', '--porcelain'), /\?\? fremd\.txt/);
  const gesichert = git(oben, 'show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean);
  assert.ok(gesichert.length > 0 && gesichert.every((p) => p.startsWith('projekt/')), gesichert.join(', '));
});

test('pruefe nennt den Prüf-Befehl, bevor er läuft', () => {
  const cwd = projekt({ pruefbefehl: 'node -e 0' });
  assert.match(guia(cwd, 'pruefe').stdout, /^Prüf-Befehl: node -e 0$/m);
});

// Befunde beim Gegenlesen der Korrekturen (08.12.2026).
const GIT_NAME = ['-c', 'user.name=t', '-c', 'user.email=t@t'];

test('sichern klappt auch mitten in einem Merge, wenn das Projekt die Wurzel des Repositorys ist', () => {
  const cwd = projekt();
  writeFileSync(join(cwd, 'f.txt'), 'start\n');
  assert.equal(guia(cwd, 'sichern', 'start').status, 0);
  const haupt = git(cwd, 'rev-parse', '--abbrev-ref', 'HEAD');
  git(cwd, 'checkout', '-q', '-b', 'team');
  writeFileSync(join(cwd, 'f.txt'), 'team\n');
  git(cwd, ...GIT_NAME, 'commit', '-q', '-am', 'team');
  git(cwd, 'checkout', '-q', haupt);
  writeFileSync(join(cwd, 'f.txt'), 'ich\n');
  git(cwd, ...GIT_NAME, 'commit', '-q', '-am', 'ich');
  git(cwd, ...GIT_NAME, 'merge', 'team');
  assert.ok(existsSync(join(cwd, '.git/MERGE_HEAD')), 'Konflikt erwartet');
  writeFileSync(join(cwd, 'f.txt'), 'gelöst\n');
  git(cwd, 'add', 'f.txt');
  const r = guia(cwd, 'sichern', 'nach Konflikt');
  assert.match(r.stdout, /gesichert/, r.stdout + r.stderr);
  assert.ok(!existsSync(join(cwd, '.git/MERGE_HEAD')));
});

test('ein Unterordner, dessen Name mit einem Leerzeichen beginnt, wird trotzdem nach Zugangsdaten durchsucht', () => {
  const oben = mkdtempSync(join(tmpdir(), 'guia-oben-'));
  git(oben, 'init', '-q');
  const cwd = join(oben, ' Projekt');
  mkdirSync(cwd);
  guia(cwd, 'init', 'x');
  writeFileSync(join(cwd, 'c.js'), `const key = "${FALSCHER_SCHLUESSEL}";\n`);
  const r = guia(cwd, 'sichern', 'x');
  assert.notEqual(r.status, 0, r.stdout);
  assert.match(r.stdout, /c\.js:1/);
});

test('in einem übergeordneten Repository bleibt ein vorhandener Tag gleichen Namens, wo er ist', () => {
  const oben = mkdtempSync(join(tmpdir(), 'guia-oben-'));
  git(oben, 'init', '-q');
  writeFileSync(join(oben, 'a.txt'), 'a\n');
  git(oben, 'add', 'a.txt');
  git(oben, ...GIT_NAME, 'commit', '-q', '-m', 'a');
  git(oben, 'tag', 'guia-etappe-1');
  const vorher = git(oben, 'rev-parse', 'guia-etappe-1');
  const cwd = join(oben, 'projekt');
  mkdirSync(cwd);
  writeFileSync(join(cwd, 'b.txt'), 'b\n');
  assert.ok(sichere(cwd, 'b', 'guia-etappe-1').kennung);
  assert.equal(git(oben, 'rev-parse', 'guia-etappe-1'), vorher);
});
