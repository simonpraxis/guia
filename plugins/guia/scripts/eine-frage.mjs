#!/usr/bin/env node
// Sperre vor dem Fragen-Werkzeug. In einem laufenden Guia-Projekt gilt:
// 1. Immer nur eine Frage gleichzeitig.
// 2. Bevor der Plan bestätigt wird, muss er neben der Frage zu sehen sein – der Steckbrief liegt
//    in einem versteckten Ordner, den ein Laie nicht öffnet. Daran wird einmal erinnert.
// 3. Beim Verstehen wird nichts empfohlen und noch keine Bauform angeboten: Die ergibt sich erst aus dem Bericht des Scouts.
//    Eine Empfehlung wird immer zurückgewiesen, an die Bauform wird einmal erinnert.
//    Im Hackathon-Modus gilt Regel 3 nicht: Dort steht die Aufgabe fest, es gibt keinen Scout, und Fragen wie
//    „Wie zeigt ihr die Demo?“ brauchen eine Empfehlung.
// 4. Wird der Nutzer nach dem Lösungsweg gefragt, ist die Empfehlung festgehalten, wie er sie sieht.
//    So lässt sie sich nach seiner Entscheidung nicht mehr umschreiben (siehe "wahl" in guia.mjs).
//    Eine Empfehlung für einen Bau bekommt er nur zu sehen, wenn belegt ist, was der Bau mehr kann als ein Weg ohne Bau.
// 5. Jede durchgelassene Frage nach "wahl" wird vermerkt: Ohne sie nimmt "phase fertig" eine vorhandene Lösung nicht ab
//    (der Nutzer soll gefragt werden, ob das Einrichten geklappt hat).
// Exit-Code 2 blockiert den Aufruf und gibt die Meldung an Claude zurück. Bei jedem Fehler wird nicht blockiert.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { empfehlungIn, nenntBauform, pruefeEmpfehlung } from './lib.mjs';
import { ordnerVon } from './projekt.mjs';

try {
  const eingabe = JSON.parse(readFileSync(0, 'utf8'));
  const ordner = ordnerVon(eingabe.cwd);
  const status = JSON.parse(readFileSync(join(ordner, 'status.json'), 'utf8'));
  const fragen = eingabe.tool_input?.questions ?? [];
  const erinnert = join(ordner, '.plan-erinnert');
  const aenderung = {};
  const verstehen = status.phase === 'klaeren' && status.modus !== 'hackathon'; // siehe Regel 3
  const zeigtPlan =fragen.some((frage) => (frage.options ?? []).some((m) => typeof m.preview === 'string' && m.preview.trim().length >= 200));
  if (status.phase !== 'fertig' && fragen.length > 1) {
    console.error(
      `Im Guia-Projekt bitte immer nur eine Frage auf einmal stellen (das waren ${fragen.length}). ` +
        'Stelle jetzt nur die wichtigste Frage. Die übrigen folgen einzeln – oder entfallen, wenn die Antwort sie überflüssig macht.',
    );
    process.exitCode = 2;
  } else if (status.phase === 'steckbrief' && existsSync(join(ordner, 'steckbrief.md')) && !zeigtPlan && !existsSync(erinnert)) {
    writeFileSync(erinnert, ''); // nur einmal erinnern, damit die Regel nie zur Sackgasse wird
    console.error(
      'Gleich bestätigt der Nutzer den Plan, aber er sieht ihn nicht: Der Steckbrief liegt in einem versteckten Ordner. ' +
        'Gib der Antwort, mit der er zustimmt, ein Feld "preview" mit dem vollständigen Text des Steckbriefs, dann erscheint er neben der Frage. ' +
        'Stell die Frage danach noch einmal. Betrifft deine Frage gar nicht die Bestätigung des Plans, stell sie einfach erneut.',
    );
    process.exitCode = 2;
  } else if (verstehen && fragen.some((frage) => (frage.options ?? []).some((m) => /\(empfohlen\)/i.test(m.label ?? '')))) {
    console.error(
      'Beim Verstehen wird noch nichts empfohlen: Hier fragst du nach Tatsachen (das Problem, wer es benutzt, welche Geräte er hat), nicht nach der Lösung. ' +
        'Eine Antwort mit „(empfohlen)“ zeigt, dass die Frage schon eine Lösung auswählt, bevor der Scout gesucht hat. ' +
        'Stell die Frage als Frage nach einer Tatsache und ohne Empfehlung – oder lass sie weg, nimm das Naheliegende an und geh weiter zu Phase 2.',
    );
    process.exitCode = 2;
  } else if (verstehen && nenntBauform(fragen) && !existsSync(join(ordner, '.bauform-erinnert'))) {
    writeFileSync(join(ordner, '.bauform-erinnert'), '');
    console.error(
      'Diese Frage bietet schon eine Bauform an (App, Seite, Programm …), bevor der Scout gesucht hat. Welche Form die beste ist, zeigt erst sein Bericht. ' +
        'Frag jetzt nur, was du über das Problem und den Nutzer wissen musst (etwa: welche Geräte er benutzt, wann er es braucht), oder geh weiter zu Phase 2. ' +
        'Hat der Nutzer die Bauform selbst verlangt oder geht es um etwas anderes, stell die Frage einfach erneut.',
    );
    process.exitCode = 2;
  } else if (status.phase === 'loesungscheck' && existsSync(join(ordner, 'wege.md'))) {
    const wege = readFileSync(join(ordner, 'wege.md'), 'utf8');
    const empfehlung = empfehlungIn(wege);
    const unbelegt = empfehlung ? pruefeEmpfehlung(wege) : null;
    if (unbelegt) {
      console.error(`${unbelegt} Stell die Frage danach noch einmal.`);
      process.exitCode = 2;
    } else if (empfehlung && empfehlung !== status.empfehlung) aenderung.empfehlung = empfehlung;
  }
  if (process.exitCode !== 2 && status.gewaehlt && !status.gefragtSeitWahl) aenderung.gefragtSeitWahl = true;
  if (Object.keys(aenderung).length > 0) writeFileSync(join(ordner, 'status.json'), `${JSON.stringify({ ...status, ...aenderung }, null, 2)}\n`);
} catch {
  // Kein Guia-Projekt oder unlesbare Eingabe: nichts blockieren.
}
