// Hackathon-Modus: Abgabezeit und Feature-Stopp als fester Code, Schritte „von 4“, Pitch mit Dank-Zeile.
// Zeiten werden mit new Date(j, m-1, t, h, min) gebildet, damit die Zeitzone des Rechners keine Rolle spielt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import * as lib from '../plugins/guia/scripts/lib.mjs';

const {
  AUTOR, GUIA_LINK, DANK, neuerStatus, leseZeitpunkt, setzeAbgabe, imFeatureStopp, dauerText, uhrzeitText,
  hackathonZeit, zeitKnapp, anzeige, setzeMeilensteine, fuegeFeinschliffHinzu, brauchtWege, naechsterSchritt, pruefePitch,
} = lib;

const SKRIPTE = resolve(import.meta.dirname, '../plugins/guia/scripts');
const guia = (cwd, ...args) => spawnSync('node', [join(SKRIPTE, 'guia.mjs'), ...args], { cwd, encoding: 'utf8' });
const frage = (cwd, questions) =>
  spawnSync('node', [join(SKRIPTE, 'eine-frage.mjs')], { input: JSON.stringify({ cwd, tool_name: 'AskUserQuestion', tool_input: { questions } }), encoding: 'utf8' });
const ordner = () => mkdtempSync(join(tmpdir(), 'guia-hackathon-'));
const status = (cwd) => JSON.parse(readFileSync(join(cwd, '.guia/status.json'), 'utf8'));

const MIN = 60000;
const STD = 60 * MIN;
const TAG = 24 * STD;
const T = (j, m, t, h, min = 0) => new Date(j, m - 1, t, h, min).getTime();
const zwei = (n) => String(n).padStart(2, '0');

// Ein Sprint: um 2 Uhr nachts eingetragen, Abgabe Samstag 12.12.2026 um 14:00, Feature-Stopp 12:00 (Puffer 2 Std.).
const START = T(2026, 12, 12, 2);
const ABGABE = T(2026, 12, 12, 14);
const STOPP = T(2026, 12, 12, 12);
const sprint = (phase = 'klaeren', mehr = {}) => ({ ...setzeAbgabe({ ...neuerStatus('Demo'), modus: 'hackathon' }, ABGABE, START), phase, ...mehr });
const baustein = (name, erledigt = false, mehr = {}) => ({ name, erledigt, iterationen: erledigt ? 1 : 0, ...mehr });

test('Dank-Zeile und Autor stehen an einer Stelle in lib.mjs', () => {
  assert.equal(AUTOR, 'Simon Klopsch');
  assert.equal(GUIA_LINK, 'https://github.com/simonpraxis/guia');
  assert.equal(DANK.de, 'Gebaut mit Claude Code und Guia von Simon Klopsch – kostenlos: https://github.com/simonpraxis/guia');
  assert.equal(DANK.en, 'Built with Claude Code and Guia by Simon Klopsch – free: https://github.com/simonpraxis/guia');
});

test('leseZeitpunkt versteht Datum mit Uhrzeit in allen erlaubten Schreibweisen', () => {
  const jetzt = T(2026, 12, 12, 10);
  assert.equal(leseZeitpunkt('2026-12-13 14:00', jetzt), T(2026, 12, 13, 14));
  assert.equal(leseZeitpunkt('2026-12-13T14:00', jetzt), T(2026, 12, 13, 14));
  assert.equal(leseZeitpunkt('  2026-12-13 9:05 Uhr ', jetzt), T(2026, 12, 13, 9, 5), 'Rand, „Uhr“ und einstellige Stunde');
  assert.equal(leseZeitpunkt('13.12.2026 14:00', jetzt), T(2026, 12, 13, 14));
  assert.equal(leseZeitpunkt('13.12. 14:00', jetzt), T(2026, 12, 13, 14));
  assert.equal(leseZeitpunkt('13.12 14:00 Uhr', jetzt), T(2026, 12, 13, 14));
});

test('leseZeitpunkt: nur eine Uhrzeit meint das nächste Vorkommen', () => {
  const jetzt = T(2026, 12, 12, 10);
  assert.equal(leseZeitpunkt('14:00', jetzt), T(2026, 12, 12, 14), 'heute noch');
  assert.equal(leseZeitpunkt('9:30', jetzt), T(2026, 12, 13, 9, 30), 'schon vorbei: morgen');
  assert.equal(leseZeitpunkt('00:15', T(2026, 12, 31, 23, 30)), T(2027, 1, 1, 0, 15), 'über den Jahreswechsel');
});

test('leseZeitpunkt ohne Jahr: Jahr von jetzt, beim Jahreswechsel das nächste', () => {
  const jetzt = T(2026, 12, 30, 20);
  assert.equal(leseZeitpunkt('02.01. 12:00', jetzt), T(2027, 1, 2, 12));
  assert.equal(leseZeitpunkt('29.12. 12:00', jetzt), T(2027, 12, 29, 12), 'mehr als einen Tag vorbei: nächstes Jahr');
  assert.equal(leseZeitpunkt('30.12. 08:00', jetzt), T(2026, 12, 30, 8), 'weniger als einen Tag vorbei: dieses Jahr');
});

