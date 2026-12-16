// Blatt „Stattdessen“: Suchen, Scannen, Foto, Teller, Eigenes, Auslassen, Auf morgen, dazu Kleinigkeiten und Auswärtiges.
// Auswärtiges und Treffer wechseln im selben Blatt zur Mengenansicht. Kein Text, der die Bedienung erklärt.
import { zeichen } from './bilder.js';
import { bildFeld, teller } from './fotos.js';
import { auswahl, dickerBalken } from './bauteile.js';
import { zeig } from './wachsen.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { oeffneGericht } from './gericht.js';
import { oeffneSchneller, oeffneWunsch } from './alltag.js';
import { oeffneScanner } from './lebensmittel.js';
import { oeffneFoto, oeffneTeller } from './teller.js';

const TITEL = 'Stattdessen';
const SYMBOL = 'teller';
/** So viele Vorschläge stehen gleich da, der Rest klappt auf */
const ZEIGE = 10;
const WOCHE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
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
  const tag = z.datum; // bleibt, auch wenn über Claude oder nach Mitternacht ein anderer Tag offen ist
  const trage = (was) => { z.ersetze(platzId, was, tag); zu(); };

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
    const suchen = kachel(zeichen('lupe'), 'Suchen', 'x-gross', () => oeffneWunsch(z, { datum: z.datum, platzId, name: 'Suchen', sofort: true, beiFertig: () => zu() }));
    const scannen = kachel(zeichen('scannen'), 'Scannen', 'x-gross', () => oeffneScanner(z, { beiWahl: (t) => zeigeMenge(gegenstandTreffer(z, t)) }));
    const eigenes = kachel(zeichen('pfanne'), 'Eigenes', 'x-gross', () => zeigeEigene());
    const auslassen = kachel(zeichen('auslassen'), 'Auslassen', 'x-gross', () => zeigeAuslassen());
    const bild = kachel(zeichen('foto'), 'Foto', 'x-gross', () => oeffneFoto(z, { beiFertig: trage }));
    const bauen = kachel(zeichen('teller'), 'Teller', 'x-gross', () => oeffneTeller(z, { name: true, beiFertig: trage }));
    const raster = el('div', 'x-raster');
    raster.append(suchen, scannen, bild, bauen, eigenes, auslassen);

    const teile = [raster];
    if (platz?.status === 'gewaehlt' && !platz.topf && !z.rezept(platzId).fremd) teile.unshift(knopf('Schneller', 'zweit', () => oeffneSchneller(z, platzId, () => zu())));
    if (platz?.status === 'gewaehlt') {
      const fehler = neueFehlerZeile();
      teile.push(knopf('Auf morgen', 'zweit', () => { if (z.verschiebe(platzId)) zu(); else meldeFehler(FEHLER_PLATZ); }), fehler);
    }

    const chip = (name, aktion) => { const b = el('button', 'a-chip', name); b.type = 'button'; b.addEventListener('click', aktion); return b; };
    const abschnitt = (name, chips) => {
      const reihe = el('div', 'a-chips'), rest = chips.slice(ZEIGE + 2).length ? chips.slice(ZEIGE) : []; reihe.append(...chips.slice(0, chips.length - rest.length));
      if (!rest.length) return [el('h3', 'x-abschnitt', name), reihe];
      const mehr = el('div', 'a-chips x-mehr'); mehr.hidden = true; mehr.append(...rest);
      const auf = chip('Mehr', () => { zeig(mehr, true); auf.remove(); }); reihe.append(auf); return [el('h3', 'x-abschnitt', name), reihe, mehr];
    };
    const eigene = z.teller, namen = new Set(eigene.map((t) => t.name));
    const auswaerts = abschnitt('Auswärts', [...eigene.map((t) => chip(t.name, () => oeffneTeller(z, { titel: t.name, symbol: t.symbol, teile: t.teile, beiFertig: trage }))), ...z.auswaerts.filter((a) => !namen.has(a.name)).map((a) => chip(a.name, () => zeigeMenge(gegenstandAuswaerts(a))))]);
    const kleines = abschnitt('Kleinigkeit', z.kleines.map((a) => chip(a.name, () => zeigeMenge(gegenstandAuswaerts(a)))));
    teile.push(...(platzId.startsWith('abend') ? [...auswaerts, ...kleines] : [...kleines, ...auswaerts]));

    schritt(inhalt, teile, true);
    nachOben(suchen);
    return suchen;
  }

  /** Auslassen: nur heute oder an festen Wochentagen */
  function zeigeAuslassen() {
    const name = z.plaetze().find((p) => p.id === platzId)?.name ?? '', tage = new Set(z.ausTage(platzId)), reihe = el('div', 'a-chips x-wochentage');
    blatt?.setzeTitel(`Kein ${name.replace(/^(Mittag|Abend)$/, '$1essen')}`);
    for (const [n, kurz] of WOCHE) { const b = el('button', 'a-chip', kurz); b.type = 'button'; b.setAttribute('aria-pressed', String(tage.has(n))); b.addEventListener('click', () => { const an = !tage.has(n); if (an) tage.add(n); else tage.delete(n); b.setAttribute('aria-pressed', String(an)); }); reihe.append(b); }
    const ja = knopf('Auslassen', null, () => { z.lassAus(platzId, tag); z.setzeAusTage(platzId, [...tage]); zu(); });
    schritt(inhalt, [el('h3', 'x-abschnitt', 'Jede Woche'), reihe, ja, knopf('Zurück', 'zweit', () => zeigeStart())]);
    nachOben(ja);
  }

  /** Mengenansicht im selben Blatt: Größe (nur Auswärts), Balken, Werte, Eintragen, Zurück. */
  function zeigeMenge(g) {
    blatt?.setzeTitel(g.titel);
    let wert = g.start;

    const bild = bildFeld({ titel: g.titel, hauptzutaten: [g.symbol], fremd: true }, 'x-bild');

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

    const teile = bild.childElementCount ? [bild] : [];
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
      trage({ titel: g.titel, symbol: g.symbol, gramm: wert, ...g.ort });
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
      b.append(teller({ id: g.id, titel: g.name, hauptzutaten: g.haupt }), el('span', 'x-zeile-name', g.name), el('span', 'x-zahl', `${zahl(g.kcal)} kcal`));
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
