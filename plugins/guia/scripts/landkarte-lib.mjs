// Landkarte: liest aus einem Projekt die Fakten aus (Dateien, Typen, Zeilen, Verknüpfungen)
// und führt sie mit den geschriebenen Beschreibungen zusammen.
// Fakten kommen aus festem Code, Beschreibungen vom Sprachmodell – so kann die Karte bei
// Zahlen und Verknüpfungen nichts erfinden.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

const ERZEUGT_BEREICH = 'Automatisch erzeugt';
const ERZEUGT_AUFGABE = 'Wird vom Rechner selbst geführt und nie von Hand geändert.';
const MAX_BEREICHE = 8; // so viele Farben hat die Karte
const MAX_GROESSE = 2 * 1024 * 1024; // größere Dateien werden nicht gelesen

// [Name, Erklärung für Laien, Endungen oder ganze Dateinamen, hat keinen lesbaren Text]
const TYPEN = [
  ['JavaScript', 'Abläufe: was passiert, wenn man etwas anklickt, eingibt oder abschickt.', ['.js', '.mjs', '.cjs', '.jsx']],
  ['TypeScript', 'Abläufe wie bei JavaScript, mit zusätzlichen Angaben, die Fehler früh auffangen.', ['.ts', '.tsx', '.mts', '.cts']],
  ['Python', 'Abläufe und Berechnungen, oft für die Arbeit im Hintergrund.', ['.py']],
  ['HTML', 'Das Gerüst der Seiten: was wo steht.', ['.html', '.htm']],
  ['CSS', 'Das Aussehen: Farben, Abstände, Schrift.', ['.css', '.scss', '.sass', '.less']],
  ['Vue', 'Bausteine der Oberfläche, in denen Gerüst, Aussehen und Ablauf zusammenstehen.', ['.vue']],
  ['Svelte', 'Bausteine der Oberfläche, in denen Gerüst, Aussehen und Ablauf zusammenstehen.', ['.svelte']],
  ['JSON', 'Angaben in fester Form: Einstellungen oder gespeicherte Inhalte.', ['.json', '.jsonc']],
  ['Einstellungen', 'Stellschrauben: legen fest, wie sich Programm und Werkzeuge verhalten.',
    ['.yml', '.yaml', '.toml', '.ini', '.cfg', '.conf', '.env', '.gitignore', '.gitattributes', '.editorconfig', '.npmrc', '.nvmrc', '.prettierrc', '.eslintrc', 'Dockerfile', 'Procfile']],
  ['Text', 'Erklärungen und Notizen für Menschen.', ['.md', '.mdx', '.txt', '.rst', 'LICENSE']],
  ['SQL', 'Anweisungen an die Datenbank: was gespeichert und abgefragt wird.', ['.sql']],
  ['Shell', 'Kleine Hilfsbefehle für den Rechner.', ['.sh', '.bash', '.zsh', '.command', '.bat', '.ps1', 'Makefile']],
  ['Go', 'Abläufe und Berechnungen.', ['.go']],
  ['Rust', 'Abläufe und Berechnungen.', ['.rs']],
  ['Java', 'Abläufe und Berechnungen.', ['.java']],
  ['Kotlin', 'Abläufe und Berechnungen.', ['.kt', '.kts']],
  ['Swift', 'Abläufe und Berechnungen.', ['.swift']],
  ['C#', 'Abläufe und Berechnungen.', ['.cs']],
  ['PHP', 'Abläufe und Berechnungen, meist auf dem Server.', ['.php']],
  ['Ruby', 'Abläufe und Berechnungen.', ['.rb']],
  ['C/C++', 'Abläufe und Berechnungen, nah am Rechner.', ['.c', '.h', '.cpp', '.hpp', '.cc']],
  ['Bild', 'Bilder und Symbole.', ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.avif', '.bmp'], true],
  ['Schrift', 'Schriftarten für die Darstellung.', ['.woff', '.woff2', '.ttf', '.otf'], true],
  ['Ton und Film', 'Ton- und Filmdateien.', ['.mp3', '.wav', '.ogg', '.mp4', '.webm', '.mov'], true],
  ['Dokument', 'Fertige Dokumente zum Ansehen.', ['.pdf'], true],
];
const SONSTIGE = ['Sonstige', 'Dateien, die in keine der anderen Gruppen passen.'];

const ERZEUGTE_DATEIEN = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'bun.lock', 'poetry.lock', 'Pipfile.lock',
  'uv.lock', 'Cargo.lock', 'composer.lock', 'Gemfile.lock', 'go.sum',
]);

