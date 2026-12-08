#!/usr/bin/env node
// Sperre bei jeder neuen Nachricht des Nutzers: Ist das Gespräch groß geworden, bekommt Guia den Hinweis,
// eine neue Sitzung vorzuschlagen. Jeder Schritt liest das ganze Gespräch erneut – ein langes Gespräch macht
// jeden Schritt teurer und ungenauer. Der Stand steht in .guia/ und wird beim Sitzungsstart eingespielt,
// eine neue Sitzung verliert also nichts. Starten kann sie nur der Nutzer (/clear).
// Ohne laufendes Projekt, unter der Schwelle und bei jedem Fehler: keine Ausgabe.
// Außerdem: Wartet Guia nach einer Wahl auf den Nutzer („warte“), ist seine neue Nachricht die Antwort auf die Frage,
// ob das Einrichten geklappt hat – das zählt wie eine Auswahlfrage (siehe eine-frage.mjs und pruefeEinrichten in lib.mjs).
import { readFileSync } from 'node:fs';
import { gibtEsProjekt, ladeStatus, speichereStatus } from './projekt.mjs';

// Ab diesem Umfang (Tokens) lohnt eine neue Sitzung. In den Probeläufen lag ein kleines Vorhaben am Ende bei rund 90.000.
export const SCHWELLE = 120000;

// Umfang des Gesprächs: was die letzte Antwort des Modells insgesamt gelesen hat.
export function gespraechsGroesse(mitschrift) {
  let zeilen;
  try {
    zeilen = readFileSync(mitschrift, 'utf8').split('\n');
  } catch {
    return 0;
  }
  for (let i = zeilen.length - 1; i >= 0; i--) {
    try {
      const v = JSON.parse(zeilen[i]).message?.usage;
      if (v) return (v.input_tokens ?? 0) + (v.cache_read_input_tokens ?? 0) + (v.cache_creation_input_tokens ?? 0);
    } catch {
      // keine gültige Zeile
    }
  }
  return 0;
}

if (import.meta.filename === process.argv[1]) {
  try {
    const eingabe = JSON.parse(readFileSync(0, 'utf8'));
    const status = gibtEsProjekt(eingabe.cwd) ? ladeStatus(eingabe.cwd) : null;
    if (status?.gewaehlt && status.wartetAuf && !status.gefragtSeitWahl) speichereStatus(eingabe.cwd, { ...status, gefragtSeitWahl: true });
    if (status && status.phase !== 'fertig') {
      const groesse = gespraechsGroesse(eingabe.transcript_path);
      if (groesse > SCHWELLE) {
        console.log(
          `Dieses Gespräch ist groß geworden (rund ${Math.round(groesse / 1000)} Tausend Tokens); jeder weitere Schritt wird dadurch teurer und ungenauer. ` +
            'Schlag dem Nutzer eine neue Sitzung vor, sobald es passt – sofort, wenn seine Nachricht ein neues Thema oder eine neue Etappe beginnt, sonst am Ende des laufenden Bausteins. ' +
            'Sorge vorher dafür, dass nichts verloren geht (guia.mjs sichern "<Stand>"), und sag ihm in einem Satz, warum, und genau was er tippt: erst /clear, dann /guia:weiter. ' +
            'Wartest du auf einen Helfer oder eine Antwort des Nutzers, gilt das erst danach.',
        );
      }
    }
  } catch {
    // nichts ausgeben
  }
}
