import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sammle, typVon, verbinde } from '../plugins/guia/scripts/landkarte-lib.mjs';
import { baueBaum, bezuege, legeAus } from '../plugins/guia/scripts/landkarte-ansicht.mjs';

const SKRIPT = resolve(import.meta.dirname, '../plugins/guia/scripts/landkarte.mjs');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const BEISPIEL = {
  'index.html':
    '<!doctype html><link rel="stylesheet" href="stil.css"><script type="module" src="./src/app.js"></script><img src="/bilder/logo.png"><a href="https://example.com/x.js">x</a>',
  'stil.css': '@import "farben.css";\nbody { background: url(bilder/logo.png); }\n',
  'farben.css': ':root { --a: red; }\n',
  'bilder/logo.png': '\u0089PNG\u0000\u0000',
  'src/app.js':
    "import { summe } from './rechnen.js';\nimport express from 'express';\nimport fs from 'node:fs';\nconst s = require('./speicher');\n// import x from './rechnen-alt.js'\nconst spaeter = () => import('./hilfe/index.js');\n",
  'src/rechnen.js': 'export const summe = (a, b) => a + b;\n',
  'src/rechnen-alt.js': 'export const alt = 1;\n',
  'src/speicher.js': "import path from 'path';\nexport {};\n",
  'src/hilfe/index.js': "export { summe } from '../rechnen.js';\n",
  'src/typen.ts': "import { summe } from './rechnen.js';\nimport type { A } from './modell.js';\n",
  'src/modell.ts': 'export type A = number;\n',
  'werkzeug/haupt.py':
    'import os\nimport requests\nfrom . import helfer\nfrom .daten.lesen import lies\nimport werkzeug.helfer as h\n',
  'werkzeug/__init__.py': '',
  'werkzeug/helfer.py': 'import json\n',
  'werkzeug/daten/lesen.py': 'from ..helfer import x\n',
  'package-lock.json': '{}\n',
  'README.md': '# Hallo\nText\n',
  'node_modules/express/index.js': 'x',
  '.guia/status.json': '{}',
  'LANDKARTE.html': 'alt',
};

function projekt(dateien = BEISPIEL) {
  const ordner = mkdtempSync(join(tmpdir(), 'landkarte-test-'));
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(ordner, pfad)), { recursive: true });
    writeFileSync(join(ordner, pfad), inhalt);
  }
  return ordner;
}

function datei(fakten, pfad) {
  const treffer = fakten.dateien.find((d) => d.pfad === pfad);
  assert.ok(treffer, `${pfad} fehlt in den Fakten`);
  return treffer;
}

// Vollständige Beschreibungen für das Beispielprojekt.
function texte() {
  return {
    titel: 'Beispiel',
    zusammenfassung: 'Eine Seite mit Rechenkern und einem Helfer im Hintergrund.',
    bereiche: [
      { name: 'Was man sieht', aufgabe: 'Die Seite und ihr Aussehen.' },
      { name: 'Rechnen', aufgabe: 'Die eigentliche Arbeit.' },
      { name: 'Helfer im Hintergrund', aufgabe: 'Liest Daten ein.' },
    ],
    dateien: {
      'index.html': { bereich: 'Was man sieht', aufgabe: 'Die Seite selbst.' },
      'stil.css': { bereich: 'Was man sieht', aufgabe: 'Legt das Aussehen fest.' },
      'farben.css': { bereich: 'Was man sieht', aufgabe: 'Sammelt die Farben.' },
      'README.md': { bereich: 'Was man sieht', aufgabe: 'Erklärt das Projekt.' },
      'src/app.js': { bereich: 'Rechnen', aufgabe: 'Startet alles.' },
      'src/rechnen.js': { bereich: 'Rechnen', aufgabe: 'Zählt zusammen.' },
      'src/rechnen-alt.js': { bereich: 'Rechnen', aufgabe: 'Alte Fassung.' },
      'src/speicher.js': { bereich: 'Rechnen', aufgabe: 'Merkt sich Werte.' },
      'src/hilfe/index.js': { bereich: 'Rechnen', aufgabe: 'Reicht Hilfen weiter.' },
      'src/typen.ts': { bereich: 'Rechnen', aufgabe: 'Beschreibt Formen.' },
      'src/modell.ts': { bereich: 'Rechnen', aufgabe: 'Beschreibt eine Zahl.' },
    },
    ordner: {
      bilder: { bereich: 'Was man sieht', aufgabe: 'Bilder und Symbole.' },
      werkzeug: { bereich: 'Helfer im Hintergrund', aufgabe: 'Liest und prüft Daten.' },
    },
    verbindungen: [{ von: 'src/app.js', nach: 'werkzeug/haupt.py', art: 'startet den Helfer' }],
    ablauf: [{ schritt: 'Die Seite wird geöffnet.', dateien: ['index.html', 'src/app.js'] }],
  };
}