// Ordner und Dateien, die nicht zum Programm selbst gehören.
const FREMDE_ORDNER = new Set([
  'node_modules', '.git', '.guia', '.lotse','__pycache__', '.venv', 'venv', '.next', '.nuxt', '.svelte-kit',
  '.pytest_cache', '.mypy_cache', '.ruff_cache', '.cache', '.idea', '.vscode', 'coverage', 'dist', 'build',
  'playwright-report', 'test-results',
]);
const FREMDE_DATEIEN = new Set(['.DS_Store', 'Thumbs.db', 'LANDKARTE.html']);

const NODE_EINGEBAUT = new Set([
  'assert', 'buffer', 'child_process', 'cluster', 'crypto', 'dgram', 'dns', 'events', 'fs', 'http', 'http2',
  'https', 'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'querystring', 'readline', 'stream',
  'string_decoder', 'test', 'timers', 'tls', 'tty', 'url', 'util', 'v8', 'vm', 'worker_threads', 'zlib',
]);
const PYTHON_EINGEBAUT = new Set([
  '__future__', 'abc', 'argparse', 'asyncio', 'base64', 'bisect', 'builtins', 'calendar', 'collections',
  'concurrent', 'configparser', 'contextlib', 'copy', 'csv', 'dataclasses', 'datetime', 'decimal', 'doctest',
  'email', 'enum', 'fractions', 'ftplib', 'functools', 'getpass', 'glob', 'hashlib', 'heapq', 'html', 'http',
  'imaplib', 'importlib', 'inspect', 'io', 'itertools', 'json', 'locale', 'logging', 'math', 'multiprocessing',
  'numbers', 'operator', 'os', 'pathlib', 'pdb', 'pickle', 'pkgutil', 'platform', 'pprint', 'queue', 'random',
  're', 'secrets', 'shelve', 'shutil', 'signal', 'site', 'smtplib', 'socket', 'sqlite3', 'ssl', 'statistics',
  'string', 'struct', 'subprocess', 'sys', 'tempfile', 'textwrap', 'threading', 'time', 'timeit', 'tkinter',
  'tomllib', 'traceback', 'turtle', 'types', 'typing', 'unittest', 'urllib', 'uuid', 'venv', 'warnings',
  'weakref', 'webbrowser', 'xml', 'zipfile', 'zoneinfo',
]);

const JS_ENDUNGEN = ['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.mts', '.cts', '.json', '.vue', '.svelte'];
const TS_STATT_JS = { '.js': ['.ts', '.tsx'], '.mjs': ['.mts'], '.cjs': ['.cts'], '.jsx': ['.tsx'] };

function endung(pfad) {
  const name = posix.basename(pfad);
  const punkt = name.lastIndexOf('.');
  return punkt <= 0 ? '' : name.slice(punkt).toLowerCase();
}

export function typVon(pfad) {
  const name = posix.basename(pfad);
  const end = endung(pfad);
  // Dateien wie ".gitignore" oder ".env.local" haben keine Endung im üblichen Sinn.
  const anfang = name.startsWith('.') ? `.${name.split('.')[1]}` : null;
  for (const [typ, erklaerung, merkmale, binaer = false] of TYPEN) {
    if (merkmale.includes(name) || (end && merkmale.includes(end)) || (anfang && merkmale.includes(anfang))) {
      return { name: typ, erklaerung, binaer };
    }
  }
  return { name: SONSTIGE[0], erklaerung: SONSTIGE[1], binaer: false };
}

function gehoertNichtDazu(pfad) {
  const teile = pfad.split('/');
  return FREMDE_DATEIEN.has(teile.at(-1)) || teile.slice(0, -1).some((teil) => FREMDE_ORDNER.has(teil));
}

