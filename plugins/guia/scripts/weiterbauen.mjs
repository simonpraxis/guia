#!/usr/bin/env node
// Sperre beim Beenden einer Antwort: Von der Vorschau bis zur Übergabe soll durchgearbeitet werden,
// solange nicht ausdrücklich auf den Nutzer gewartet wird. So muss niemand "weiter" tippen.
// Exit-Code 2 schickt Claude zurück an die Arbeit. Bei jedem Fehler wird nicht blockiert.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { naechsterSchritt } from './lib.mjs';
import { ordnerVon } from './projekt.mjs';

try {
  const eingabe = JSON.parse(readFileSync(0, 'utf8'));
  const status = JSON.parse(readFileSync(join(ordnerVon(eingabe.cwd), 'status.json'), 'utf8'));
  const schritt = naechsterSchritt(status);
  if (schritt) {
    const skript = join(import.meta.dirname, 'guia.mjs');
    console.error(
      `Das Guia-Projekt ist noch nicht übergeben. ${schritt} ` +
        `Wartest du auf den Bericht eines Helfers, der gerade im Hintergrund arbeitet, und wurde das nicht von selbst vermerkt: ` +
        `node "${skript}" helfer "<welcher Helfer>". ` +
        `Ist wirklich der Nutzer am Zug (eine Entscheidung, eine Freigabe, er möchte pausieren): ` +
        `node "${skript}" warte "<Grund in einem Satz>"`,
    );
    process.exitCode = 2;
  }
} catch {
  // Kein Guia-Projekt oder unlesbare Eingabe: nichts blockieren.
}
