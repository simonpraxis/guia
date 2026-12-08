import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  pruefeEmpfehlung,
  nenntBauform,
  neuerStatus,
  setzePhase,
  pruefeWege,
  vermerkeWahl,
  setzeMeilensteine,
  zaehleIteration,
  erledige,
  bucheKosten,
  fuegeFeinschliffHinzu,
  gibRundenFrei,
  streiche,
  meldeHelfer,
  naechsterSchritt,
  vermerkeGesamtpruefung,
  warte,
  fortschritt,
  anzeige,
} from '../plugins/guia/scripts/lib.mjs';

// Ein Baustein gilt erst nach mindestens einer gezählten Bau-und-Prüf-Runde als abgenommen.
const fertig = (status, nr) => erledige(zaehleIteration(status, nr).status, nr);

test('neuer Status startet in der Phase "klaeren" bei 0 %', () => {
  const s = neuerStatus('Terminbuchung');
  assert.equal(s.titel, 'Terminbuchung');
  assert.equal(s.phase, 'klaeren');
  assert.equal(fortschritt(s), 0);
});

test('unbekannte Phase wird abgelehnt', () => {
  assert.throws(() => setzePhase(neuerStatus('x'), 'quatsch'), /Unbekannte Phase/);
});

test('Fortschritt beim Bauen wächst mit erledigten Bausteinen und hält Platz für den Feinschliff frei', () => {
  let s = setzePhase(neuerStatus('x'), 'bauen');
  s = setzeMeilensteine(s, ['A', 'B', 'C', 'D', 'E']);
  assert.equal(fortschritt(s), 40);
  s = fertig(s, 1);
  s = fertig(s, 2);
  assert.equal(fortschritt(s), 57); // 2 von 6 Schritten: fünf Bausteine und der Feinschliff
  s = fertig(s, 3);
  s = fertig(s, 4);
  s = fertig(s, 5);
  assert.equal(fortschritt(s), 82);
});

test('Feinschliff gibt es genau einmal, und der Fortschritt springt dabei nicht zurück', () => {
  let s = setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), ['A', 'B']);
  s = fertig(fertig(s, 1), 2);
  const vorher = fortschritt(s);
  const erster = fuegeFeinschliffHinzu(s, 'Rückgängig-Knopf');
  assert.equal(erster.ok, true);
  assert.equal(erster.status.meilensteine.length, 3);
  assert.equal(fortschritt(erster.status), vorher);
  assert.match(anzeige(erster.status), /Feinschliff/);
  assert.equal(fortschritt(fertig(erster.status, 3)), 90);
  const zweiter = fuegeFeinschliffHinzu(erster.status, 'Noch etwas');
  assert.equal(zweiter.ok, false);
  assert.equal(zweiter.status.meilensteine.length, 3);
});

test('von der Vorschau bis zur Übergabe gibt es immer einen nächsten Schritt', () => {
  let s = setzeMeilensteine(neuerStatus('x'), ['Startseite', 'Warenkorb']);
  assert.equal(naechsterSchritt(s), null, 'beim Klären darf pausiert werden');
  assert.match(naechsterSchritt(setzePhase(s, 'prototyp')), /Vorschau/);
  s = setzePhase(s, 'bauen');
  assert.match(naechsterSchritt(s), /Startseite/);
  assert.match(naechsterSchritt(fertig(s, 1)), /Warenkorb/);
  s = fertig(fertig(s, 1), 2);
  assert.match(naechsterSchritt(s), /Feinschliff/);
  assert.equal(naechsterSchritt(warte(s, 'Konto anlegen')), null, 'wer auf den Nutzer wartet, darf pausieren');
  assert.match(naechsterSchritt(setzePhase(vermerkeGesamtpruefung(s), 'uebergabe')), /Übergabe/); // seit 0.4.1 erst nach der Gesamtprüfung
  assert.equal(naechsterSchritt(setzePhase(s, 'fertig')), null);
});