function laufeDurch(wurzel, unterordner = '') {
  const pfade = [];
  for (const eintrag of readdirSync(join(wurzel, unterordner), { withFileTypes: true })) {
    const pfad = unterordner ? `${unterordner}/${eintrag.name}` : eintrag.name;
    if (eintrag.isDirectory()) {
      if (!FREMDE_ORDNER.has(eintrag.name)) pfade.push(...laufeDurch(wurzel, pfad));
    } else if (eintrag.isFile()) {
      pfade.push(pfad);
    }
  }
  return pfade;
}

// Alle Dateien des Projekts. Gibt es eine Versionsverwaltung, zählt, was sie kennt oder kennen würde.
function listeDateien(wurzel) {
  let pfade;
  try {
    const ausgabe = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      cwd: wurzel,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      maxBuffer: 64 * 1024 * 1024,
    });
    pfade = ausgabe.split('\0').filter(Boolean);
  } catch {
    pfade = laufeDurch(wurzel);
  }
  return [...new Set(pfade)]
    .filter((pfad) => !gehoertNichtDazu(pfad))
    .filter((pfad) => {
      try {
        return statSync(join(wurzel, pfad)).isFile();
      } catch {
        return false;
      }
    })
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function alleTreffer(text, muster) {
  return [...text.matchAll(muster)].map((treffer) => treffer[1]);
}