test('leseZeitpunkt lehnt Ungültiges mit einem Beispiel ab', () => {
  const jetzt = T(2026, 12, 12, 10);
  for (const falsch of ['2026-13-01 10:00', '31.02.2027 10:00', '25:00', '14:60', '24:00', 'morgen', '', '13.12.', '2026-12-13', '1400']) {
    assert.throws(() => leseZeitpunkt(falsch, jetzt), (f) => f.message.startsWith(`Zeitpunkt "${falsch}" nicht erkannt. So geht es: abgabe "2026-12-13 14:00"`), falsch);
  }
  assert.throws(() => leseZeitpunkt('morgen', jetzt), { message: 'Zeitpunkt "morgen" nicht erkannt. So geht es: abgabe "2026-12-13 14:00" (oder "13.12. 14:00" oder nur "14:00" für die nächste 14-Uhr-Zeit).' });
});

test('setzeAbgabe: Puffer ein Viertel der Zeit, mindestens 30 Minuten, höchstens 2 Stunden', () => {
  const jetzt = T(2026, 12, 12, 10);
  const s = { ...neuerStatus('x'), wartetAuf: 'Abgabezeit' };
  const tag = setzeAbgabe(s, jetzt + 24 * STD, jetzt);
  assert.equal(tag.featureStopp, jetzt + 22 * STD);
  assert.equal(tag.modus, 'hackathon');
  assert.equal(tag.abgabe, jetzt + 24 * STD);
  assert.equal(tag.titel, 'x');
  assert.equal(tag.wartetAuf, null);
  assert.equal(setzeAbgabe(s, jetzt + 4 * STD, jetzt).featureStopp, jetzt + 3 * STD);
  assert.equal(setzeAbgabe(s, jetzt + STD, jetzt).featureStopp, jetzt + 30 * MIN);
  const knapp = setzeAbgabe(s, jetzt + 20 * MIN, jetzt);
  assert.equal(knapp.featureStopp, jetzt - 10 * MIN, 'der Feature-Stopp darf schon vorbei sein');
  assert.equal(imFeatureStopp(knapp, jetzt), true);
  assert.doesNotThrow(() => setzeAbgabe(s, jetzt + 14 * TAG, jetzt));
});

test('setzeAbgabe lehnt Vergangenheit und mehr als 14 Tage ab', () => {
  const jetzt = T(2026, 12, 12, 10);
  assert.throws(() => setzeAbgabe(neuerStatus('x'), jetzt, jetzt), /liegt in der Vergangenheit/);
  assert.throws(() => setzeAbgabe(neuerStatus('x'), jetzt - MIN, jetzt), /liegt in der Vergangenheit/);
  assert.throws(() => setzeAbgabe(neuerStatus('x'), jetzt + 15 * TAG, jetzt), /stimmt das Datum\?/);
});

test('imFeatureStopp gilt nur im Hackathon-Modus ab dem Feature-Stopp', () => {
  assert.equal(imFeatureStopp(sprint(), STOPP - 1), false);
  assert.equal(imFeatureStopp(sprint(), STOPP), true);
  assert.equal(imFeatureStopp(sprint(), ABGABE + STD), true);
  assert.equal(imFeatureStopp({ ...neuerStatus('x'), modus: 'hackathon' }, STOPP), false, 'ohne Abgabezeit kein Stopp');
  assert.equal(imFeatureStopp({ ...neuerStatus('x'), featureStopp: 0 }, STOPP), false, 'ohne Hackathon-Modus kein Stopp');
});

test('dauerText und uhrzeitText', () => {
  assert.equal(dauerText(0), 'unter 1 Min.');
  assert.equal(dauerText(20000), 'unter 1 Min.');
  assert.equal(dauerText(45 * MIN), '45 Min.');
  assert.equal(dauerText(44 * MIN + 40000), '45 Min.', 'auf ganze Minuten gerundet');
  assert.equal(dauerText(STD), '1 Std.');
  assert.equal(dauerText(59 * MIN + 50000), '1 Std.');
  assert.equal(dauerText(3 * STD + 5 * MIN), '3 Std. 5 Min.');
  assert.equal(dauerText(30 * STD + 10 * MIN), '30 Std. 10 Min.');
  assert.equal(uhrzeitText(T(2026, 12, 12, 14)), 'Sa 14:00');
  assert.equal(uhrzeitText(T(2026, 12, 13, 9, 5)), 'So 09:05');
  assert.equal(uhrzeitText(T(2026, 12, 14, 23, 59)), 'Mo 23:59');
});

test('hackathonZeit: vor dem Feature-Stopp, im Feature-Stopp, nach der Abgabe', () => {
  assert.equal(hackathonZeit(neuerStatus('x'), START), null);
  assert.equal(hackathonZeit({ ...neuerStatus('x'), modus: 'hackathon' }, START), null);
  assert.equal(hackathonZeit(sprint(), T(2026, 12, 12, 8, 40)), 'Abgabe Sa 14:00, in 5 Std. 20 Min. · Feature-Stopp in 3 Std. 20 Min.');
  assert.equal(hackathonZeit(sprint(), T(2026, 12, 12, 12, 20)), 'Feature-Stopp: nur noch Fehler, Demo und Pitch · Abgabe Sa 14:00, in 1 Std. 40 Min.');
  assert.equal(hackathonZeit(sprint(), ABGABE), 'Abgabezeit Sa 14:00 vorbei');
});

