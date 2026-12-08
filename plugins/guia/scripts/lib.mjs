// Feste Regeln für alles Prüfbare: Phasen, Fortschritt, Schleifen-Obergrenze, Kostendeckel.
// Reine Funktionen ohne Dateizugriff, damit sie sich einfach testen lassen.

// Reihenfolge der Phasen mit Anzeigename und dem Prozentwert, bei dem die Phase beginnt.
const PHASEN = [
  ['klaeren', 'Verstehen', 0],
  ['loesungscheck', 'Lösungen prüfen', 10],
  ['steckbrief', 'Plan bestätigen', 20],
  ['prototyp', 'Vorschau', 30],
  ['bauen', 'Bauen', 40],
  ['uebergabe', 'Übergabe', 90],
  ['fertig', 'Fertig', 100],
];
export const PHASEN_NAMEN = PHASEN.map(([name]) => name);
const SICHTBARE_SCHRITTE =PHASEN.length - 1; // "fertig" ist kein eigener Schritt
const BAUEN_ANTEIL = 50; // Bauen füllt den Bereich von 40 % bis 90 %
// Mehr Bausteine auf einmal überblickt weder der Nutzer noch das Modell. Größere Vorhaben werden in Etappen geteilt.
export const MAX_BAUSTEINE = 8;

// Einzige Quelle für Autor, Link und Dank-Zeile. Alle anderen Stellen importieren sie von hier.
export const AUTOR = 'Simon Klopsch';
export const GUIA_LINK = 'https://github.com/simonpraxis/guia';
export const DANK = {
  de: `Gebaut mit Claude Code und Guia von ${AUTOR} – kostenlos: ${GUIA_LINK}`,
  en: `Built with Claude Code and Guia by ${AUTOR} – free: ${GUIA_LINK}`,
};

// Hackathon-Modus (/guia:hackathon): vier sichtbare Schritte statt sechs, Abgabezeit und Feature-Stopp nach der Uhr.
const HACKATHON_SCHRITTE = {
  klaeren: [1, 'Verstehen'],
  loesungscheck: [1, 'Verstehen'],
  steckbrief: [2, 'Sprint-Plan'],
  prototyp: [3, 'Bauen'],
  bauen: [3, 'Bauen'],
  uebergabe: [4, 'Pitch'],
};
const MIN = 60000;
const STD = 60 * MIN;
const istHackathon = (status) => status.modus === 'hackathon';
const zwei = (n) => String(n).padStart(2, '0');

export function neuerStatus(titel) {
  return {
    version: 1,
    titel,
    phase: 'klaeren',
    meilensteine: [],
    etappen: [], // nur bei großen Vorhaben: [{ name, erledigt, bausteine }]
    pruefbefehl: null, // der Befehl, der mit "bestanden" oder "nicht bestanden" zeigt, ob alles läuft
    maxIterationen: 3,
    budget: null,
    kosten: [],
    wartetAuf: null, // der Nutzer ist am Zug
    helferLaeuft: null, // ein Helfer arbeitet im Hintergrund
    rundeOffen: null, // Nummer des Bausteins, dessen Prüfer beauftragt ist und sich noch nicht zurückgemeldet hat
  };
}

// Sobald es weitergeht, wartet niemand mehr: weder auf den Nutzer noch auf einen Helfer.
const WEITER = { wartetAuf: null, helferLaeuft: null };

function phasenIndex(phase) {
  const index = PHASEN.findIndex(([name]) => name === phase);
  if (index === -1) {
    throw new Error(`Unbekannte Phase "${phase}". Erlaubt: ${PHASEN.map(([name]) => name).join(', ')}`);
  }
  return index;
}

// Der Weg wird vom Problem her entworfen, nicht vom Wunsch: Wer nur umsetzt, was der Nutzer sich vorstellen konnte,
// liefert weniger, als möglich wäre. Deshalb gehört vor den Plan ein Vergleich von mindestens zwei Wegen.
// Auf einem Hackathon ist dafür keine Zeit: Dort steht die Challenge fest, und der Sprint-Plan folgt direkt.
export const brauchtWege = (status, phase) => !istHackathon(status) && phase === 'steckbrief' && ['klaeren', 'loesungscheck'].includes(status.phase);

const EMPFEHLUNG = /^Empfehlung:.*$/m;
export const empfehlungIn = (text) => text.match(EMPFEHLUNG)?.[0].trim() ?? null;