test('solange ein Helfer im Hintergrund arbeitet, darf pausiert werden – bis es weitergeht', () => {
  let s = setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), ['Startseite', 'Warenkorb']);
  s = meldeHelfer(s, 'Prüfer für Baustein 1');
  assert.equal(naechsterSchritt(s), null);
  assert.match(anzeige(s), /Helfer arbeitet: Prüfer für Baustein 1/);
  assert.doesNotMatch(anzeige(s), /wartet auf dich/);
  s = fertig(s, 1);
  assert.match(naechsterSchritt(s), /Warenkorb/, 'nach dem Bericht des Helfers gilt die Sperre wieder');
  assert.doesNotMatch(anzeige(s), /Helfer arbeitet/);
  assert.equal(naechsterSchritt(zaehleIteration(meldeHelfer(s, 'Prüfer'), 2).status) === null, false);
});

test('ein Budget von null wird als "keine Zusatzkosten" gezeigt', () => {
  assert.match(anzeige({ ...neuerStatus('x'), budget: 0 }), /keine Zusatzkosten/);
  assert.doesNotMatch(anzeige({ ...neuerStatus('x'), budget: 0 }), /0,00 € von 0,00 €/);
});

test('Bausteine werden einer nach dem anderen gebaut und abgenommen', () => {
  const s = setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), ['A', 'B', 'C']);
  assert.throws(() => zaehleIteration(s, 2), /noch nicht an der Reihe/);
  assert.throws(() => erledige(s, 1), /noch keine Runde/);
  const nachEins = fertig(s, 1);
  assert.throws(() => zaehleIteration(nachEins, 1), /schon abgenommen/);
  assert.throws(() => erledige(zaehleIteration(nachEins, 2).status, 3), /noch nicht an der Reihe/);
  assert.equal(zaehleIteration(nachEins, 2).stopp, false);
});

test('nach einem STOPP kann der Nutzer weitere Runden freigeben oder den Baustein streichen', () => {
  let s = setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), ['A', 'B']);
  for (let i = 0; i < 3; i++) s = zaehleIteration(s, 1).status;
  assert.equal(zaehleIteration(s, 1).stopp, true);
  const frei = gibRundenFrei(zaehleIteration(s, 1).status, 1);
  assert.equal(frei.wartetAuf, null);
  assert.equal(zaehleIteration(frei, 1).stopp, false);
  const gestrichen = streiche(zaehleIteration(s, 1).status, 1);
  assert.equal(gestrichen.meilensteine[0].gestrichen, true);
  assert.match(naechsterSchritt(gestrichen), /"B"/);
  assert.match(anzeige(gestrichen), /Baustein 2 von 2/);
  assert.throws(() => streiche(gestrichen, 1), /schon abgenommen|gestrichen/);
});

test('fertig bedeutet 100 %', () => {
  assert.equal(fortschritt(setzePhase(setzePhase(neuerStatus('x'), 'uebergabe'), 'fertig')), 100);
});

test('Schleifen pro Baustein stoppen bei der Obergrenze', () => {
  let s = setzeMeilensteine(neuerStatus('x'), ['A']);
  for (let i = 1; i <= s.maxIterationen; i++) {
    const r = zaehleIteration(s, 1);
    assert.equal(r.stopp, false);
    s = r.status;
  }
  const r = zaehleIteration(s, 1);
  assert.equal(r.stopp, true);
  assert.equal(r.status.meilensteine[0].iterationen, s.maxIterationen);
});

test('Baustein-Nummer außerhalb der Liste wird abgelehnt', () => {
  const s = setzeMeilensteine(neuerStatus('x'), ['A']);
  assert.throws(() => fertig(s, 2), /Baustein 2 gibt es nicht/);
});

test('Kosten über dem Budget werden nicht gebucht', () => {
  let s = { ...neuerStatus('x'), budget: 10 };
  let r = bucheKosten(s, 8, 'Karten-API');
  assert.equal(r.ok, true);
  s = r.status;
  r = bucheKosten(s, 3, 'Bilder');
  assert.equal(r.ok, false);
  assert.equal(r.status.kosten.length, 1);
});

test('ohne gesetztes Budget wird nichts gebucht', () => {
  const r = bucheKosten(neuerStatus('x'), 1, 'irgendwas');
  assert.equal(r.ok, false);
});

