// Blatt „Stattdessen“ (SPEC-5, Auftrag B): Suchen, Scannen, Eigenes, Auslassen, Auf morgen.
// Auswärtiges und Treffer wechseln im selben Blatt zur Mengenansicht. Kein Text, der die Bedienung erklärt.
import { motiv, zeichen } from './bilder.js';
import { auswahl, dickerBalken } from './bauteile.js';
import { zeig } from './wachsen.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { oeffneGericht } from './gericht.js';
import { oeffneSchneller, oeffneWunsch } from './alltag.js';
import { oeffneScanner } from './lebensmittel.js';

const TITEL = 'Stattdessen';
const SYMBOL = 'teller';
const FEHLER_PLATZ = 'Morgen ist dieser Platz schon belegt.';
const FEHLER_GERICHT = 'Das Gericht passt nicht zu deinen Ausschlüssen.';
const GROESSEN = [['klein', 'Klein'], ['mittel', 'Mittel'], ['gross', 'Groß']];
/** [Schlüssel im Werte-Objekt, Name, Einheit] */
const WERTE = [['kcal', 'kcal', ''], ['eiweiss', 'Eiweiß', ' g'], ['fett', 'Fett', ' g'], ['kh', 'KH', ' g']];

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

const zahl = (v) => Math.round(v).toLocaleString('de-DE');
/** Auf 10 g runden, nie unter 10 g. */
const runde = (v) => Math.max(10, Math.round(v / 10) * 10);

function knopf(text, zusatz, aktion) {
  const b = el('button', zusatz ? `knopf ${zusatz}` : 'knopf', text);
  b.type = 'button';
  b.addEventListener('click', aktion);
  return b;
}

/** Kachel mit Symbol über dem Namen. */
function kachel(symbol, name, klasse, aktion) {
  const b = el('button', `kachel ${klasse}`);
  b.type = 'button';
  const sym = el('span', 'x-sym', symbol);
  sym.setAttribute('aria-hidden', 'true');
  b.append(sym, el('span', 'x-name', name));
  b.addEventListener('click', aktion);
  return b;
}

/** Auswärtiges: Größen aus den Portionen, 0,4-fach Klein bis 1,6-fach Groß. */
function gegenstandAuswaerts(a) {
  const [klein, mittel, gross] = a.portionen;
  return { titel: a.name, symbol: a.symbol, ort: { code: a.code }, portionen: [klein, mittel, gross], min: runde(klein * 0.4), max: runde(gross * 1.6), start: runde(mittel) };
}

/** Suchtreffer oder Produkt: 10 bis 800 g, Start Packung (bis 800 g) oder 150 g. */
function gegenstandTreffer(z, t) {
  const packung = t.zutat ? z.zutat(t.zutat)?.packung : null;
  const start = packung > 0 && packung <= 800 ? runde(packung) : 150;
  return { titel: t.name, symbol: SYMBOL, ort: t.zutat ? { zutat: t.zutat } : { code: t.code }, portionen: null, min: 10, max: 800, start };
}

/**
 * Blatt „Stattdessen“ für einen Platz.
 * @param {object} z Zustand aus app/zustand.js
 * @param {string} platzId
 */
