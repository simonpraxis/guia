// Zugriff auf den Projektstand im Ordner .guia/ – gemeinsam für das Skript und die Sperren.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anzeige, naechsterSchritt, offenerBaustein } from './lib.mjs';
import { geaenderteDateien } from './sichern-lib.mjs';

// import.meta.dirname erst ab Node 20.11; ohne den Rückfall stürzte unter älterem Node jeder Hook schon beim Laden ab.
const PLUGIN = join(import.meta.dirname ?? dirname(fileURLToPath(import.meta.url)), '..');
const PHASEN_DATEI = {
  klaeren: '1-klaeren.md',
  loesungscheck: '2-loesungscheck.md',
  steckbrief: '3-steckbrief.md',
  prototyp: '4-bauen.md',
  bauen: '4-bauen.md',
  uebergabe: '5-uebergabe.md',
};
// Im Hackathon-Modus gilt die Fähigkeit "hackathon"; beim Bauen zusätzlich die Bau-Regeln des normalen Ablaufs.
const HACKATHON_DATEI = {
  klaeren: '1-plan.md',
  loesungscheck: '1-plan.md',
  steckbrief: '1-plan.md',
  prototyp: '2-bauen.md',
  bauen: '2-bauen.md',
  uebergabe: '3-pitch.md',
};
const istHackathon = (status) => status.modus === 'hackathon';

// Projekte aus der Zeit vor der Umbenennung (bis 0.5.2 hieß Guia „Lotse“) liegen in .lotse/ und bleiben dort.
export function ordnerVon(wurzel) {
  const neu = join(wurzel, '.guia');
  const alt = join(wurzel, '.lotse');
  return !existsSync(neu) && existsSync(alt) ? alt : neu;
}
const statusDatei = (wurzel) => join(ordnerVon(wurzel), 'status.json');
const protokollDatei = (wurzel) => join(ordnerVon(wurzel), 'protokoll.md');

export const gibtEsProjekt = (wurzel) => existsSync(statusDatei(wurzel));

export function ladeStatus(wurzel) {
  if (!gibtEsProjekt(wurzel)) throw new Error('Hier gibt es noch kein Guia-Projekt. Zuerst: guia.mjs init "<Titel>"');
  return JSON.parse(readFileSync(statusDatei(wurzel), 'utf8'));
}

export function speichereStatus(wurzel, status) {
  writeFileSync(statusDatei(wurzel), `${JSON.stringify(status, null, 2)}\n`);
}

export function protokolliere(wurzel, text) {
  // Uhrzeit am Ort des Nutzers, nicht Weltzeit.
  const jetzt = new Date();
  const zwei = (n) => String(n).padStart(2, '0');
  const zeit = `${jetzt.getFullYear()}-${zwei(jetzt.getMonth() + 1)}-${zwei(jetzt.getDate())} ${zwei(jetzt.getHours())}:${zwei(jetzt.getMinutes())}`;
  appendFileSync(protokollDatei(wurzel), `- ${zeit} – ${text}\n`);
}

function letzteEintraege(wurzel, anzahl) {
  if (!existsSync(protokollDatei(wurzel))) return [];
  return readFileSync(protokollDatei(wurzel), 'utf8').split('\n').filter((z) => z.startsWith('- ')).slice(-anzahl).map((z) => z.slice(0, 220));
}

// Namen der Dateien, die es im Projektordner zusätzlich gibt (nur vorhandene werden genannt).
function vorhandene(wurzel, namen) {
  return namen.filter((name) => existsSync(join(ordnerVon(wurzel), name))).map((name) => `.guia/${name}`);
}

