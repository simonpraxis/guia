#!/usr/bin/env node
// Verwaltet den Projektstand im Ordner .guia/ des aktuellen Projekts.
// Exit-Codes: 0 = in Ordnung, 1 = Bedienfehler, 3 = STOPP (Obergrenze oder Budget erreicht),
// 4 = nicht bestanden (Prüf-Befehl rot oder Zugangsdaten im Stand).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  neuerStatus,
  setzePhase,
  brauchtWege,
  pruefeWege,
  vermerkeWahl,
  setzeMeilensteine,
  setzeEtappen,
  schliesseEtappe,
  laufendeEtappe,
  zaehleIteration,
  erledige,
  vermerkeGesamtpruefung,
  bucheKosten,
  fuegeFeinschliffHinzu,
  gibRundenFrei,
  streiche,
  meldeHelfer,
  warte,
  anzeige,
  starteUhr,
  stoppeUhr,
  leseZeitpunkt,
  setzeAbgabe,
  uhrzeitText,
  pruefePitch,
  hatGebaut,
  helferZurueck,
  AUTOR,
  GUIA_LINK,
  DANK,
} from './lib.mjs';
import { fuehrePruefungAus, pruefeStand, sichere } from './sichern-lib.mjs';
import { gibtEsProjekt, ladeStatus, ordnerVon, pruefauftragText, protokolliere as schreibeProtokoll, speichereStatus, standText } from './projekt.mjs';

const WURZEL = process.cwd();
const ORDNER = ordnerVon(WURZEL);
const STOPP = 3;
const NICHT_BESTANDEN = 4;

const lade = () => ladeStatus(WURZEL);
const speichere = (status) => speichereStatus(WURZEL, status);
const protokolliere = (text) => schreibeProtokoll(WURZEL, text);

// Lässt den Prüf-Befehl laufen und meldet das Ergebnis in wenigen Zeilen. Liefert true, wenn bestanden.
function pruefe(status) {
  if (!status.pruefbefehl) {
    throw new Error('Es ist noch kein Prüf-Befehl festgelegt. Zuerst: guia.mjs pruefbefehl "<Befehl, der alle Tests laufen lässt>"');
  }
  // Den Befehl nennen: Die Erlaubnis-Abfrage von Claude Code sieht nur diesen node-Aufruf, nicht den Prüf-Befehl selbst.
  console.log(`Prüf-Befehl: ${status.pruefbefehl}`);
  const p = fuehrePruefungAus(WURZEL, status.pruefbefehl);
  if (p.ok) {
    console.log(`Prüfung bestanden (${p.sekunden} s).${p.ende ? `\n${p.ende}` : ''}`);
    return true;
  }
  const grund = p.abgebrochen ? 'nach 15 Minuten abgebrochen' : `Exit-Code ${p.code}`;
  console.log(`Prüfung NICHT bestanden (${grund}, ${p.sekunden} s). Ende der Ausgabe:\n${p.ende}`);
  process.exitCode = NICHT_BESTANDEN;
  return false;
}

// Sucht im ungesicherten Stand nach Zugangsdaten. Liefert true, wenn nichts gefunden wurde.
function ohneZugangsdaten() {
  const { funde } = pruefeStand(WURZEL);
  if (funde.length === 0) return true;
  console.log(
    `Nicht gesichert: Im Stand stehen Zugangsdaten.\n${funde.map((f) => `- ${f.pfad}:${f.zeile} – ${f.art}`).join('\n')}\n` +
      'Zugangsdaten gehören in die Datei .env (die nie gesichert wird) und werden im Code nur von dort gelesen. ' +
      'Ist es wirklich kein Geheimnis, etwa ein Beispielwert: die Zeile mit dem Kommentar "guia:kein-geheimnis" kennzeichnen.',
  );
  process.exitCode = NICHT_BESTANDEN;
  return false;
}

function melde(sicherung, was) {
  if (sicherung.ohneGit) console.log(`${was}. Nicht gesichert: Auf diesem Rechner fehlt git.`);
  else if (sicherung.fehler) console.log(`${was}. Sichern ist fehlgeschlagen: ${sicherung.fehler}`);
  else console.log(sicherung.neu ? `${was} und gesichert (${sicherung.kennung}).` : `${was}. Es gab nichts Neues zu sichern.`);
}

