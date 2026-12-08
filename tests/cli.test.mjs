import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SKRIPTE = resolve(import.meta.dirname, '../plugins/guia/scripts');

function ordner() {
  return mkdtempSync(join(tmpdir(), 'guia-test-'));
}

function guia(cwd, ...args) {
  return spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
}

function frageHook(cwd, fragenAnzahl) {
  const eingabe = JSON.stringify({
    cwd,
    tool_name: 'AskUserQuestion',
    tool_input: { questions: Array.from({ length: fragenAnzahl }, (_, i) => ({ question: `Frage ${i}?` })) },
  });
  return spawnSync('node', [join(SKRIPTE, 'eine-frage.mjs')], { input: eingabe, encoding: 'utf8' });
}

function stoppHook(cwd) {
  return spawnSync('node', [join(SKRIPTE, 'weiterbauen.mjs')], {
    input: JSON.stringify({ cwd, hook_event_name: 'Stop' }),
    encoding: 'utf8',
  });
}

// Zählt eine Runde und nimmt den Baustein ab – so wie es im echten Ablauf geschieht.
function nimmAb(cwd, nr) {
  guia(cwd, 'iteration', String(nr));
  return guia(cwd, 'erledigt', String(nr));
}

function planfrage(cwd, vorschau) {
  const moeglichkeit = { label: 'Ja, leg los', description: 'x', ...(vorschau ? { preview: vorschau } : {}) };
  return spawnSync('node', [join(SKRIPTE, 'eine-frage.mjs')], {
    input: JSON.stringify({ cwd, tool_name: 'AskUserQuestion', tool_input: { questions: [{ question: 'Passt der Plan so?', options: [moeglichkeit, { label: 'Etwas ändern', description: 'y' }] }] } }),
    encoding: 'utf8',
  });
}

const WEGE = '# Lösungswege\n\nProblem: Rechnungen bleiben liegen, weil niemand an die Mahnung denkt.\n\n## Weg 1: Liste offener Rechnungen\nÜbersicht zum Abhaken.\nBauen nötig: ja\n\n## Weg 2: Mahnung von selbst\nDie Erinnerung geht automatisch raus.\nBauen nötig: ja\n\nEmpfehlung: Weg 2, weil das Problem das Vergessen ist und eine Liste es nur sichtbar macht.\n\nGewählt: Weg 2 (Mahnung von selbst)\n';

// Seit 0.5 gehört vor den Plan ein Entwurf der Lösungswege.
function mitWegen(cwd) {
  writeFileSync(join(cwd, '.guia/wege.md'), WEGE);
}

function bauprojekt() {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Startseite', 'Warenkorb');
  guia(cwd, 'pruefbefehl', 'node -e 0'); // seit 0.4 Voraussetzung fürs Abnehmen
  return cwd;
}

test('Weiterbau-Sperre: Aufhören mitten im Bauen wird blockiert und nennt den nächsten Baustein', () => {
  const cwd = bauprojekt();
  nimmAb(cwd, 1);
  const r = stoppHook(cwd);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Warenkorb/);
  assert.match(r.stderr, /warte/);
});

test('Weiterbau-Sperre: wer auf den Nutzer wartet, darf aufhören', () => {
  const cwd = bauprojekt();
  const r = guia(cwd, 'warte', 'Du musst ein Konto beim Kartendienst anlegen');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /wartet auf dich: Du musst ein Konto/);
  assert.equal(stoppHook(cwd).status, 0);
});

test('Weiterbau-Sperre: wer auf den Bericht eines Helfers wartet, darf aufhören', () => {
  const cwd = bauprojekt();
  assert.match(stoppHook(cwd).stderr, /helfer "/, 'die Sperre nennt den Befehl für wartende Helfer');
  const r = guia(cwd, 'helfer', 'Prüfer für Baustein 1');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Helfer arbeitet: Prüfer für Baustein 1/);
  assert.equal(stoppHook(cwd).status, 0);
  nimmAb(cwd, 1);
  assert.equal(stoppHook(cwd).status, 2);
});