test('zeitKnapp, wenn die Schätzung für die offenen Bausteine nicht mehr vor den Feature-Stopp passt', () => {
  // Ein Baustein dauerte eine Stunde, zwei sind offen: Schätzung 84 bis 180 Minuten.
  const s = sprint('bauen', { meilensteine: [baustein('A', true, { dauerMs: STD }), baustein('B'), baustein('C')] });
  assert.equal(zeitKnapp(s, T(2026, 12, 12, 10)), false, '120 Minuten bis zum Stopp reichen');
  assert.equal(zeitKnapp(s, T(2026, 12, 12, 11)), true, '60 Minuten reichen nicht');
  assert.equal(zeitKnapp(s, STOPP), false, 'im Feature-Stopp gilt anderes');
  assert.equal(zeitKnapp({ ...s, modus: undefined }, T(2026, 12, 12, 11)), false);
  assert.equal(zeitKnapp(sprint('bauen', { meilensteine: [baustein('A'), baustein('B')] }), T(2026, 12, 12, 11)), false, 'ohne Schätzung nicht knapp');
});

test('anzeige im Hackathon-Modus: Schritte von 4, Abgabezeit direkt nach dem Balken, Zeit knapp', () => {
  const ohneAbgabe = { ...neuerStatus('x'), modus: 'hackathon' };
  assert.equal(anzeige(ohneAbgabe, START), 'Schritt 1 von 4: Verstehen · ░░░░░░░░░░ 0 %');
  assert.equal(anzeige(sprint(), T(2026, 12, 12, 8, 40)), 'Schritt 1 von 4: Verstehen · ░░░░░░░░░░ 0 % · Abgabe Sa 14:00, in 5 Std. 20 Min. · Feature-Stopp in 3 Std. 20 Min.');
  const schritte = { klaeren: 'Schritt 1 von 4: Verstehen', loesungscheck: 'Schritt 1 von 4: Verstehen', steckbrief: 'Schritt 2 von 4: Sprint-Plan', prototyp: 'Schritt 3 von 4: Bauen', bauen: 'Schritt 3 von 4: Bauen', uebergabe: 'Schritt 4 von 4: Pitch', fertig: 'Fertig' };
  for (const [phase, text] of Object.entries(schritte)) assert.ok(anzeige({ ...ohneAbgabe, phase }, START).startsWith(`${text} · `), phase);
  const bauen = sprint('bauen', { meilensteine: [baustein('A', true, { dauerMs: STD }), baustein('B'), baustein('C')] });
  assert.equal(
    anzeige(bauen, T(2026, 12, 12, 11)),
    'Schritt 3 von 4: Bauen · ▓▓▓▓▓░░░░░ 53 % · Abgabe Sa 14:00, in 3 Std. · Feature-Stopp in 1 Std. · Zeit knapp: Bausteine kürzen? · Baustein 2 von 3 · noch etwa 1,5 bis 3 Stunden',
  );
  assert.doesNotMatch(anzeige(bauen, T(2026, 12, 12, 10)), /Zeit knapp/);
  assert.match(anzeige(bauen, T(2026, 12, 12, 12, 30)), /^Schritt 3 von 4: Bauen · \S+ 53 % · Feature-Stopp: nur noch Fehler, Demo und Pitch · Abgabe Sa 14:00, in 1 Std. 30 Min. · Baustein 2/);
});

test('anzeige ohne Hackathon-Modus Zeichen für Zeichen wie bisher', () => {
  const s0 = neuerStatus('x');
  const bauen = { ...s0, phase: 'bauen', meilensteine: [baustein('A', true, { dauerMs: 10 * MIN }), baustein('B'), baustein('C')] };
  const vorher = [
    [s0, 'Schritt 1 von 6: Verstehen · ░░░░░░░░░░ 0 %'],
    [{ ...s0, phase: 'steckbrief' }, 'Schritt 3 von 6: Plan bestätigen · ▓▓░░░░░░░░ 20 %'],
    [bauen, 'Schritt 5 von 6: Bauen · ▓▓▓▓▓░░░░░ 53 % · Baustein 2 von 3 · noch etwa 10 bis 30 Minuten'],
    [{ ...bauen, budget: 5, wartetAuf: 'Konto anlegen' }, 'Schritt 5 von 6: Bauen · ▓▓▓▓▓░░░░░ 53 % · Baustein 2 von 3 · noch etwa 10 bis 30 Minuten · Kosten für Zusatzdienste: 0,00 € von 5,00 € · wartet auf dich: Konto anlegen'],
    [{ ...s0, phase: 'uebergabe' }, 'Schritt 6 von 6: Übergabe · ▓▓▓▓▓▓▓▓▓░ 90 %'],
    [{ ...s0, phase: 'fertig' }, 'Fertig · ▓▓▓▓▓▓▓▓▓▓ 100 %'],
  ];
  for (const [s, text] of vorher) {
    assert.equal(anzeige(s), text);
    assert.equal(anzeige(s, STOPP), text);
  }
});