// Entfernt Kommentare aus JavaScript. Text in Anführungszeichen bleibt unangetastet,
// damit etwa '/*' oder 'https://…' nicht für einen Kommentar gehalten wird.
function ohneJsKommentare(text) {
  let ergebnis = '';
  let i = 0;
  while (i < text.length) {
    const zeichen = text[i];
    const naechstes = text[i + 1];
    if (zeichen === '"' || zeichen === "'" || zeichen === '`') {
      let ende = i + 1;
      while (ende < text.length && text[ende] !== zeichen) {
        if (text[ende] === '\\') ende++;
        if (zeichen !== '`' && text[ende] === '\n') break;
        ende++;
      }
      ergebnis += text.slice(i, ende + 1);
      i = ende + 1;
    } else if (zeichen === '/' && naechstes === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (zeichen === '/' && naechstes === '*') {
      const ende = text.indexOf('*/', i + 2);
      i = ende === -1 ? text.length : ende + 2;
    } else {
      ergebnis += zeichen;
      i++;
    }
  }
  return ergebnis;
}

const JS_MUSTER = [
  /\bimport\s+(?:[\w*${},\s]+?\s+from\s+)?['"]([^'"\n]+)['"]/g,
  /\bexport\s+[\w*${},\s]+?\s+from\s+['"]([^'"\n]+)['"]/g,
  /\brequire\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  /\bimport\(\s*['"]([^'"\n]+)['"]\s*\)/g,
];

function ersterVorhandener(kandidaten, vorhanden) {
  return kandidaten.find((kandidat) => vorhanden.has(kandidat)) ?? null;
}

function jsKandidaten(basis) {
  const end = endung(basis);
  return [
    basis,
    ...(TS_STATT_JS[end] ?? []).map((neu) => basis.slice(0, -end.length) + neu),
    ...JS_ENDUNGEN.map((e) => basis + e),
    ...JS_ENDUNGEN.map((e) => `${basis}/index${e}`),
  ];
}

// Wohin zeigt ein import in JavaScript oder TypeScript? Auf eine eigene Datei, einen fremden Baustein oder nichts.
function loeseJs(ziel, von, vorhanden) {
  if (ziel.startsWith('.')) {
    return { lokal: ersterVorhandener(jsKandidaten(posix.normalize(posix.join(posix.dirname(von), ziel))), vorhanden) };
  }
  if (ziel.startsWith('/') || /^[@~]\//.test(ziel)) {
    const rest = ziel.replace(/^[@~]?\//, '');
    const wurzeln = ziel.startsWith('/') ? ['', 'public/', 'src/'] : ['src/', ''];
    return { lokal: ersterVorhandener(wurzeln.flatMap((w) => jsKandidaten(w + rest)), vorhanden) };
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(ziel)) return {}; // node:fs, https://…
  const teile = ziel.split('/');
  if (NODE_EINGEBAUT.has(teile[0])) return {};
  return { fremd: ziel.startsWith('@') ? teile.slice(0, 2).join('/') : teile[0] };
}

// Wohin zeigt ein Verweis in HTML oder CSS? Nur eigene Dateien zählen.
function loeseWebpfad(ziel, von, vorhanden) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ziel)) return null;
  const sauber = ziel.split(/[?#]/)[0];
  if (!sauber) return null;
  const basen = sauber.startsWith('/')
    ? [sauber.slice(1), `public/${sauber.slice(1)}`, `static/${sauber.slice(1)}`]
    : [posix.normalize(posix.join(posix.dirname(von), sauber))];
  return ersterVorhandener(basen.flatMap((b) => [b, `${b}/index.html`, `${b}.html`]), vorhanden);
}

function pythonModul(basis, teile, vorhanden) {
  const pfad = posix.normalize(posix.join(basis, ...teile));
  return { pfad, datei: ersterVorhandener([`${pfad}.py`, `${pfad}/__init__.py`], vorhanden) };
}

function liesPython(text, von, vorhanden) {
  const lokal = [];
  const fremd = [];
  const zeilen = text.replace(/#.*$/gm, '');
  const absolut = (modul) => {
    const teile = modul.split('.');
    for (const wurzel of ['.', posix.dirname(von), 'src']) {
      const { datei } = pythonModul(wurzel, teile, vorhanden);
      if (datei) return datei;
    }
    if (!PYTHON_EINGEBAUT.has(teile[0])) fremd.push(teile[0]);
    return null;
  };
  for (const liste of alleTreffer(zeilen, /^[ \t]*import[ \t]+(.+)$/gm)) {
    for (const eintrag of liste.split(',')) {
      const modul = eintrag.trim().split(/\s+as\s+/)[0];
      if (/^[\w.]+$/.test(modul)) lokal.push(absolut(modul));
    }
  }
  for (const [, punkte, modul, namen] of zeilen.matchAll(/^[ \t]*from[ \t]+(\.*)([\w.]*)[ \t]+import[ \t]+(.+)$/gm)) {
    const teile = modul ? modul.split('.') : [];
    let gefunden;
    if (punkte) {
      let basis = posix.dirname(von);
      for (let i = 1; i < punkte.length; i++) basis = posix.dirname(basis);
      gefunden = pythonModul(basis, teile, vorhanden);
    } else {
      const datei = absolut(modul);
      if (!datei) continue;
      gefunden = { pfad: datei.replace(/(\/__init__)?\.py$/, ''), datei };
    }
    // Ein importierter Name kann selbst eine Datei sein ("from . import helfer").
    // Nur wenn nicht, kommt er aus dem Modul selbst.
    const einzelne = namen.replace(/[()]/g, '').split(',').map((name) => name.trim().split(/\s+as\s+/)[0]).filter((name) => /^\w+$/.test(name));
    let ausModulSelbst = einzelne.length === 0; // z. B. bei einer Liste über mehrere Zeilen
    for (const name of einzelne) {
      const unter = pythonModul(gefunden.pfad, [name], vorhanden).datei;
      if (unter) lokal.push(unter);
      else ausModulSelbst = true;
    }
    if (ausModulSelbst) lokal.push(gefunden.datei);
  }
  return { lokal, fremd };
}

// Liest aus dem Inhalt einer Datei, welche anderen Dateien und fremden Bausteine sie benutzt.
function liesVerknuepfungen(text, pfad, typ, vorhanden) {
  let lokal = [];
  let fremd = [];
  const js = (inhalt) => {
    for (const ziel of JS_MUSTER.flatMap((muster) => alleTreffer(inhalt, muster))) {
      const treffer = loeseJs(ziel, pfad, vorhanden);
      if (treffer.lokal) lokal.push(treffer.lokal);
      if (treffer.fremd) fremd.push(treffer.fremd);
    }
  };
  if (['JavaScript', 'TypeScript', 'Vue', 'Svelte'].includes(typ)) js(ohneJsKommentare(text));
  if (typ === 'Python') ({ lokal, fremd } = liesPython(text, pfad, vorhanden));
  if (['HTML', 'Vue', 'Svelte'].includes(typ)) {
    const ohneKommentare = text.replace(/<!--[\s\S]*?-->/g, '');
    if (typ === 'HTML') js(ohneJsKommentare(ohneKommentare));
    const ziele = [
      ...alleTreffer(ohneKommentare, /<(?:script|img|iframe|source|audio|video|embed)\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi),
      ...alleTreffer(ohneKommentare, /<(?:link|a)\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi),
    ];
    lokal.push(...ziele.map((ziel) => loeseWebpfad(ziel, pfad, vorhanden)));
  }
  if (typ === 'CSS') {
    const ohneKommentare = text.replace(/\/\*[\s\S]*?\*\//g, '');
    const ziele = [
      ...alleTreffer(ohneKommentare, /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)/gi),
      ...alleTreffer(ohneKommentare, /url\(\s*["']?([^"')]+)["']?\s*\)/gi),
    ];
    lokal.push(...ziele.map((ziel) => loeseWebpfad(ziel, pfad, vorhanden)));
  }
  const eindeutig = (liste) => [...new Set(liste.filter(Boolean))].sort();
  return { benutzt: eindeutig(lokal).filter((ziel) => ziel !== pfad), fremd: eindeutig(fremd) };
}

// Die Fakten zu einem Projekt: jede Datei mit Typ, Zeilenzahl und dem, was sie benutzt.
export function sammle(wurzel) {
  const pfade = listeDateien(wurzel);
  const vorhanden = new Set(pfade);
  const dateien = pfade.map((pfad) => {
    const typ = typVon(pfad);
    const erzeugt = ERZEUGTE_DATEIEN.has(posix.basename(pfad));
    let zeilen = null;
    let verknuepfungen = { benutzt: [], fremd: [] };
    if (!typ.binaer && statSync(join(wurzel, pfad)).size <= MAX_GROESSE) {
      const text = readFileSync(join(wurzel, pfad), 'utf8');
      if (!text.includes('\u0000')) {
        zeilen = text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
        if (!erzeugt) verknuepfungen = liesVerknuepfungen(text, pfad, typ.name, vorhanden);
      }
    }
    return { pfad, typ: typ.name, zeilen, erzeugt, ...verknuepfungen };
  });
  return { dateien };
}

function istText(wert) {
  return typeof wert === 'string' && wert.trim() !== '';
}

// Die Beschreibung einer Datei: ihre eigene oder die des nächstgelegenen beschriebenen Ordners.
function beschreibungFuer(pfad, texte) {
  if (texte.dateien?.[pfad]) return texte.dateien[pfad];
  let ordner = posix.dirname(pfad);
  while (ordner !== '.') {
    if (texte.ordner?.[ordner]) return texte.ordner[ordner];
    ordner = posix.dirname(ordner);
  }
  return null;
}

// Führt Fakten und Beschreibungen zusammen. Liefert die Daten für die Karte und eine Liste
// aller Stellen, an denen die Beschreibungen fehlen oder nicht zum Projekt passen.
export function verbinde(fakten, texte) {
  const probleme = [];
  const pfade = fakten.dateien.map((d) => d.pfad);
  const index = new Map(pfade.map((pfad, i) => [pfad, i]));
  const ordnerVorhanden = (ordner) => pfade.some((pfad) => pfad.startsWith(`${ordner}/`));

  if (!istText(texte.titel)) probleme.push('"titel" fehlt: der Name des Programms.');
  if (!istText(texte.zusammenfassung)) probleme.push('"zusammenfassung" fehlt: ein bis zwei Sätze, was das Programm tut.');

  const bereiche = Array.isArray(texte.bereiche) ? texte.bereiche : [];
  if (bereiche.length === 0) probleme.push('"bereiche" fehlt: drei bis sieben Bereiche mit "name" und "aufgabe".');
  if (bereiche.length > MAX_BEREICHE) probleme.push(`Es sind höchstens ${MAX_BEREICHE} Bereiche möglich, angegeben sind ${bereiche.length}.`);
  for (const bereich of bereiche) {
    if (!istText(bereich?.name) || !istText(bereich?.aufgabe)) probleme.push(`Jeder Bereich braucht "name" und "aufgabe": ${JSON.stringify(bereich)}`);
  }
  const bereichsnamen = new Set(bereiche.map((b) => b?.name));

  for (const pfad of Object.keys(texte.dateien ?? {})) {
    if (!index.has(pfad)) probleme.push(`Beschrieben, aber nicht mehr vorhanden: Datei ${pfad}`);
  }
  for (const ordner of Object.keys(texte.ordner ?? {})) {
    if (!ordnerVorhanden(ordner)) probleme.push(`Beschrieben, aber nicht mehr vorhanden: Ordner ${ordner}`);
  }

  let brauchtErzeugtBereich = false;
  const dateien = fakten.dateien.map((fakt) => {
    const beschreibung = beschreibungFuer(fakt.pfad, texte);
    let bereich = beschreibung?.bereich;
    let aufgabe = beschreibung?.aufgabe;
    if (!beschreibung && fakt.erzeugt) {
      bereich = ERZEUGT_BEREICH;
      aufgabe = 'Merkt sich die genauen Versionen aller fremden Bausteine, damit überall dasselbe installiert wird.';
      brauchtErzeugtBereich = true;
    } else if (!beschreibung) {
      probleme.push(`Ohne Beschreibung: ${fakt.pfad}`);
    } else {
      if (!istText(aufgabe)) probleme.push(`"aufgabe" fehlt bei ${fakt.pfad}`);
      if (!bereichsnamen.has(bereich)) probleme.push(`Unbekannter Bereich "${bereich}" bei ${fakt.pfad}`);
    }
    return {
      pfad: fakt.pfad,
      typ: fakt.typ,
      bereich,
      aufgabe,
      zeilen: fakt.zeilen,
      benutzt: fakt.benutzt.map((ziel) => index.get(ziel)),
      fremd: fakt.fremd,
    };
  });

  const stelle = (pfad, wo) => {
    if (!index.has(pfad)) probleme.push(`${wo} nennt eine Datei, die es nicht gibt: ${pfad}`);
    return index.get(pfad);
  };
  const verbindungen = (texte.verbindungen ?? []).map((v) => {
    if (!istText(v?.art)) probleme.push(`Jede Verbindung braucht "art": ${JSON.stringify(v)}`);
    return { von: stelle(v?.von, 'Eine Verbindung'), nach: stelle(v?.nach, 'Eine Verbindung'), art: v?.art };
  });
  const ablauf = (texte.ablauf ?? []).map((s) => {
    if (!istText(s?.schritt)) probleme.push(`Jeder Schritt im Ablauf braucht "schritt": ${JSON.stringify(s)}`);
    return { schritt: s?.schritt, dateien: (s?.dateien ?? []).map((pfad) => stelle(pfad, 'Der Ablauf')) };
  });

  const typnamen = [...new Set(dateien.map((d) => d.typ))];
  const daten = {
    titel: texte.titel,
    zusammenfassung: texte.zusammenfassung,
    bereiche: [
      ...bereiche.map((b) => ({ name: b?.name, aufgabe: b?.aufgabe })),
      ...(brauchtErzeugtBereich && !bereichsnamen.has(ERZEUGT_BEREICH) ? [{ name: ERZEUGT_BEREICH, aufgabe: ERZEUGT_AUFGABE, neutral: true }] : []),
    ],
    typen: typnamen.map((name) => ({ name, erklaerung: (TYPEN.find((t) => t[0] === name) ?? SONSTIGE)[1] })),
    dateien,
    verbindungen,
    ablauf,
  };
  return { daten, probleme };
}

// Setzt Daten und Ansicht in die Vorlage ein. Das Ergebnis ist eine einzige Datei ohne Zugriff aufs Netz.
export function baueSeite(daten, vorlage, ansicht) {
  const werte = {
    TITEL: daten.titel.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
    // "<" wird in den Daten umschrieben, damit kein Text das umgebende <script> vorzeitig beenden kann.
    DATEN: JSON.stringify(daten).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'),
    ANSICHT: ansicht,
  };
  // Die Vorlage wird an ihren Platzhaltern zerlegt. So kann kein eingesetzter Text selbst als Platzhalter gelten.
  return vorlage
    .split(/__(TITEL|DATEN|ANSICHT)__/)
    .map((teil, nr) => (nr % 2 === 1 ? werte[teil] : teil))
    .join('');
}
