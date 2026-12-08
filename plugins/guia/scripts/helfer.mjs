#!/usr/bin/env node
// Sperre rund um die Helfer eines Guia-Projekts. Sie nimmt dem Modell ab, was es sonst vergisst:
// 1. Wird ein Helfer beauftragt, ist vermerkt, dass auf ihn gewartet wird (dann darf die Antwort enden).
//    Meldet er sich zurück, ist der Vermerk wieder weg, und es wird weitergebaut.
// 2. Jeder Auftrag an den Prüfer zählt als Bau-und-Prüf-Runde des offenen Bausteins. Ist die Obergrenze
//    erreicht, wird der Auftrag abgelehnt (Exit-Code 2): Dann entscheidet der Nutzer, wie es weitergeht.
//    Ein Prüfer, der sich nie zurückgemeldet hat, wurde abgebrochen: Sein Ersatz verbraucht keine Runde.
// 3. Verlangt ein Auftrag ein Modell, das nicht jeder Tarif enthält, läuft der Helfer mit dem nächstkleineren.
// Bei jedem Fehler wird nichts blockiert.
import { readFileSync } from 'node:fs';
import { GESAMTPRUEFER, beginnePruefrunde, helferZurueck, meldeHelfer, offenerBaustein, vermerkeGesamtpruefung } from './lib.mjs';
import { gibtEsProjekt, ladeStatus, protokolliere, speichereStatus } from './projekt.mjs';

try {
  const eingabe = JSON.parse(readFileSync(0, 'utf8'));
  const wurzel = eingabe.cwd;
  const helfer = eingabe.tool_input?.subagent_type ?? eingabe.agent_type ?? '';
  const fertig = eingabe.hook_event_name === 'SubagentStop';
  // Meldet sich ein Helfer zurück, ohne dass seine Art genannt wird, gilt er als der, auf den gewartet wurde.
  if ((helfer.startsWith('guia:') || (fertig && helfer === '')) && gibtEsProjekt(wurzel)) {
    const status = ladeStatus(wurzel);
    if (fertig) {
      // Die Gesamtprüfung gilt erst, wenn sich der Prüfer selbst zurückmeldet – nicht schon beim Auftrag und nicht bei einem anderen Helfer.
      // Der Auftrag steht in gesamtAuftrag (das räumt kein anderer Befehl weg). Ohne Angabe der Art gilt der Helfer als der Prüfer.
      if (status.gesamtAuftrag && (helfer === 'guia:pruefer' || helfer === '')) {
        let geprueft = status;
        try {
          geprueft = vermerkeGesamtpruefung(status);
          protokolliere(wurzel, 'Gesamtprüfung: Der Prüfer hat sich zurückgemeldet');
        } catch {
          // Inzwischen ist wieder ein Baustein offen: dann gilt sie nicht.
        }
        speichereStatus(wurzel, helferZurueck(geprueft));
      } else if (status.helferLaeuft || status.rundeOffen) speichereStatus(wurzel, helferZurueck(status));
    } else if (status.phase !== 'fertig') {
      const name = helfer.slice('guia:'.length);
      // Das größte Modell ist nicht in jedem Tarif enthalten (Claude Pro: „requires usage credits“) – der Auftrag würde scheitern.
      if (/fable/i.test(eingabe.tool_input?.model ?? '')) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: { ...eingabe.tool_input, model: 'opus' } } }));
      const baustein = offenerBaustein(status);
      if (name === 'pruefer' && status.phase === 'bauen' && baustein) {
        const { status: gezaehlt, stopp, ersetzt } = beginnePruefrunde(status, baustein.nr);
        if (stopp) {
          speichereStatus(wurzel, gezaehlt);
          protokolliere(wurzel, `STOPP: Baustein ${baustein.nr} hat die Obergrenze von ${status.maxIterationen} Runden erreicht`);
          console.error(
            `STOPP: Baustein ${baustein.nr} ("${baustein.name}") hat ${status.maxIterationen} Bau-und-Prüf-Runden hinter sich. ` +
              'Kein weiterer Prüfer und nicht weiterbauen: Berichte dem Nutzer kurz, was hakt, und frag mit einer Frage, wie es weitergehen soll ' +
              '(anderer Ansatz mit weiteren Runden, Baustein weglassen oder vereinfachen).',
          );
          process.exitCode = 2;
        } else {
          if (ersetzt) protokolliere(wurzel, `Der letzte Prüfer für Baustein ${baustein.nr} hat sich nicht zurückgemeldet – der neue Auftrag zählt nicht als weitere Runde`);
          speichereStatus(wurzel, meldeHelfer(gezaehlt, `Prüfer für Baustein ${baustein.nr}, Runde ${ersetzt ? baustein.runde : baustein.runde + 1}`));
        }
      } else if (name === 'pruefer' && status.phase === 'bauen' && status.meilensteine.length > 0) {
        // Alle Bausteine sind abgenommen: Der Prüfer sieht sich jetzt das Ganze an.
        protokolliere(wurzel, 'Gesamtprüfung durch den Prüfer beauftragt');
        // Ein neuer Lauf ersetzt einen früheren Vermerk: Was er findet, zählt erst mit seiner Rückmeldung.
        speichereStatus(wurzel, meldeHelfer({ ...status, gesamtAuftrag: true, gesamtGeprueft: false }, GESAMTPRUEFER));
      } else {
        const anzeige = { pruefer: 'Prüfer', ideengeber: 'Ideengeber', 'loesungs-scout': 'Lösungs-Scout' }[name] ?? name;
        speichereStatus(wurzel, meldeHelfer(status, anzeige));
      }
    }
  }
} catch {
  // Kein Guia-Projekt oder unlesbare Eingabe: nichts blockieren.
}