test('im Feature-Stopp keine neuen Bausteine und kein Feinschliff mehr', () => {
  const s = sprint('bauen', { meilensteine: [baustein('A', true)] });
  assert.equal(setzeMeilensteine(s, ['B'], STOPP - MIN).meilensteine.length, 1);
  assert.equal(fuegeFeinschliffHinzu(s, 'Farben', STOPP - MIN).ok, true);
  const meldung = 'Feature-Stopp seit Sa 12:00: keine neuen Bausteine mehr. Mach den laufenden Baustein fertig oder streich ihn, streich alle übrigen offenen Bausteine (streichen <Nr>), dann Gesamtprüfung als Demo-Probe und Pitch (phase uebergabe). Hat die Orga die Abgabe wirklich verschoben, die neue Abgabezeit eintragen: abgabe "<Zeitpunkt>".';
  assert.throws(() => setzeMeilensteine(s, ['B'], STOPP), { message: meldung });
  assert.throws(() => fuegeFeinschliffHinzu(s, 'Farben', STOPP + STD), { message: meldung });
  const mehrZeit = setzeAbgabe(s, T(2026, 12, 12, 20), STOPP + 30 * MIN);
  assert.equal(setzeMeilensteine(mehrZeit, ['B'], STOPP + 31 * MIN).meilensteine.length, 1, 'mit neuer Abgabezeit geht es weiter');
  assert.equal(setzeMeilensteine({ ...neuerStatus('x'), featureStopp: 0 }, ['B'], STOPP).meilensteine.length, 1, 'ohne Hackathon-Modus keine Sperre');
});

test('im Hackathon-Modus braucht der Sprint-Plan keinen Vergleich der Lösungswege', () => {
  assert.equal(brauchtWege({ ...neuerStatus('x'), modus: 'hackathon' }, 'steckbrief'), false);
  assert.equal(brauchtWege(neuerStatus('x'), 'steckbrief'), true);
});

test('naechsterSchritt im Hackathon: nach der Abgabe, im Feature-Stopp, in der Übergabe', () => {
  assert.equal(
    naechsterSchritt(sprint('klaeren'), ABGABE),
    'Die Abgabezeit ist vorbei. Frag das Team, ob es noch Zeit gibt (dann neue Abgabezeit: abgabe "<Zeitpunkt>") oder ob ihr hier aufhört (warte "<Grund>").',
  );
  assert.equal(naechsterSchritt(sprint('fertig'), ABGABE), null);
  assert.equal(naechsterSchritt(sprint('bauen', { wartetAuf: 'Team entscheidet' }), ABGABE), null);
  const offen = sprint('bauen', { meilensteine: [baustein('A', true), baustein('Teilen-Knopf')] });
  assert.match(naechsterSchritt(offen, STOPP - MIN), /Nächster offener Baustein: "Teilen-Knopf"/);
  assert.equal(
    naechsterSchritt(offen, STOPP),
    'Feature-Stopp erreicht. Keine neuen Funktionen mehr: Baustein "Teilen-Knopf" nur fertig machen, wenn er in wenigen Minuten steht, sonst streichen (streichen 2). Danach Gesamtprüfung als Demo-Probe und Pitch (phase uebergabe).',
  );
  const alle = sprint('bauen', { meilensteine: [baustein('A', true), baustein('B', true)] });
  assert.match(naechsterSchritt(alle, STOPP - 3 * STD), /Weiter mit Feinschliff/, 'mit genug Zeit vor dem Stopp wie bisher');
  assert.equal(naechsterSchritt(alle, STOPP), 'Alle Bausteine sind abgenommen. Jetzt die Gesamtprüfung als Demo-Probe durch den Prüfer, dann Pitch (phase uebergabe).');
  assert.match(naechsterSchritt({ ...alle, gesamtGeprueft: true }, STOPP), /Gesamtprüfung ist erfolgt/);
  assert.match(naechsterSchritt({ ...alle, gesamtAuftrag: true }, STOPP), /Gesamtprüfung ist beauftragt/);
  assert.equal(
    naechsterSchritt(sprint('uebergabe'), STOPP),
    'Der Pitch ist noch nicht fertig: PITCH.md mit Demo-Ablauf und Dank-Zeile (guia.mjs dank), README.md für die Abgabe, dann Phase "fertig".',
  );
  assert.match(naechsterSchritt({ ...neuerStatus('x'), phase: 'uebergabe' }, ABGABE), /Die Übergabe ist noch nicht abgeschlossen/, 'ohne Hackathon-Modus wie bisher');
});

test('pruefePitch verlangt PITCH.md mit der Dank-Zeile', () => {
  assert.equal(pruefePitch(null), 'Vor dem Abschluss fehlt PITCH.md im Projektordner (Ablauf siehe phasen/3-pitch.md).');
  const ohne = pruefePitch('# Demo – Pitch\n\n## Danke\nDanke an alle!\n');
  assert.ok(ohne.startsWith('In PITCH.md fehlt die Dank-Zeile. Füge im Abschnitt „Danke“ genau diese Zeile ein (in der Sprache des Pitches): '), ohne);
  assert.ok(ohne.includes(DANK.de) && ohne.includes(DANK.en), ohne);
  assert.match(pruefePitch(`## Danke\n${AUTOR}\n`), /fehlt die Dank-Zeile/, 'nur der Name reicht nicht');
  assert.equal(pruefePitch(`# Demo – Pitch\n\n## Danke\n${DANK.de}\n`), null);
  assert.equal(pruefePitch(`## Thanks\n${DANK.en}\n`), null);
  assert.equal(pruefePitch('Built with Guia by Simon Klopsch (github.com/simonpraxis/guia)'), null, 'der Link darf ohne https:// stehen');
});

