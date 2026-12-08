#!/usr/bin/env node
// Sicherheitsprüfung des Plugins: feste Regeln statt Einschätzung. Läuft von Hand und bei jedem Push (.github/workflows/pruefung.yml).
//   node werkzeuge/sicherheit-plugin.mjs [ordner, Standard plugins/guia] [--markdown]
// Ergebnis: Verstöße (Exit 1) und Fakten für SECURITY.md – Hooks, gestartete Programme, Schreibzugriffe,
// Lesezugriffe außerhalb des Projektordners.
// Kommentare und Zeichenketten zählen nicht als Code: Ein Satz mit „fetch“ ist kein Aufruf. Dafür zerlegt
// zerlege() den Quelltext grob (Kommentare, Zeichenketten, Vorlagen, Suchmuster). Kein Scanner beweist
// Harmlosigkeit – absichtlich verschleierter Code kann ihn umgehen. Die Regeln fangen das Übliche und halten die Fakten aktuell.
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const NETZ_MODULE = new Set(['http', 'https', 'http2', 'net', 'tls', 'dgram', 'dns']);
const NETZ_NAMEN = /\b(fetch|WebSocket|XMLHttpRequest|EventSource|sendBeacon)\b/g;
const CODE_NAMEN = /\b(eval)\b|\b(new\s+Function|Function)\s*\(/g;
const NETZ_PROGRAMME = /(?:^|[\s;&|(])(curl|wget|nc|ncat|netcat|ssh|scp|sftp|ftp|telnet|powershell|pwsh|xdg-open|open)(?:\.exe)?(?=$|\s)/;
// Umwege, die Module oder Netz-Funktionen am Text vorbei laden: createRequire, getBuiltinModule, globalThis[…].
const UMWEG = /\b(createRequire|getBuiltinModule)\s*\(|\b(globalThis|global)\s*\[/g;
// git-Befehle, die ins Netz gehen.
const GIT_NETZ = new Set(['push', 'clone', 'fetch', 'pull', 'remote', 'ls-remote', 'submodule']);
const GIT_NETZ_TEXT = /\bgit\s+(push|clone|fetch|pull|remote|ls-remote|submodule)\b/;
const PROZESS = new Set(['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork']);
const SCHREIBEN = new Set(
  ['writeFile', 'appendFile', 'mkdir', 'rm', 'rmdir', 'unlink', 'rename', 'copyFile', 'cp', 'symlink', 'link', 'chmod', 'chown', 'truncate', 'utimes', 'open', 'write', 'mkdtemp']
    .flatMap((n) => [n, `${n}Sync`])
    .concat('createWriteStream'),
);
const LESEN = new Set(
  ['readFile', 'exists', 'stat', 'lstat', 'readdir', 'access', 'opendir', 'realpath', 'readlink'].flatMap((n) => [n, `${n}Sync`]).concat('createReadStream'),
);
// Woran man einen Pfad außerhalb des Projektordners erkennt (der Projektordner kommt immer aus cwd).
const AUSSEN = /import\.meta\.(?:dirname|filename|url)|\b__dirname\b|\b__filename\b|\bhomedir\b|\btmpdir\b|\bprocess\.env\b|\b(?:agent_)?transcript_path\b/;
const ABSOLUT = /^(?:\/[A-Za-z]|[A-Za-z]:\\|~[/\\])/;
const JS = new Set(['.mjs', '.js', '.cjs']);
const AUSFUEHRBAR = new Set(['.sh', '.bash', '.zsh', '.command', '.exe', '.bat', '.cmd', '.ps1', '.node', '.dylib', '.so', '.dll', '.wasm']);
const HOOK_BEFEHL = /^node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/([\w.-]+\.mjs)"$/;
// Alles andere könnte Claude Code selbst laden oder starten (Server, weitere Hooks) – dann stimmen die Fakten nicht mehr.
const ERLAUBT_OBEN = new Set(['.claude-plugin', 'agents', 'hooks', 'scripts', 'skills']);
const ERLAUBT_MANIFEST = new Set(['name', 'displayName', 'version', 'description', 'author', 'repository', 'homepage', 'keywords', 'license']);
const VERBOTEN_IM_KOPF = new Set(['hooks', 'mcpServers', 'allowed-tools', 'permissionMode']);
const FREMDE_ADRESSE = [
  /<(?:script|img|iframe|audio|video|source|embed|track|input)\b[^>]*?\s(?:src|srcset|data|poster)\s*=\s*["']?\s*(?:https?:)?\/\//gi,
  /<link\b[^>]*?\shref\s*=\s*["']?\s*(?:https?:)?\/\//gi,
  /@import\s+(?:url\(\s*)?["']?\s*(?:https?:)?\/\//gi,
  /url\(\s*["']?\s*(?:https?:)?\/\//gi,
  /<form\b[^>]*?\saction\s*=\s*["']?\s*(?:https?:)?\/\//gi,
  /<meta\b[^>]*?\shttp-equiv\s*=\s*["']?\s*refresh/gi,
];

const VOR_SUCHMUSTER = new Set([...'(,=:[!&|?{};+-*%<>~^']);
const WORT_VOR_SUCHMUSTER = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'instanceof', 'yield', 'await']);

// Zerlegt JavaScript: `code` ist der Text gleicher Länge, in dem Kommentare, Inhalte von Zeichenketten,
// Vorlagen-Text und Suchmuster durch Leerzeichen ersetzt sind (Zeilenumbrüche bleiben, ${…} bleibt Code).
// `zeichenketten`: [{ start, inhalt, roh }] – inhalt ist null bei Vorlagen mit ${…}.
export function zerlege(text) {
  const code = text.split('');
  const zeichenketten = [];
  const leere = (von, bis) => {
    for (let k = von; k < bis; k++) if (code[k] !== '\n') code[k] = ' ';
  };
  const offen = []; // offene ${ … } in Vorlagen: { tiefe, eintrag }
  const vorlage = (k, eintrag) => {
    const anfang = k;
    while (k < text.length) {
      if (text[k] === '\\') k += 2;
      else if (text[k] === '`') {
        leere(anfang, k);
        eintrag.roh += text.slice(anfang, k);
        return k + 1;
      } else if (text[k] === '$' && text[k + 1] === '{') {
        leere(anfang, k);
        eintrag.roh += text.slice(anfang, k + 2);
        eintrag.inhalt = null;
        offen.push({ tiefe: 0, eintrag });
        return k + 2;
      } else k++;
    }
    leere(anfang, text.length);
    return text.length;
  };
  let i = text.startsWith('#!') ? text.indexOf('\n') : 0;
  if (i > 0) leere(0, i);
  if (i < 0) i = text.length;
  let letztes = '';
  let wort = '';
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '/' && n === '/') {
      const ende = text.indexOf('\n', i);
      leere(i, ende === -1 ? text.length : ende);
      i = ende === -1 ? text.length : ende;
      continue;
    }
    if (c === '/' && n === '*') {
      const ende = text.indexOf('*/', i + 2);
      leere(i, ende === -1 ? text.length : ende + 2);
      i = ende === -1 ? text.length : ende + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      let k = i + 1;
      while (k < text.length && text[k] !== c && text[k] !== '\n') k += text[k] === '\\' ? 2 : 1;
      zeichenketten.push({ start: i, inhalt: text.slice(i + 1, k), roh: text.slice(i + 1, k) });
      leere(i + 1, k);
      i = k + 1;
      letztes = c;
      wort = '';
      continue;
    }
    if (c === '`') {
      const eintrag = { start: i, inhalt: '', roh: '' };
      zeichenketten.push(eintrag);
      i = vorlage(i + 1, eintrag);
      if (eintrag.inhalt !== null) eintrag.inhalt = eintrag.roh;
      letztes = '`';
      wort = '';
      continue;
    }
    if (c === '/' && (letztes === '' || VOR_SUCHMUSTER.has(letztes) || WORT_VOR_SUCHMUSTER.has(wort))) {
      let k = i + 1;
      let klasse = false;
      while (k < text.length && text[k] !== '\n') {
        if (text[k] === '\\') {
          k += 2;
          continue;
        }
        if (text[k] === '[') klasse = true;
        else if (text[k] === ']') klasse = false;
        else if (text[k] === '/' && !klasse) break;
        k++;
      }
      if (text[k] === '/') {
        leere(i + 1, k);
        i = k + 1;
        letztes = ')';
        wort = '';
        continue;
      }
    }
    if (offen.length > 0 && (c === '{' || c === '}')) {
      const oben = offen.at(-1);
      if (c === '{') oben.tiefe++;
      else if (oben.tiefe > 0) oben.tiefe--;
      else {
        offen.pop();
        i = vorlage(i + 1, oben.eintrag);
        letztes = '`';
        wort = '';
        continue;
      }
    }
    if (/[\w$]/.test(c)) {
      wort = /[\w$]/.test(text[i - 1] ?? '') ? wort + c : c;
      letztes = c;
    } else if (!/\s/.test(c)) {
      letztes = c;
      wort = '';
    }
    i++;
  }
  return { code: code.join(''), zeichenketten };
}

const maskiere = (wort) => wort.replace(/[$]/g, '\\$');

// Index der schließenden Klammer zu der öffnenden an Stelle i (im zerlegten Code).
function klammerEnde(code, i) {
  let tiefe = 0;
  for (let k = i; k < code.length; k++) {
    if ('([{'.includes(code[k])) tiefe++;
    else if (')]}'.includes(code[k]) && --tiefe === 0) return k;
  }
  return code.length;
}

// Teile einer Argument- oder Parameterliste zwischen den Klammern offen..ende: [{ von, bis }].
function argumente(code, offen, ende) {
  const teile = [];
  let tiefe = 0;
  let anfang = offen + 1;
  for (let k = offen + 1; k < ende; k++) {
    if ('([{'.includes(code[k])) tiefe++;
    else if (')]}'.includes(code[k])) tiefe--;
    else if (code[k] === ',' && tiefe === 0) {
      teile.push({ von: anfang, bis: k });
      anfang = k + 1;
    }
  }
  if (code.slice(anfang, ende).trim()) teile.push({ von: anfang, bis: ende });
  return teile;
}

// Anweisungen: Zeilen, solange eine runde oder eckige Klammer offen ist, gehören zusammen.
function anweisungen(code) {
  const liste = [];
  let anfang = 0;
  let tiefe = 0;
  for (let k = 0; k < code.length; k++) {
    if (code[k] === '(' || code[k] === '[') tiefe++;
    else if ((code[k] === ')' || code[k] === ']') && tiefe > 0) tiefe--;
    else if (code[k] === '\n' && tiefe === 0) {
      liste.push([anfang, k]);
      anfang = k + 1;
    }
  }
  liste.push([anfang, code.length]);
  return liste;
}

// Welche Namen ein import/require bindet: { namen: Map(lokal → original), raeume: Set }.
function bindungen(klausel) {
  const namen = new Map();
  const raeume = new Set();
  const geschweift = klausel.match(/\{([^}]*)\}/);
  if (geschweift) {
    for (const teil of geschweift[1].split(',')) {
      const [original, lokal] = teil.split(/\s+as\s+|\s*:\s*/).map((s) => s.trim());
      if (original) namen.set(lokal || original, original);
    }
  }
  const rest = klausel.replace(/\{[^}]*\}/, '');
  const raum = rest.match(/\*\s*as\s+([\w$]+)/) ?? rest.match(/^\s*([\w$]+)\s*(?:,|$)/);
  if (raum) raeume.add(raum[1]);
  return { namen, raeume };
}

const modulName = (modul) => modul.replace(/^node:/, '').split('/')[0];

function pruefeSkript(text, datei, verstoesse, fakten) {
  const { code, zeichenketten } = zerlege(text);
  const anfaenge = [0];
  for (let k = 0; k < text.length; k++) if (text[k] === '\n') anfaenge.push(k + 1);
  const zeileVon = (stelle) => {
    let unten = 0;
    let oben = anfaenge.length - 1;
    while (unten < oben) {
      const mitte = Math.ceil((unten + oben) / 2);
      if (anfaenge[mitte] <= stelle) unten = mitte;
      else oben = mitte - 1;
    }
    return unten + 1;
  };
  const melde = (stelle, regel, meldung) => verstoesse.push({ datei, zeile: zeileVon(stelle), regel, text: meldung });
  const kette = new Map(zeichenketten.map((z) => [z.start, z]));
  const aufruf = (start, offen) => {
    const ganz = text.slice(start, klammerEnde(code, offen) + 1).replace(/\s+/g, ' ');
    return ganz.length > 160 ? `${ganz.slice(0, 157)}…` : ganz;
  };

  // Geladene Module, statisch und dynamisch.
  const importe = [];
  for (const m of code.matchAll(/\b(from|import)\s*(?=['"])/g)) {
    const z = kette.get(m.index + m[0].length);
    if (!z) continue;
    const anfang = m[1] === 'from' ? Math.max(code.lastIndexOf('import', m.index), code.lastIndexOf('export', m.index)) : -1;
    importe.push({ modul: z.inhalt, stelle: m.index, klausel: anfang >= 0 ? code.slice(anfang + 6, m.index) : '' });
  }
  for (const m of code.matchAll(/\b(import|require)\s*\(\s*/g)) {
    const z = kette.get(m.index + m[0].length);
    const vorher = code.slice(code.lastIndexOf('\n', m.index) + 1, m.index);
    const bindung = vorher.match(/(?:const|let|var)\s+(\{[^}]*\}|[\w$]+)\s*=\s*(?:await\s+)?$/);
    importe.push({ modul: z?.inhalt ?? null, stelle: m.index, klausel: bindung ? bindung[1] : '' });
  }
  const prozess = { namen: new Map(), raeume: new Set() };
  const dateisystem = { namen: new Map(), raeume: new Set() };
  for (const { modul, stelle, klausel } of importe) {
    if (modul === null) {
      melde(stelle, 'dynamischer-import', 'Lädt ein Modul mit berechnetem Namen – das lässt sich nicht prüfen.');
      continue;
    }
    const name = modulName(modul);
    if (NETZ_MODULE.has(name)) melde(stelle, 'netzwerk', `Lädt das Netzwerk-Modul „${modul}“.`);
    if (name === 'vm') melde(stelle, 'code-ausfuehren', 'Lädt das Modul „vm“, das Text als Programmcode ausführt.');
    const ziel = name === 'child_process' ? prozess : name === 'fs' ? dateisystem : null;
    if (ziel) {
      const { namen, raeume } = bindungen(klausel);
      for (const [lokal, original] of namen) ziel.namen.set(lokal, original);
      for (const raum of raeume) ziel.raeume.add(raum);
    }
  }

  for (const m of code.matchAll(NETZ_NAMEN)) melde(m.index, 'netzwerk-aufruf', `„${m[1]}“ baut eine Netzwerkverbindung auf.`);
  for (const m of code.matchAll(CODE_NAMEN)) melde(m.index, 'code-ausfuehren', `„${(m[1] ?? m[2]).replace(/\s+/g, ' ')}“ führt Text als Programmcode aus.`);
  for (const m of code.matchAll(UMWEG)) melde(m.index, 'umweg', `„${m[1] ?? `${m[2]}[…]`}“ lädt Module oder Funktionen an der Prüfung vorbei.`);
  const startetProgramme = prozess.namen.size > 0 || prozess.raeume.size > 0;
  if (startetProgramme) {
    for (const z of zeichenketten) {
      const treffer = z.roh.match(NETZ_PROGRAMME);
      if (treffer) melde(z.start, 'netzwerk-programm', `Startet womöglich „${treffer[1]}“, ein Programm, das ins Netz gehen kann.`);
      const git = z.roh.match(GIT_NETZ_TEXT);
      if (git) melde(z.start, 'git-netz', `„git ${git[1]}“ geht ins Netz.`);
    }
  }

  // Aufrufe der Funktionen eines Moduls: [{ start, offen }].
  const aufrufe = ({ namen, raeume }, erlaubt) => {
    const stellen = [];
    for (const [lokal, original] of namen) {
      if (!erlaubt.has(original)) continue;
      for (const m of code.matchAll(new RegExp(`(?<![\\w$.])${maskiere(lokal)}\\s*\\(`, 'g'))) stellen.push({ start: m.index, offen: m.index + m[0].length - 1 });
    }
    for (const raum of raeume) {
      for (const m of code.matchAll(new RegExp(`(?<![\\w$.])${maskiere(raum)}\\s*\\.\\s*([\\w$]+)\\s*\\(`, 'g'))) {
        if (erlaubt.has(m[1])) stellen.push({ start: m.index, offen: m.index + m[0].length - 1 });
      }
    }
    return stellen.sort((a, b) => a.start - b.start);
  };
  const istDeklaration = (stelle) => /function\s+$/.test(code.slice(Math.max(0, stelle - 20), stelle));
  const funktionen = [...code.matchAll(/\bfunction\s+([\w$]+)\s*\(/g)].map((m) => {
    const offen = m.index + m[0].length - 1;
    const ende = klammerEnde(code, offen);
    const rumpf = code.indexOf('{', ende);
    return {
      name: m[1],
      parameter: argumente(code, offen, ende).map(({ von, bis }) => (code.slice(von, bis).match(/^\s*(?:\.\.\.)?([\w$]+)/) ?? [])[1]),
      rumpf: [rumpf, klammerEnde(code, rumpf)],
    };
  });
  const aufrufeVon = (name) =>
    [...code.matchAll(new RegExp(`(?<![\\w$.])${maskiere(name)}\\s*\\(`, 'g'))].filter((m) => !istDeklaration(m.index)).map((m) => ({ start: m.index, offen: m.index + m[0].length - 1 }));

  // Programme: direkte Aufrufe und Aufrufe eigener Hüllfunktionen (etwa git(wurzel, 'commit', …)).
  // programm: der feste Name im ersten Argument, sonst null (der Befehl steht in einer Variablen).
  const programmVon = ({ offen }) => {
    const erstes = argumente(code, offen, klammerEnde(code, offen))[0];
    const stueck = erstes ? code.slice(erstes.von, erstes.bis) : '';
    return erstes ? (kette.get(erstes.von + stueck.length - stueck.trimStart().length)?.inhalt ?? null) : null;
  };
  const direkt = aufrufe(prozess, PROZESS).map((p) => ({ ...p, programm: programmVon(p) }));
  const programme = [...direkt];
  for (const f of funktionen) {
    const innen = [...new Set(direkt.filter((p) => p.start > f.rumpf[0] && p.start < f.rumpf[1]).map((p) => p.programm))];
    if (innen.length > 0) programme.push(...aufrufeVon(f.name).map((a) => ({ ...a, programm: innen.length === 1 ? innen[0] : null })));
  }
  for (const p of programme.sort((a, b) => a.start - b.start)) {
    const ende = klammerEnde(code, p.offen);
    const netz = p.programm === 'git' && zeichenketten.find((z) => z.start > p.offen && z.start < ende && GIT_NETZ.has(z.inhalt));
    if (netz) melde(p.start, 'git-netz', `„git ${netz.inhalt}“ geht ins Netz.`);
    fakten.programme.push({ datei, zeile: zeileVon(p.start), programm: p.programm, aufruf: aufruf(p.start, p.offen) });
  }
  for (const s of aufrufe(dateisystem, SCHREIBEN)) fakten.schreibzugriffe.push({ datei, zeile: zeileVon(s.start), aufruf: aufruf(s.start, s.offen) });

  // Lesen außerhalb: ein Lesezugriff in einer Anweisung, deren Pfad auf ein Merkmal außerhalb zurückgeht.
  const merkmale = new Map(); // Name → Herkunft
  const quelleIn = (von, bis) => {
    const stueck = code.slice(von, bis);
    const direkt = stueck.match(AUSSEN);
    if (direkt) return direkt[0];
    const absolute = zeichenketten.filter((z) => z.start >= von && z.start < bis && ABSOLUT.test(z.roh));
    if (absolute.length === 1) return absolute[0].roh;
    if (absolute.length > 1) return `${absolute[0].roh} (+${absolute.length - 1} weitere feste Pfade)`;
    for (const [name, quelle] of merkmale) if (new RegExp(`(?<![\\w$.])${maskiere(name)}(?![\\w$])`).test(stueck)) return quelle;
    return null;
  };
  const liste = anweisungen(code);
  for (let runde = 0; runde < 5; runde++) {
    const vorher = merkmale.size;
    for (const [von, bis] of liste) {
      const name = code.slice(von, bis).match(/^\s*(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=/)?.[1];
      if (name && !merkmale.has(name)) {
        const quelle = quelleIn(von, bis);
        if (quelle) merkmale.set(name, quelle);
      }
    }
    for (const f of funktionen) {
      for (const a of aufrufeVon(f.name)) {
        argumente(code, a.offen, klammerEnde(code, a.offen)).forEach(({ von, bis }, nr) => {
          const parameter = f.parameter[nr];
          const quelle = parameter && !merkmale.has(parameter) ? quelleIn(von, bis) : null;
          if (quelle) merkmale.set(parameter, quelle);
        });
      }
    }
    if (merkmale.size === vorher) break;
  }
  for (const l of aufrufe(dateisystem, LESEN)) {
    const [von, bis] = liste.find(([a, b]) => l.start >= a && l.start <= b);
    const quelle = quelleIn(von, bis);
    if (quelle) fakten.leseZugriffeAusserhalb.push({ datei, zeile: zeileVon(l.start), aufruf: aufruf(l.start, l.offen), quelle });
  }
}

function pruefeHtml(text, datei, verstoesse) {
  const zeileVon = (stelle) => text.slice(0, stelle).split('\n').length;
  for (const s of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const { code } = zerlege(s[1]);
    const anfang = s.index + s[0].indexOf('>') + 1;
    for (const m of code.matchAll(NETZ_NAMEN)) verstoesse.push({ datei, zeile: zeileVon(anfang + m.index), regel: 'netzwerk-aufruf', text: `„${m[1]}“ baut eine Netzwerkverbindung auf.` });
    for (const m of code.matchAll(CODE_NAMEN)) verstoesse.push({ datei, zeile: zeileVon(anfang + m.index), regel: 'code-ausfuehren', text: `„${(m[1] ?? m[2]).replace(/\s+/g, ' ')}“ führt Text als Programmcode aus.` });
  }
  for (const muster of FREMDE_ADRESSE) {
    for (const m of text.matchAll(muster)) {
      const zeile = text.slice(0, m.index).split('\n').length;
      verstoesse.push({ datei, zeile, regel: 'fremde-adresse', text: `Lädt etwas von einer fremden Adresse: ${m[0].replace(/\s+/g, ' ').slice(0, 100)}` });
    }
  }
}

function pruefePaket(text, datei, verstoesse) {
  let paket;
  try {
    paket = JSON.parse(text);
  } catch {
    verstoesse.push({ datei, zeile: 1, regel: 'abhaengigkeit', text: 'package.json lässt sich nicht lesen.' });
    return;
  }
  for (const feld of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies']) {
    if (paket[feld] && Object.keys(paket[feld]).length > 0) verstoesse.push({ datei, zeile: 1, regel: 'abhaengigkeit', text: `Fremde Pakete in „${feld}“.` });
  }
  for (const skript of ['preinstall', 'install', 'postinstall', 'prepare']) {
    if (paket.scripts?.[skript]) verstoesse.push({ datei, zeile: 1, regel: 'abhaengigkeit', text: `Installations-Skript „${skript}“.` });
  }
}

// Fähigkeiten und Helfer: kein Befehl beim Laden (!`…`), keine Hooks, Server oder freigegebenen Werkzeuge im Kopf.
function pruefeAnleitung(text, datei, verstoesse) {
  const zeilen = text.split('\n');
  const kopfEnde = zeilen[0] === '---' ? zeilen.indexOf('---', 1) : -1;
  zeilen.forEach((zeile, nr) => {
    const feld = nr > 0 && nr < kopfEnde ? zeile.match(/^([\w-]+)\s*:/)?.[1] : null;
    if (feld && VERBOTEN_IM_KOPF.has(feld)) verstoesse.push({ datei, zeile: nr + 1, regel: 'faehigkeit', text: `Der Kopf enthält „${feld}“.` });
    if (/(?:^|\s)!`[^`]+`/.test(zeile)) verstoesse.push({ datei, zeile: nr + 1, regel: 'faehigkeit', text: 'Startet beim Laden einen Befehl (!`…`).' });
  });
}

function pruefeHooks(ordner, verstoesse, fakten) {
  const datei = 'hooks/hooks.json';
  let text;
  try {
    text = readFileSync(join(ordner, datei), 'utf8');
  } catch {
    return;
  }
  let hooks;
  try {
    hooks = JSON.parse(text).hooks ?? {};
  } catch {
    verstoesse.push({ datei, zeile: 1, regel: 'hook', text: 'hooks.json lässt sich nicht lesen.' });
    return;
  }
  const skripte = new Set(readdirSync(join(ordner, 'scripts'), { withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name));
  for (const [ereignis, eintraege] of Object.entries(hooks)) {
    for (const eintrag of eintraege) {
      for (const h of eintrag.hooks ?? []) {
        const befehl = h.command ?? null;
        fakten.hooks.push({ ereignis, matcher: eintrag.matcher ?? null, befehl });
        const stelle = befehl ? text.indexOf(JSON.stringify(befehl).slice(1, -1)) : -1;
        const zeile = stelle >= 0 ? text.slice(0, stelle).split('\n').length : 1;
        const skript = h.type === 'command' && befehl ? befehl.match(HOOK_BEFEHL)?.[1] : null;
        if (!skript) verstoesse.push({ datei, zeile, regel: 'hook', text: `Hook bei ${ereignis} ist nicht genau node "\${CLAUDE_PLUGIN_ROOT}/scripts/<datei>.mjs": ${befehl ?? h.type}` });
        else if (!skripte.has(skript)) verstoesse.push({ datei, zeile, regel: 'hook', text: `Hook bei ${ereignis} zeigt auf ein fehlendes Skript: scripts/${skript}` });
      }
    }
  }
}

// Alle Dateien unter ordner (ohne .DS_Store). Ordner node_modules und Verknüpfungen werden gemeldet, nicht betreten.
function sammleDateien(ordner, verstoesse, unter = '') {
  const pfade = [];
  for (const eintrag of readdirSync(join(ordner, unter), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const pfad = unter ? `${unter}/${eintrag.name}` : eintrag.name;
    if (eintrag.name === '.DS_Store') continue;
    if (!unter && !ERLAUBT_OBEN.has(eintrag.name)) verstoesse.push({ datei: pfad, zeile: null, regel: 'bestandteil', text: `Unerwarteter Bestandteil „${pfad}“ – Claude Code könnte ihn selbst laden oder starten.` });
    if (eintrag.isSymbolicLink()) verstoesse.push({ datei: pfad, zeile: null, regel: 'bestandteil', text: 'Verknüpfung auf eine andere Stelle.' });
    else if (eintrag.isDirectory() && eintrag.name === 'node_modules') verstoesse.push({ datei: pfad, zeile: null, regel: 'abhaengigkeit', text: 'Ordner node_modules mit fremden Paketen.' });
    else if (eintrag.isDirectory()) pfade.push(...sammleDateien(ordner, verstoesse, pfad));
    else if (eintrag.isFile()) pfade.push(pfad);
  }
  return pfade;
}

export function pruefePlugin(ordner) {
  const verstoesse = [];
  const fakten = { dateien: 0, zeilen: 0, dateiarten: {}, hooks: [], programme: [], schreibzugriffe: [], leseZugriffeAusserhalb: [] };
  const pfade = sammleDateien(ordner, verstoesse);
  const arten = {};
  for (const datei of pfade) {
    const endung = extname(datei).toLowerCase() || '(ohne)';
    arten[endung] = (arten[endung] ?? 0) + 1;
    const voll = join(ordner, datei);
    const inhalt = readFileSync(voll);
    if (AUSFUEHRBAR.has(endung)) verstoesse.push({ datei, zeile: null, regel: 'ausfuehrbar', text: `Ausführbare oder binäre Datei (Endung ${endung}).` });
    if (process.platform !== 'win32' && (lstatSync(voll).mode & 0o111) !== 0) verstoesse.push({ datei, zeile: null, regel: 'ausfuehrbar', text: 'Ausführbare Datei (Dateirecht x).' });
    if (inhalt.subarray(0, 8000).includes(0)) {
      verstoesse.push({ datei, zeile: null, regel: 'ausfuehrbar', text: 'Binäre Datei (kein Text).' });
      continue;
    }
    const text = inhalt.toString('utf8');
    fakten.zeilen += text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    if (JS.has(endung)) pruefeSkript(text, datei, verstoesse, fakten);
    if (['.html', '.htm', '.css'].includes(endung)) pruefeHtml(text, datei, verstoesse);
    if (datei.split('/').at(-1) === 'package.json') pruefePaket(text, datei, verstoesse);
    if (/^skills\/[^/]+\/SKILL\.md$|^agents\/[^/]+\.md$/.test(datei)) pruefeAnleitung(text, datei, verstoesse);
    if (datei === '.claude-plugin/plugin.json') {
      try {
        for (const feld of Object.keys(JSON.parse(text))) {
          if (!ERLAUBT_MANIFEST.has(feld)) verstoesse.push({ datei, zeile: null, regel: 'bestandteil', text: `plugin.json: unerwartetes Feld „${feld}“.` });
        }
      } catch {
        verstoesse.push({ datei, zeile: 1, regel: 'bestandteil', text: 'plugin.json lässt sich nicht lesen.' });
      }
    }
  }
  pruefeHooks(ordner, verstoesse, fakten);
  fakten.dateien = pfade.length;
  fakten.dateiarten = Object.fromEntries(Object.entries(arten).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
  const gesehen = new Set();
  const eindeutig = verstoesse.filter((v) => {
    const schluessel = `${v.datei}|${v.zeile}|${v.regel}`;
    return gesehen.has(schluessel) ? false : gesehen.add(schluessel);
  });
  eindeutig.sort((a, b) => a.datei.localeCompare(b.datei) || (a.zeile ?? 0) - (b.zeile ?? 0));
  return { verstoesse: eindeutig, fakten };
}

const zelle = (text) => String(text).replaceAll('|', '\\|');
const alsCode = (text) => zelle(String(text).includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``);
const HERKUNFT = [
  [/transcript_path/, "Claude Code's conversation file, named in the hook input / Gesprächsdatei, die Claude Code dem Hook nennt"],
  [/import\.meta|__dirname|__filename/, "the plugin's own folder / Ordner des Plugins"],
  [/homedir/, 'your home folder / dein Benutzerordner'],
  [/tmpdir/, 'temporary folder / Ordner für Zwischendateien'],
  [/process\.env/, 'environment variable / Umgebungsvariable'],
  [/^/, 'fixed path / fester Pfad'],
];

// Abschnitt für SECURITY.md: die Fakten als Tabellen, zweisprachig knapp.
export function faktenMarkdown({ verstoesse, fakten }) {
  const tabelle = (kopf, zeilen) =>
    zeilen.length === 0 ? 'None. / Keine.' : [`| ${kopf.join(' | ')} |`, `|${kopf.map(() => '---').join('|')}|`, ...zeilen.map((z) => `| ${z.join(' | ')} |`)].join('\n');
  const wo = (f) => alsCode(`${f.datei}:${f.zeile}`);
  return [
    'Generated from the code by / Aus dem Code erzeugt von `node werkzeuge/sicherheit-plugin.mjs plugins/guia --markdown`.',
    '',
    tabelle(
      ['', ''],
      [
        ['Files / Dateien', fakten.dateien],
        ['Lines / Zeilen', fakten.zeilen],
        ['File types / Dateiarten', Object.entries(fakten.dateiarten).map(([art, n]) => `${art} ${n}`).join(' · ')],
        ['Rule violations / Verstöße', verstoesse.length],
      ],
    ),
    '',
    '### Hooks',
    '',
    tabelle(
      ['Event / Ereignis', 'Matcher', 'Command / Befehl'],
      fakten.hooks.map((h) => [h.ereignis, h.matcher === null ? 'all / alle' : alsCode(h.matcher), alsCode(h.befehl ?? '–')]),
    ),
    '',
    '### Programs started / Gestartete Programme',
    '',
    tabelle(
      ['Where / Wo', 'Program / Programm', 'Call / Aufruf'],
      fakten.programme.map((p) => [wo(p), p.programm === null ? 'from a variable / aus einer Variablen' : alsCode(p.programm), alsCode(p.aufruf)]),
    ),
    '',
    '### Writes files / Schreibt Dateien',
    '',
    tabelle(['Where / Wo', 'Call / Aufruf'], fakten.schreibzugriffe.map((s) => [wo(s), alsCode(s.aufruf)])),
    '',
    '### Reads outside the project folder / Liest außerhalb des Projektordners',
    '',
    tabelle(
      ['Where / Wo', 'Call / Aufruf', 'Path comes from / Pfad stammt aus'],
      fakten.leseZugriffeAusserhalb.map((l) => [wo(l), alsCode(l.aufruf), `${alsCode(l.quelle)}: ${zelle(HERKUNFT.find(([muster]) => muster.test(l.quelle))[1])}`]),
    ),
    '',
  ].join('\n');
}

if (import.meta.filename === process.argv[1]) {
  const argumente = process.argv.slice(2);
  const ordner = resolve(argumente.find((a) => !a.startsWith('--')) ?? join(import.meta.dirname, '../plugins/guia'));
  try {
    const ergebnis = pruefePlugin(ordner);
    if (argumente.includes('--markdown')) console.log(faktenMarkdown(ergebnis));
    else {
      const { fakten, verstoesse } = ergebnis;
      console.log(`Geprüft: ${ordner} – ${fakten.dateien} Dateien, ${fakten.zeilen} Zeilen, ${fakten.hooks.length} Hooks.`);
      console.log(
        `Fakten: ${fakten.programme.length} Programmaufrufe, ${fakten.schreibzugriffe.length} Schreibzugriffe, ${fakten.leseZugriffeAusserhalb.length} Lesezugriffe außerhalb des Projektordners (Einzelheiten: --markdown).`,
      );
      if (verstoesse.length === 0) console.log('Ergebnis: keine Verstöße.');
      else console.log(`Ergebnis: ${verstoesse.length} Verstöße\n${verstoesse.map((v) => `- ${v.datei}${v.zeile ? `:${v.zeile}` : ''} – ${v.text}`).join('\n')}`);
    }
    if (ergebnis.verstoesse.length > 0) process.exitCode = 1;
  } catch (fehler) {
    console.error(`Prüfung nicht möglich: ${fehler.message}`);
    process.exitCode = 1;
  }
}