export function oeffneErsatz(z, platzId) {
  let blatt = null, inhalt = null, zu = () => {}, fehlerEl = null;

  const neueFehlerZeile = () => {
    const f = el('p', 'ob-fehler');
    f.setAttribute('role', 'alert');
    f.hidden = true;
    fehlerEl = f;
    return f;
  };
  const meldeFehler = (text) => {
    if (!fehlerEl) return;
    fehlerEl.textContent = text;
    zeig(fehlerEl, true);
  };
  /** Nach dem Wechsel der Ansicht: nach oben, Fokus auf das Sinnvolle. */
  const nachOben = (fokus) => {
    inhalt.scrollTop = 0;
    fokus?.focus({ preventScroll: true });
  };

  /** Erste Ansicht: Kacheln, Auf morgen, Auswärts. Gibt die erste Kachel zurück. */
  function zeigeStart() {
    blatt?.setzeTitel(TITEL);
    const platz = z.plaetze().find((p) => p.id === platzId);
    const suchen = kachel(zeichen('lupe'), 'Suchen', 'x-gross', () => oeffneWunsch(z, { datum: z.datum, platzId, name: 'Suchen', beiFertig: () => zu() }));
    const scannen = kachel(zeichen('scannen'), 'Scannen', 'x-gross', () => oeffneScanner(z, { beiWahl: (t) => zeigeMenge(gegenstandTreffer(z, t)) }));
    const eigenes = kachel(zeichen('pfanne'), 'Eigenes', 'x-gross', () => zeigeEigene());
    const auslassen = kachel(zeichen('auslassen'), 'Auslassen', 'x-gross', () => { z.lassAus(platzId); zu(); });
    const raster = el('div', 'x-raster');
    raster.append(suchen, scannen, eigenes, auslassen);

    const teile = [raster];
    if (platz?.status === 'gewaehlt' && !platz.topf && !z.rezept(platzId).fremd) teile.unshift(knopf('Schneller', 'zweit', () => oeffneSchneller(z, platzId, () => zu())));
    if (platz?.status === 'gewaehlt') {
      const fehler = neueFehlerZeile();
      teile.push(knopf('Auf morgen', 'zweit', () => { if (z.verschiebe(platzId)) zu(); else meldeFehler(FEHLER_PLATZ); }), fehler);
    }

    const abschnitt = el('h3', 'x-abschnitt', 'Auswärts');
    const auswaerts = el('div', 'x-raster');
    for (const a of z.auswaerts) auswaerts.append(kachel(motiv(a.symbol), a.name, 'x-klein', () => zeigeMenge(gegenstandAuswaerts(a))));
    teile.push(abschnitt, auswaerts);

    schritt(inhalt, teile, true);
    nachOben(suchen);
    return suchen;
  }

  /** Mengenansicht im selben Blatt: Größe (nur Auswärts), Balken, Werte, Eintragen, Zurück. */
  function zeigeMenge(g) {
    blatt?.setzeTitel(g.titel);
    let wert = g.start;

    const bild = el('div', 'x-bild');
    const sym = el('span', 'x-bild-sym', motiv(g.symbol));
    sym.setAttribute('aria-hidden', 'true');
    bild.append(sym);

    const dds = {};
    const werte = el('dl', 'werte4');
    for (const [s, name] of WERTE) {
      const dd = el('dd');
      dds[s] = dd;
      const paar = el('div');
      paar.append(el('dt', null, name), dd);
      werte.append(paar);
    }
    const rechne = () => {
      const w = z.werteVon({ ...g.ort, gramm: wert });
      for (const [s, , einheit] of WERTE) dds[s].textContent = `${zahl(w[s])}${einheit}`;
    };

    const balkenBox = el('div', 'x-balken');
    const baueBalken = () => dickerBalken({
      name: 'Menge', wert, min: g.min, max: g.max, schritt: 10,
      format: (v) => `${zahl(v)} g`,
      beiAenderung: (v) => { wert = v; rechne(); },
    });
    balkenBox.append(baueBalken());

    const teile = [bild];
    if (g.portionen) {
      teile.push(auswahl({
        name: 'Größe',
        optionen: GROESSEN.map(([id, text]) => ({ id, text })),
        wert: 'mittel',
        klasse: 'seg',
        beiAenderung: (id) => {
          const v = g.portionen[GROESSEN.findIndex(([x]) => x === id)];
          wert = Math.min(g.max, Math.max(g.min, v));
          balkenBox.replaceChildren(baueBalken());
          rechne();
        },
      }));
    }
    teile.push(balkenBox, werte, knopf('Eintragen', null, () => {
      z.ersetze(platzId, { titel: g.titel, symbol: g.symbol, gramm: wert, ...g.ort });
      zu();
    }), knopf('Zurück', 'zweit', () => zeigeStart()));

    rechne();
    schritt(inhalt, teile);
    nachOben(balkenBox.querySelector('[role="slider"]'));
  }

  /** Eigene Gerichte als Liste; Neues Gericht legt eines an und nimmt es gleich. */
  function zeigeEigene() {
    blatt?.setzeTitel(TITEL);
    const fehler = neueFehlerZeile();
    const nimmEigenes = (id) => { if (z.nimmGericht(platzId, id)) zu(); else meldeFehler(FEHLER_GERICHT); };
    const liste = el('div', 'x-liste');
    const zeilen = z.eigeneGerichte.map((g) => {
      const b = el('button', 'x-zeile');
      b.type = 'button';
      b.append(el('span', 'x-zeile-name', g.name), el('span', 'x-zahl', `${zahl(g.kcal)} kcal`));
      b.addEventListener('click', () => nimmEigenes(g.id));
      return b;
    });
    liste.append(...zeilen);
    const neu = knopf('Neues Gericht', 'zweit', () => oeffneGericht(z, null, { beiFertig: (id) => nimmEigenes(id) }));
    schritt(inhalt, [liste, fehler, neu, knopf('Zurück', 'zweit', () => zeigeStart())]);
    nachOben(zeilen[0] ?? neu);
  }

  blatt = oeffneBlatt({
    titel: TITEL,
    fuelle: (box, schliesse) => {
      inhalt = box;
      zu = schliesse;
      const erster = zeigeStart();
      // Das Blatt ist beim Füllen noch nicht offen, der Fokus geht erst danach
      queueMicrotask(() => erster.focus({ preventScroll: true }));
    },
  });
}
