// Große Vorhaben: Etappen, Obergrenze für Bausteine, Fortschritt und nächster Schritt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  neuerStatus,
  setzePhase,
  setzeMeilensteine,
  setzeEtappen,
  schliesseEtappe,
  zaehleIteration,
  erledige,
  fuegeFeinschliffHinzu,
  naechsterSchritt,
  fortschritt,
  anzeige,
  offenerBaustein,
  vermerkeGesamtpruefung,
  MAX_BAUSTEINE,
} from '../plugins/guia/scripts/lib.mjs';

function nimmAb(status, nr) {
  return erledige(zaehleIteration(status, nr).status, nr);
}

// Schließt die Etappe so ab, wie es im echten Ablauf geschieht: erst prüft der Prüfer die ganze Etappe.
const schliesseGeprueft = (status) => schliesseEtappe(vermerkeGesamtpruefung(status));

function grossesProjekt() {
  let s = setzeEtappen(neuerStatus('Trainings-App'), ['Kern: Training erfassen', 'Auswertung', 'Trainer-Ansicht']);
  return setzePhase(s, 'bauen');
}

test('mehr Bausteine als die Obergrenze werden abgelehnt und auf Etappen verwiesen', () => {
  const zuViele = Array.from({ length: MAX_BAUSTEINE + 1 }, (_, i) => `B${i}`);
  assert.throws(() => setzeMeilensteine(neuerStatus('x'), zuViele), /Etappen/);
  assert.equal(setzeMeilensteine(neuerStatus('x'), zuViele.slice(1)).meilensteine.length, MAX_BAUSTEINE);
});

test('Etappen brauchen mindestens zwei Einträge', () => {
  assert.throws(() => setzeEtappen(neuerStatus('x'), ['nur eine']), /mindestens zwei/);
});

test('in einem großen Vorhaben werden zuerst die Bausteine der laufenden Etappe festgelegt', () => {
  const s = grossesProjekt();
  assert.match(naechsterSchritt(s), /Bausteine für Etappe 1/);
  assert.match(anzeige(s), /Etappe 1 von 3/);
});

test('eine Etappe lässt sich erst abschließen, wenn alle ihre Bausteine abgenommen sind', () => {
  let s = setzeMeilensteine(grossesProjekt(), ['A', 'B']);
  assert.throws(() => schliesseEtappe(s), /noch offen/);
  s = nimmAb(nimmAb(s, 1), 2);
  assert.match(naechsterSchritt(s), /Etappe 1 .*abschließen/);
  const { status, letzte } = schliesseGeprueft(s);
  assert.equal(letzte, false);
  assert.equal(status.etappen[0].erledigt, true);
  assert.equal(status.etappen[0].bausteine.length, 2);
  assert.deepEqual(status.meilensteine, []);
  assert.match(status.wartetAuf, /Etappe 1/);
  assert.equal(naechsterSchritt(status), null, 'nach einer Etappe schaut der Nutzer drauf, bevor es weitergeht');
});

test('ohne Bausteine gibt es keine Etappe abzuschließen', () => {
  assert.throws(() => schliesseEtappe(grossesProjekt()), /keine Bausteine/);
  assert.throws(() => schliesseEtappe(setzePhase(neuerStatus('klein'), 'bauen')), /keine Etappen/);
});

test('nach der letzten Etappe geht es zur Gesamtprüfung und Übergabe, ohne auf den Nutzer zu warten', () => {
  let s = grossesProjekt();
  for (let e = 0; e < 3; e++) {
    s = nimmAb(setzeMeilensteine({ ...s, wartetAuf: null }, ['A']), 1);
    const ergebnis = schliesseGeprueft(s);
    s = ergebnis.status;
    assert.equal(ergebnis.letzte, e === 2);
  }
  assert.equal(s.wartetAuf, null);
  assert.match(naechsterSchritt(s), /Alle Etappen sind fertig/);
  assert.match(anzeige(s), /alle 3 Etappen fertig/);
});

test('der Fortschritt verteilt sich über die Etappen und springt nie zurück', () => {
  let s = grossesProjekt();
  const werte = [fortschritt(s)];
  for (let e = 0; e < 3; e++) {
    s = setzeMeilensteine({ ...s, wartetAuf: null }, ['A', 'B']);
    werte.push(fortschritt(s));
    s = nimmAb(s, 1);
    werte.push(fortschritt(s));
    s = nimmAb(s, 2);
    werte.push(fortschritt(s));
    s = schliesseGeprueft(s).status;
    werte.push(fortschritt(s));
  }
  assert.equal(werte[0], 40);
  assert.equal(werte.at(-1), 90);
  for (let i = 1; i < werte.length; i++) assert.ok(werte[i] >= werte[i - 1], `Rücksprung bei ${i}: ${werte.join(', ')}`);
});

test('jede Etappe darf ihren eigenen Feinschliff haben', () => {
  let s = nimmAb(setzeMeilensteine(grossesProjekt(), ['A']), 1);
  assert.equal(fuegeFeinschliffHinzu(s, 'Feinschliff 1').ok, true);
  s = nimmAb(fuegeFeinschliffHinzu(s, 'Feinschliff 1').status, 2);
  s = setzeMeilensteine({ ...schliesseGeprueft(s).status, wartetAuf: null }, ['B']);
  assert.equal(fuegeFeinschliffHinzu(nimmAb(s, 1), 'Feinschliff 2').ok, true);
});

test('der offene Baustein lässt sich mit Nummer und Runde abfragen', () => {
  let s = setzeMeilensteine(setzePhase(neuerStatus('x'), 'bauen'), ['A', 'B']);
  assert.deepEqual(offenerBaustein(s), { nr: 1, name: 'A', runde: 0, feinschliff: false });
  s = nimmAb(s, 1);
  assert.equal(offenerBaustein(s).nr, 2);
  assert.equal(offenerBaustein(nimmAb(s, 2)), null);
});

test('kleine Vorhaben ohne Etappen verhalten sich wie bisher', () => {
  let s = setzeMeilensteine(setzePhase(neuerStatus('klein'), 'bauen'), ['A']);
  assert.doesNotMatch(anzeige(s), /Etappe/);
  s = nimmAb(s, 1);
  assert.match(naechsterSchritt(s), /Alle Bausteine sind abgenommen/);
});