test('Anzeige nennt Schritt, Prozent, Baustein und Kosten', () => {
  let s = setzePhase({ ...neuerStatus('x'), budget: 20 }, 'bauen');
  s = setzeMeilensteine(s, ['A', 'B', 'C', 'D', 'E']);
  s = fertig(s, 1);
  s = bucheKosten(s, 2, 'Karten-API').status;
  const zeile = anzeige(s);
  assert.match(zeile, /Schritt 5 von 6: Bauen/);
  assert.match(zeile, /48 %/);
  assert.match(zeile, /Baustein 2 von 5/);
  assert.match(zeile, /2,00 € von 20,00 €/);
});

const WEGE = 'Problem: Termine werden vergessen.\n## Weg 1: Kalender – so hattest du es dir gedacht\nBauen nötig: nein\n## Weg 2: Erinnerung per SMS\nBauen nötig: nein\nEmpfehlung: Weg 2, weil niemand in den Kalender schaut.\n';

test('Lösungswege: verlangt das Problem, mindestens zwei Wege und eine begründete Empfehlung', () => {
  const gut = vermerkeWahl(WEGE, 2).text;
  assert.equal(pruefeWege(gut), null);
  assert.match(pruefeWege(''), /wege\.md/);
  assert.match(pruefeWege(gut.replace('Problem: Termine werden vergessen.\n', '')), /Problem/);
  assert.match(pruefeWege(gut.replace('## Weg 2: Erinnerung per SMS\nBauen nötig: nein\n', '')), /zwei/);
  assert.match(pruefeWege(gut.replace(/Empfehlung:.*/, 'Empfehlung: Weg 2')), /weil/);
});

test('Lösungswege: die Wahl des Nutzers wird eigens vermerkt, die Empfehlung bleibt stehen', () => {
  assert.match(pruefeWege(WEGE), /wahl <Nr>/, 'ohne vermerkte Wahl gibt es keinen Plan');
  const { text, name } = vermerkeWahl(WEGE, 1);
  assert.equal(name, 'Kalender');
  assert.match(text, /^Gewählt: Weg 1 \(Kalender\)$/m);
  assert.match(text, /^Empfehlung: Weg 2, weil niemand in den Kalender schaut\.$/m);
  assert.equal(pruefeWege(text), null);
  const anders = vermerkeWahl(text, 2).text;
  assert.equal(anders.match(/^Gewählt:/gm).length, 1, 'eine neue Wahl ersetzt die alte');
  assert.match(anders, /^Gewählt: Weg 2 \(Erinnerung per SMS\)$/m);
  assert.throws(() => vermerkeWahl(WEGE, 3), /Weg 3 gibt es nicht/);
});

test('Lösungswege: eine nach der Frage umgeschriebene Empfehlung fällt auf und wird beim Vermerken zurückgesetzt', () => {
  const festgehalten = 'Empfehlung: Weg 2, weil niemand in den Kalender schaut.';
  const umgeschrieben = WEGE.replace(/Empfehlung:.*/, 'Empfehlung: Weg 1, weil du dich dafür entschieden hast.');
  const ohneHilfe = vermerkeWahl(umgeschrieben, 1).text;
  assert.match(pruefeWege(ohneHilfe, festgehalten), /Empfehlung/);
  const r = vermerkeWahl(umgeschrieben, 1, festgehalten);
  assert.equal(r.wiederhergestellt, true);
  assert.match(r.text, /^Empfehlung: Weg 2, weil niemand in den Kalender schaut\.$/m);
  assert.equal(pruefeWege(r.text, festgehalten), null);
  assert.equal(vermerkeWahl(WEGE, 1, festgehalten).wiederhergestellt, false);
});

// Aus dem Lauf mit 0.5.1: Empfohlen wurde ein Bau, obwohl ein Weg ohne Bau dasselbe Problem löste – begründet mit Ungeprüftem.
const MIT_FERTIGEM = 'Problem: Geburtstage werden vergessen.\n## Weg 1: Eigene App – so hattest du es dir gedacht\nBauen nötig: ja\n## Weg 2: Kalender von Apple\nBauen nötig: nein\n## Weg 3: Eintragsseite\nBauen nötig: ja\nEmpfehlung: Weg 3, weil zwei Hinweise möglich sind.\n';