test('Weiterbau-Sperre: sobald weitergebaut wird, gilt sie wieder', () => {
  const cwd = bauprojekt();
  guia(cwd, 'warte', 'Pause');
  guia(cwd, 'iteration', '1');
  assert.equal(stoppHook(cwd).status, 2);
});

test('Weiterbau-Sperre: nach einem STOPP darf berichtet und aufgehört werden', () => {
  const cwd = bauprojekt();
  for (let i = 0; i < 4; i++) guia(cwd, 'iteration', '1');
  assert.equal(stoppHook(cwd).status, 0);
});

test('Weiterbau-Sperre: gilt nach dem letzten Baustein weiter bis zur Übergabe', () => {
  const cwd = bauprojekt();
  nimmAb(cwd, 1);
  nimmAb(cwd, 2);
  const nachBausteinen = stoppHook(cwd);
  assert.equal(nachBausteinen.status, 2);
  assert.match(nachBausteinen.stderr, /Feinschliff/);
  guia(cwd, 'phase', 'uebergabe');
  assert.equal(stoppHook(cwd).status, 2);
  guia(cwd, 'phase', 'fertig');
  assert.equal(stoppHook(cwd).status, 0);
});

test('Weiterbau-Sperre: gilt schon, solange die Vorschau aussteht', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'prototyp');
  const r = stoppHook(cwd);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Vorschau/);
});

test('feinschliff legt einen letzten Baustein an und nennt seine Nummer, ein zweiter wird abgelehnt', () => {
  const cwd = bauprojekt();
  nimmAb(cwd, 1);
  nimmAb(cwd, 2);
  const r = guia(cwd, 'feinschliff', 'Rückgängig-Knopf und Beispieldaten');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Baustein Nr\. 3/);
  assert.equal(guia(cwd, 'iteration', '3').status, 0);
  assert.equal(guia(cwd, 'erledigt', '3').status, 0);
  const zweiter = guia(cwd, 'feinschliff', 'Noch mehr');
  assert.equal(zweiter.status, 1);
  assert.match(zweiter.stderr, /später/);
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).meilensteine.length, 3);
});

test('Weiterbau-Sperre: greift nicht außerhalb der Bauphase und nicht ohne Guia-Projekt', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  assert.equal(stoppHook(cwd).status, 0);
  assert.equal(stoppHook(ordner()).status, 0);
  const r = spawnSync('node', [join(SKRIPTE, 'weiterbauen.mjs')], { input: 'kein json', encoding: 'utf8' });
  assert.equal(r.status, 0);
});

test('Plan-Sperre: bevor der Plan bestätigt wird, muss er neben der Frage zu sehen sein', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  mitWegen(cwd);
  guia(cwd, 'phase', 'steckbrief');
  assert.equal(planfrage(cwd).status, 0, 'solange es noch keinen Steckbrief gibt, wird nichts verlangt');
  writeFileSync(join(cwd, '.guia/steckbrief.md'), '# Steckbrief\n');
  const ohne = planfrage(cwd);
  assert.equal(ohne.status, 2);
  assert.match(ohne.stderr, /preview/);
  assert.equal(planfrage(cwd).status, 0, 'die Erinnerung kommt nur einmal, damit sie nie zur Sackgasse wird');
});

test('Plan-Sperre: mit dem Plan als Vorschau geht die Frage sofort durch, und ein neuer Plan wird neu geprüft', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  mitWegen(cwd);
  guia(cwd, 'phase', 'steckbrief');
  writeFileSync(join(cwd, '.guia/steckbrief.md'), '# Steckbrief\n');
  assert.equal(planfrage(cwd, '# Steckbrief\n'.padEnd(400, 'Inhalt ')).status, 0);
  assert.equal(planfrage(cwd).status, 2);
  guia(cwd, 'phase', 'prototyp');
  assert.equal(planfrage(cwd).status, 0, 'außerhalb der Plan-Phase gilt die Regel nicht');
  guia(cwd, 'phase', 'steckbrief');
  assert.equal(planfrage(cwd).status, 2, 'bei einem neuen Plan gilt sie wieder');
});