function zahl(wert, name) {
  const n = Number(String(wert).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) throw new Error(`${name} muss eine Zahl ab 0 sein, bekommen: "${wert}"`);
  return n;
}

const befehle = {
  init(argumente) {
    const titel = argumente.find((a) => !a.startsWith('--'));
    const hackathon = argumente.includes('--hackathon');
    if (!titel) throw new Error('Titel fehlt: guia.mjs init "<Titel>"');
    if (gibtEsProjekt(WURZEL)) throw new Error('Hier läuft schon ein Guia-Projekt. Stand ansehen: guia.mjs anzeige');
    mkdirSync(ORDNER, { recursive: true });
    writeFileSync(join(ORDNER, 'protokoll.md'), `# Protokoll: ${titel}\n\nEntscheidungen, Freigaben und Kosten in zeitlicher Reihenfolge.\n\n`);
    const status = hackathon ? { ...neuerStatus(titel), modus: 'hackathon' } : neuerStatus(titel);
    speichere(status);
    protokolliere(hackathon ? 'Projekt angelegt (Hackathon-Modus)' : 'Projekt angelegt');
    if (hackathon) console.log('Hackathon-Modus. Als Nächstes die Abgabezeit eintragen: abgabe "<Zeitpunkt>".');
    return status;
  },
  // Abgabezeit eintragen (schaltet den Hackathon-Modus ein). Daraus folgt der Feature-Stopp.
  abgabe(text) {
    const vorher = lade();
    const jetzt = Date.now();
    const status = setzeAbgabe(vorher, leseZeitpunkt(text.join(' '), jetzt), jetzt);
    protokolliere(`Abgabe: ${uhrzeitText(status.abgabe)} (Feature-Stopp ${uhrzeitText(status.featureStopp)})`);
    return status;
  },
  dank() {
    console.log(`${DANK.de}\n${DANK.en}`);
    return null;
  },
  phase([name]) {
    const vorher = lade();
    const hackathon = vorher.modus === 'hackathon';
    // Im Hackathon wird erst abgeschlossen, wenn PITCH.md mit der Dank-Zeile im Projektordner liegt – aus jeder Phase,
    // sobald etwas gebaut wurde. Wer ohne Bausteine aufhört, braucht keinen Pitch.
    const mitPitch = hackathon && name === 'fertig' && hatGebaut(vorher);
    if (mitPitch) {
      const pitch = join(WURZEL, 'PITCH.md');
      const fehler = pruefePitch(existsSync(pitch) ? readFileSync(pitch, 'utf8') : null);
      if (fehler) throw new Error(fehler);
    }
    if (brauchtWege(vorher, name)) {
      const datei = join(ORDNER, 'wege.md');
      const fehler = pruefeWege(existsSync(datei) ? readFileSync(datei, 'utf8') : '', vorher.empfehlung ?? null);
      if (fehler) throw new Error(fehler);
    }
    const gesetzt = setzePhase(vorher, name);
    const status = name === 'bauen' && vorher.phase !== 'bauen' ? starteUhr(gesetzt, Date.now()) : gesetzt;
    rmSync(join(ORDNER, '.plan-erinnert'), { force: true }); // siehe eine-frage.mjs
    protokolliere(`Phase: ${name}`);
    if (mitPitch) {
      console.log(
        'Zum Schluss: Wünsch dem Team viel Erfolg. Sag in einem Satz, dass Guia kostenlos ist und die Dank-Zeile in PITCH.md steht – ' +
          `wer mag, nennt Guia im Pitch. Rückmeldung an ${AUTOR}: ${GUIA_LINK}/issues`,
      );
    }
    return status;
  },
  // Hält fest, welchen Lösungsweg der Nutzer nimmt – in wege.md und im Protokoll. Die Empfehlung bleibt, wie er sie gesehen hat.
  wahl([nr]) {
    const status = lade();
    const datei = join(ORDNER, 'wege.md');
    if (!existsSync(datei)) throw new Error('Es gibt noch keine .guia/wege.md. Erst die Lösungswege entwerfen (phasen/2-loesungscheck.md), dann: wahl <Nr>');
    const { text, name, wiederhergestellt } = vermerkeWahl(readFileSync(datei, 'utf8'), Number(nr), status.empfehlung ?? null);
    writeFileSync(datei, text);
    protokolliere(`Wahl: Weg ${nr}${name ? ` (${name})` : ''}`);
    if (wiederhergestellt) console.log('Die Empfehlung in wege.md steht wieder so da, wie der Nutzer sie gesehen hat. Sie hält fest, was du geraten hast; seine Entscheidung steht in der Zeile „Gewählt“.');
    return { ...status, gewaehlt: Number(nr), gefragtSeitWahl: false }; // siehe eine-frage.mjs und setzePhase
  },
  etappen(namen) {
    const status = setzeEtappen(lade(), namen);
    protokolliere(`Etappen festgelegt: ${namen.join(' | ')}`);
    return status;
  },
  bausteine(namen) {
    if (namen.length === 0) throw new Error('Mindestens ein Baustein nötig.');
    const gesetzt = setzeMeilensteine(lade(), namen, Date.now()); // im Hackathon: Sperre ab dem Feature-Stopp
    const status = gesetzt.phase === 'bauen' ? starteUhr(gesetzt, Date.now()) : gesetzt; // neue Etappe: Uhr neu
    const etappe = laufendeEtappe(status);
    protokolliere(`Bausteine${etappe ? ` für Etappe ${etappe}` : ''} festgelegt: ${namen.join(' | ')}`);
    return status;
  },
  pruefbefehl(befehl) {
    if (befehl.length === 0) throw new Error('Befehl fehlt: guia.mjs pruefbefehl "<Befehl, der alle Tests laufen lässt>"');
    protokolliere(`Prüf-Befehl: ${befehl.join(' ')}`);
    return { ...lade(), pruefbefehl: befehl.join(' ') };
  },
  pruefe() {
    pruefe(lade());
    return null;
  },
  sichern(text) {
    if (text.length === 0) throw new Error('Text fehlt: guia.mjs sichern "<was jetzt fertig ist>"');
    lade();
    if (!ohneZugangsdaten()) return null;
    protokolliere(text.join(' '));
    melde(sichere(WURZEL, text.join(' ')), 'Stand geprüft');
    return null;
  },
  iteration([nr]) {
    const { status, stopp } = zaehleIteration(lade(), Number(nr));
    if (stopp) {
      protokolliere(`STOPP: Baustein ${nr} hat die Obergrenze von ${status.maxIterationen} Runden erreicht`);
      console.log(`STOPP: Baustein ${nr} hat ${status.maxIterationen} Bau-und-Prüf-Runden hinter sich. Nicht weiterbauen, sondern dem Nutzer kurz berichten und fragen, wie es weitergehen soll.`);
      process.exitCode = STOPP;
    }
    return status;
  },
  // Abnehmen in einem Schritt: Reihenfolge und Prüfrunde stimmen, der Prüf-Befehl besteht,
  // im Stand stehen keine Zugangsdaten – erst dann gilt der Baustein als fertig und wird gesichert.
  erledigt([nr]) {
    const vorher = lade();
    const status = stoppeUhr(erledige(vorher, Number(nr)), Number(nr), Date.now());
    if (!pruefe(vorher) || !ohneZugangsdaten()) return null;
    const name = status.meilensteine[Number(nr) - 1].name;
    speichere(status);
    protokolliere(`Baustein ${nr} abgenommen: ${name}`);
    melde(sichere(WURZEL, `Baustein ${nr}: ${name}`), `Baustein ${nr} abgenommen`);
    return status;
  },
  'etappe-fertig'() {
    const vorher = lade();
    const nr = laufendeEtappe(vorher);
    const { status, letzte } = schliesseEtappe(vorher);
    const name = vorher.etappen[nr - 1].name;
    speichere(status);
    protokolliere(`Etappe ${nr} abgeschlossen: ${name}`);
    if (ohneZugangsdaten()) melde(sichere(WURZEL, `Etappe ${nr} abgeschlossen: ${name}`, `guia-etappe-${nr}`), `Etappe ${nr} abgeschlossen`);
    if (letzte) console.log('Das war die letzte Etappe.');
    return status;
  },
  'weitere-runden'([nr]) {
    const status = starteUhr(gibRundenFrei(lade(), Number(nr)), Date.now()); // die Zeit bis zur Entscheidung zählt nicht
    protokolliere(`Nutzer gibt weitere Runden für Baustein ${nr} frei`);
    return status;
  },
  streichen([nr]) {
    const status = streiche(lade(), Number(nr));
    protokolliere(`Baustein ${nr} gestrichen: ${status.meilensteine[Number(nr) - 1].name}`);
    return status;
  },
  feinschliff(name) {
    if (name.length === 0) throw new Error('Beschreibung fehlt: guia.mjs feinschliff "<Beschreibung>"');
    const { status, ok } = fuegeFeinschliffHinzu(lade(), name.join(' '), Date.now());
    if (!ok) throw new Error('Eine Feinschliff-Runde gab es schon. Weitere Ideen gehören in .guia/ideen.md unter "Für später".');
    protokolliere(`Feinschliff angelegt: ${name.join(' ')}`);
    console.log(`Der Feinschliff ist Baustein Nr. ${status.meilensteine.length}.`);
    return status;
  },
  budget([betrag]) {
    const budget = zahl(betrag, 'Budget');
    protokolliere(`Budget für Zusatzdienste festgelegt: ${budget} €`);
    return { ...lade(), budget };
  },
  kosten([betrag, ...zweck]) {
    const text = zweck.join(' ');
    if (!text) throw new Error('Zweck fehlt: guia.mjs kosten <Betrag> "<Zweck>"');
    const { status, ok } = bucheKosten(lade(), zahl(betrag, 'Betrag'), text);
    if (!ok) {
      protokolliere(`STOPP: ${betrag} € für "${text}" nicht gebucht (Budget fehlt oder reicht nicht)`);
      console.log(`STOPP: ${betrag} € für "${text}" passen nicht ins Budget. Nichts kaufen, sondern den Nutzer fragen.`);
      process.exitCode = STOPP;
    } else {
      protokolliere(`Kosten freigegeben: ${betrag} € für "${text}"`);
    }
    return status;
  },
  helfer(wer) {
    if (wer.length === 0) throw new Error('Angabe fehlt: guia.mjs helfer "<welcher Helfer>"');
    return meldeHelfer(lade(), wer.join(' '));
  },
  warte(grund) {
    if (grund.length === 0) throw new Error('Grund fehlt: guia.mjs warte "<Grund>"');
    protokolliere(`Wartet auf den Nutzer: ${grund.join(' ')}`);
    return warte(lade(), grund.join(' '));
  },
  log(text) {
    if (text.length === 0) throw new Error('Text fehlt: guia.mjs log "<Text>"');
    protokolliere(text.join(' '));
    return lade();
  },
  anzeige() {
    return lade();
  },
  // Von Hand, wenn die Rückmeldung des Prüfers nicht von selbst vermerkt wurde: Das löst auch die Sperre „Gesamtprüfung läuft noch“.
  'gesamt-geprueft'() {
    const status = helferZurueck(vermerkeGesamtpruefung(lade()));
    protokolliere('Gesamtprüfung durch den Prüfer');
    return status;
  },
  stand() {
    console.log(standText(WURZEL, lade()));
    return null;
  },
  pruefauftrag() {
    console.log(pruefauftragText(WURZEL, lade()));
    return null;
  },
};

const [befehl, ...argumente] = process.argv.slice(2);
try {
  if (!befehle[befehl]) {
    throw new Error(`Unbekannter Befehl "${befehl ?? ''}". Erlaubt: ${Object.keys(befehle).join(', ')}`);
  }
  // Befehle, die nur Auskunft geben oder abgelehnt haben, liefern nichts zurück: Dann bleibt der Stand, wie er ist.
  const status = befehle[befehl](argumente);
  if (status) {
    speichere(status);
    console.log(anzeige(status));
  }
} catch (fehler) {
  console.error(fehler.message);
  process.exitCode = 1;
}