function schreibeTexte(ordner, inhalt) {
  mkdirSync(join(ordner, '.guia'), { recursive: true });
  writeFileSync(join(ordner, '.guia/landkarte.json'), JSON.stringify(inhalt));
}

function landkarte(cwd, ...args) {
  return spawnSync('node', [SKRIPT, ...args], { cwd, encoding: 'utf8' });
}

function eingebetteteDaten(html) {
  const treffer = html.match(/<script type="application\/json" id="daten">([\s\S]*?)<\/script>/);
  assert.ok(treffer, 'eingebettete Daten fehlen');
  return JSON.parse(treffer[1]);
}

test('Fakten: nur echte Projektdateien, mit Typ und Zeilenzahl', () => {
  const fakten = sammle(projekt());
  const pfade = fakten.dateien.map((d) => d.pfad);
  assert.equal(pfade.length, 17);
  assert.ok(!pfade.some((p) => p.startsWith('node_modules/') || p.startsWith('.guia/') || p === 'LANDKARTE.html'));
  assert.equal(datei(fakten, 'src/rechnen.js').typ, 'JavaScript');
  assert.equal(datei(fakten, 'src/typen.ts').typ, 'TypeScript');
  assert.equal(datei(fakten, 'werkzeug/haupt.py').typ, 'Python');
  assert.equal(datei(fakten, 'stil.css').typ, 'CSS');
  assert.equal(datei(fakten, 'bilder/logo.png').typ, 'Bild');
  assert.equal(datei(fakten, 'src/rechnen.js').zeilen, 1);
  assert.equal(datei(fakten, 'werkzeug/haupt.py').zeilen, 5);
  assert.equal(datei(fakten, 'bilder/logo.png').zeilen, null);
  assert.equal(datei(fakten, 'package-lock.json').erzeugt, true);
  assert.equal(datei(fakten, 'src/app.js').erzeugt, false);
});

test('Fakten: auch Dateien ohne übliche Endung bekommen einen Typ', () => {
  assert.equal(typVon('Haushaltsbuch-starten.command').name, 'Shell');
  assert.equal(typVon('.gitignore').name, 'Einstellungen');
  assert.equal(typVon('ordner/.env.local').name, 'Einstellungen');
  assert.equal(typVon('etwas.unbekannt').name, 'Sonstige');
});

test('Fakten: Verknüpfungen in JavaScript und TypeScript', () => {
  const fakten = sammle(projekt());
  const app = datei(fakten, 'src/app.js');
  assert.deepEqual(app.benutzt, ['src/hilfe/index.js', 'src/rechnen.js', 'src/speicher.js']);
  assert.deepEqual(app.fremd, ['express']);
  assert.deepEqual(datei(fakten, 'src/speicher.js').fremd, []);
  assert.deepEqual(datei(fakten, 'src/hilfe/index.js').benutzt, ['src/rechnen.js']);
  assert.deepEqual(datei(fakten, 'src/typen.ts').benutzt, ['src/modell.ts', 'src/rechnen.js']);
});

test('Fakten: Verknüpfungen in Python, HTML und CSS', () => {
  const fakten = sammle(projekt());
  const haupt = datei(fakten, 'werkzeug/haupt.py');
  assert.deepEqual(haupt.benutzt, ['werkzeug/daten/lesen.py', 'werkzeug/helfer.py']);
  assert.deepEqual(haupt.fremd, ['requests']);
  assert.deepEqual(datei(fakten, 'werkzeug/daten/lesen.py').benutzt, ['werkzeug/helfer.py']);
  assert.deepEqual(datei(fakten, 'index.html').benutzt, ['bilder/logo.png', 'src/app.js', 'stil.css']);
  assert.deepEqual(datei(fakten, 'stil.css').benutzt, ['bilder/logo.png', 'farben.css']);
});