test('Bausteine der Reihe nach: der Befehl lehnt Vorgreifen und Abnehmen ohne Runde ab', () => {
  const cwd = bauprojekt();
  const vor = guia(cwd, 'iteration', '2');
  assert.equal(vor.status, 1);
  assert.match(vor.stderr, /noch nicht an der Reihe/);
  assert.equal(guia(cwd, 'erledigt', '1').status, 1);
  assert.equal(nimmAb(cwd, 1).status, 0);
  assert.equal(guia(cwd, 'iteration', '2').status, 0);
});

test('nach einem STOPP: weitere Runden freigeben oder den Baustein streichen', () => {
  const cwd = bauprojekt();
  for (let i = 0; i < 3; i++) guia(cwd, 'iteration', '1');
  assert.equal(guia(cwd, 'iteration', '1').status, 3);
  assert.equal(guia(cwd, 'weitere-runden', '1').status, 0);
  assert.equal(guia(cwd, 'iteration', '1').status, 0);
  const r = guia(cwd, 'streichen', '1');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Baustein 2 von 2/);
  const protokoll = readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8');
  assert.match(protokoll, /weitere Runden/);
  assert.match(protokoll, /gestrichen: Startseite/);
});

test('init legt Status und Protokoll an, ein zweites init überschreibt nichts', () => {
  const cwd = ordner();
  const r = guia(cwd, 'init', 'Terminbuchung');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(existsSync(join(cwd, '.guia/status.json')));
  assert.ok(existsSync(join(cwd, '.guia/protokoll.md')));
  const zweites = guia(cwd, 'init', 'Anderes');
  assert.notEqual(zweites.status, 0);
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).titel, 'Terminbuchung');
});

test('ein kompletter Durchlauf bleibt nach jedem Befehl gespeichert', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'Shop');
  guia(cwd, 'budget', '20');
  guia(cwd, 'phase', 'bauen');
  guia(cwd, 'bausteine', 'Startseite', 'Warenkorb');
  guia(cwd, 'pruefbefehl', 'node -e 0');
  assert.equal(guia(cwd, 'iteration', '1').status, 0);
  nimmAb(cwd, 1);
  const r = guia(cwd, 'anzeige');
  assert.match(r.stdout, /Schritt 5 von 6: Bauen/);
  assert.match(r.stdout, /57 %/);
  assert.match(r.stdout, /Baustein 2 von 2/);
});

test('iteration meldet STOPP mit Exit-Code 3, wenn die Obergrenze erreicht ist', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'bausteine', 'A');
  for (let i = 0; i < 3; i++) assert.equal(guia(cwd, 'iteration', '1').status, 0);
  const r = guia(cwd, 'iteration', '1');
  assert.equal(r.status, 3);
  assert.match(r.stdout, /STOPP/);
});

test('kosten über dem Budget werden mit Exit-Code 3 abgelehnt', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'budget', '5');
  assert.equal(guia(cwd, 'kosten', '2', 'Karten-API').status, 0);
  const r = guia(cwd, 'kosten', '4', 'Bilder');
  assert.equal(r.status, 3);
  assert.match(r.stdout, /STOPP/);
});

test('log hängt eine Zeile mit Zeitstempel ans Protokoll an', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'log', 'Entscheidung: Web-App statt Handy-App');
  const protokoll = readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8');
  const stempel = protokoll.match(/(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}) – Entscheidung: Web-App statt Handy-App/);
  assert.ok(stempel, 'Zeile mit Zeitstempel fehlt');
  // Der Stempel zeigt die Uhrzeit am Ort des Nutzers, nicht Weltzeit.
  const [jahr, monat, tag, stunde, minute] = stempel.slice(1).map(Number);
  assert.ok(Math.abs(new Date(jahr, monat - 1, tag, stunde, minute) - Date.now()) < 120000);
});