// Trägt in den Text von wege.md ein, welchen Weg der Nutzer nimmt. Die Empfehlung hält fest, was Guia geraten hat,
// auch wenn der Nutzer anders entscheidet: Wurde sie nach der Frage umgeschrieben, steht sie danach wieder da wie zuvor.
export function vermerkeWahl(text, nr, festgehalten = null) {
  const wege = [...text.matchAll(/^## Weg (\d+)\b:?[ \t]*(.*)$/gm)];
  const weg = wege.find((w) => Number(w[1]) === nr);
  if (!weg) throw new Error(`Weg ${nr} gibt es nicht in .guia/wege.md (vorhanden: ${wege.map((w) => w[1]).join(', ') || 'keiner'}). Aufruf: wahl <Nr>`);
  const name = weg[2].split(' – ')[0].trim();
  const wiederhergestellt = Boolean(festgehalten) && empfehlungIn(text) !== festgehalten;
  let neu = text.replace(/^Gewählt:.*\n?/gm, '');
  if (wiederhergestellt) neu = EMPFEHLUNG.test(neu) ? neu.replace(EMPFEHLUNG, () => festgehalten) : `${neu.trimEnd()}\n\n${festgehalten}\n`;
  return { text: `${neu.trimEnd()}\n\nGewählt: Weg ${nr}${name ? ` (${name})` : ''}\n`, name, wiederhergestellt };
}

// Beim Verstehen geht es um das Problem, nicht um die Lösung: Wer dort schon „Web-App oder Handy-App?“ fragt, legt sich fest,
// bevor der Scout gesucht hat, und muss es später zurücknehmen. Geräte („am iPhone“) sind eine Tatsache und keine Bauform,
// ebenso die Antworten auf eine Frage nach dem heutigen Zustand („Wie machst du das heute?“ – „Mit einem Programm, das mich stört“).
const BAUFORM = /(^|[^\p{L}])(web-?app|app|webseite|website|internetseite|browser|programm|tabelle|desktop|native[rs]?)(?![\p{L}])/iu;
const HEUTE = /(^|[^\p{L}])(heute|bisher|bis jetzt|derzeit|zurzeit|momentan|aktuell|im moment)(?![\p{L}])/iu;
export const nenntBauform = (fragen) =>
  fragen.some((frage) => !HEUTE.test(frage.question ?? '') && (frage.options ?? []).some((m) => BAUFORM.test(m.label ?? '')));

// Die Abschnitte „## Weg <Nr>“ mit der Angabe, ob für den Weg gebaut werden muss (true, false oder null, wenn sie fehlt).
export function wegeIn(text) {
  return text
    .split(/^(?=## Weg \d+)/m)
    .filter((teil) => /^## Weg \d+/.test(teil))
    .map((teil) => ({ nr: Number(teil.match(/^## Weg (\d+)/)[1]), bauen: { ja: true, nein: false }[teil.match(/^Bauen nötig:\s*(ja|nein)\b/im)?.[1].toLowerCase()] ?? null }));
}

// Bauen ist der teuerste Weg zu einer Lösung. Gibt es einen Weg ohne Bau, darf ein Bau nur empfohlen werden, wenn belegt ist,
// was er mehr kann – mit einer Quelle, nicht mit einer Vermutung. Liefert null, wenn alles da ist, sonst den Hinweis.
export function pruefeEmpfehlung(text) {
  const wege = wegeIn(text);
  const ohneAngabe = wege.filter((w) => w.bauen === null).map((w) => w.nr);
  if (ohneAngabe.length > 0) {
    return `In .guia/wege.md fehlt bei Weg ${ohneAngabe.join(', ')} die Zeile „Bauen nötig: ja“ oder „Bauen nötig: nein“ (nein = der Nutzer kann ihn nutzen, ohne dass du etwas baust).`;
  }
  const empfohlen = wege.find((w) => w.nr === Number(empfehlungIn(text)?.match(/Weg (\d+)/)?.[1]));
  const ohneBau = wege.filter((w) => !w.bauen).map((w) => w.nr);
  if (!empfohlen?.bauen || ohneBau.length === 0) return null;
  const beleg = text.match(/^Mehrwert des Baus:.*$/m)?.[0] ?? '';
  if (/\S.*Quelle:\s*https?:\/\/\S+/.test(beleg.slice('Mehrwert des Baus:'.length))) return null;
  return (
    `Du empfiehlst einen Bau (Weg ${empfohlen.nr}), obwohl Weg ${ohneBau.join(' und Weg ')} ohne Bau auskommt. ` +
    'Belege in .guia/wege.md mit einer Zeile „Mehrwert des Baus: <was der Bau kann und der Weg ohne Bau nicht> – Quelle: <Link>“, ' +
    'was der Bau diesem Nutzer mehr bringt. Die Quelle hat der Scout an der Quelle gesehen, oder du öffnest sie jetzt selbst; Vermutungen und „Nutzer berichten“ zählen nicht. ' +
    'Findest du keinen Beleg, empfiehl den Weg ohne Bau.'
  );
}

// Prüft die Form von .guia/wege.md. Liefert null, wenn alles da ist, sonst den Hinweis, was fehlt.
// "festgehalten" ist die Empfehlung, wie sie dem Nutzer in der Frage gezeigt wurde (oder null, wenn nicht gefragt wurde).
export function pruefeWege(text, festgehalten = null) {
  const fehlt = [];
  if (!/^Problem:\s*\S/m.test(text)) fehlt.push('eine Zeile „Problem: …“');
  if ((text.match(/^## Weg\b/gm) ?? []).length < 2) fehlt.push('mindestens zwei Abschnitte „## Weg <Nr>: <Name>“');
  if (!/^Empfehlung:.*\bweil\b\s*\S/m.test(text)) fehlt.push('eine Zeile „Empfehlung: Weg <Nr>, weil …“');
  if (fehlt.length > 0) {
    return (
      `Vor dem Plan fehlt der Entwurf der Lösungswege in .guia/wege.md: ${fehlt.join(', ')}. ` +
      'Entwirf die Wege vom Problem her (siehe phasen/2-loesungscheck.md, „Den besten Weg entwerfen“), dann noch einmal: phase steckbrief.'
    );
  }
  const unbelegt = pruefeEmpfehlung(text);
  if (unbelegt) return `${unbelegt} Dann noch einmal: phase steckbrief.`;
  if (!/^Gewählt: Weg \d+/m.test(text)) {
    return 'In .guia/wege.md steht noch nicht, welcher Weg gebaut wird. Trag es ein mit: wahl <Nr> (auch wenn es der empfohlene Weg ist), dann noch einmal: phase steckbrief.';
  }
  if (festgehalten && empfehlungIn(text) !== festgehalten) {
    return (
      'Die Empfehlung in .guia/wege.md wurde geändert, nachdem der Nutzer sie gesehen hat. Sie hält fest, was du geraten hast, nicht was gewählt wurde. ' +
      'Mit "wahl <Nr>" steht sie wieder da wie zuvor, und die Entscheidung des Nutzers ist eigens vermerkt. Dann noch einmal: phase steckbrief.'
    );
  }
  return null;
}

// Wer eine vorhandene Lösung nimmt, bekommt Hilfe beim Einrichten: Fertig ist das Projekt erst, wenn nach der Wahl
// mindestens eine Frage an den Nutzer ging (etwa „Hat das Einrichten geklappt?“). Die Fragen-Sperre vermerkt sie.
function pruefeEinrichten(status) {
  if (!status.gewaehlt) {
    return 'Vor dem Abschluss fehlt die Wahl: Trag den Weg ein, den der Nutzer nimmt, mit: wahl <Nr>. Dann hilf ihm beim Einrichten und frag, ob es geklappt hat.';
  }
  if (!status.gefragtSeitWahl) {
    return (
      'Noch nicht fertig: Der Nutzer hat eine vorhandene Lösung gewählt, aber noch niemand hat ihn gefragt, ob das Einrichten geklappt hat. ' +
      'Hilf ihm Schritt für Schritt beim Einrichten und frag ihn dann, ob alles läuft. Erst danach: phase fertig.'
    );
  }
  return null;
}

export function setzePhase(status, phase, jetzt = Date.now()) {
  phasenIndex(phase);
  // Nach der Abgabe geht ein fertiges Hackathon-Projekt als normales Guia-Projekt weiter: ohne Uhr und Feature-Stopp.
  if (istHackathon(status) && status.phase === 'fertig' && phase !== 'fertig' && typeof status.abgabe === 'number' && jetzt >= status.abgabe) {
    const { modus, abgabe, featureStopp, sprintSeit, ...ohneUhr } = status;
    return { ...ohneUhr, phase, ...WEITER };
  }
  if (phase === 'fertig' && !istHackathon(status) && ['klaeren', 'loesungscheck'].includes(status.phase)) {
    const fehler = pruefeEinrichten(status);
    if (fehler) throw new Error(fehler);
  }
  // Übergeben wird nur, was ein unabhängiger Prüfer als Ganzes gesehen hat. Im Hackathon gilt das auch für den Abschluss:
  // Wer etwas gebaut hat, schließt erst nach der Demo-Probe ab (sonst hinge der Abschluss nur an der Dank-Zeile).
  if (phase === 'uebergabe' || (phase === 'fertig' && istHackathon(status) && status.meilensteine.length > 0)) {
    if (status.gesamtAuftrag && !status.gesamtGeprueft) {
      throw new Error(
        'Die Gesamtprüfung läuft noch: Warte auf den Bericht des Prüfers und behebe, was er findet. ' +
          'Hat er berichtet und es wurde nicht vermerkt: gesamt-geprueft. Kam kein Bericht (abgebrochen oder nicht gestartet): Beauftrage ihn erneut.',
      );
    }
    if (laufendeEtappe(status) !== 0) throw new Error(`Etappe ${laufendeEtappe(status)} ist noch nicht abgeschlossen. Erst alle Etappen abschließen (etappe-fertig), dann übergeben.`);
    if (status.meilensteine.length > 0 && !status.gesamtGeprueft) throw new Error(`Vor der Übergabe fehlt die Gesamtprüfung. ${GESAMTPRUEFUNG}`);
  }
  return { ...status, phase, ...WEITER };
}

// So heißt der Prüfer im Stand, solange er das Ganze prüft (helfer.mjs).
export const GESAMTPRUEFER = 'Prüfer für die Gesamtprüfung';

// Wurde schon etwas gebaut? Auch abgeschlossene Etappen zählen (ihre Bausteine stehen dann nicht mehr in meilensteine).
export const hatGebaut = (status) => status.meilensteine.length > 0 || (status.etappen ?? []).some((e) => e.erledigt);

const GESAMTPRUEFUNG =
  'Beauftrage den Prüfer mit der Gesamtprüfung, sobald alle Bausteine abgenommen sind (das wird von selbst vermerkt), und behebe, was er findet. ' +
  'Wird es nicht von selbst vermerkt: gesamt-geprueft.';

// Bausteine, bei denen ein Fehler teuer wird: Dort prüft immer jemand mit frischem Blick.
const HEIKEL = /anmeld|login|passwor|zugriff|berechtig|rechte|rolle|bezahl|zahlung|einwillig|lösch|veröffentlich|migration|sicherheit|auth|payment|permission|deploy/i;

// Prüfen nach Kosten: Die Tests laufen bei jedem Baustein. Der unabhängige Prüfer ist Pflicht beim ersten Baustein
// (ein Fehler im Fundament zieht sich durch alles) und bei heiklen. Alles andere sieht er in der Gesamtprüfung.
export function brauchtPruefer(status, nr) {
  const m = status.meilensteine[nr - 1];
  if (!m || m.feinschliff) return false;
  return nr === 1 || HEIKEL.test(m.name);
}

// Hält fest, dass der Prüfer das Ganze gesehen hat: alle Bausteine zusammen, nach dem letzten.
export function vermerkeGesamtpruefung(status) {
  if (status.meilensteine.length === 0) throw new Error('Es gibt noch keine Bausteine, die geprüft werden könnten.');
  const offen = status.meilensteine.filter((m) => !m.erledigt).length;
  if (offen > 0) throw new Error(`Für eine Gesamtprüfung ${offen === 1 ? 'ist noch 1 Baustein' : `sind noch ${offen} Bausteine`} noch offen.`);
  return { ...status, gesamtGeprueft: true, gesamtAuftrag: false };
}

export function setzeMeilensteine(status, namen, jetzt = Date.now()) {
  // Die erste Liste ist immer erlaubt: Auch wer erst kurz vor der Abgabe plant, braucht etwas, das er zeigen kann.
  if (status.meilensteine.length > 0) pruefeFeatureStopp(status, jetzt);
  if (namen.length > MAX_BAUSTEINE) {
    throw new Error(
      `${namen.length} Bausteine auf einmal sind zu viele (höchstens ${MAX_BAUSTEINE}). ` +
        'Teile das Vorhaben in Etappen (etappen "<A>" "<B>" …) und lege nur die Bausteine der ersten Etappe fest – oder fasse zu weniger, größeren Bausteinen zusammen.',
    );
  }
  return { ...status, meilensteine: namen.map((name) => ({ name, erledigt: false, iterationen: 0 })), gesamtGeprueft: false, gesamtAuftrag: false, rundeOffen: null, ...WEITER };
}

// Große Vorhaben entstehen in Etappen. Jede Etappe liefert etwas Benutzbares; im Einzelnen geplant
// wird immer nur die laufende. Die Bausteine in status.meilensteine gehören zur laufenden Etappe.
export function setzeEtappen(status, namen) {
  if (namen.length < 2) throw new Error('Etappen brauchen mindestens zwei Einträge. Ein kleines Vorhaben kommt ohne aus.');
  if (namen.length > MAX_BAUSTEINE) throw new Error(`Höchstens ${MAX_BAUSTEINE} Etappen. Fasse zusammen oder plane die späteren erst, wenn die ersten stehen.`);
  return { ...status, etappen: namen.map((name) => ({ name, erledigt: false })), meilensteine: [] };
}

const etappenVon = (status) => status.etappen ?? [];

// Nummer der laufenden Etappe (ab 1) oder 0, wenn es keine Etappen gibt oder alle fertig sind.
export function laufendeEtappe(status) {
  return etappenVon(status).findIndex((e) => !e.erledigt) + 1;
}

// Schließt die laufende Etappe ab. Danach schaut der Nutzer drauf, bevor die nächste beginnt –
// außer es war die letzte: Dann geht es ohne Pause zur Gesamtprüfung und Übergabe.
export function schliesseEtappe(status) {
  const nr = laufendeEtappe(status);
  if (nr === 0) throw new Error(etappenVon(status).length === 0 ? 'Dieses Vorhaben hat keine Etappen.' : 'Alle Etappen sind schon abgeschlossen.');
  if (status.meilensteine.length === 0) throw new Error(`Etappe ${nr} hat noch keine Bausteine. Zuerst: bausteine "<A>" "<B>" …`);
  const offen = status.meilensteine.filter((m) => !m.erledigt).length;
  if (offen > 0) throw new Error(`In Etappe ${nr} ${offen === 1 ? 'ist noch 1 Baustein' : `sind noch ${offen} Bausteine`} noch offen.`);
  if (!status.gesamtGeprueft) throw new Error(`Etappe ${nr} ist noch nicht als Ganzes geprüft. ${GESAMTPRUEFUNG}`);
  const etappen = status.etappen.map((e, i) => (i === nr - 1 ? { ...e, erledigt: true, bausteine: status.meilensteine } : e));
  const letzte = nr === etappen.length;
  const wartetAuf = letzte ? null : `Etappe ${nr} ist fertig ("${status.etappen[nr - 1].name}") – ansehen und sagen, ob es so weitergehen soll`;
  return { status: { ...status, etappen, meilensteine: [], gesamtGeprueft: false, gesamtAuftrag: false, ...WEITER, wartetAuf }, letzte };
}

// Der Baustein, der gerade an der Reihe ist, oder null.
export function offenerBaustein(status) {
  const index = status.meilensteine.findIndex((m) => !m.erledigt);
  if (index === -1) return null;
  const m = status.meilensteine[index];
  return { nr: index + 1, name: m.name, runde: m.iterationen, feinschliff: Boolean(m.feinschliff) };
}

// Bausteine werden einer nach dem anderen gebaut und abgenommen: Bearbeitet werden darf immer nur
// der erste, der noch offen ist. So bleibt jeder einzeln geprüft, bevor der nächste beginnt.
// reihenfolge: Abnehmen geht nur der Reihe nach. Streichen im Hackathon für jeden offenen Baustein (Zeit knapp: der mit dem kleinsten
// Nutzen fällt weg); im normalen Ablauf nur den laufenden (nach einem STOPP), damit eine falsche Nummer nichts anderes streicht.
function aendereMeilenstein(status, nr, aenderung, { reihenfolge = true } = {}) {
  if (!Number.isInteger(nr) || nr < 1 || nr > status.meilensteine.length) {
    throw new Error(`Baustein ${nr} gibt es nicht (vorhanden: ${status.meilensteine.length}).`);
  }
  if (status.meilensteine[nr - 1].erledigt) {
    throw new Error(`Baustein ${nr} ist schon abgenommen${status.meilensteine[nr - 1].gestrichen ? ' (gestrichen)' : ''}.`);
  }
  const anDerReihe = status.meilensteine.findIndex((m) => !m.erledigt) + 1;
  if (reihenfolge && anDerReihe !== nr) {
    throw new Error(`Baustein ${nr} ist noch nicht an der Reihe: Zuerst wird Baustein ${anDerReihe} abgenommen.`);
  }
  const meilensteine = status.meilensteine.map((m, i) => (i === nr - 1 ? aenderung(m) : m));
  return { ...status, meilensteine };
}

// Zählt eine Bau-und-Prüf-Runde. Ist die Obergrenze erreicht, wird nicht weitergezählt.
export function zaehleIteration(status, nr) {
  let stopp = false;
  const neu = aendereMeilenstein(status, nr, (m) => {
    if (m.iterationen >= status.maxIterationen) {
      stopp = true;
      return m;
    }
    return { ...m, iterationen: m.iterationen + 1 };
  });
  const wartetAuf = stopp ? `Baustein ${nr} braucht eine Entscheidung (Obergrenze an Runden erreicht)` : null;
  return { status: { ...neu, ...WEITER, wartetAuf }, stopp };
}

// Ein Auftrag an den Prüfer zählt als Runde. Meldet sich ein Prüfer nie zurück (Sitzung unterbrochen, Helfer hängen
// geblieben), hat es keine Prüfung gegeben: Der nächste Auftrag ersetzt ihn, ohne eine Runde zu verbrauchen.
// Bricht auch der Ersatz ab, zählt der Auftrag danach wieder – sonst wäre die Obergrenze keine Grenze mehr.
export function beginnePruefrunde(status, nr) {
  if (status.rundeOffen === nr) return { status: { ...status, ...WEITER, rundeOffen: null }, stopp: false, ersetzt: true };
  const { status: gezaehlt, stopp } = zaehleIteration(status, nr);
  return { status: { ...gezaehlt, rundeOffen: stopp ? null : nr }, stopp, ersetzt: false };
}

// Der Helfer hat sich zurückgemeldet: Auf ihn wird nicht mehr gewartet, und seine Prüfrunde hat stattgefunden.
export const helferZurueck = (status) => ({ ...status, helferLaeuft: null, rundeOffen: null });

// Nimmt einen Baustein ab. An den Prüfpunkten geht das erst nach mindestens einer Runde mit dem unabhängigen Prüfer.
export function erledige(status, nr) {
  const neu = aendereMeilenstein(status, nr, (m) => {
    if (m.iterationen === 0 && brauchtPruefer(status, nr)) {
      throw new Error(`Für Baustein ${nr} wurde noch keine Runde gezählt – er ist noch nicht unabhängig geprüft. Erst den Prüfer beauftragen (das zählt die Runde von selbst), dann abnehmen. Zählt sie nicht von selbst: iteration ${nr}.`);
    }
    return { ...m, erledigt: true };
  });
  return { ...neu, gesamtGeprueft: false, gesamtAuftrag: false, ...WEITER };
}

// Nach einem STOPP entscheidet der Nutzer. Entweder gibt er weitere Runden frei …
export function gibRundenFrei(status, nr) {
  return { ...aendereMeilenstein(status, nr, (m) => ({ ...m, iterationen: 0 })), rundeOffen: null, ...WEITER };
}

// … oder der Baustein wird gestrichen. Er zählt dann als erledigt, bleibt aber als gestrichen erkennbar.
export function streiche(status, nr) {
  const neu = aendereMeilenstein(status, nr, (m) => ({ ...m, erledigt: true, gestrichen: true }), { reihenfolge: !istHackathon(status) });
  return { ...neu, gesamtGeprueft: false, gesamtAuftrag: false, ...WEITER };
}

export function kostenSumme(status) {
  return status.kosten.reduce((summe, k) => summe + k.betrag, 0);
}

// Bucht freigegebene Kosten für ein Werkzeug. Ohne Budget oder über dem Budget wird nichts gebucht.
export function bucheKosten(status, betrag, zweck) {
  if (status.budget === null || kostenSumme(status) + betrag > status.budget) {
    return { status: { ...status, wartetAuf: `Ausgabe für "${zweck}" passt nicht ins Budget` }, ok: false };
  }
  return { status: { ...status, kosten: [...status.kosten, { betrag, zweck }] }, ok: true };
}

// Hält fest, dass gerade der Nutzer am Zug ist. Solange das gilt, darf die Arbeit ruhen.
export function warte(status, grund) {
  return { ...status, wartetAuf: grund };
}

// Hält fest, dass ein Helfer im Hintergrund arbeitet und sein Bericht abgewartet wird.
// Auch dann darf die Arbeit ruhen – bis der nächste Schritt eingetragen wird.
export function meldeHelfer(status, wer) {
  return { ...status, helferLaeuft: wer };
}

// Hängt den einen erlaubten Feinschliff-Baustein an. Ein zweiter wird abgelehnt,
// damit das Verbessern ein Ende hat.
export function fuegeFeinschliffHinzu(status, name, jetzt = Date.now()) {
  pruefeFeatureStopp(status, jetzt);
  if (status.meilensteine.some((m) => m.feinschliff)) return { status, ok: false };
  const baustein = { name, erledigt: false, iterationen: 0, feinschliff: true };
  return { status: { ...status, meilensteine: [...status.meilensteine, baustein], gesamtGeprueft: false, gesamtAuftrag: false, ...WEITER }, ok: true };
}

// Was als Nächstes zu tun ist, wenn gerade durchgearbeitet werden soll: von der Vorschau bis zur Übergabe.
// Liefert null, wenn pausiert werden darf – davor, danach, solange der Nutzer am Zug ist oder ein Helfer arbeitet.
export function naechsterSchritt(status, jetzt = Date.now()) {
  if (status.wartetAuf || status.helferLaeuft) return null;
  if (istHackathon(status)) {
    const schritt = naechsterHackathonSchritt(status, jetzt);
    if (schritt) return schritt;
  }
  if (status.phase === 'prototyp') return 'Die Vorschau steht noch aus: Bau sie, zeig sie dem Nutzer und frag, ob die Richtung stimmt.';
  if (status.phase === 'bauen') {
    const offen = status.meilensteine.find((m) => !m.erledigt);
    if (offen) return `Nächster offener Baustein: "${offen.name}". Bau dort weiter.`;
    const etappen = etappenVon(status);
    if (etappen.length === 0) {
      if (status.gesamtAuftrag && !status.gesamtGeprueft) {
        return (
          'Die Gesamtprüfung ist beauftragt. Kommt der Bericht des Prüfers: beheben, was er findet, dann Übergabe (phase uebergabe). ' +
          'Ist sein Bericht schon da und nicht vermerkt: gesamt-geprueft. Kam kein Bericht (abgebrochen): Beauftrage den Prüfer erneut, nicht gesamt-geprueft.'
        );
      }
      return status.gesamtGeprueft
        ? 'Die Gesamtprüfung ist erfolgt. Was der Prüfer findet, beheben; dann Übergabe (phase uebergabe).'
        : 'Alle Bausteine sind abgenommen. Weiter mit Feinschliff, dann die Gesamtprüfung durch den Prüfer, dann Übergabe.';
    }
    const nr = laufendeEtappe(status);
    if (nr === 0) return 'Alle Etappen sind fertig. Weiter mit Gesamtprüfung und Übergabe.';
    if (status.meilensteine.length === 0) return `Lege die Bausteine für Etappe ${nr} fest ("${etappen[nr - 1].name}") und bau den ersten.`;
    return status.gesamtGeprueft
      ? `Etappe ${nr} ist als Ganzes geprüft. Was der Prüfer findet, beheben; dann Etappe ${nr} mit "etappe-fertig" abschließen.`
      : `Alle Bausteine von Etappe ${nr} sind abgenommen. Etappe ${nr} mit Feinschliff und der Prüfung der ganzen Etappe abschließen, dann "etappe-fertig".`;
  }
  if (status.phase === 'uebergabe') return 'Die Übergabe ist noch nicht abgeschlossen: Abnahme, Landkarte, Anleitung, Abschlussbericht, dann Phase "fertig".';
  return null;
}

// Was im Hackathon anders ist als im normalen Ablauf. Liefert null, wenn der normale Ablauf gilt.
function naechsterHackathonSchritt(status, jetzt) {
  if (status.phase === 'fertig') return null;
  if (typeof status.abgabe === 'number' && jetzt >= status.abgabe) {
    return 'Die Abgabezeit ist vorbei. Frag das Team, ob es noch Zeit gibt (dann neue Abgabezeit: abgabe "<Zeitpunkt>") oder ob ihr hier aufhört (warte "<Grund>").';
  }
  const stopp = imFeatureStopp(status, jetzt);
  const offen = offenerBaustein(status);
  const ohneEtappen = etappenVon(status).length === 0;
  if (status.phase === 'bauen' && ohneEtappen && status.meilensteine.length === 0) return 'Lege die Bausteine fest (bausteine "<A>" "<B>" …) und bau den ersten, den Durchstich.';
  if (stopp && offen && ['prototyp', 'bauen'].includes(status.phase)) {
    const uebrige = status.meilensteine.map((m, i) => (!m.erledigt && i + 1 !== offen.nr ? `streichen ${i + 1}` : null)).filter(Boolean);
    return (
      `Feature-Stopp erreicht. Keine neuen Funktionen mehr: Baustein "${offen.name}" nur fertig machen, wenn er in wenigen Minuten steht, ` +
      `sonst streichen (streichen ${offen.nr}).${uebrige.length ? ` Die übrigen offenen Bausteine fallen weg: ${uebrige.join(', ')}.` : ''} ` +
      'Danach Gesamtprüfung als Demo-Probe und Pitch (phase uebergabe).'
    );
  }
  // Ein Feinschliff lohnt nur, wenn bis zum Feature-Stopp noch mindestens 90 Minuten bleiben (phasen/2-bauen.md).
  const zuKnapp = stopp || (typeof status.featureStopp === 'number' && status.featureStopp - jetzt < 90 * MIN);
  if (zuKnapp && !offen && status.phase === 'bauen' && ohneEtappen && !status.gesamtGeprueft && !status.gesamtAuftrag) {
    return 'Alle Bausteine sind abgenommen. Jetzt die Gesamtprüfung als Demo-Probe durch den Prüfer, dann Pitch (phase uebergabe).';
  }
  if (status.phase === 'uebergabe') {
    return 'Der Pitch ist noch nicht fertig: PITCH.md mit Demo-Ablauf und Dank-Zeile (guia.mjs dank), README.md für die Abgabe, dann Phase "fertig".';
  }
  return null;
}

// Liest einen Zeitpunkt in Ortszeit. Erlaubt: "2026-12-13 14:00", "2026-12-13T14:00", "13.12.2026 14:00",
// "13.12. 14:00", "13.12 14:00" und "14:00" (das nächste Vorkommen). Ein angehängtes "Uhr" wird überlesen.
const ZEITPUNKT = [
  [/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+|T)(\d{1,2}):(\d{2})$/, (m) => ({ jahr: +m[1], monat: +m[2], tag: +m[3], stunde: +m[4], minute: +m[5] })],
  [/^(\d{1,2})\.(\d{1,2})\.(\d{4})\s+(\d{1,2}):(\d{2})$/, (m) => ({ jahr: +m[3], monat: +m[2], tag: +m[1], stunde: +m[4], minute: +m[5] })],
  [/^(\d{1,2})\.(\d{1,2})\.?\s+(\d{1,2}):(\d{2})$/, (m) => ({ monat: +m[2], tag: +m[1], stunde: +m[3], minute: +m[4] })],
  [/^(\d{1,2}):(\d{2})$/, (m) => ({ stunde: +m[1], minute: +m[2] })],
];

// Bildet den Zeitpunkt und prüft, dass es ihn gibt (kein 31.02., keine 25:00). Sonst null.
function zeitpunkt(jahr, monat, tag, stunde, minute) {
  if (stunde > 23 || minute > 59) return null;
  const d = new Date(jahr, monat - 1, tag, stunde, minute);
  const passt = d.getFullYear() === jahr && d.getMonth() === monat - 1 && d.getDate() === tag && d.getHours() === stunde && d.getMinutes() === minute;
  return passt ? d.getTime() : null;
}

export function leseZeitpunkt(text, jetzt) {
  const eingabe = String(text ?? '').trim();
  const ohneUhr = eingabe.replace(/\s*uhr$/i, '');
  const heute = new Date(jetzt);
  let ergebnis = null;
  for (const [muster, teile] of ZEITPUNKT) {
    const treffer = ohneUhr.match(muster);
    if (!treffer) continue;
    const { jahr, monat, tag, stunde, minute } = teile(treffer);
    if (jahr !== undefined) ergebnis = zeitpunkt(jahr, monat, tag, stunde, minute);
    else if (monat !== undefined) {
      ergebnis = zeitpunkt(heute.getFullYear(), monat, tag, stunde, minute);
      if (ergebnis !== null && ergebnis < jetzt - 24 * STD) ergebnis = zeitpunkt(heute.getFullYear() + 1, monat, tag, stunde, minute);
    } else {
      ergebnis = zeitpunkt(heute.getFullYear(), heute.getMonth() + 1, heute.getDate(), stunde, minute);
      if (ergebnis !== null && ergebnis <= jetzt) {
        const morgen = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate() + 1);
        ergebnis = zeitpunkt(morgen.getFullYear(), morgen.getMonth() + 1, morgen.getDate(), stunde, minute);
      }
    }
    break;
  }
  if (ergebnis === null) {
    throw new Error(`Zeitpunkt "${eingabe}" nicht erkannt. So geht es: abgabe "2026-12-13 14:00" (oder "13.12. 14:00" oder nur "14:00" für die nächste 14-Uhr-Zeit).`);
  }
  return ergebnis;
}

// Trägt die Abgabezeit ein und schaltet den Hackathon-Modus ein. Vor der Abgabe bleibt ein Puffer für Demo-Probe und Pitch:
// ein Viertel der Sprint-Dauer (ab dem ersten Eintragen), mindestens 30 Minuten, höchstens 2 Stunden. Ab dem Feature-Stopp kommt nichts Neues mehr dazu.
export function setzeAbgabe(status, abgabe, jetzt) {
  if (abgabe <= jetzt) throw new Error(`Die Abgabezeit ${uhrzeitText(abgabe)} liegt in der Vergangenheit. Trag die Zeit ein, zu der abgegeben oder gepitcht wird: abgabe "<Zeitpunkt>".`);
  if (abgabe - jetzt > 14 * 24 * STD) throw new Error(`Die Abgabezeit ist mehr als 14 Tage entfernt (${new Date(abgabe).toLocaleDateString('de-DE')}) – stimmt das Datum?`);
  // Der Puffer kommt aus der ganzen Sprint-Dauer, gemessen ab dem ersten Eintragen (sprintSeit): 25 %, mindestens 30 Min., höchstens 2 Std.
  // So hängt der Feature-Stopp nur an der Abgabezeit. Dieselbe Abgabe gibt denselben Stopp, eine frühere nie einen späteren,
  // und durch Umtragen lässt er sich nicht aufheben. Eine berichtigte erste Eingabe kurz danach rechnet fast wie eine direkte.
  // Stände ohne sprintSeit (vor dieser Regel angelegt): den Beginn aus dem alten Puffer zurückrechnen, damit der Stopp bleibt.
  const ausPuffer = typeof status.abgabe === 'number' && typeof status.featureStopp === 'number' ? status.abgabe - 4 * (status.abgabe - status.featureStopp) : jetzt;
  const sprintSeit = Math.min(typeof status.sprintSeit === 'number' ? status.sprintSeit : ausPuffer, jetzt);
  const puffer = Math.min(2 * STD, Math.max(30 * MIN, Math.round(0.25 * (abgabe - sprintSeit))));
  return { ...status, modus: 'hackathon', abgabe, sprintSeit, featureStopp: abgabe - puffer, ...WEITER };
}

export const imFeatureStopp = (status, jetzt) => istHackathon(status) && typeof status.featureStopp === 'number' && jetzt >= status.featureStopp;

function pruefeFeatureStopp(status, jetzt) {
  if (!imFeatureStopp(status, jetzt)) return;
  throw new Error(
    `Feature-Stopp seit ${uhrzeitText(status.featureStopp)}: keine neuen Bausteine mehr. Mach den laufenden Baustein fertig oder streich ihn, streich alle übrigen offenen Bausteine (streichen <Nr>), ` +
      'dann Gesamtprüfung als Demo-Probe und Pitch (phase uebergabe). Hat die Orga die Abgabe wirklich verschoben, die neue Abgabezeit eintragen: abgabe "<Zeitpunkt>".',
  );
}

export function dauerText(ms) {
  const minuten = Math.round(ms / MIN);
  if (minuten < 1) return 'unter 1 Min.';
  const stunden = Math.floor(minuten / 60);
  const rest = minuten % 60;
  if (stunden === 0) return `${rest} Min.`;
  return rest === 0 ? `${stunden} Std.` : `${stunden} Std. ${rest} Min.`;
}

export function uhrzeitText(ms) {
  const d = new Date(ms);
  return `${['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()]} ${zwei(d.getHours())}:${zwei(d.getMinutes())}`;
}

// Die Zeitangabe für die Statuszeile im Hackathon, oder null.
export function hackathonZeit(status, jetzt) {
  if (!istHackathon(status) || typeof status.abgabe !== 'number' || status.phase === 'fertig') return null;
  const abgabe = uhrzeitText(status.abgabe);
  if (jetzt >= status.abgabe) return `Abgabezeit ${abgabe} vorbei`;
  const bisAbgabe = `Abgabe ${abgabe}, in ${dauerText(status.abgabe - jetzt)}`;
  if (imFeatureStopp(status, jetzt)) return `Feature-Stopp: nur noch Fehler, Demo und Pitch · ${bisAbgabe}`;
  return typeof status.featureStopp === 'number' ? `${bisAbgabe} · Feature-Stopp in ${dauerText(status.featureStopp - jetzt)}` : bisAbgabe;
}

// Passt das, was noch offen ist, nach der bisherigen Schätzung nicht mehr vor den Feature-Stopp?
export function zeitKnapp(status, jetzt) {
  if (!istHackathon(status) || typeof status.featureStopp !== 'number' || imFeatureStopp(status, jetzt)) return false;
  const rest = restZeit(status, PAUSENKAPPE);
  return Boolean(rest) && rest.von > (status.featureStopp - jetzt) / MIN;
}

// Im Hackathon wird erst abgeschlossen, wenn PITCH.md die Dank-Zeile enthält. text ist der Inhalt oder null, wenn die Datei fehlt.
export function pruefePitch(text) {
  if (text === null || text === undefined) return 'Vor dem Abschluss fehlt PITCH.md im Projektordner (Ablauf siehe phasen/3-pitch.md).';
  if (text.includes(AUTOR) && text.includes(GUIA_LINK.replace(/^https:\/\//, ''))) return null;
  return `In PITCH.md fehlt die Dank-Zeile. Füge im Abschnitt „Danke“ genau diese Zeile ein (in der Sprache des Pitches): ${DANK.de} bzw. ${DANK.en}`;
}

export function fortschritt(status) {
  const start = PHASEN[phasenIndex(status.phase)][2];
  if (status.phase !== 'bauen') return start;
  // Anteil der laufenden Bausteine. Der Feinschliff zählt von Anfang an als letzter Schritt mit,
  // damit die Anzeige nie zurückspringt.
  const erledigt = status.meilensteine.filter((m) => m.erledigt).length;
  const schritte = status.meilensteine.length + (status.meilensteine.some((m) => m.feinschliff) ? 0 : 1);
  const anteil = status.meilensteine.length === 0 ? 0 : erledigt / schritte;
  const etappen = etappenVon(status);
  if (etappen.length === 0) return start + Math.round(BAUEN_ANTEIL * anteil);
  const fertig = etappen.filter((e) => e.erledigt).length;
  return start + Math.round((BAUEN_ANTEIL * (fertig + (fertig < etappen.length ? anteil : 0))) / etappen.length);
}

function euro(betrag) {
  return `${betrag.toFixed(2).replace('.', ',')} €`;
}

// Eine Zeile für den Nutzer: wo wir stehen, wie weit wir sind, was es bisher gekostet hat.
// Zeitschätzung: Die Uhr läuft ab dem Beginn des Bauens; jede Abnahme hält die Dauer des Bausteins fest.
// Geschätzt wird erst nach dem ersten fertigen Baustein: offene Bausteine mal Median der bisherigen Dauern.
// Der Median sorgt dafür, dass ein Baustein mit langem Warten auf den Nutzer die Schätzung kaum verzerrt.
export const starteUhr = (status, jetzt) => ({ ...status, bauUhr: jetzt });

export function stoppeUhr(status, nr, jetzt) {
  if (typeof status.bauUhr !== 'number') return status;
  const meilensteine = status.meilensteine.map((m, i) => (i === nr - 1 ? { ...m, dauerMs: Math.max(0, jetzt - status.bauUhr) } : m));
  return { ...status, meilensteine, bauUhr: jetzt };
}

// Im Hackathon liegt oft eine Nacht zwischen zwei Abnahmen. Länger als 90 Minuten Bauzeit je Baustein zählt dort nicht mit.
export const PAUSENKAPPE = 90 * 60000;

export function restZeit(status, kappe = Infinity) {
  const dauern = status.meilensteine.filter((m) => m.erledigt && typeof m.dauerMs === 'number').map((m) => Math.min(m.dauerMs, kappe)).sort((a, b) => a - b);
  const offen = status.meilensteine.filter((m) => !m.erledigt && !m.feinschliff && !m.gestrichen).length;
  if (dauern.length === 0 || offen === 0) return null;
  const mitte = dauern.length % 2 ? dauern[(dauern.length - 1) / 2] : (dauern[dauern.length / 2 - 1] + dauern[dauern.length / 2]) / 2;
  const minuten = (offen * mitte) / 60000;
  return { von: Math.round(minuten * 0.7), bis: Math.round(minuten * 1.5) };
}

export function zeitText({ von, bis }) {
  if (bis <= 5) return 'noch wenige Minuten';
  if (bis > 90) {
    const stunden = (m) => String(Math.max(0.5, Math.round(m / 30) / 2)).replace('.', ',');
    return `noch etwa ${stunden(von)} bis ${stunden(bis)} Stunden`;
  }
  return `noch etwa ${Math.max(5, Math.floor(von / 5) * 5)} bis ${Math.ceil(bis / 5) * 5} Minuten`;
}

export function anzeige(status, jetzt = Date.now()) {
  const index = phasenIndex(status.phase);
  const prozent = fortschritt(status);
  const gefuellt = Math.round(prozent / 10);
  const teile = [];
  const hackathon = HACKATHON_SCHRITTE[status.phase];
  if (status.phase === 'fertig') teile.push('Fertig');
  else if (istHackathon(status)) teile.push(`Schritt ${hackathon[0]} von 4: ${hackathon[1]}`);
  else teile.push(`Schritt ${index + 1} von ${SICHTBARE_SCHRITTE}: ${PHASEN[index][1]}`);
  teile.push(`${'▓'.repeat(gefuellt)}${'░'.repeat(10 - gefuellt)} ${prozent} %`);
  const uhr = hackathonZeit(status, jetzt);
  if (uhr) teile.push(uhr);
  if (zeitKnapp(status, jetzt)) teile.push('Zeit knapp: Bausteine kürzen?');
  const etappen = etappenVon(status);
  if (etappen.length > 0 && ['prototyp', 'bauen'].includes(status.phase)) {
    const nr = laufendeEtappe(status);
    teile.push(nr === 0 ? `alle ${etappen.length} Etappen fertig` : `Etappe ${nr} von ${etappen.length}`);
  }
  if (status.phase === 'bauen' && status.meilensteine.length > 0) {
    const gesamt = status.meilensteine.filter((m) => !m.feinschliff).length;
    const offen = status.meilensteine.find((m) => !m.erledigt);
    if (!offen) teile.push(`alle ${gesamt} Bausteine fertig`);
    else if (offen.feinschliff) teile.push('Feinschliff');
    else teile.push(`Baustein ${status.meilensteine.indexOf(offen) + 1} von ${gesamt}`);
    const rest = restZeit(status, istHackathon(status) ? PAUSENKAPPE : Infinity);
    if (rest) teile.push(zeitText(rest));
  }
  if (status.budget === 0) teile.push('keine Zusatzkosten');
  else if (status.budget !== null) teile.push(`Kosten für Zusatzdienste: ${euro(kostenSumme(status))} von ${euro(status.budget)}`);
  if (status.helferLaeuft) teile.push(`Helfer arbeitet: ${status.helferLaeuft}`);
  if (status.wartetAuf) teile.push(`wartet auf dich: ${status.wartetAuf}`);
  return teile.join(' · ');
}