test('guia.mjs init --hackathon schaltet den Modus ein und nennt den nächsten Schritt', () => {
  const cwd = ordner();
  const r = guia(cwd, 'init', 'Sprint-Demo', '--hackathon');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Hackathon-Modus\. Als Nächstes die Abgabezeit eintragen: abgabe "<Zeitpunkt>"\./);
  assert.match(r.stdout, /Schritt 1 von 4: Verstehen/);
  assert.equal(status(cwd).modus, 'hackathon');
  assert.equal(status(cwd).titel, 'Sprint-Demo');
  const vorne = ordner();
  guia(vorne, 'init', '--hackathon', 'Titel hinten');
  assert.equal(status(vorne).titel, 'Titel hinten', 'der Titel ist das erste Argument ohne --');
  const normal = ordner();
  const n = guia(normal, 'init', 'x');
  assert.equal('modus' in status(normal), false);
  assert.doesNotMatch(n.stdout, /Hackathon/);
});

test('guia.mjs abgabe trägt die Abgabezeit ein, auch ohne --hackathon beim Anlegen', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x');
  const d = new Date(Date.now() + 5 * STD);
  const datum = `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
  const uhr = `${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
  const r = guia(cwd, 'abgabe', datum, uhr);
  assert.equal(r.status, 0, r.stderr);
  const s = status(cwd);
  assert.equal(s.modus, 'hackathon');
  assert.equal(s.abgabe, T(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes()));
  assert.ok(s.featureStopp < s.abgabe);
  // Die Minute wird abgeschnitten: je nach Sekunde bleiben 4 Std. 59 Min. oder (gerundet) 5 Std.
  assert.match(r.stdout, /Schritt 1 von 4: Verstehen · \S+ 0 % · Abgabe \S\S \d\d:\d\d, in (?:4 Std\. 59 Min\.|5 Std\.) · Feature-Stopp in/);
  const protokoll = readFileSync(join(cwd, '.guia/protokoll.md'), 'utf8');
  assert.ok(protokoll.includes(`Abgabe: ${uhrzeitText(s.abgabe)} (Feature-Stopp ${uhrzeitText(s.featureStopp)})`), protokoll);
});

test('guia.mjs abgabe lehnt einen unverständlichen Zeitpunkt ab und ändert nichts', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  const r = guia(cwd, 'abgabe', 'morgen', 'früh');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /Zeitpunkt "morgen früh" nicht erkannt\. So geht es/);
  assert.equal(status(cwd).abgabe, undefined);
});

test('guia.mjs: im Hackathon-Modus geht es ohne wege.md zum Sprint-Plan', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  const r = guia(cwd, 'phase', 'steckbrief');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Schritt 2 von 4: Sprint-Plan/);
  const normal = ordner();
  guia(normal, 'init', 'x');
  assert.equal(guia(normal, 'phase', 'steckbrief').status, 1, 'im normalen Ablauf bleibt der Vergleich Pflicht');
});

test('guia.mjs: im Feature-Stopp werden neue Bausteine abgelehnt', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  const d = new Date(Date.now() + 20 * MIN);
  const r = guia(cwd, 'abgabe', `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Feature-Stopp: nur noch Fehler, Demo und Pitch/);
  guia(cwd, 'phase', 'steckbrief');
  assert.equal(guia(cwd, 'bausteine', 'Durchstich').status, 0, 'die erste Liste ist auch im Stopp erlaubt');
  const b = guia(cwd, 'bausteine', 'Durchstich', 'Teilen');
  assert.equal(b.status, 1);
  assert.match(b.stderr, /^Feature-Stopp seit \S\S \d\d:\d\d: keine neuen Bausteine mehr/);
  assert.deepEqual(status(cwd).meilensteine.map((m) => m.name), ['Durchstich']);
  const f = guia(cwd, 'feinschliff', 'Farben');
  assert.equal(f.status, 1);
  assert.match(f.stderr, /Feature-Stopp seit/);
});

test('guia.mjs phase fertig im Hackathon verlangt PITCH.md mit Dank-Zeile', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  guia(cwd, 'bausteine', 'A');
  guia(cwd, 'streichen', '1');
  guia(cwd, 'gesamt-geprueft');
  assert.equal(guia(cwd, 'phase', 'uebergabe').status, 0);
  let r = guia(cwd, 'phase', 'fertig');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /fehlt PITCH\.md im Projektordner/);
  writeFileSync(join(cwd, 'PITCH.md'), '# x – Pitch\n\n## Danke\nDanke!\n');
  r = guia(cwd, 'phase', 'fertig');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /In PITCH\.md fehlt die Dank-Zeile/);
  assert.equal(status(cwd).phase, 'uebergabe');
  writeFileSync(join(cwd, 'PITCH.md'), `# x – Pitch\n\n## Thanks\n${DANK.en}\n`);
  r = guia(cwd, 'phase', 'fertig');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(status(cwd).phase, 'fertig');
  assert.ok(
    r.stdout.includes(`Zum Schluss: Wünsch dem Team viel Erfolg. Sag in einem Satz, dass Guia kostenlos ist und die Dank-Zeile in PITCH.md steht – wer mag, nennt Guia im Pitch. Rückmeldung an ${AUTOR}: ${GUIA_LINK}/issues`),
    r.stdout,
  );
  const normal = ordner();
  guia(normal, 'init', 'x');
  guia(normal, 'phase', 'uebergabe');
  const n = guia(normal, 'phase', 'fertig');
  assert.equal(n.status, 0, 'im normalen Ablauf kein PITCH.md nötig');
  assert.doesNotMatch(n.stdout, /Zum Schluss/);
});

