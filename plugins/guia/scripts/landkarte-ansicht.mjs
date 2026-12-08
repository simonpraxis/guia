// Ansicht der Landkarte. Dieser Code läuft im Browser: Er wird beim Bauen in LANDKARTE.html eingebettet.
// Die Funktionen ohne Bildschirmzugriff sind exportiert, damit die Tests sie prüfen können.

const MAX_FARBEN = 8; // so viele unterscheidbare Farben hat die Karte
const WEITERE_TYPEN = 'Weitere Dateitypen';

function mehrzahl(anzahl, einzahl, vielzahl) {
  return `${anzahl.toLocaleString('de-DE')} ${anzahl === 1 ? einzahl : vielzahl}`;
}

// Wie verteilen sich Dateien auf ein Merkmal? Liefert zum Beispiel "Rechnen (5), Speichern (2)".
function verteilung(daten, indizes, merkmal, hoechstens) {
  const zaehler = new Map();
  for (const i of indizes) {
    const wert = daten.dateien[i][merkmal];
    zaehler.set(wert, (zaehler.get(wert) ?? 0) + 1);
  }
  return [...zaehler]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
    .slice(0, hoechstens)
    .map(([name, anzahl]) => `${name} (${anzahl})`)
    .join(', ');
}

// Baut den Baum der Karte: Programm → Zweige → Dateien.
// Gliederung "bereich" folgt den beschriebenen Bereichen, "typ" zählt nach Dateityp.
export function baueBaum(daten, gliederung) {
  const blatt = (index) => ({ id: `datei:${daten.dateien[index].pfad}`, art: 'datei', index, kinder: [] });
  let zweige;
  if (gliederung === 'typ') {
    const gruppen = new Map();
    daten.dateien.forEach((datei, i) => gruppen.set(datei.typ, [...(gruppen.get(datei.typ) ?? []), i]));
    const sortiert = [...gruppen].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
    // Mehr Typen als Farben: die seltensten teilen sich einen neutralen Zweig.
    const eigene = sortiert.length > MAX_FARBEN ? sortiert.slice(0, MAX_FARBEN - 1) : sortiert;
    const rest = sortiert.slice(eigene.length);
    zweige = eigene.map(([name, indizes], nr) => {
      const erklaerung = daten.typen.find((typ) => typ.name === name)?.erklaerung ?? '';
      return {
        id: `zweig:typ:${name}`,
        art: 'zweig',
        name,
        farbe: nr + 1,
        aufgabe: `Hier vor allem für: ${verteilung(daten, indizes, 'bereich', 3)}. ${erklaerung}`.trim(),
        kinder: indizes.map(blatt),
      };
    });
    if (rest.length > 0) {
      zweige.push({
        id: `zweig:typ:${WEITERE_TYPEN}`,
        art: 'zweig',
        name: WEITERE_TYPEN,
        farbe: 0,
        aufgabe: rest.map(([name, indizes]) => `${name} (${indizes.length})`).join(', '),
        kinder: rest.flatMap(([, indizes]) => indizes).sort((a, b) => a - b).map(blatt),
      });
    }
  } else {
    zweige = daten.bereiche
      .map((bereich, nr) => ({
        id: `zweig:bereich:${bereich.name}`,
        art: 'zweig',
        name: bereich.name,
        farbe: bereich.neutral ? 0 : nr + 1,
        aufgabe: bereich.aufgabe,
        kinder: daten.dateien.map((datei, i) => (datei.bereich === bereich.name ? i : -1)).filter((i) => i >= 0).map(blatt),
      }))
      .filter((zweig) => zweig.kinder.length > 0);
  }
  return { id: 'wurzel', art: 'wurzel', name: daten.titel, kinder: zweige };
}