// Der Stand in wenigen Zeilen: genug, um nach einer Pause, in einer neuen Unterhaltung oder nach dem
// Zusammenfassen eines langen Gesprächs sofort weiterzumachen, ohne Dateien zu durchsuchen.
export function standText(wurzel, status) {
  const zeilen = [`Guia-Projekt „${status.titel}“`, anzeige(status)];
  const schritt = naechsterSchritt(status);
  if (schritt) zeilen.push(`Als Nächstes: ${schritt}`);
  else if (status.wartetAuf) zeilen.push(`Der Nutzer ist am Zug: ${status.wartetAuf}`);
  else if (status.helferLaeuft) zeilen.push(`Es wird auf einen Helfer gewartet: ${status.helferLaeuft}`);
  if (status.pruefbefehl) zeilen.push(`Prüf-Befehl (läuft über "guia.mjs pruefe"): ${status.pruefbefehl}`);
  const eintraege = letzteEintraege(wurzel, 5);
  if (eintraege.length > 0) zeilen.push('Letzte Einträge im Protokoll:', ...eintraege);
  const offen = geaenderteDateien(wurzel).length;
  if (offen > 0) zeilen.push(`Ungesicherte Änderungen: ${offen} ${offen === 1 ? 'Datei' : 'Dateien'}`);
  const unterlagen = vorhandene(wurzel, ['wege.md', 'steckbrief.md', 'bauplan.md', 'richtlinien.md', 'ideen.md']);
  if (istHackathon(status) && existsSync(join(wurzel, 'PITCH.md'))) unterlagen.push('PITCH.md');
  if (unterlagen.length > 0) zeilen.push(`Unterlagen: ${unterlagen.join(', ')}`);
  const regeln = [];
  if (istHackathon(status)) {
    regeln.push(join(PLUGIN, 'skills/hackathon/SKILL.md'));
    if (HACKATHON_DATEI[status.phase]) regeln.push(join(PLUGIN, 'skills/hackathon/phasen', HACKATHON_DATEI[status.phase]));
    if (HACKATHON_DATEI[status.phase] === '2-bauen.md') regeln.push(join(PLUGIN, 'skills/start/phasen/4-bauen.md'));
  } else {
    regeln.push(join(PLUGIN, 'skills/start/SKILL.md'));
    if (PHASEN_DATEI[status.phase]) regeln.push(join(PLUGIN, 'skills/start/phasen', PHASEN_DATEI[status.phase]));
  }
  if ((status.etappen ?? []).length > 0) regeln.push(join(PLUGIN, 'skills/start/phasen/gross.md'));
  zeilen.push(`Regeln dazu: ${regeln.join(' · ')}`);
  return zeilen.join('\n');
}

// Ein Browser, mit dem sich Oberflächen ohne Fenster ausprobieren lassen. Erspart dem Prüfer die Suche.
const BROWSER = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
];
export const findeBrowser = (kandidaten = BROWSER) => kandidaten.find((pfad) => existsSync(pfad)) ?? null;

// Was der unabhängige Prüfer wissen muss – als Tatsachen aus dem Projektstand, nicht als Darstellung dessen, der gebaut hat.
export function pruefauftragText(wurzel, status) {
  const baustein = offenerBaustein(status);
  const zeilen = ['Prüfauftrag'];
  zeilen.push(
    baustein
      ? `Baustein ${baustein.nr}: ${baustein.name} (Runde ${baustein.runde}${baustein.feinschliff ? ', Feinschliff' : ''})`
      : 'Gesamtprüfung: Alle Bausteine sind abgenommen, geprüft wird das Ganze – jedes Abnahmekriterium, und das Produkt so, wie ein Mensch es benutzt.',
  );
  if (!baustein) {
    const ungesehen = status.meilensteine.filter((m) => m.iterationen === 0 && !m.gestrichen).map((m) => m.name);
    if (ungesehen.length > 0) zeilen.push(`Noch nicht unabhängig geprüft: ${ungesehen.join(' | ')} – dort besonders genau hinsehen.`);
  }
  zeilen.push('Maßstab: .guia/steckbrief.md, Abschnitte „Fertig ist es, wenn …“ und „Das kann es“');
  if (istHackathon(status)) {
    zeilen.push(
      baustein
        ? 'Hackathon: Prüfe, ob dieser Baustein die Demo-Geschichte aus dem Abschnitt „Demo“ im Steckbrief voranbringt und nichts daran kaputt macht.'
        : 'Hackathon: Die Demo-Geschichte aus dem Abschnitt „Demo“ im Steckbrief muss dreimal hintereinander ohne Fehler durchlaufen – genau so, wie das Team sie auf der Bühne zeigt.',
    );
  }
  const weitere = vorhandene(wurzel, ['bauplan.md', 'richtlinien.md']);
  if (weitere.length > 0) zeilen.push(`Gilt zusätzlich: ${weitere.join(', ')}`);
  zeilen.push(status.pruefbefehl ? `Prüf-Befehl: ${status.pruefbefehl}` : 'Prüf-Befehl: keiner festgelegt – das ist selbst ein Mangel.');
  const dateien = geaenderteDateien(wurzel).filter((pfad) => !pfad.startsWith('.guia/'));
  if (dateien.length > 0) {
    const gezeigt = dateien.slice(0, 40);
    zeilen.push(`Seit dem letzten gesicherten Stand geändert (${dateien.length}): ${gezeigt.join(', ')}${dateien.length > gezeigt.length ? ' …' : ''}`);
  }
  const browser = findeBrowser();
  if (browser) zeilen.push(`Browser zum Ausprobieren ohne Fenster: "${browser}" (--headless=new, dazu --dump-dom <Adresse> oder --screenshot=<Datei> <Adresse>)`);
  return zeilen.join('\n');
}