test('guia.mjs dank gibt beide Dank-Zeilen aus und ändert nichts', () => {
  const cwd = ordner();
  const r = guia(cwd, 'dank');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, `${DANK.de}\n${DANK.en}\n`);
  assert.equal(existsSync(join(cwd, '.guia')), false);
});

test('eine-frage.mjs: im Hackathon darf beim Verstehen empfohlen werden, eine Frage auf einmal bleibt', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  const empfohlen = { question: 'Wie zeigt ihr die Demo?', options: [{ label: 'Live im Browser (empfohlen)', description: 'a' }, { label: 'Web-App per Link', description: 'b' }] };
  const r = frage(cwd, [empfohlen]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(existsSync(join(cwd, '.guia/.bauform-erinnert')), false, 'keine Erinnerung an die Bauform');
  const zweiFragen = frage(cwd, [empfohlen, { question: 'Wann ist Abgabe?' }]);
  assert.equal(zweiFragen.status, 2);
  assert.match(zweiFragen.stderr, /nur eine Frage auf einmal/);
  const normal = ordner();
  guia(normal, 'init', 'x');
  assert.equal(frage(normal, [empfohlen]).status, 2, 'im normalen Ablauf bleibt die Regel');
});

test('stand nennt im Hackathon-Modus die Hackathon-Regeln und PITCH.md', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  let r = guia(cwd, 'stand');
  assert.match(r.stdout, /Regeln dazu: \S*skills\/hackathon\/SKILL\.md · \S*skills\/hackathon\/phasen\/1-plan\.md$/m);
  assert.doesNotMatch(r.stdout, /skills\/start/);
  guia(cwd, 'phase', 'bauen');
  r = guia(cwd, 'stand');
  assert.match(r.stdout, /skills\/hackathon\/phasen\/2-bauen\.md · \S*skills\/start\/phasen\/4-bauen\.md$/m);
  guia(cwd, 'phase', 'uebergabe');
  writeFileSync(join(cwd, 'PITCH.md'), '# Pitch\n');
  r = guia(cwd, 'stand');
  assert.match(r.stdout, /skills\/hackathon\/phasen\/3-pitch\.md$/m);
  assert.match(r.stdout, /^Unterlagen: .*PITCH\.md/m);
  const normal = ordner();
  guia(normal, 'init', 'x');
  writeFileSync(join(normal, 'PITCH.md'), '# Pitch\n');
  r = guia(normal, 'stand');
  assert.match(r.stdout, /Regeln dazu: \S*skills\/start\/SKILL\.md · \S*skills\/start\/phasen\/1-klaeren\.md$/m);
  assert.doesNotMatch(r.stdout, /skills\/hackathon|PITCH/);
});

test('pruefauftrag: im Hackathon misst der Prüfer an der Demo-Geschichte', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'x', '--hackathon');
  guia(cwd, 'phase', 'bauen');
  assert.match(guia(cwd, 'pruefauftrag').stdout, /^Hackathon: Die Demo-Geschichte aus dem Abschnitt „Demo“ im Steckbrief muss dreimal hintereinander ohne Fehler durchlaufen – genau so, wie das Team sie auf der Bühne zeigt\.$/m);
  guia(cwd, 'bausteine', 'Durchstich');
  assert.match(guia(cwd, 'pruefauftrag').stdout, /^Hackathon: Prüfe, ob dieser Baustein die Demo-Geschichte aus dem Abschnitt „Demo“ im Steckbrief voranbringt und nichts daran kaputt macht\.$/m);
  const normal = ordner();
  guia(normal, 'init', 'x');
  guia(normal, 'phase', 'bauen');
  assert.doesNotMatch(guia(normal, 'pruefauftrag').stdout, /^Hackathon:/m);
});

// Befunde der Prüfung vom 08.12.2026.
test('dieselbe Abgabezeit noch einmal eintragen verschiebt den Feature-Stopp nicht', () => {
  const s = sprint('bauen');
  const spaeter = setzeAbgabe(s, ABGABE, STOPP + 10 * MIN);
  assert.equal(spaeter.featureStopp, STOPP);
  assert.equal(imFeatureStopp(spaeter, STOPP + 10 * MIN), true);
});

test('zeitKnapp zählt lange Pausen (Nacht) nicht als Bauzeit', () => {
  // Baustein 1 dauerte über die Nacht 9 Stunden, Baustein 2 und 3 sind offen, bis zum Stopp bleiben 4 Stunden.
  const s = sprint('bauen', { meilensteine: [baustein('A', true, { dauerMs: 9 * STD }), baustein('B'), baustein('C')] });
  assert.equal(zeitKnapp(s, STOPP - 4 * STD), false);
});

test('im Feature-Stopp ist die erste Liste der Bausteine noch erlaubt', () => {
  const s = sprint('steckbrief');
  const mit = setzeMeilensteine(s, ['Durchstich'], STOPP + MIN);
  assert.equal(mit.meilensteine.length, 1);
  assert.throws(() => setzeMeilensteine(mit, ['Noch was'], STOPP + 2 * MIN), /Feature-Stopp/);
});