// Ordnet die sichtbaren Knoten an. hoeheVon liefert die gemessene Höhe eines Knotens.
// Breite Fenster: jede Ebene eine Spalte, Kinder untereinander, Eltern mittig vor ihren Kindern.
// Schmale Fenster (masse.gestapelt): alles untereinander, je Ebene eingerückt.
export function legeAus(baum, offen, hoeheVon, masse) {
  const { breiten, abstand, rinne } = masse;
  const plaetze = new Map();
  const sichtbareKinder = (knoten) => (knoten.art === 'wurzel' || offen.has(knoten.id) ? knoten.kinder : []);
  if (masse.gestapelt) {
    let unten = 0;
    const stapele = (knoten, tiefe) => {
      if (plaetze.size > 0) unten += abstand[tiefe];
      const h = hoeheVon(knoten);
      plaetze.set(knoten.id, { x: tiefe * masse.einzug, y: unten, b: breiten[tiefe], h });
      unten += h;
      sichtbareKinder(knoten).forEach((kind) => stapele(kind, tiefe + 1));
    };
    stapele(baum, 0);
    return { plaetze, breite: breiten[0] + rinne, hoehe: unten };
  }
  const spalten = [0];
  masse.luecken.forEach((luecke, i) => spalten.push(spalten[i] + breiten[i] + luecke));
  const mitte = (knoten) => plaetze.get(knoten.id).y + plaetze.get(knoten.id).h / 2;
  const verschiebe = (knoten, um) => {
    plaetze.get(knoten.id).y += um;
    sichtbareKinder(knoten).forEach((kind) => verschiebe(kind, um));
  };
  // Setzt einen Knoten samt Kindern ab der Höhe "oben" und gibt zurück, wie hoch der ganze Teilbaum ist.
  const platziere = (knoten, tiefe, oben) => {
    const h = hoeheVon(knoten);
    const platz = { x: spalten[tiefe], y: oben, b: breiten[tiefe], h };
    plaetze.set(knoten.id, platz);
    const kinder = sichtbareKinder(knoten);
    if (kinder.length === 0) return h;
    let unten = oben;
    kinder.forEach((kind, nr) => {
      if (nr > 0) unten += abstand[tiefe + 1];
      unten += platziere(kind, tiefe + 1, unten);
    });
    const block = unten - oben;
    platz.y = (mitte(kinder[0]) + mitte(kinder.at(-1))) / 2 - h / 2;
    if (platz.y < oben) {
      // Der Knoten ist höher als seine Kinder zusammen: die Kinder rücken nach unten.
      const um = oben - platz.y;
      kinder.forEach((kind) => verschiebe(kind, um));
      platz.y = oben;
      return Math.max(h, block + um);
    }
    return Math.max(block, platz.y + h - oben);
  };
  const hoehe = platziere(baum, 0, 0);
  return { plaetze, breite: spalten.at(-1) + breiten.at(-1) + rinne, hoehe };
}

// Verknüpfungen zum Nachschlagen in beide Richtungen: aus[i] = was Datei i benutzt, ein[i] = wer Datei i benutzt.
export function bezuege(daten) {
  const aus = daten.dateien.map((datei) => [...datei.benutzt]);
  const ein = daten.dateien.map(() => []);
  aus.forEach((ziele, von) => ziele.forEach((nach) => ein[nach].push(von)));
  return { aus, ein };
}

function neu(tag, klasse, text) {
  const element = document.createElement(tag);
  if (klasse) element.className = klasse;
  if (text !== undefined) element.textContent = text; // textContent: Beschreibungen sind fremder Text, nie HTML
  return element;
}

function neuSvg(tag, merkmale) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, wert] of Object.entries(merkmale)) element.setAttribute(name, wert);
  return element;
}

