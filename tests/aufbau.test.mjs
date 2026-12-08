// Prüft, dass das Plugin vollständig ist: Pflichtdateien, Kopfzeilen und Verweise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const WURZEL = resolve(import.meta.dirname, '..');
const PLUGIN = join(WURZEL, 'plugins/guia');

function kopf(datei) {
  const text = readFileSync(datei, 'utf8');
  const treffer = text.match(/^---\n([\s\S]*?)\n---\n/);
  assert.ok(treffer, `${datei} braucht einen Kopf zwischen --- Zeilen`);
  return { kopf: treffer[1], rumpf: text.slice(treffer[0].length) };
}

test('Plugin-Beschreibung und Katalog passen zusammen', () => {
  const plugin = JSON.parse(readFileSync(join(PLUGIN, '.claude-plugin/plugin.json'), 'utf8'));
  const katalog = JSON.parse(readFileSync(join(WURZEL, '.claude-plugin/marketplace.json'), 'utf8'));
  assert.equal(plugin.name, 'guia');
  assert.ok(plugin.version && plugin.description);
  const eintrag = katalog.plugins.find((p) => p.name === plugin.name);
  assert.ok(eintrag, 'Katalog muss das Plugin "guia" führen');
  assert.ok(existsSync(join(WURZEL, eintrag.source, '.claude-plugin/plugin.json')));
});

test('jede Fähigkeit hat eine Beschreibung und alle genannten Dateien existieren', () => {
  const namen = readdirSync(join(PLUGIN, 'skills'));
  assert.deepEqual(namen.sort(), ['frontend-design', 'hackathon', 'landkarte', 'start', 'status', 'supabase', 'supabase-postgres-best-practices', 'weiter']);
  for (const name of namen) {
    const ordner = join(PLUGIN, 'skills', name);
    const { kopf: k, rumpf } = kopf(join(ordner, 'SKILL.md'));
    assert.match(k, /^description: .{20,}/m, `${name}: Beschreibung fehlt`);
    for (const [, pfad] of rumpf.matchAll(/`(phasen\/[^`]+\.md)`/g)) {
      assert.ok(existsSync(join(ordner, pfad)), `${name} verweist auf fehlende Datei ${pfad}`);
    }
    for (const [, skript] of rumpf.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/(scripts\/[\w.-]+)/g)) {
      assert.ok(existsSync(join(PLUGIN, skript)), `${name} verweist auf fehlendes Skript ${skript}`);
    }
  }
});

test('die Phasen-Dateien verweisen nur auf vorhandene Helfer', () => {
  const ordner = join(PLUGIN, 'skills/start/phasen');
  const dateien = readdirSync(ordner);
  assert.equal(dateien.length, 6); // fünf Phasen und der Zusatz für große Vorhaben
  const bekannt = [
    ...readdirSync(join(PLUGIN, 'agents')).map((d) => d.replace(/\.md$/, '')),
    ...readdirSync(join(PLUGIN, 'skills')),
  ];
  for (const datei of dateien) {
    const text = readFileSync(join(ordner, datei), 'utf8');
    for (const [, name] of text.matchAll(/`guia:([\w-]+)`/g)) {
      assert.ok(bekannt.includes(name), `${datei} nennt unbekannten Helfer oder unbekannte Fähigkeit guia:${name}`);
    }
  }
});

test('der Hackathon-Ablauf nennt nur vorhandene Phasen-Dateien, Helfer und Plugin-Dateien', () => {
  const ordner = join(PLUGIN, 'skills/hackathon');
  const skill = readFileSync(join(ordner, 'SKILL.md'), 'utf8');
  const genannt = [...new Set([...skill.matchAll(/`phasen\/([^`]+\.md)`/g)].map(([, datei]) => datei))];
  assert.deepEqual(genannt.sort(), readdirSync(join(ordner, 'phasen')).sort(), 'SKILL.md nennt genau die vorhandenen Phasen-Dateien');
  const bekannt = [
    ...readdirSync(join(PLUGIN, 'agents')).map((d) => d.replace(/\.md$/, '')),
    ...readdirSync(join(PLUGIN, 'skills')),
  ];
  for (const datei of ['SKILL.md', ...genannt.map((d) => `phasen/${d}`)]) {
    const text = readFileSync(join(ordner, datei), 'utf8');
    for (const [, name] of text.matchAll(/`guia:([\w-]+)`/g)) {
      assert.ok(bekannt.includes(name), `${datei} nennt unbekannten Helfer oder unbekannte Fähigkeit guia:${name}`);
    }
    for (const [, pfad] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/((?:skills|scripts)\/[\w./-]+\.(?:md|mjs))/g)) {
      assert.ok(existsSync(join(PLUGIN, pfad)), `${datei} verweist auf fehlende Datei ${pfad}`);
    }
  }
});

test('jeder Helfer hat Name, Beschreibung und eine Werkzeugliste', () => {
  for (const datei of readdirSync(join(PLUGIN, 'agents'))) {
    const { kopf: k } = kopf(join(PLUGIN, 'agents', datei));
    assert.match(k, new RegExp(`^name: ${datei.replace(/\.md$/, '')}$`, 'm'));
    assert.match(k, /^description: .{20,}/m);
    assert.match(k, /^tools: .+/m);
  }
});

