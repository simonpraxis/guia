#!/usr/bin/env node
// Spielt beim Start einer Sitzung den Stand eines laufenden Guia-Projekts ein: nach einer Pause, in einer neuen
// Unterhaltung und – wichtig bei großen Vorhaben – nachdem ein langes Gespräch zusammengefasst wurde.
// So hängt nichts davon ab, was im Gespräch noch gegenwärtig ist. Was hier ausgegeben wird, liest Claude als Zusatzwissen.
// Ohne Projekt, bei fertigem Projekt und bei jedem Fehler bleibt die Ausgabe leer.
import { readFileSync } from 'node:fs';
import { gibtEsProjekt, ladeStatus, speichereStatus, standText } from './projekt.mjs';

try {
  const eingabe = JSON.parse(readFileSync(0, 'utf8'));
  const wurzel = eingabe.cwd;
  if (gibtEsProjekt(wurzel)) {
    let status = ladeStatus(wurzel);
    const zusammengefasst = eingabe.source === 'compact';
    // In einer neuen Sitzung arbeitet kein Helfer mehr: Ein liegengebliebener Vermerk würde das Weiterbauen aufhalten.
    // Auch ein offener Auftrag zur Gesamtprüfung kann keine Rückmeldung mehr bekommen; der Hinweis führt dann zu einem neuen.
    if (!zusammengefasst && (status.helferLaeuft || status.gesamtAuftrag)) {
      status = { ...status, helferLaeuft: null, gesamtAuftrag: false };
      speichereStatus(wurzel, status);
    }
    if (status.phase !== 'fertig') {
      const hinweis = zusammengefasst
        ? 'Das Gespräch wurde gerade zusammengefasst. Arbeite am Guia-Projekt weiter, ohne den Nutzer zu fragen; der Stand unten ist verbindlich. Sind dir die Regeln nicht mehr gegenwärtig, lies die unten genannten Dateien erneut.'
        : 'In diesem Ordner läuft ein Guia-Projekt. Möchte der Nutzer daran weiterarbeiten (etwa „weiter“), nutze die Fähigkeit guia:weiter; der Stand unten erspart das Nachlesen. Geht es um etwas anderes, lass das Projekt in Ruhe.';
      console.log(`${hinweis}\n\n${standText(wurzel, status)}`);
    }
  }
} catch {
  // nichts ausgeben
}