test('Fakten: was Git ignoriert, taucht nicht auf', (t) => {
  const ordner = projekt({ 'a.js': 'x\n', 'geheim.txt': 'psst\n', '.gitignore': 'geheim.txt\n' });
  if (spawnSync('git', ['init', '-q'], { cwd: ordner }).status !== 0) return t.skip('git fehlt');
  const pfade = sammle(ordner).dateien.map((d) => d.pfad);
  assert.deepEqual(pfade, ['.gitignore', 'a.js']);
});

test('Zusammenführen: fehlende Beschreibungen werden einzeln genannt', () => {
  const fakten = sammle(projekt());
  const unvollstaendig = texte();
  delete unvollstaendig.dateien['src/rechnen.js'];
  delete unvollstaendig.ordner.werkzeug;
  const { probleme } = verbinde(fakten, unvollstaendig);
  const text = probleme.join('\n');
  assert.match(text, /src\/rechnen\.js/);
  assert.match(text, /werkzeug\/haupt\.py/);
  assert.doesNotMatch(text, /package-lock\.json/);
  assert.doesNotMatch(text, /src\/app\.js/);
});

test('Zusammenführen: vollständige Beschreibungen ergeben die Kartendaten', () => {
  const { daten, probleme } = verbinde(sammle(projekt()), texte());
  assert.deepEqual(probleme, []);
  assert.equal(daten.titel, 'Beispiel');
  assert.deepEqual(daten.bereiche.map((b) => b.name), ['Was man sieht', 'Rechnen', 'Helfer im Hintergrund', 'Automatisch erzeugt']);
  const nach = Object.fromEntries(daten.dateien.map((d, i) => [d.pfad, { ...d, index: i }]));
  assert.equal(nach['bilder/logo.png'].aufgabe, 'Bilder und Symbole.');
  assert.equal(nach['werkzeug/daten/lesen.py'].bereich, 'Helfer im Hintergrund');
  assert.equal(nach['package-lock.json'].bereich, 'Automatisch erzeugt');
  assert.deepEqual(nach['src/hilfe/index.js'].benutzt, [nach['src/rechnen.js'].index]);
  assert.deepEqual(daten.verbindungen, [{ von: nach['src/app.js'].index, nach: nach['werkzeug/haupt.py'].index, art: 'startet den Helfer' }]);
  assert.deepEqual(daten.ablauf[0].dateien, [nach['index.html'].index, nach['src/app.js'].index]);
  assert.ok(daten.typen.find((t) => t.name === 'JavaScript').erklaerung.length > 10);
});

test('Zusammenführen: veraltete und falsche Angaben werden abgelehnt', () => {
  const fakten = sammle(projekt());
  const falsch = texte();
  falsch.dateien['gibt/es/nicht.js'] = { bereich: 'Rechnen', aufgabe: 'x' };
  falsch.dateien['src/app.js'].bereich = 'Unbekannt';
  falsch.verbindungen.push({ von: 'src/app.js', nach: 'fehlt.py', art: 'x' });
  falsch.ablauf.push({ schritt: 'x', dateien: ['auch/nicht.js'] });
  const text = verbinde(fakten, falsch).probleme.join('\n');
  assert.match(text, /gibt\/es\/nicht\.js/);
  assert.match(text, /Unbekannt/);
  assert.match(text, /fehlt\.py/);
  assert.match(text, /auch\/nicht\.js/);
  const zuViele = texte();
  zuViele.bereiche = Array.from({ length: 9 }, (_, i) => ({ name: `B${i}`, aufgabe: 'x' }));
  assert.match(verbinde(fakten, zuViele).probleme.join('\n'), /höchstens 8 Bereiche/);
});

test('Befehl bauen: ohne vollständige Beschreibungen entsteht keine Karte', () => {
  const ordner = projekt();
  const ohne = landkarte(ordner, 'bauen');
  assert.equal(ohne.status, 1);
  assert.match(ohne.stderr, /landkarte\.json/);
  const halb = texte();
  delete halb.dateien['index.html'];
  schreibeTexte(ordner, halb);
  const r = landkarte(ordner, 'bauen');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /index\.html/);
  assert.equal(readFileSync(join(ordner, 'LANDKARTE.html'), 'utf8'), 'alt');
});