test('naechsterSchritt im Hackathon: ohne Bausteine erst festlegen; kein Feinschliff, wenn die Zeit nicht reicht', () => {
  assert.match(naechsterSchritt(sprint('bauen'), START + STD), /Lege die Bausteine fest/);
  const fertig = sprint('bauen', { meilensteine: [baustein('A', true)] });
  assert.doesNotMatch(naechsterSchritt(fertig, STOPP - 60 * MIN), /Feinschliff/);
  assert.match(naechsterSchritt(fertig, STOPP - 60 * MIN), /Gesamtprüfung als Demo-Probe/);
  assert.match(naechsterSchritt(fertig, STOPP - 3 * STD), /Feinschliff/);
});

test('hackathonZeit schweigt, wenn das Projekt fertig ist', () => {
  assert.equal(hackathonZeit(sprint('fertig'), ABGABE + STD), null);
});

test('guia.mjs phase fertig: mit gebauten Bausteinen auch aus anderen Phasen nur mit PITCH.md und nach der Demo-Probe', () => {
  const cwd = ordner();
  guia(cwd, 'init', 'Demo', '--hackathon');
  guia(cwd, 'abgabe', `${new Date(Date.now() + 2 * TAG).getFullYear()}-${zwei(new Date(Date.now() + 2 * TAG).getMonth() + 1)}-${zwei(new Date(Date.now() + 2 * TAG).getDate())} 14:00`);
  guia(cwd, 'bausteine', 'A');
  const ohne = guia(cwd, 'phase', 'fertig');
  assert.notEqual(ohne.status, 0);
  assert.match(ohne.stderr, /PITCH\.md/);
  writeFileSync(join(cwd, 'PITCH.md'), `# Pitch\n\n## Danke\n${DANK.en}\n`);
  const ohneProbe = guia(cwd, 'phase', 'fertig');
  assert.notEqual(ohneProbe.status, 0, 'die Dank-Zeile allein reicht nicht');
  assert.match(ohneProbe.stderr, /Gesamtprüfung/);
  guia(cwd, 'streichen', '1');
  guia(cwd, 'gesamt-geprueft');
  const mit = guia(cwd, 'phase', 'fertig');
  assert.equal(mit.status, 0, mit.stderr);
  assert.match(mit.stdout, /Zum Schluss/);
});

// Befunde der Prüfung vor der Veröffentlichung (08.12.2026).
test('streichen geht für jeden offenen Baustein, abnehmen bleibt in der Reihenfolge', () => {
  const s = sprint('bauen', { meilensteine: [baustein('Durchstich', true), baustein('B'), baustein('C'), baustein('D')] });
  const neu = lib.streiche(s, 4);
  assert.equal(neu.meilensteine[3].gestrichen, true);
  assert.equal(neu.meilensteine[1].erledigt, false);
  assert.throws(() => lib.streiche(neu, 4), /schon abgenommen/);
  assert.throws(() => lib.erledige(s, 3), /nicht an der Reihe/);
});

test('Feature-Stopp mit mehreren offenen Bausteinen: Hinweis und Sperre nennen das Streichen der übrigen', () => {
  const s = sprint('bauen', { meilensteine: [baustein('Durchstich', true), baustein('B'), baustein('C'), baustein('D')] });
  const hinweis = naechsterSchritt(s, STOPP + MIN);
  for (const nr of [2, 3, 4]) assert.match(hinweis, new RegExp(`streichen ${nr}\\b`));
  assert.throws(() => setzeMeilensteine(s, ['E'], STOPP + MIN), /alle übrigen offenen/);
  const einer = sprint('bauen', { meilensteine: [baustein('Durchstich', true), baustein('B')] });
  assert.doesNotMatch(naechsterSchritt(einer, STOPP + MIN), /übrigen/);
});

test('wird die Abgabe verschoben, bleibt der Puffer vor dem Feature-Stopp gleich', () => {
  const s = sprint('bauen');
  assert.equal(setzeAbgabe(s, ABGABE + 10 * MIN, STOPP - 30 * MIN).featureStopp, STOPP + 10 * MIN);
  assert.equal(setzeAbgabe(s, ABGABE - 60 * MIN, STOPP - 3 * STD).featureStopp, STOPP - 60 * MIN);
  const erstes = setzeAbgabe({ ...neuerStatus('x'), modus: 'hackathon' }, T(2026, 12, 12, 14), T(2026, 12, 12, 12));
  assert.equal(erstes.featureStopp, T(2026, 12, 12, 13, 30), 'beim ersten Eintragen 25 % der Zeit, mindestens 30 Min.');
});

test('nach der Abgabe geht ein fertiges Hackathon-Projekt ohne Uhr weiter (phase bauen), vorher mit Uhr', () => {
  const s = sprint('fertig', { meilensteine: [baustein('Durchstich', true)], gesamtGeprueft: true });
  const danach = lib.setzePhase(s, 'bauen', ABGABE + STD);
  assert.equal(danach.modus, undefined);
  assert.equal(danach.abgabe, undefined);
  assert.equal(danach.featureStopp, undefined);
  assert.equal(setzeMeilensteine(danach, ['Neu'], ABGABE + STD).meilensteine.length, 1);
  const vorher = lib.setzePhase(s, 'bauen', STOPP - STD);
  assert.equal(vorher.modus, 'hackathon');
  assert.equal(vorher.abgabe, ABGABE);
});