test('kein Helfer darf Dateien verändern', () => {
  const dateien = readdirSync(join(PLUGIN, 'agents'));
  assert.deepEqual(dateien.sort(), ['ideengeber.md', 'loesungs-scout.md', 'pruefer.md']);
  for (const datei of dateien) {
    const { kopf: k } = kopf(join(PLUGIN, 'agents', datei));
    const werkzeuge = k.match(/^tools: (.+)$/m)[1];
    assert.doesNotMatch(werkzeuge, /\b(Write|Edit|NotebookEdit)\b/, `${datei} hat Schreibwerkzeuge`);
  }
});

test('der Ablauf enthält die Lehren aus dem ersten echten Durchlauf', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  const start = lies('skills/start/SKILL.md');
  assert.match(start, /`helfer "<Wer>"`/, 'Befehl für wartende Helfer fehlt');
  assert.match(start, /„\(empfohlen\)“/, 'die Empfehlung wird in der Sprache des Nutzers markiert');
  const loesung = lies('skills/start/phasen/2-loesungscheck.md');
  assert.match(loesung, /Empfehlung des Scouts/);
  assert.match(loesung, /keine Kandidaten/);
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /im Gespräch/);
  const uebergabe = lies('skills/start/phasen/5-uebergabe.md');
  assert.ok(uebergabe.indexOf('## Landkarte') > uebergabe.indexOf('ANLEITUNG.md'), 'die Landkarte entsteht nach der Anleitung, damit sie alles enthält');
  assert.match(lies('skills/start/phasen/1-klaeren.md'), /auch wenn die Idee schon/);
  // aus dem zweiten Durchlauf
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /`preview`/, 'der Plan gehört als Vorschau in die Frage');
  const bauen = lies('skills/start/phasen/4-bauen.md');
  assert.doesNotMatch(bauen, /auf einmal/, 'Bausteine werden nicht mehr zusammengefasst');
  assert.match(bauen, /neuer Prüfer/, 'eine Nachprüfung ist eine neue Runde mit frischem Blick');
  assert.match(start, /`weitere-runden <Nr>`/);
  assert.match(start, /`streichen <Nr>`/);
});

test('der Ablauf sieht eigene Ideen, Feinschliff und Landkarte vor', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  const start = lies('skills/start/SKILL.md');
  assert.match(start, /## Eigene Ideen einbringen/);
  assert.match(start, /`feinschliff "<Beschreibung>"`/);
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /## Meine Vorschläge/);
  assert.match(lies('skills/start/phasen/4-bauen.md'), /`guia:ideengeber`/);
  assert.match(lies('skills/start/phasen/5-uebergabe.md'), /`guia:landkarte`/);
  assert.match(lies('agents/loesungs-scout.md'), /WAS DIE BESTEN GUT MACHEN/);
});

test('beide Sperren sind eingehängt und zeigen auf vorhandene Skripte', () => {
  const hooks = JSON.parse(readFileSync(join(PLUGIN, 'hooks/hooks.json'), 'utf8')).hooks;
  const frage = hooks.PreToolUse.find((h) => h.matcher === 'AskUserQuestion');
  assert.ok(frage, 'Frage-Sperre fehlt');
  assert.ok(hooks.Stop?.length === 1, 'Weiterbau-Sperre fehlt');
  const befehle = [frage.hooks[0].command, hooks.Stop[0].hooks[0].command];
  assert.match(befehle[0], /eine-frage\.mjs/);
  assert.match(befehle[1], /weiterbauen\.mjs/);
  for (const befehl of befehle) {
    const skript = befehl.match(/\$\{CLAUDE_PLUGIN_ROOT\}\/(scripts\/[\w.-]+)/)[1];
    assert.ok(existsSync(join(PLUGIN, skript)), `${skript} fehlt`);
  }
});

test('der Ablauf erklärt die Weiterbau-Sperre und die Sprach-Eingabe', () => {
  const start = readFileSync(join(PLUGIN, 'skills/start/SKILL.md'), 'utf8');
  assert.match(start, /`warte "<Grund>"`/);
  const klaeren = readFileSync(join(PLUGIN, 'skills/start/phasen/1-klaeren.md'), 'utf8');
  assert.match(klaeren, /\/voice/);
});

test('Helfer laufen mit dem günstigeren Modell und ohne die persönlichen Regeln des Nutzers', () => {
  for (const datei of readdirSync(join(PLUGIN, 'agents'))) {
    const { kopf: k } = kopf(join(PLUGIN, 'agents', datei));
    assert.match(k, /^model: sonnet$/m, `${datei}: Modell fehlt`);
    assert.match(k, /^omitClaudeMd: true$/m, `${datei}: soll ohne CLAUDE.md starten`);
  }
});