test('Befehl bauen: schreibt eine eigenständige Seite mit den Daten', () => {
  const ordner = projekt();
  const gefaehrlich = texte();
  gefaehrlich.dateien['index.html'].aufgabe = 'Die Seite </script><b>selbst</b>.';
  schreibeTexte(ordner, gefaehrlich);
  const r = landkarte(ordner, 'bauen');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /LANDKARTE\.html/);
  const html = readFileSync(join(ordner, 'LANDKARTE.html'), 'utf8');
  const daten = eingebetteteDaten(html);
  assert.equal(daten.dateien.length, 17);
  assert.equal(daten.dateien.find((d) => d.pfad === 'index.html').aufgabe, 'Die Seite </script><b>selbst</b>.');
  assert.doesNotMatch(html, /<b>selbst/);
  assert.doesNotMatch(html, /(src|href)="https?:/, 'die Seite darf nichts aus dem Netz laden');
  assert.doesNotMatch(html, /__[A-Z]+__/, 'alle Platzhalter müssen ersetzt sein');
});

test('Befehl sammeln: zeigt Dateien, Verknüpfungen und was noch fehlt', () => {
  const ordner = projekt();
  const r = landkarte(ordner, 'sammeln');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /17 Dateien/);
  assert.match(r.stdout, /src\/app\.js.*JavaScript.*benutzt: src\/hilfe\/index\.js, src\/rechnen\.js, src\/speicher\.js/);
  assert.match(r.stdout, /Noch ohne Beschreibung/);
});

test('Ansicht: Gliederung nach Aufgabe folgt der Reihenfolge der Bereiche', () => {
  const { daten } = verbinde(sammle(projekt()), texte());
  const baum = baueBaum(daten, 'bereich');
  assert.deepEqual(baum.kinder.map((z) => [z.name, z.kinder.length, z.farbe]), [
    ['Was man sieht', 5, 1],
    ['Rechnen', 7, 2],
    ['Helfer im Hintergrund', 4, 3],
    ['Automatisch erzeugt', 1, 0],
  ]);
  assert.equal(baum.kinder[1].kinder[0].art, 'datei');
});

test('Ansicht: Gliederung nach Dateityp zählt und sortiert nach Häufigkeit', () => {
  const { daten } = verbinde(sammle(projekt()), texte());
  const zweige = baueBaum(daten, 'typ').kinder;
  assert.deepEqual(zweige.slice(0, 2).map((z) => [z.name, z.kinder.length, z.farbe]), [
    ['JavaScript', 5, 1],
    ['Python', 4, 2],
  ]);
  assert.equal(zweige.reduce((summe, z) => summe + z.kinder.length, 0), 17);
  assert.match(zweige[0].aufgabe, /Rechnen/);
});

test('Ansicht: mehr als acht Dateitypen werden zu einem Zweig zusammengefasst', () => {
  const dateien = Array.from({ length: 11 }, (_, i) => ({
    pfad: `d${i}.x${i}`, name: `d${i}.x${i}`, typ: `Typ${i}`, bereich: 'A', aufgabe: 'x', zeilen: 1, benutzt: [], fremd: [],
  }));
  dateien.push({ ...dateien[0], pfad: 'noch.x0', name: 'noch.x0' });
  const daten = { titel: 't', zusammenfassung: 'z', bereiche: [{ name: 'A', aufgabe: 'a' }], typen: [], dateien, verbindungen: [], ablauf: [] };
  const zweige = baueBaum(daten, 'typ').kinder;
  assert.equal(zweige.length, 8);
  assert.deepEqual([zweige[0].name, zweige[0].farbe], ['Typ0', 1]);
  assert.deepEqual([zweige[7].name, zweige[7].farbe, zweige[7].kinder.length], ['Weitere Dateitypen', 0, 4]);
});

