#!/usr/bin/env node
// Erstellt die Landkarte eines Programms: LANDKARTE.html im Projektordner.
//   landkarte.mjs sammeln   zeigt die ausgelesenen Fakten und was noch beschrieben werden muss
//   landkarte.mjs bauen     schreibt LANDKARTE.html aus den Fakten und .guia/landkarte.json
// Exit-Codes: 0 = in Ordnung, 1 = Beschreibungen fehlen oder passen nicht zum Projekt.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { baueSeite, sammle, verbinde } from './landkarte-lib.mjs';
import { ordnerVon } from './projekt.mjs';

const WURZEL = process.cwd();
const TEXTE = join(ordnerVon(WURZEL), 'landkarte.json');
const ZIEL = join(WURZEL, 'LANDKARTE.html');

function liesTexte() {
  if (!existsSync(TEXTE)) return null;
  try {
    return JSON.parse(readFileSync(TEXTE, 'utf8'));
  } catch (fehler) {
    throw new Error(`.guia/landkarte.json lässt sich nicht lesen: ${fehler.message}`);
  }
}

const zahl = (n) => n.toLocaleString('de-DE');

const befehle = {
  sammeln() {
    const fakten = sammle(WURZEL);
    const eigene = fakten.dateien.filter((d) => !d.erzeugt);
    const typen = new Map();
    for (const d of fakten.dateien) typen.set(d.typ, (typen.get(d.typ) ?? 0) + 1);
    const zeilen = fakten.dateien.reduce((summe, d) => summe + (d.zeilen ?? 0), 0);
    console.log(`${zahl(fakten.dateien.length)} Dateien, ${zahl(zeilen)} Zeilen`);
    console.log([...typen].sort((a, b) => b[1] - a[1]).map(([name, n]) => `${name} ${n}`).join(' · '));
    console.log('');
    for (const d of eigene) {
      const teile = [d.pfad, d.typ, d.zeilen === null ? 'kein Text' : `${zahl(d.zeilen)} Zeilen`];
      if (d.benutzt.length > 0) teile.push(`benutzt: ${d.benutzt.join(', ')}`);
      if (d.fremd.length > 0) teile.push(`fremde Bausteine: ${d.fremd.join(', ')}`);
      console.log(teile.join(' | '));
    }
    const erzeugt = fakten.dateien.filter((d) => d.erzeugt).map((d) => d.pfad);
    if (erzeugt.length > 0) console.log(`\nAutomatisch erzeugt, braucht keine Beschreibung: ${erzeugt.join(', ')}`);

    const texte = liesTexte();
    const probleme = texte ? verbinde(fakten, texte).probleme : eigene.map((d) => `Ohne Beschreibung: ${d.pfad}`);
    const ohne = probleme.filter((p) => p.startsWith('Ohne Beschreibung: ')).map((p) => p.slice('Ohne Beschreibung: '.length));
    const andere = probleme.filter((p) => !p.startsWith('Ohne Beschreibung: '));
    console.log('');
    if (ohne.length > 0) console.log(`Noch ohne Beschreibung in .guia/landkarte.json (${ohne.length}):\n${ohne.map((p) => `  ${p}`).join('\n')}`);
    if (andere.length > 0) console.log(`Zu berichtigen:\n${andere.map((p) => `  ${p}`).join('\n')}`);
    if (probleme.length === 0) console.log('Alle Dateien sind beschrieben. Weiter mit: landkarte.mjs bauen');
  },

  bauen() {
    const texte = liesTexte();
    if (!texte) {
      throw new Error('Es gibt noch keine Beschreibungen. Lege .guia/landkarte.json an; "landkarte.mjs sammeln" zeigt, was hineingehört.');
    }
    const { daten, probleme } = verbinde(sammle(WURZEL), texte);
    if (probleme.length > 0) {
      throw new Error(`Die Beschreibungen in .guia/landkarte.json passen noch nicht zum Projekt:\n${probleme.map((p) => `  ${p}`).join('\n')}`);
    }
    daten.erstellt = new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const hier = import.meta.dirname;
    const seite = baueSeite(daten, readFileSync(join(hier, 'landkarte-vorlage.html'), 'utf8'), readFileSync(join(hier, 'landkarte-ansicht.mjs'), 'utf8'));
    writeFileSync(ZIEL, seite);
    const pfeile = daten.dateien.reduce((summe, d) => summe + d.benutzt.length, 0) + daten.verbindungen.length;
    console.log(`Landkarte geschrieben: LANDKARTE.html (${zahl(daten.dateien.length)} Dateien in ${daten.bereiche.length} Bereichen, ${zahl(pfeile)} Verknüpfungen). Sie öffnet sich per Doppelklick im Browser.`);
  },
};

const befehl = process.argv[2];
try {
  if (!befehle[befehl]) throw new Error(`Unbekannter Befehl "${befehl ?? ''}". Erlaubt: ${Object.keys(befehle).join(', ')}`);
  befehle[befehl]();
} catch (fehler) {
  console.error(fehler.message);
  process.exitCode = 1;
}