test('der Prüfer holt sich die Tatsachen selbst aus dem Projektstand', () => {
  const pruefer = readFileSync(join(PLUGIN, 'agents/pruefer.md'), 'utf8');
  assert.match(pruefer, /guia\.mjs" pruefauftrag/);
  assert.match(pruefer, /guia\.mjs" pruefe/);
});

test('der Ablauf kennt große Vorhaben, den Prüf-Befehl und die Arbeitsregeln des Auftraggebers', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  const start = lies('skills/start/SKILL.md');
  for (const befehl of ['etappen "<A>" "<B>" …', 'pruefbefehl "<Befehl>"', 'pruefe', 'sichern "<Text>"', 'etappe-fertig', 'stand']) {
    assert.ok(start.includes(`\`${befehl}\``), `Befehl ${befehl} fehlt in der Übersicht`);
  }
  assert.match(start, /`phasen\/gross\.md`/);
  assert.match(start, /## Vorangehen/);
  assert.doesNotMatch(start, /`iteration <Nr>`/, 'Runden zählt das Plugin selbst');
  const gross = lies('skills/start/phasen/gross.md');
  for (const wort of ['Etappen', 'bauplan.md', 'Wagnis', '/clear', 'etappe-fertig']) assert.ok(gross.includes(wort), `gross.md: ${wort} fehlt`);
  const bauen = lies('skills/start/phasen/4-bauen.md');
  for (const regel of ['Erst suchen, dann bauen', 'Tests nicht verbiegen', 'Einfach halten', 'mindestens zwei Wochen alt', 'CLAUDE.md', 'Sicherungskopie']) {
    assert.ok(bauen.includes(regel), `4-bauen.md: Regel „${regel}“ fehlt`);
  }
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /## Worauf ich von mir aus achte/);
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /## Wagnisse/);
  assert.match(lies('skills/start/phasen/5-uebergabe.md'), /## Der nächste Schritt/);
  assert.match(lies('skills/weiter/SKILL.md'), /guia\.mjs" stand/);
  assert.match(bauen, /## Der unabhängige Prüfer/);
  assert.match(bauen, /Beim ersten Baustein und bei heiklen Bausteinen/);
  assert.match(bauen, /Ohne sie lässt das Skript keine Übergabe zu/);
});

test('Guia entwirft den Weg vom Problem her, statt den Wunsch einfach umzusetzen', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  const loesung = lies('skills/start/phasen/2-loesungscheck.md');
  assert.match(loesung, /`\.guia\/wege\.md`/);
  assert.match(loesung, /^Empfehlung: /m, 'die Vorlage zeigt die Form, die das Skript prüft');
  assert.match(loesung, /^Problem: /m);
  assert.match(lies('skills/start/phasen/3-steckbrief.md'), /## So lösen wir es/);
  assert.match(lies('skills/start/SKILL.md'), /Beim Weg/);
});

// Entschieden am 16.11.2026: Einzelpersonen zuerst. Im Lauf mit 0.5.0 fragte Guia „privat oder Unternehmen?“,
// obwohl im Wunsch „nur für mich“ stand.
test('Guia fragt nicht mehr, ob privat oder im Unternehmen gebaut wird', () => {
  const klaeren = readFileSync(join(PLUGIN, 'skills/start/phasen/1-klaeren.md'), 'utf8');
  assert.doesNotMatch(klaeren, /Frag, ob der Nutzer das für sich baut/);
  assert.doesNotMatch(klaeren, /^## Allein oder im Unternehmen/m);
  assert.match(klaeren, /von sich aus/, 'Vorgaben eines Unternehmens gelten weiter, wenn der Nutzer sie nennt');
});

test('die Wahl des Weges wird mit dem Befehl „wahl“ eingetragen', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  assert.match(lies('skills/start/phasen/2-loesungscheck.md'), /`wahl <Nr>`/);
  assert.match(lies('skills/start/SKILL.md'), /\| `wahl <Nr>` \|/);
});

// Aus dem Lauf mit 0.5.1: Guia legte sich beim Verstehen auf eine Bauform fest und zog das Bauen dem Fertigen vor.
test('die Bauform wird erst nach dem Bericht des Scouts festgelegt, und ein Bau braucht einen Beleg', () => {
  const lies = (pfad) => readFileSync(join(PLUGIN, pfad), 'utf8');
  const klaeren = lies('skills/start/phasen/1-klaeren.md');
  assert.doesNotMatch(klaeren, /im Browser, auf dem Handy/, 'beim Verstehen wird nicht nach der Bauform gefragt');
  assert.match(klaeren, /## Noch keine Bauform/);
  const loesung = lies('skills/start/phasen/2-loesungscheck.md');
  assert.match(loesung, /^Bauen nötig: (ja|nein)/m, 'die Vorlage zeigt die Form, die das Skript prüft');
  assert.match(loesung, /^Mehrwert des Baus: .*Quelle: /m);
});

test('die Ablauf-Texte nennen das Modell beim Namen statt „das stärkste verfügbare“ (auf Claude Pro gesperrt)', () => {
  const gross = readFileSync(join(WURZEL, 'plugins/guia/skills/start/phasen/gross.md'), 'utf8');
  assert.ok(!/stärkste verfügbare Modell/.test(gross));
  assert.match(gross, /`opus`/);
});