test('Befehle ohne init erklären, was zu tun ist', () => {
  const r = guia(ordner(), 'anzeige');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /init/);
});

test('Frage-Sperre: mehrere Fragen auf einmal werden in einem Guia-Projekt blockiert', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  const r = frageHook(cwd, 2);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /eine Frage/i);
});

test('Frage-Sperre: eine einzelne Frage geht durch', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  assert.equal(frageHook(cwd, 1).status, 0);
});

test('Frage-Sperre: außerhalb eines Guia-Projekts wird nichts blockiert', () => {
  assert.equal(frageHook(ordner(), 3).status, 0);
});

test('Frage-Sperre: ein fertiges Projekt wird nicht mehr blockiert', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'uebergabe');
  guia(cwd, 'phase', 'fertig');
  assert.equal(frageHook(cwd, 3).status, 0);
});

test('Frage-Sperre: kaputte Eingabe blockiert nicht', () => {
  const cwd = ordner();
  mkdirSync(join(cwd, '.guia'));
  writeFileSync(join(cwd, '.guia/status.json'), '{kaputt');
  assert.equal(frageHook(cwd, 3).status, 0);
  const r = spawnSync('node', [join(SKRIPTE, 'eine-frage.mjs')], { input: 'kein json', encoding: 'utf8' });
  assert.equal(r.status, 0);
});

test('Lösungswege: ohne Entwurf der Wege gibt es keinen Plan', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  const ohne = guia(cwd, 'phase', 'steckbrief');
  assert.equal(ohne.status, 1);
  assert.match(ohne.stderr, /wege\.md/);
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).phase, 'loesungscheck', 'der Stand bleibt, wo er war');
  writeFileSync(join(cwd, '.guia/wege.md'), '# Lösungswege\n\n## Weg 1: wie gewünscht\n');
  assert.equal(guia(cwd, 'phase', 'steckbrief').status, 1, 'ein einziger Weg ist kein Vergleich');
  mitWegen(cwd);
  assert.equal(guia(cwd, 'phase', 'steckbrief').status, 0);
});

test('Lösungswege: „wahl“ vermerkt die Entscheidung in wege.md und im Protokoll; ohne sie gibt es keinen Plan', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  writeFileSync(join(cwd, '.guia/wege.md'), WEGE.replace(/\nGewählt:.*\n/, ''));
  const ohne = guia(cwd, 'phase', 'steckbrief');
  assert.equal(ohne.status, 1);
  assert.match(ohne.stderr, /wahl <Nr>/);
  assert.equal(guia(cwd, 'wahl', '7').status, 1, 'den Weg muss es geben');
  assert.equal(guia(cwd, 'wahl', '1').status, 0);
  assert.match(readFileSync(join(cwd, '.guia/wege.md'), 'utf8'), /^Gewählt: Weg 1 \(Liste offener Rechnungen\)$/m);
  assert.match(readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8'), /Wahl: Weg 1 \(Liste offener Rechnungen\)/);
  assert.equal(guia(cwd, 'phase', 'steckbrief').status, 0);
});

test('Lösungswege: die Empfehlung lässt sich nach der Frage nicht mehr umschreiben', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  const datei = join(cwd, '.guia/wege.md');
  writeFileSync(datei, WEGE.replace(/\nGewählt:.*\n/, ''));
  assert.equal(frageHook(cwd, 1).status, 0); // die Frage an den Nutzer hält die Empfehlung fest
  guia(cwd, 'wahl', '1');
  writeFileSync(datei, readFileSync(datei, 'utf8').replace(/^Empfehlung:.*$/m, 'Empfehlung: Weg 1, weil du dich dafür entschieden hast.'));
  const r = guia(cwd, 'phase', 'steckbrief');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Empfehlung/);
  const wahl = guia(cwd, 'wahl', '1');
  assert.match(wahl.stdout, /wieder/);
  assert.match(readFileSync(datei, 'utf8'), /^Empfehlung: Weg 2, weil das Problem das Vergessen ist/m);
  assert.equal(guia(cwd, 'phase', 'steckbrief').status, 0);
});