test('im Hackathon geht fertig mit Bausteinen erst nach der Demo-Probe, nicht nur mit der Dank-Zeile', () => {
  const offen = sprint('bauen', { meilensteine: [baustein('Durchstich', true), baustein('B')] });
  assert.throws(() => lib.setzePhase(offen, 'fertig', STOPP), /Gesamtprüfung/);
  const ohneProbe = sprint('uebergabe', { meilensteine: [baustein('Durchstich', true)], gesamtGeprueft: false });
  assert.throws(() => lib.setzePhase(ohneProbe, 'fertig', STOPP), /Gesamtprüfung/);
  const geprueft = sprint('uebergabe', { meilensteine: [baustein('Durchstich', true)], gesamtGeprueft: true });
  assert.equal(lib.setzePhase(geprueft, 'fertig', STOPP).phase, 'fertig');
  assert.equal(lib.setzePhase(sprint('klaeren'), 'fertig', STOPP).phase, 'fertig', 'ohne Bausteine: aufhören geht immer');
});

// Befunde beim Gegenlesen der Korrekturen (08.12.2026).
test('streichen ohne Reihenfolge nur im Hackathon; im normalen Projekt bleibt die Reihenfolge', () => {
  const normal = { ...neuerStatus('x'), phase: 'bauen', meilensteine: [baustein('A', true), baustein('B'), baustein('C')] };
  assert.throws(() => lib.streiche(normal, 3), /nicht an der Reihe/);
  assert.equal(lib.streiche(normal, 2).meilensteine[1].gestrichen, true);
});

test('eine korrigierte erste Abgabezeit rechnet den Puffer neu, statt sofort in den Feature-Stopp zu fallen', () => {
  const jetzt = T(2026, 12, 12, 10);
  const falsch = setzeAbgabe({ ...neuerStatus('x'), modus: 'hackathon' }, T(2026, 12, 13, 14), jetzt);
  const richtig = setzeAbgabe(falsch, T(2026, 12, 12, 11, 30), jetzt + MIN);
  assert.equal(richtig.featureStopp, T(2026, 12, 12, 11), '30 Min. Puffer wie beim ersten Eintragen');
  assert.equal(imFeatureStopp(richtig, jetzt + 2 * MIN), false);
});

test('gebaut ist auch, was in abgeschlossenen Etappen steckt (dann braucht der Abschluss den Pitch)', () => {
  assert.equal(lib.hatGebaut({ ...neuerStatus('x'), meilensteine: [], etappen: [{ name: 'A', erledigt: true, bausteine: [baustein('A', true)] }] }), true);
  assert.equal(lib.hatGebaut({ ...neuerStatus('x'), meilensteine: [] }), false);
  assert.equal(lib.hatGebaut({ ...neuerStatus('x'), meilensteine: [baustein('A')] }), true);
});

test('solange der Prüfer die Gesamtprüfung macht, gibt es keine Übergabe und keinen Abschluss', () => {
  const s = sprint('bauen', { meilensteine: [baustein('Durchstich', true)], gesamtAuftrag: true, gesamtGeprueft: false });
  assert.throws(() => lib.setzePhase(s, 'uebergabe', STOPP), /Gesamtprüfung läuft noch/);
  assert.throws(() => lib.setzePhase({ ...s, phase: 'uebergabe' }, 'fertig', STOPP), /Gesamtprüfung läuft noch/);
  assert.equal(lib.setzePhase(lib.vermerkeGesamtpruefung(s), 'uebergabe', STOPP).phase, 'uebergabe');
});

// Zweites Gegenlesen (08.12.2026): Der Feature-Stopp hängt nur an der Abgabezeit (Puffer aus der ganzen Sprint-Dauer).
test('der Feature-Stopp lässt sich nicht durch geschicktes Umtragen der Abgabe aufheben', () => {
  const start = T(2026, 12, 12, 10);
  const s = setzeAbgabe({ ...neuerStatus('x'), modus: 'hackathon' }, T(2026, 12, 12, 18), start);
  assert.equal(s.featureStopp, T(2026, 12, 12, 16));
  const imStopp = T(2026, 12, 12, 16, 10);
  for (const minuten of [-1, 1]) {
    const neu = setzeAbgabe(s, T(2026, 12, 12, 18) + minuten * MIN, imStopp);
    assert.equal(imFeatureStopp(neu, imStopp + MIN), true, `Abgabe ${minuten} Min. verschoben`);
  }
  const frueher = setzeAbgabe(s, T(2026, 12, 12, 16, 30), T(2026, 12, 12, 15));
  const zurueck = setzeAbgabe(frueher, T(2026, 12, 12, 18), T(2026, 12, 12, 15, 1));
  assert.equal(zurueck.featureStopp, s.featureStopp, 'erst früher, dann wieder 18:00: derselbe Stopp wie vorher');
  const vorStopp = T(2026, 12, 12, 15, 50);
  assert.ok(setzeAbgabe(s, T(2026, 12, 12, 17, 50), vorStopp).featureStopp <= s.featureStopp, 'frühere Abgabe, nie späterer Stopp');
});

test('ein Stand ohne sprintSeit (älterer Zweig) behält beim erneuten Eintragen seinen Feature-Stopp', () => {
  const alt = { ...neuerStatus('x'), modus: 'hackathon', abgabe: T(2026, 12, 12, 17), featureStopp: T(2026, 12, 12, 15) };
  const jetzt = T(2026, 12, 12, 15, 30);
  assert.equal(setzeAbgabe(alt, alt.abgabe, jetzt).featureStopp, alt.featureStopp);
});