test('Ansicht: die Anordnung überlappt nicht und setzt Zweige mittig vor ihre Dateien', () => {
  const { daten } = verbinde(sammle(projekt()), texte());
  const baum = baueBaum(daten, 'bereich');
  const offen = new Set([baum.kinder[0].id, baum.kinder[1].id]);
  const hoehe = (k) => (k.art === 'wurzel' ? 150 : k.art === 'zweig' ? 80 : 40 + (k.index % 3) * 18);
  const { plaetze, breite, hoehe: gesamt } = legeAus(baum, offen, hoehe, { breiten: [170, 230, 290], luecken: [48, 48], abstand: [0, 16, 10], rinne: 120 });
  const sichtbar = [...plaetze.values()];
  assert.equal(sichtbar.length, 1 + 4 + 5 + 7);
  for (const spalte of [0, 218, 496]) {
    const inSpalte = sichtbar.filter((p) => p.x === spalte).sort((a, b) => a.y - b.y);
    assert.ok(inSpalte.length > 0, `Spalte ${spalte} ist leer`);
    for (let i = 1; i < inSpalte.length; i++) {
      assert.ok(inSpalte[i].y >= inSpalte[i - 1].y + inSpalte[i - 1].h, 'Knoten überlappen');
    }
  }
  const zweig = plaetze.get(baum.kinder[1].id);
  const erste = plaetze.get(baum.kinder[1].kinder[0].id);
  const letzte = plaetze.get(baum.kinder[1].kinder.at(-1).id);
  assert.equal(zweig.y + zweig.h / 2, (erste.y + erste.h / 2 + letzte.y + letzte.h / 2) / 2);
  assert.ok(sichtbar.every((p) => p.y >= 0 && p.y + p.h <= gesamt && p.x + p.b <= breite));
  assert.equal(breite, 496 + 290 + 120);
});

test('Ansicht: in schmalen Fenstern stehen die Knoten eingerückt untereinander', () => {
  const { daten } = verbinde(sammle(projekt()), texte());
  const baum = baueBaum(daten, 'bereich');
  const masse = { gestapelt: true, einzug: 18, breiten: [300, 282, 264], abstand: [0, 14, 8], rinne: 46 };
  const { plaetze, breite } = legeAus(baum, new Set([baum.kinder[0].id]), () => 50, masse);
  const liste = [...plaetze.values()]; // in der Reihenfolge von oben nach unten
  assert.equal(liste.length, 1 + 4 + 5);
  for (let i = 1; i < liste.length; i++) assert.ok(liste[i].y >= liste[i - 1].y + liste[i - 1].h, 'Knoten überlappen');
  assert.deepEqual([...new Set(liste.map((p) => p.x))].sort((a, b) => a - b), [0, 18, 36]);
  assert.ok(liste.every((p) => p.x + p.b === 300));
  assert.equal(breite, 346);
});

test('Ansicht: Verknüpfungen sind in beide Richtungen nachschlagbar', () => {
  const { daten } = verbinde(sammle(projekt()), texte());
  const i = (pfad) => daten.dateien.findIndex((d) => d.pfad === pfad);
  const { aus, ein } = bezuege(daten);
  assert.deepEqual(aus[i('src/hilfe/index.js')], [i('src/rechnen.js')]);
  assert.deepEqual(ein[i('src/rechnen.js')].sort(), [i('src/app.js'), i('src/hilfe/index.js'), i('src/typen.ts')].sort());
});

test('Seite im Browser: zeichnet alle Knoten und die Liste', (t) => {
  if (!existsSync(CHROME)) return t.skip('Chrome ist nicht installiert');
  const ordner = projekt();
  schreibeTexte(ordner, texte());
  assert.equal(landkarte(ordner, 'bauen').status, 0);
  const adresse = `${pathToFileURL(join(ordner, 'LANDKARTE.html'))}#auf&datei=src/app.js`;
  const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--virtual-time-budget=3000', '--dump-dom', adresse], {
    encoding: 'utf8',
    timeout: 60000,
  });
  if (r.status !== 0 || !r.stdout) return t.skip(`Chrome ließ sich nicht starten: ${r.stderr?.slice(0, 200)}`);
  const knoten = r.stdout.match(/class="knoten /g) ?? [];
  assert.equal(knoten.length, 1 + 4 + 17, 'Wurzel, vier Zweige und 17 Dateien');
  assert.match(r.stdout, /Startet alles\./);
  assert.match(r.stdout, /class="[^"]*bogen/, 'die Verknüpfungen der gewählten Datei sind gezeichnet');
  assert.match(r.stdout, /Wird benutzt von|Benutzt/);
});