// Aus dem Katalog-Lauf vom 19.11.2026 (Fall „fertige-loesung“): Guia setzte „wahl 2“ und „phase fertig“ in einem Befehl
// und schrieb eine Anleitung, ohne zu fragen, ob das Einrichten geklappt hat.
test('vorhandene Lösung: „phase fertig“ erst nach der Wahl und einer Frage an den Nutzer', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  mitWegen(cwd);
  const ohneWahl = guia(cwd, 'phase', 'fertig');
  assert.equal(ohneWahl.status, 1);
  assert.match(ohneWahl.stderr, /wahl <Nr>/);
  frageHook(cwd, 1); // die Frage nach dem Weg zählt nicht: Sie kommt vor der Wahl
  guia(cwd, 'wahl', '2');
  const sofort = guia(cwd, 'phase', 'fertig');
  assert.equal(sofort.status, 1, 'wahl und phase fertig in einem Zug wird abgelehnt');
  assert.match(sofort.stderr, /Einrichten/);
  assert.equal(JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8')).phase, 'loesungscheck', 'der Stand bleibt, wo er war');
  assert.equal(frageHook(cwd, 2).status, 2);
  assert.equal(guia(cwd, 'phase', 'fertig').status, 1, 'eine zurückgewiesene Frage zählt nicht');
  assert.equal(frageHook(cwd, 1).status, 0);
  assert.equal(guia(cwd, 'phase', 'fertig').status, 0);
});

test('vorhandene Lösung: eine neue Wahl verlangt eine neue Frage', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  mitWegen(cwd);
  guia(cwd, 'wahl', '2');
  frageHook(cwd, 1);
  guia(cwd, 'wahl', '1');
  assert.equal(guia(cwd, 'phase', 'fertig').status, 1);
});

// Aus dem zweiten Katalog-Lauf vom 19.11.2026: Guia schrieb die Anleitung, fragte im Text, ob es geklappt hat, und
// wartete mit „warte“. Die Antwort des Nutzers kommt dann als neue Nachricht, nicht als Antwort auf eine Auswahlfrage.
test('vorhandene Lösung: eine neue Nachricht des Nutzers nach „warte“ zählt als Antwort', () => {
  const nachricht = (cwd) => spawnSync('node', [join(SKRIPTE, 'frisch.mjs')], { input: JSON.stringify({ cwd, hook_event_name: 'UserPromptSubmit', prompt: 'Ja, hat geklappt' }), encoding: 'utf8' });
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  mitWegen(cwd);
  guia(cwd, 'wahl', '2');
  assert.equal(nachricht(cwd).status, 0);
  assert.equal(guia(cwd, 'phase', 'fertig').status, 1, 'ohne „warte“ hat Guia nicht gefragt');
  guia(cwd, 'warte', 'Nutzer richtet ein und meldet, ob es geklappt hat');
  assert.equal(nachricht(cwd).status, 0);
  assert.equal(nachricht(cwd).stdout, '', 'kein Hinweis an Guia nötig');
  assert.equal(guia(cwd, 'phase', 'fertig').status, 0);
});

test('nach dem Bauen gilt die Einrichten-Sperre nicht: dort wacht die Übergabe', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'uebergabe');
  assert.equal(guia(cwd, 'phase', 'fertig').status, 0);
});

test('Lösungswege: wer den Plan später ändert oder eine fertige Lösung nimmt, braucht keinen neuen Entwurf', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  guia(cwd, 'phase', 'loesungscheck');
  mitWegen(cwd);
  guia(cwd, 'wahl', '1');
  frageHook(cwd, 1);
  assert.equal(guia(cwd, 'phase', 'fertig').status, 0, 'vorhandene Lösung genommen');
  const zwei = ordner();
  guia(zwei, 'init', 'x');
  guia(zwei, 'phase', 'prototyp'); // ein Projekt aus einer älteren Fassung, schon hinter dem Plan
  assert.equal(guia(zwei, 'phase', 'steckbrief').status, 0);
});