test('Lösungswege: jeder Weg sagt, ob dafür gebaut werden muss', () => {
  assert.match(pruefeEmpfehlung(WEGE.replace('Bauen nötig: nein\n', '')), /Bauen nötig/);
  assert.equal(pruefeEmpfehlung(WEGE), null);
});

test('Lösungswege: wer einen Bau empfiehlt, obwohl es einen Weg ohne Bau gibt, belegt den Mehrwert mit einer Quelle', () => {
  assert.match(pruefeEmpfehlung(MIT_FERTIGEM), /Mehrwert des Baus/);
  assert.match(pruefeEmpfehlung(MIT_FERTIGEM), /Weg 2/, 'der Hinweis nennt den Weg ohne Bau');
  assert.match(pruefeEmpfehlung(`${MIT_FERTIGEM}Mehrwert des Baus: zwei Hinweise, Nutzer berichten von verpassten Hinweisen.\n`), /Quelle/, 'eine Behauptung ohne Quelle reicht nicht');
  assert.equal(pruefeEmpfehlung(`${MIT_FERTIGEM}Mehrwert des Baus: Der Kalender zeigt nur einen Hinweis – Quelle: https://support.apple.com/de-de/guide/calendar\n`), null);
  assert.equal(pruefeEmpfehlung(MIT_FERTIGEM.replace(/Empfehlung:.*/, 'Empfehlung: Weg 2, weil nichts gebaut werden muss.')), null, 'der Weg ohne Bau braucht keinen Beleg');
  assert.equal(pruefeEmpfehlung(MIT_FERTIGEM.replace('Bauen nötig: nein', 'Bauen nötig: ja')), null, 'ohne fertigen Weg gibt es nichts zu belegen');
  assert.match(pruefeWege(vermerkeWahl(MIT_FERTIGEM, 3).text), /Mehrwert des Baus/, 'ohne Beleg gibt es keinen Plan');
});

test('Bauform: erkennt Antworten, die schon beim Verstehen eine Bauform anbieten', () => {
  const frage = (...labels) => [{ question: 'x', options: labels.map((label) => ({ label, description: 'y' })) }];
  assert.equal(nenntBauform(frage('Web-App mit Mitteilungen (empfohlen)', 'Weiß nicht – entscheide du')), true);
  assert.equal(nenntBauform(frage('Eine App fürs Handy', 'Eine Internetseite')), true);
  assert.equal(nenntBauform(frage('Nur ich', 'Meine Familie', 'Weiß nicht – entscheide du')), false);
  assert.equal(nenntBauform(frage('Am iPhone', 'Am Mac', 'An beiden')), false, 'Geräte sind eine Tatsache, keine Bauform');
  assert.equal(nenntBauform([]), false);
});

// Aus dem Katalog-Lauf vom 19.11.2026 (Fall „unklar“), wörtlich: Die Antwort beschreibt, womit der Nutzer heute arbeitet.
// Das ist eine Tatsache und kein Angebot, etwas zu bauen – die Sperre kostete dort einen Schritt.
test('Bauform: eine Frage nach dem heutigen Zustand bietet keine Bauform an', () => {
  const heute = [{
    question: 'Wie schreibst du deine Rechnungen heute, und wie viele sind es ungefähr?',
    options: ['Word oder Excel-Vorlage, wenige pro Monat', 'Word oder Excel-Vorlage, viele pro Monat', 'Mit einem Programm, das mich stört', 'Weiß nicht – entscheide du'].map((label) => ({ label })),
  }];
  assert.equal(nenntBauform(heute), false);
  assert.equal(nenntBauform([{ question: 'Was benutzt du bisher dafür?', options: [{ label: 'Eine Tabelle' }, { label: 'Nichts' }] }]), false);
  assert.equal(nenntBauform([{ question: 'Was soll es werden?', options: [{ label: 'Ein Programm für den Mac' }] }]), true, 'ohne Bezug auf heute bleibt es ein Angebot');
});