function starte() {
  const $ = (id) => document.getElementById(id);
  const daten = JSON.parse($('daten').textContent);
  const dateien = daten.dateien;
  const { aus, ein } = bezuege(daten);

  // Zusammenarbeit, die sich nicht aus dem Code ablesen lässt (zum Beispiel über das Netz).
  const spricht = dateien.map(() => []);
  for (const verbindung of daten.verbindungen) {
    spricht[verbindung.von].push({ mit: verbindung.nach, art: verbindung.art, hin: true });
    spricht[verbindung.nach].push({ mit: verbindung.von, art: verbindung.art, hin: false });
  }

  // Gleiche Dateinamen in verschiedenen Ordnern bekommen den Ordner dazu.
  const haeufigkeit = new Map();
  const grundnamen = dateien.map((datei) => datei.pfad.split('/').at(-1));
  grundnamen.forEach((name) => haeufigkeit.set(name, (haeufigkeit.get(name) ?? 0) + 1));
  const anzeigename = dateien.map((datei, i) => (haeufigkeit.get(grundnamen[i]) > 1 ? datei.pfad.split('/').slice(-2).join('/') : grundnamen[i]));

  const zustand = {
    gliederung: 'bereich', // oder 'typ'
    ansicht: 'karte', // oder 'liste'
    offen: new Set(), // aufgeklappte Zweige
    wahl: null, // Kennung des gewählten Knotens
    schwebe: null, // Datei unter dem Mauszeiger oder mit Tastaturfokus
    schritt: null, // gewählter Schritt im Ablauf
    alleLinien: false,
    suche: '',
  };

  const knotenBox = $('knoten');
  const inhalt = $('karteninhalt');
  const linien = $('linien');
  const aeste = $('aeste');
  const boegen = $('boegen');
  const elemente = new Map(); // Kennung → Schaltfläche auf der Karte
  let baum;
  let knotenNach; // Kennung → Knoten
  let zweigVon; // Dateinummer → Zweig
  let plaetze = new Map();
  let rinne = 100;
  let ersteZeichnung = true;

  function setzeBaum() {
    baum = baueBaum(daten, zustand.gliederung);
    knotenNach = new Map([[baum.id, baum]]);
    zweigVon = new Map();
    for (const zweig of baum.kinder) {
      knotenNach.set(zweig.id, zweig);
      for (const blatt of zweig.kinder) {
        knotenNach.set(blatt.id, blatt);
        zweigVon.set(blatt.index, zweig);
      }
    }
    for (const element of elemente.values()) element.remove();
    elemente.clear();
  }

  const kennung = (i) => `datei:${dateien[i].pfad}`;
  const gewaehlteDatei = () => (zustand.wahl?.startsWith('datei:') ? knotenNach.get(zustand.wahl).index : null);
  const oeffneZweigVon = (i) => zustand.offen.add(zweigVon.get(i).id);

  function sucheTreffer() {
    if (!zustand.suche) return null;
    const treffer = new Set();
    dateien.forEach((datei, i) => {
      if ([datei.pfad, datei.aufgabe, datei.typ, datei.bereich].join('\n').toLowerCase().includes(zustand.suche)) treffer.add(i);
    });
    return treffer;
  }

  // Maße passend zum vorhandenen Platz. Reicht er für drei Spalten, nimmt die Dateispalte, was übrig bleibt.
  // Sonst stehen die Knoten eingerückt untereinander.
  function masse() {
    const polster = parseFloat(getComputedStyle($('karte')).paddingLeft) * 2;
    const frei = $('karte').clientWidth - polster;
    if (frei < 806) {
      const einzug = 18;
      const rinne = 46;
      return { gestapelt: true, einzug, breiten: [0, 1, 2].map((tiefe) => frei - tiefe * einzug - rinne), abstand: [0, 14, 8], rinne };
    }
    return { breiten: [160, 224, Math.min(340, frei - 556)], luecken: [36, 36], abstand: [0, 14, 10], rinne: 100 };
  }

  function erzeugeKnoten(knoten, eltern) {
    const element = neu('button', `knoten ${knoten.art}`);
    element.type = 'button';
    if (knoten.art === 'wurzel') {
      const nachTyp = zustand.gliederung === 'typ';
      const teile = mehrzahl(knoten.kinder.length, nachTyp ? 'Dateityp' : 'Bereich', nachTyp ? 'Dateitypen' : 'Bereichen');
      element.append(neu('span', 'name', knoten.name), neu('span', 'text', `${mehrzahl(dateien.length, 'Datei', 'Dateien')} in ${teile}`));
      element.addEventListener('click', () => {
        zustand.wahl = null;
        zustand.schritt = null;
        aktualisiere();
      });
    } else if (knoten.art === 'zweig') {
      element.classList.add(`farbe-${knoten.farbe}`);
      const kopf = neu('span', 'kopfzeile');
      const winkel = neu('span', 'winkel', '›');
      winkel.setAttribute('aria-hidden', 'true');
      kopf.append(neu('span', 'name', knoten.name), winkel);
      element.append(kopf, neu('span', 'anzahl', mehrzahl(knoten.kinder.length, 'Datei', 'Dateien')), neu('span', 'text', knoten.aufgabe), neu('span', 'bezug'));
      element.addEventListener('click', () => {
        if (zustand.offen.has(knoten.id)) zustand.offen.delete(knoten.id);
        else zustand.offen.add(knoten.id);
        zustand.wahl = knoten.id;
        zustand.schritt = null;
        aktualisiere({ anordnung: true });
      });
    } else {
      const datei = dateien[knoten.index];
      element.classList.add(`farbe-${eltern.farbe}`);
      element.title = datei.pfad;
      const kopf = neu('span', 'kopfzeile');
      kopf.append(neu('span', 'punkt'), neu('span', 'name', anzeigename[knoten.index]), neu('span', 'marke', zustand.gliederung === 'typ' ? datei.bereich : datei.typ));
      element.append(kopf, neu('span', 'text', datei.aufgabe), neu('span', 'bezug'));
      element.addEventListener('click', () => {
        zustand.wahl = knoten.id;
        zustand.schritt = null;
        aktualisiere();
      });
      // Zeiger oder Tastaturfokus auf einer Datei zeigt ihre Verknüpfungen, ohne sie zu wählen.
      const zeige = () => {
        zustand.schwebe = knoten.index;
        zeichneBezuege();
      };
      const verberge = () => {
        if (zustand.schwebe !== knoten.index) return;
        zustand.schwebe = null;
        zeichneBezuege();
      };
      element.addEventListener('mouseenter', zeige);
      element.addEventListener('mouseleave', verberge);
      element.addEventListener('focus', zeige);
      element.addEventListener('blur', verberge);
    }
    return element;
  }

  function zeichneKarte() {
    const m = masse();
    rinne = m.rinne;
    const sichtbar = [];
    (function sammle(knoten, eltern, tiefe) {
      sichtbar.push({ knoten, eltern, tiefe });
      if (knoten.art === 'wurzel' || zustand.offen.has(knoten.id)) knoten.kinder.forEach((kind) => sammle(kind, knoten, tiefe + 1));
    })(baum, null, 0);

    const sichtbareKennungen = new Set(sichtbar.map((eintrag) => eintrag.knoten.id));
    for (const [id, element] of elemente) {
      if (sichtbareKennungen.has(id)) continue;
      element.remove();
      elemente.delete(id);
    }
    // Neue Knoten werden an der richtigen Stelle eingefügt, vorhandene bleiben unberührt.
    // So stimmt die Reihenfolge für die Tastatur, und der Fokus geht nicht verloren.
    const frisch = new Set();
    let danach = null;
    for (const { knoten, eltern, tiefe } of [...sichtbar].reverse()) {
      let element = elemente.get(knoten.id);
      if (!element) {
        element = erzeugeKnoten(knoten, eltern);
        if (!ersteZeichnung) element.classList.add('frisch');
        elemente.set(knoten.id, element);
        knotenBox.insertBefore(element, danach);
        frisch.add(knoten.id);
      }
      element.style.width = `${m.breiten[tiefe]}px`;
      if (knoten.art === 'zweig') element.setAttribute('aria-expanded', String(zustand.offen.has(knoten.id)));
      danach = element;
    }

    const anordnung = legeAus(baum, zustand.offen, (knoten) => elemente.get(knoten.id).offsetHeight, m);
    plaetze = anordnung.plaetze;
    inhalt.style.width = `${anordnung.breite}px`;
    inhalt.style.height = `${anordnung.hoehe}px`;
    linien.setAttribute('width', anordnung.breite);
    linien.setAttribute('height', anordnung.hoehe);

    aeste.replaceChildren();
    for (const { knoten, eltern } of sichtbar) {
      const platz = plaetze.get(knoten.id);
      elemente.get(knoten.id).style.transform = `translate(${platz.x}px, ${platz.y}px)`;
      if (!eltern) continue;
      const von = plaetze.get(eltern.id);
      const x1 = von.x + von.b;
      const y1 = von.y + von.h / 2;
      const y2 = platz.y + platz.h / 2;
      const mitte = (x1 + platz.x) / 2;
      const farbe = knoten.art === 'zweig' ? knoten.farbe : eltern.farbe;
      const klasse = `${knoten.art === 'zweig' ? 'ast' : 'zweiglinie'} farbe-${farbe}${!ersteZeichnung && frisch.has(knoten.id) ? ' frisch' : ''}`;
      const weg = m.gestapelt
        ? `M${von.x + m.einzug / 2},${von.y + von.h} V${y2} H${platz.x}`
        : `M${x1},${y1} C${mitte},${y1} ${mitte},${y2} ${platz.x},${y2}`;
      aeste.append(neuSvg('path', { class: klasse, d: weg }));
    }
    ersteZeichnung = false;
    zeichneBezuege();
  }

  // Hebt hervor, was zur gewählten Datei, zum gewählten Schritt oder zur Suche gehört, und zeichnet die Pfeile.
  function zeichneBezuege() {
    const aktiv = zustand.schwebe ?? gewaehlteDatei();
    const benutzt = new Set(aktiv === null ? [] : aus[aktiv]);
    const benutztVon = new Set(aktiv === null ? [] : ein[aktiv]);
    const partner = new Set(aktiv === null ? [] : spricht[aktiv].map((eintrag) => eintrag.mit));
    const imSchritt = zustand.schritt === null ? null : new Set(daten.ablauf[zustand.schritt].dateien);
    const treffer = sucheTreffer();

    for (const [id, element] of elemente) {
      const knoten = knotenNach.get(id);
      element.classList.toggle('gewaehlt', id === zustand.wahl);
      if (knoten.art === 'datei') {
        const i = knoten.index;
        const worte = [];
        if (benutztVon.has(i)) worte.push('benutzt sie');
        if (benutzt.has(i)) worte.push('wird benutzt');
        if (partner.has(i)) worte.push('arbeitet mit ihr');
        element.querySelector('.bezug').textContent = worte.join(' · ');
        element.classList.toggle('hat-bezug', worte.length > 0);
        const abseits = (aktiv !== null && i !== aktiv && worte.length === 0) || (imSchritt && !imSchritt.has(i)) || (treffer && !treffer.has(i));
        element.classList.toggle('blass', Boolean(abseits));
      } else if (knoten.art === 'zweig') {
        // Verknüpfte Dateien in einem zugeklappten Zweig: der Zweig sagt, dass sie da sind.
        const versteckt = zustand.offen.has(id) ? 0 : knoten.kinder.filter((blatt) => benutzt.has(blatt.index) || benutztVon.has(blatt.index) || partner.has(blatt.index)).length;
        element.querySelector('.bezug').textContent = versteckt > 0 ? `${mehrzahl(versteckt, 'verknüpfte Datei', 'verknüpfte Dateien')} hier drin` : '';
        element.classList.toggle('hat-bezug', versteckt > 0);
      }
    }

    boegen.replaceChildren();
    // Ein Pfeil läuft rechts an der Dateispalte entlang: von der Datei, die benutzt, zur benutzten.
    const bogen = (von, nach, klasse) => {
      const a = plaetze.get(kennung(von));
      const b = plaetze.get(kennung(nach));
      if (!a || !b) return;
      const x1 = a.x + a.b;
      const y1 = a.y + a.h / 2 + 5;
      const x2 = b.x + b.b;
      const y2 = b.y + b.h / 2 - 5;
      const weite = Math.min(rinne - 14, 24 + Math.abs(y2 - y1) * 0.2);
      boegen.append(neuSvg('path', {
        class: `bogen ${klasse}`,
        d: `M${x1},${y1} C${x1 + weite},${y1} ${x2 + weite},${y2} ${x2 + 1},${y2}`,
        'marker-end': `url(#${klasse === 'leise' ? 'spitze-leise' : 'spitze'})`,
      }));
    };
    if (zustand.alleLinien) {
      aus.forEach((ziele, von) => ziele.forEach((nach) => {
        if (von !== aktiv && nach !== aktiv) bogen(von, nach, 'leise');
      }));
    }
    if (aktiv !== null) {
      aus[aktiv].forEach((nach) => bogen(aktiv, nach, 'aus'));
      ein[aktiv].forEach((von) => bogen(von, aktiv, 'ein'));
      spricht[aktiv].forEach((eintrag) => (eintrag.hin ? bogen(aktiv, eintrag.mit, 'spricht') : bogen(eintrag.mit, aktiv, 'spricht')));
    }
  }

  function waehleDatei(i) {
    oeffneZweigVon(i);
    zustand.wahl = kennung(i);
    zustand.schritt = null;
    if (zustand.ansicht === 'karte') aktualisiere({ anordnung: true });
    else setzeAnsicht('karte');
    elemente.get(zustand.wahl)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function verweis(i, zusatz) {
    const eintrag = neu('li');
    const knopf = neu('button', 'verweis', anzeigename[i]);
    knopf.type = 'button';
    knopf.addEventListener('click', () => waehleDatei(i));
    eintrag.append(knopf, neu('span', '', zusatz ?? dateien[i].aufgabe));
    return eintrag;
  }

  function abschnitt(box, titel, eintraege) {
    if (eintraege.length === 0) return;
    const liste = neu('ul', 'bezugsliste');
    liste.append(...eintraege);
    box.append(neu('h3', '', titel), liste);
  }

  // Die Seitenleiste: Einzelheiten zur Auswahl, sonst eine kurze Lesehilfe.
  function zeichneEinzelheit() {
    const box = $('einzelheit');
    box.replaceChildren();
    const i = gewaehlteDatei();
    if (i !== null) {
      const datei = dateien[i];
      const marken = neu('p', 'marken');
      marken.append(neu('span', 'marke', datei.typ), neu('span', 'marke', datei.bereich));
      const zeilen = datei.zeilen === null ? '' : ` · ${mehrzahl(datei.zeilen, 'Zeile', 'Zeilen')}`;
      box.append(marken, neu('h2', '', anzeigename[i]), neu('p', 'pfad', `${datei.pfad}${zeilen}`), neu('h3', '', 'Aufgabe'), neu('p', '', datei.aufgabe));
      abschnitt(box, `Benutzt (${aus[i].length})`, aus[i].map((j) => verweis(j)));
      abschnitt(box, `Wird benutzt von (${ein[i].length})`, ein[i].map((j) => verweis(j)));
      abschnitt(box, 'Arbeitet außerdem zusammen mit', spricht[i].map((eintrag) => verweis(eintrag.mit, eintrag.art)));
      if (datei.fremd.length > 0) {
        box.append(neu('h3', '', 'Fremde Bausteine'), neu('p', '', datei.fremd.join(', ')), neu('p', 'leise', 'Fertige Bausteine anderer, die diese Datei mitbenutzt.'));
      }
      if (aus[i].length + ein[i].length + spricht[i].length === 0) {
        box.append(neu('p', 'leise', 'Steht für sich: Diese Datei benutzt keine andere Datei des Programms und wird von keiner benutzt.'));
      }
    } else if (zustand.wahl) {
      const zweig = knotenNach.get(zustand.wahl);
      const indizes = zweig.kinder.map((blatt) => blatt.index);
      const zeilen = indizes.reduce((summe, j) => summe + (dateien[j].zeilen ?? 0), 0);
      const marken = neu('p', 'marken');
      marken.append(neu('span', 'marke', zustand.gliederung === 'typ' ? 'Dateityp' : 'Bereich'));
      box.append(marken, neu('h2', '', zweig.name), neu('p', 'pfad', `${mehrzahl(indizes.length, 'Datei', 'Dateien')} · ${mehrzahl(zeilen, 'Zeile', 'Zeilen')}`), neu('p', '', zweig.aufgabe));
      if (zustand.gliederung !== 'typ') box.append(neu('p', 'leise', `Dateitypen: ${verteilung(daten, indizes, 'typ', 6)}`));
      // Wie hängt dieser Zweig mit den anderen zusammen?
      const zaehle = (richtung) => {
        const zaehler = new Map();
        for (const j of indizes) {
          for (const anderer of richtung[j].map((k) => zweigVon.get(k)).filter((z) => z !== zweig)) {
            zaehler.set(anderer.name, (zaehler.get(anderer.name) ?? 0) + 1);
          }
        }
        return [...zaehler].sort((a, b) => b[1] - a[1]);
      };
      const zeile = (text) => neu('li', '', text);
      abschnitt(box, 'Verknüpft mit', [
        ...zaehle(aus).map(([name, n]) => zeile(`benutzt „${name}“ (${mehrzahl(n, 'Verknüpfung', 'Verknüpfungen')})`)),
        ...zaehle(ein).map(([name, n]) => zeile(`wird benutzt von „${name}“ (${mehrzahl(n, 'Verknüpfung', 'Verknüpfungen')})`)),
      ]);
      abschnitt(box, 'Dateien', indizes.map((j) => verweis(j)));
    } else if (zustand.schritt !== null) {
      const schritt = daten.ablauf[zustand.schritt];
      box.append(neu('p', 'marken'), neu('h2', '', `Schritt ${zustand.schritt + 1}`), neu('p', '', schritt.schritt));
      abschnitt(box, 'Beteiligte Dateien', schritt.dateien.map((j) => verweis(j)));
    } else {
      box.append(neu('h2', '', 'So liest du die Karte'));
      const hinweise = neu('ul', 'hinweise');
      [
        'Links steht das Programm, rechts daneben seine Teile. Ein Klick auf einen Teil klappt seine Dateien auf.',
        'Ein Klick auf eine Datei zeigt, wofür sie da ist und mit welchen anderen sie zusammenarbeitet.',
        'Ein Pfeil von A nach B heißt: A benutzt B. Gestrichelte Pfeile stehen für Zusammenarbeit auf anderem Weg, etwa über das Netz.',
        'Oben lässt sich umschalten: nach Aufgabe oder nach Dateityp, als Karte oder als Liste.',
      ].forEach((text) => hinweise.append(neu('li', '', text)));
      box.append(hinweise);
    }
  }

  // Die Liste zeigt dieselben Angaben wie die Karte, lesbar ohne Farben und Linien.
  function zeichneListe() {
    const treffer = sucheTreffer();
    const namen = (liste) => liste.map((j) => anzeigename[j]).join(', ') || '–';
    const zeilen = [];
    dateien.forEach((datei, i) => {
      if (treffer && !treffer.has(i)) return;
      const zeile = neu('tr');
      zeile.append(
        neu('td', 'datei', datei.pfad),
        neu('td', '', datei.typ),
        neu('td', '', datei.bereich),
        neu('td', 'zahl', datei.zeilen === null ? '–' : datei.zeilen.toLocaleString('de-DE')),
        neu('td', '', datei.aufgabe),
        neu('td', '', namen(aus[i])),
        neu('td', '', namen(ein[i])),
      );
      zeilen.push(zeile);
    });
    $('listenkoerper').replaceChildren(...zeilen);
  }

  const schrittKnoepfe = [];

  function aktualisiere({ anordnung = false } = {}) {
    if (zustand.ansicht === 'liste') zeichneListe();
    else if (anordnung) zeichneKarte();
    else zeichneBezuege();
    zeichneEinzelheit();
    schrittKnoepfe.forEach((knopf, nr) => knopf.setAttribute('aria-pressed', String(zustand.schritt === nr)));
  }

  function setzeAnsicht(ansicht) {
    zustand.ansicht = ansicht;
    $('karte').hidden = ansicht !== 'karte';
    $('liste').hidden = ansicht !== 'liste';
    $('nur-karte').hidden = ansicht !== 'karte';
    $('als-karte').setAttribute('aria-pressed', String(ansicht === 'karte'));
    $('als-liste').setAttribute('aria-pressed', String(ansicht === 'liste'));
    aktualisiere({ anordnung: true });
  }

  function setzeGliederung(gliederung) {
    zustand.gliederung = gliederung;
    setzeBaum();
    // Die Zweige heißen jetzt anders. Offen bleibt, was zur Auswahl, zum Schritt oder zur Suche gehört.
    zustand.offen = new Set();
    const datei = zustand.wahl?.startsWith('datei:') ? zustand.wahl : null;
    zustand.wahl = datei;
    if (datei) oeffneZweigVon(knotenNach.get(datei).index);
    if (zustand.schritt !== null) daten.ablauf[zustand.schritt].dateien.forEach(oeffneZweigVon);
    sucheTreffer()?.forEach(oeffneZweigVon);
    $('nach-bereich').setAttribute('aria-pressed', String(gliederung === 'bereich'));
    $('nach-typ').setAttribute('aria-pressed', String(gliederung === 'typ'));
    aktualisiere({ anordnung: true });
  }

  // Kopf: Name, Zusammenfassung und das Programm in Zahlen.
  $('titel').textContent = daten.titel;
  $('zusammenfassung').textContent = daten.zusammenfassung;
  const zahl = (anzahl, wort) => {
    const eintrag = neu('li');
    eintrag.append(neu('b', '', anzahl.toLocaleString('de-DE')), ` ${wort}`);
    $('zahlen').append(eintrag);
  };
  zahl(dateien.length, dateien.length === 1 ? 'Datei' : 'Dateien');
  zahl(dateien.reduce((summe, datei) => summe + (datei.zeilen ?? 0), 0), 'Zeilen');
  baueBaum(daten, 'typ').kinder.forEach((zweig) => zahl(zweig.kinder.length, zweig.name));
  $('stand').textContent = `Erstellt am ${daten.erstellt}. Dateien, Zeilenzahlen und Pfeile sind aus dem Programm ausgelesen. Die Beschreibungen wurden dazu geschrieben.`;

  // Ablauf: Schritte, die sich anklicken lassen.
  if (daten.ablauf.length > 0) {
    $('ablauf').hidden = false;
    daten.ablauf.forEach((schritt, nr) => {
      const eintrag = neu('li');
      const knopf = neu('button', 'schritt', schritt.schritt);
      knopf.type = 'button';
      knopf.addEventListener('click', () => {
        zustand.schritt = zustand.schritt === nr ? null : nr;
        zustand.wahl = null;
        if (zustand.schritt !== null) schritt.dateien.forEach(oeffneZweigVon);
        aktualisiere({ anordnung: true });
      });
      schrittKnoepfe.push(knopf);
      eintrag.append(knopf);
      $('schritte').append(eintrag);
    });
  }

  $('nach-bereich').addEventListener('click', () => setzeGliederung('bereich'));
  $('nach-typ').addEventListener('click', () => setzeGliederung('typ'));
  $('als-karte').addEventListener('click', () => setzeAnsicht('karte'));
  $('als-liste').addEventListener('click', () => setzeAnsicht('liste'));
  $('alle-auf').addEventListener('click', () => {
    baum.kinder.forEach((zweig) => zustand.offen.add(zweig.id));
    aktualisiere({ anordnung: true });
  });
  $('alle-zu').addEventListener('click', () => {
    zustand.offen.clear();
    if (gewaehlteDatei() !== null) zustand.wahl = null;
    zustand.schritt = null;
    aktualisiere({ anordnung: true });
  });
  $('alle-linien').addEventListener('change', (ereignis) => {
    zustand.alleLinien = ereignis.target.checked;
    zeichneBezuege();
  });
  $('suche').addEventListener('input', (ereignis) => {
    zustand.suche = ereignis.target.value.trim().toLowerCase();
    const treffer = sucheTreffer();
    treffer?.forEach(oeffneZweigVon);
    $('treffer').textContent = treffer ? `${treffer.size.toLocaleString('de-DE')} Treffer` : '';
    aktualisiere({ anordnung: true });
  });
  let wartezeit;
  window.addEventListener('resize', () => {
    clearTimeout(wartezeit);
    wartezeit = setTimeout(() => aktualisiere({ anordnung: true }), 120);
  });

  // Der Teil der Adresse hinter "#" kann einen Anfangszustand vorgeben, etwa "#auf&datei=src/app.js".
  const wunsch = new Map(decodeURIComponent(location.hash.slice(1)).split('&').map((teil) => teil.split('=')));
  if (wunsch.get('thema') === 'dunkel') document.documentElement.dataset.theme = 'dark';
  if (wunsch.get('thema') === 'hell') document.documentElement.dataset.theme = 'light';
  if (wunsch.has('typ')) zustand.gliederung = 'typ';
  setzeBaum();
  if (wunsch.has('auf')) baum.kinder.forEach((zweig) => zustand.offen.add(zweig.id));
  const wunschDatei = dateien.findIndex((datei) => datei.pfad === wunsch.get('datei'));
  if (wunschDatei >= 0) {
    oeffneZweigVon(wunschDatei);
    zustand.wahl = kennung(wunschDatei);
  }
  const wunschSchritt = Number(wunsch.get('schritt')) - 1;
  if (daten.ablauf[wunschSchritt]) {
    zustand.schritt = wunschSchritt;
    zustand.wahl = null;
    daten.ablauf[wunschSchritt].dateien.forEach(oeffneZweigVon);
  }
  if (wunsch.has('linien')) {
    zustand.alleLinien = true;
    $('alle-linien').checked = true;
  }
  $('nach-bereich').setAttribute('aria-pressed', String(zustand.gliederung === 'bereich'));
  $('nach-typ').setAttribute('aria-pressed', String(zustand.gliederung === 'typ'));
  setzeAnsicht(wunsch.has('liste') ? 'liste' : 'karte');
}

if (typeof document !== 'undefined') starte();
