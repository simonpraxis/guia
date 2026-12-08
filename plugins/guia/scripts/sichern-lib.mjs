// Prüfen, nach Zugangsdaten suchen, sichern: die drei Dinge, die vor jedem abgenommenen Baustein feststehen müssen.
// Bewusst fester Code – ob Tests bestehen und ob ein Schlüssel im Stand liegt, ist eine Tatsache, keine Einschätzung.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Muster für Zugangsdaten. Die Namen sind für den Bericht; der Fund selbst wird nie ausgegeben.
const MUSTER = [
  ['Schlüssel von Anthropic', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['Schlüssel von OpenAI', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}/],
  ['Zugangsschlüssel von Amazon (AWS)', /\bAKIA[0-9A-Z]{16}\b/],
  ['Zugangs-Token von GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})/],
  ['Token von Slack', /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ['Schlüssel von Stripe', /\b[sr]k_live_[A-Za-z0-9]{20,}/],
  ['Schlüssel von Google', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['privater Schlüssel', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
// Ein fest eingetragener Wert hinter einem verdächtigen Namen, zum Beispiel password = "…".
const ZUWEISUNG = /(?:api[_-]?key|secret|token|passwor[dt]|password)["']?\s*[:=]\s*["']([^"'\s]{16,})["']/i;
const PLATZHALTER = /dein|your|hier|example|beispiel|change|xxx|\.\.\.|<|\$\{|process\.env|os\.environ/i;
const FREIGABE = 'guia:kein-geheimnis';

// Liefert zu einem Text die Zeilen, in denen etwas wie Zugangsdaten steht: [{ zeile, art }].
export function findeGeheimnisse(text) {
  const funde = [];
  text.split('\n').forEach((inhalt, index) => {
    if (inhalt.includes(FREIGABE)) return;
    const bekannt = MUSTER.find(([, muster]) => muster.test(inhalt));
    if (bekannt) return funde.push({ zeile: index + 1, art: bekannt[0] });
    const zuweisung = inhalt.match(ZUWEISUNG);
    if (zuweisung && !PLATZHALTER.test(zuweisung[1])) funde.push({ zeile: index + 1, art: 'fest eingetragenes Passwort oder Schlüssel' });
  });
  return funde;
}

function git(wurzel, ...argumente) {
  return spawnSync('git', argumente, { cwd: wurzel, encoding: 'utf8' });
}

const hatGit = (wurzel) => git(wurzel, '--version').status === 0;
const istRepo = (wurzel) => git(wurzel, 'rev-parse', '--is-inside-work-tree').stdout?.trim() === 'true';

// Der Projektordner kann in einem größeren Repository liegen (etwa als Unterordner im Repo des Teams). Dann zählt nur,
// was im Projektordner liegt: git status nennt die Pfade ab der Wurzel des Repositorys, also mit diesem Präfix davor.
// Nur den Zeilenumbruch entfernen: Ein Ordnername darf mit einem Leerzeichen beginnen.
const praefix = (wurzel) => git(wurzel, 'rev-parse', '--show-prefix').stdout?.replace(/\n$/, '') ?? '';

// Dateien im Projektordner, die seit dem letzten gesicherten Stand neu oder geändert sind (Pfade ab dem Projektordner).
export function geaenderteDateien(wurzel) {
  if (!hatGit(wurzel) || !istRepo(wurzel)) return [];
  const vorne = praefix(wurzel);
  const ausgabe = git(wurzel, 'status', '--porcelain', '-z', '--untracked-files=all', '--', '.').stdout ?? '';
  const pfade = [];
  const teile = ausgabe.split('\0');
  for (let i = 0; i < teile.length; i++) {
    if (teile[i].length < 4) continue;
    const zustand = teile[i].slice(0, 2);
    const pfad = teile[i].slice(3);
    if (!zustand.includes('D') && pfad.startsWith(vorne)) pfade.push(pfad.slice(vorne.length));
    if (zustand.includes('R') || zustand.includes('C')) i++; // der alte Name folgt als eigener Eintrag
  }
  return pfade;
}

function sucheInDateien(wurzel, pfade) {
  const funde = [];
  for (const pfad of pfade) {
    const voll = join(wurzel, pfad);
    try {
      if (statSync(voll).size > 1_000_000) continue;
      const text = readFileSync(voll, 'utf8');
      if (text.includes('\0')) continue; // keine Textdatei
      for (const fund of findeGeheimnisse(text)) funde.push({ pfad, ...fund });
    } catch {
      // gelöscht oder nicht lesbar: nichts zu prüfen
    }
  }
  return funde;
}

// Zugangsdaten gehören in eine .env-Datei, und die kommt nie in die Versionsverwaltung.
function schuetzeEnv(wurzel) {
  const datei = join(wurzel, '.gitignore');
  const inhalt = existsSync(datei) ? readFileSync(datei, 'utf8') : '';
  const zeilen = inhalt.split('\n').map((z) => z.trim());
  const fehlend = ['.env', '.env.*', '!.env.example', '.guia/.plan-erinnert'].filter((eintrag) => !zeilen.includes(eintrag));
  if (fehlend.length > 0) writeFileSync(datei, `${inhalt}${inhalt && !inhalt.endsWith('\n') ? '\n' : ''}${fehlend.join('\n')}\n`);
}

// Sucht im ungesicherten Stand nach Zugangsdaten. Legt dafür bei Bedarf die Versionsverwaltung an.
// Ergebnis: { ohneGit } oder { funde: [{ pfad, zeile, art }] }.
export function pruefeStand(wurzel) {
  if (!hatGit(wurzel)) return { ohneGit: true, funde: [] };
  if (!istRepo(wurzel)) git(wurzel, 'init', '-q');
  schuetzeEnv(wurzel);
  return { ohneGit: false, funde: sucheInDateien(wurzel, geaenderteDateien(wurzel)) };
}

// Sichert den ganzen Stand des Projektordners als einen Schritt, zu dem man zurückkehren kann. Vorher immer pruefeStand aufrufen.
// Liegt der Projektordner in einem größeren Repository, gilt alles nur für den Projektordner ("-- ."), und ein vorhandener
// Tag gleichen Namens bleibt stehen. Ist er die Wurzel, wie bisher ohne Pfad: Ein Teil-Commit ginge während eines Merges nicht.
// Ergebnis: { ohneGit } | { kennung, neu } | { fehler }.
export function sichere(wurzel, nachricht, marke = null) {
  if (!hatGit(wurzel)) return { ohneGit: true };
  const nurHier = praefix(wurzel) ? ['--', '.'] : [];
  git(wurzel, 'add', '-A', ...nurHier);
  const neu = git(wurzel, 'diff', '--cached', '--quiet', ...nurHier).status !== 0;
  if (neu) {
    // Ist kein Name hinterlegt, sichert Guia unter eigenem Namen, statt den Nutzer mit einer Einstellung aufzuhalten.
    const absender = git(wurzel, 'config', 'user.email').stdout?.trim() ? [] : ['-c', 'user.name=Guia', '-c', 'user.email=guia@localhost'];
    const ergebnis = git(wurzel, ...absender, 'commit', '-q', '-m', nachricht, ...nurHier);
    if (ergebnis.status !== 0) return { fehler: (ergebnis.stderr || ergebnis.stdout || 'unbekannter Fehler').trim().split('\n').slice(-3).join(' ') };
  }
  if (marke) git(wurzel, 'tag', ...(nurHier.length ? [] : ['-f']), marke);
  return { kennung: git(wurzel, 'rev-parse', '--short', 'HEAD').stdout?.trim() ?? '', neu };
}

// Lässt den Prüf-Befehl laufen. Zurück kommt nur, was zum Weiterarbeiten nötig ist: bestanden oder nicht,
// die Dauer und bei Fehlern das Ende der Ausgabe. Hunderte Zeilen "bestanden" braucht niemand zu lesen.
export function fuehrePruefungAus(wurzel, befehl, { zeilen = 40, zeichen = 4000 } = {}) {
  const beginn = Date.now();
  const lauf = spawnSync(befehl, { cwd: wurzel, shell: true, encoding: 'utf8', timeout: 15 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
  const sekunden = Math.round((Date.now() - beginn) / 1000);
  const ok = lauf.status === 0;
  const alles = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`.trimEnd();
  const ende = alles.split('\n').slice(-zeilen).join('\n').slice(-zeichen);
  const abgebrochen = lauf.error?.code === 'ETIMEDOUT' || lauf.signal === 'SIGTERM';
  return { ok, sekunden, code: lauf.status, abgebrochen, ende: ok ? ende.split('\n').slice(-3).join('\n') : ende };
}
