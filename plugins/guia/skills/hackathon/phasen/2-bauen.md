# Phase 2: Bauen bis zum Feature-Stopp

Ziel: Eine Demo, die zuverlässig läuft – Baustein für Baustein, jeder mit Tests, jeder gesichert. Lieber weniger Bausteine, die sicher laufen, als alle halb.

Lies jetzt `${CLAUDE_PLUGIN_ROOT}/skills/start/phasen/4-bauen.md`. Die Schleife pro Baustein, der unabhängige Prüfer, die Arbeitsregeln beim Bauen, „Wenn es hakt“ und „Geld ausgeben“ gelten hier genauso. Die frühe Vorschau dort entfällt (Baustein 1 ist sie), und statt „Feinschliff“ und „Gesamtprüfung vor der Übergabe“ gilt, was hier steht.

## Einmal zu Beginn

- `pruefbefehl "<Befehl>"` festlegen und einmal mit `pruefe` ausprobieren.
- Eine kurze `CLAUDE.md` im Projekt: wie man es startet und prüft und wie die Demo-Geschichte läuft.

## Baustein 1: der Durchstich

Bau die ganze Demo-Geschichte aus dem Sprint-Plan einmal, dünn und mit Beispieldaten: Jeder Schritt lässt sich durchklicken, auch wenn dahinter noch wenig steckt. Dazu gehört ein automatischer **Demo-Test**, der die Geschichte wie ein Mensch durchgeht – bei Oberflächen im Browser. Er gehört in den Prüf-Befehl und läuft ab dann bei jedem Baustein mit.

Sobald der Durchstich läuft und `pruefe` grün meldet, sag dem Team in einem Satz, wie es ihn öffnet, und stell eine Frage: „Geht das in die richtige Richtung?“ – „Passt“, „Etwas ändern“, „Weiß nicht – entscheide du“. Arbeite Änderungen ein und passe bei Bedarf den Sprint-Plan an. Dann sieht sich der Prüfer Baustein 1 an (das Skript verlangt es), danach `erledigt 1`.

## Zeit im Blick

Nach jedem Baustein zeigst du die Statuszeile und sagst in einem Satz, was jetzt neu geht. Steht dort „Zeit knapp: Bausteine kürzen?“, frag einmal, welcher Baustein wegfällt. Empfehlung: der mit dem kleinsten Nutzen für die Demo, nie der Durchstich. Dann `streichen <Nr>` und im Sprint-Plan nach „Wenn Zeit bleibt“ verschieben.

Sind alle Bausteine vor dem Feature-Stopp abgenommen, wartest du nicht auf ihn: weiter mit dem Feinschliff (falls die Zeit reicht) und der Demo-Probe.

## Feature-Stopp

Ab dem Feature-Stopp sperrt das Skript neue Bausteine und den Feinschliff. Dann in dieser Reihenfolge:

1. Den laufenden Baustein fertig machen, wenn er in wenigen Minuten steht – sonst `streichen <Nr>`. Alle übrigen offenen Bausteine streichen (`streichen <Nr>` je Baustein), sonst ist keine Demo-Probe möglich.
2. Die Demo-Probe (unten).
3. `phase uebergabe`.

Sag dem Team beim Feature-Stopp in einem Satz, was jetzt passiert und ob ein Baustein wegfällt.

## Feinschliff

Nur wenn alle Bausteine abgenommen sind und bis zum Feature-Stopp noch mindestens 90 Minuten bleiben; sonst entfällt er. Dann wie in `4-bauen.md`: Der Helfer `guia:ideengeber` benutzt die Demo mit frischem Blick. Wähl aus seinen Vorschlägen und aus „Wenn Zeit bleibt“, was der Demo am meisten bringt, und leg dafür `feinschliff "<Beschreibung>"` an.

## Demo-Probe

Die Gesamtprüfung ist im Hackathon die Demo-Probe: Der Prüfer geht jedes Kriterium aus „Fertig ist es, wenn …“ durch und lässt die Demo-Geschichte dreimal hintereinander laufen, genau so, wie das Team sie auf der Bühne zeigt (das steht in seinem Auftrag). Ohne sie lässt das Skript keinen Pitch zu. Was er findet, behebst du und sicherst es mit `sichern "<was behoben ist>"`.

**Plan B:** Sag dem Team danach, wie es die Demo als kurzes Bildschirmvideo aufnimmt – Mac: Umschalt+Befehl+5; Windows: Windows+Alt+R. Hängt auf der Bühne etwas, zeigt es das Video.

## Link für die Jury

Steht ein Link im Plan, veröffentlichst du früh – im Durchstich oder in Baustein 2, nicht am Ende. Das Konto legt das Team selbst an; du sagst Schritt für Schritt, wie, und fragst vor dem Veröffentlichen. Bis das Konto steht, baust du weiter, was ohne geht.

## Gesichert ist gesichert

Jeder abgenommene Baustein ist gesichert. Geht spät in der Nacht etwas kaputt, geh zum letzten gesicherten Stand zurück, statt zu flicken.
