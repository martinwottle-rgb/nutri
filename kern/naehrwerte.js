// Modul B: Nährwerte je Komponente mit Gar-Faktoren, Summen und Aminosäure-Score.
// Reines JS, keine Daten werden hier geladen; die JSON-Objekte kommen von außen.

/** Erster Buchstabe des BLS-Codes -> Gruppe (wie werkzeuge/garfaktoren.py). */
export const GRUPPEN = {
  B: 'brot',
  C: 'getreide',
  E: 'teigwaren',
  F: 'obst',
  G: 'gemuese',
  H: 'huelsenfruechte_nuesse',
  K: 'kartoffeln_pilze',
  M: 'milch',
  T: 'fisch',
  U: 'fleisch',
  V: 'gefluegel_wild_innereien',
  W: 'wurst',
};

/** Zulässige Gararten; 'roh' ist die Vorgabe. */
export const GARARTEN = ['roh', 'kochen', 'schmoren', 'duensten', 'ofen', 'grillen', 'pfanne', 'frittieren'];

/** Referenzmuster FAO 2013 in mg je g Eiweiß. */
export const AS_MUSTER = { his: 16, ile: 30, leu: 61, lys: 48, metcys: 23, phetyr: 41, thr: 25, trp: 6.6, val: 40 };

const AS_NAMEN = ['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val'];

/**
 * Baut aus den geparsten JSON-Objekten eine Datenbank für die übrigen Funktionen.
 * Nährwerte je 100 g essbarer Anteil; Einheiten laut meta.naehrstoffe (kcal, g, mg, ...).
 * @param {object} lebensmittelJson geparster Inhalt von daten/lebensmittel.json
 * @param {object} garfaktorenJson geparster Inhalt von daten/garfaktoren.json
 * @returns {{namen: string[], index: Map<string, {code: string, name: string, werte: Float64Array, zusatz: object}>, paare: Map<string, {gegart: string, faktor: number, unsicher: boolean}>, standard: object}}
 *   namen: Kurznamen der Nährstoffe in Reihenfolge; index: Code -> Eintrag (null als NaN);
 *   paare: 'roh|garart' -> gegarter Code und Faktor (gegart je g roh); standard: 'gruppe|garart' -> {median, n, min, max}
 */
export function baueDb(lebensmittelJson, garfaktorenJson) {
  const namen = lebensmittelJson.meta.naehrstoffe.map((n) => n[0]);

  const index = new Map();
  for (const eintrag of lebensmittelJson.lebensmittel) {
    const [code, name, , werte, zusatz] = eintrag;
    index.set(code, {
      code,
      name,
      werte: Float64Array.from(werte, (v) => (v === null ? NaN : v)),
      zusatz: zusatz || {},
    });
  }

  // Bei mehreren Paaren je Schlüssel gewinnt das erste nicht unsichere.
  const paare = new Map();
  for (const p of garfaktorenJson.paare) {
    const schluessel = p.roh + '|' + p.methode;
    const alt = paare.get(schluessel);
    if (!alt || (alt.unsicher && p.unsicher !== true)) {
      paare.set(schluessel, { gegart: p.gegart, faktor: p.faktor, unsicher: p.unsicher === true });
    }
  }

  return { namen, index, paare, standard: garfaktorenJson.standard };
}

/**
 * Werte eines Eintrags mit Faktor multiplizieren; NaN wird als 0 gezählt und der Name gemerkt.
 * @param {{namen: string[]}} db
 * @param {Float64Array} quelle Werte je 100 g (NaN = fehlt)
 * @param {number} faktor Multiplikator, z. B. gramm/100 (Einheit wie in quelle)
 * @returns {{werte: object, fehlend: string[]}}
 */
function skaliere(db, quelle, faktor) {
  const werte = {};
  const fehlend = [];
  db.namen.forEach((n, i) => {
    const v = quelle[i];
    if (Number.isNaN(v)) {
      werte[n] = 0;
      fehlend.push(n);
    } else {
      werte[n] = v * faktor;
    }
  });
  return { werte, fehlend };
}

/**
 * Nährwerte einer Komponente aus Rohgewicht und Garart.
 * Reihenfolge: roh; BLS-Paar (gegarter Code, Faktor); Standardfaktor der Gruppe; sonst Faktor 1.
 * @param {object} db Ergebnis von baueDb
 * @param {{code: string, gramm: number, garart?: string}} komp gramm = Rohgewicht in g
 * @returns {{werte: object, grammGegart: number, quelle: string, fehlend: string[]}}
 *   werte: Kurzname -> Menge in Einheit laut meta.naehrstoffe (für gramm g roh bzw. gegart);
 *   grammGegart in g; quelle: 'roh' | 'bls' | 'standard' | 'ohne'
 */
export function komponente(db, { code, gramm, garart }) {
  const eintrag = db.index.get(code);
  if (!eintrag) throw new Error(`Unbekannter Code: ${code}`);
  const art = garart || 'roh';

  if (art === 'roh') {
    const r = skaliere(db, eintrag.werte, gramm / 100);
    return { werte: r.werte, grammGegart: gramm, quelle: 'roh', fehlend: r.fehlend };
  }

  const paar = db.paare.get(code + '|' + art);
  if (paar) {
    const gegart = db.index.get(paar.gegart);
    if (!gegart) throw new Error(`Gegarter Code fehlt in der BLS: ${paar.gegart}`);
    const r = skaliere(db, gegart.werte, (gramm * paar.faktor) / 100);
    return { werte: r.werte, grammGegart: gramm * paar.faktor, quelle: 'bls', fehlend: r.fehlend };
  }

  const gruppe = GRUPPEN[code[0]];
  const s = gruppe ? db.standard[gruppe + '|' + art] : undefined;
  const faktor = s ? s.median : 1;
  const r = skaliere(db, eintrag.werte, gramm / 100);
  return {
    werte: r.werte,
    grammGegart: gramm * faktor,
    quelle: s ? 'standard' : 'ohne',
    fehlend: r.fehlend,
  };
}

/**
 * Summiert Nährwert-Objekte je Kurzname.
 * @param {object[]} listeVonWerteObjekten Objekte Kurzname -> Menge (Einheiten wie in meta.naehrstoffe)
 * @returns {object} Kurzname -> Summe
 */
export function summe(listeVonWerteObjekten) {
  const s = {};
  for (const w of listeVonWerteObjekten) {
    for (const [k, v] of Object.entries(w)) s[k] = (s[k] || 0) + v;
  }
  return s;
}

/**
 * Nährwerte je Gramm Rohgewicht (Vektor für den Optimierer).
 * @param {object} db Ergebnis von baueDb
 * @param {{code: string, garart?: string}} komp
 * @returns {object} Kurzname -> Menge je g Rohgewicht (Einheiten wie in meta.naehrstoffe)
 */
export function proGramm(db, { code, garart }) {
  return komponente(db, { code, gramm: 1, garart }).werte;
}

/**
 * Aminosäure-Score (Quotient je Muster-Eintrag, kleinster gewinnt).
 * Nur Komponenten, bei denen Eiweiß und alle elf Aminosäuren vorhanden sind, zählen.
 * @param {object} db Ergebnis von baueDb
 * @param {{code: string, gramm: number, garart?: string}[]} komponentenListe gramm = Rohgewicht in g
 * @returns {{score: number|null, limitierend: string|null, eiweissGezaehlt: number, eiweissGesamt: number}}
 *   score: kleinster Quotient, 2 Stellen; eiweiss in g; AS-Summen in g; Muster in mg je g Eiweiß
 */
export function aminosaeureScore(db, komponentenListe) {
  const sumAS = {};
  for (const n of AS_NAMEN) sumAS[n] = 0;
  let eiweissGezaehlt = 0;
  let eiweissGesamt = 0;

  for (const k of komponentenListe) {
    // Aminosäuren aus dem Rohprofil: Garen erhält das Eiweiß, die gegarten BLS-Profile sind teils aus anderen Quellen und nicht vergleichbar (Claude, 14.12.)
    const r = komponente(db, { ...k, garart: 'roh' });
    eiweissGesamt += r.werte.eiweiss;
    const zaehlt = !r.fehlend.some((n) => n === 'eiweiss' || AS_NAMEN.includes(n));
    if (!zaehlt) continue;
    eiweissGezaehlt += r.werte.eiweiss;
    for (const n of AS_NAMEN) sumAS[n] += r.werte[n];
  }

  if (eiweissGezaehlt === 0) {
    return { score: null, limitierend: null, eiweissGezaehlt, eiweissGesamt };
  }

  const as = {
    his: sumAS.his,
    ile: sumAS.ile,
    leu: sumAS.leu,
    lys: sumAS.lys,
    metcys: sumAS.met + sumAS.cys,
    phetyr: sumAS.phe + sumAS.tyr,
    thr: sumAS.thr,
    trp: sumAS.trp,
    val: sumAS.val,
  };

  let kleinster = Infinity;
  let limitierend = null;
  for (const [n, muster] of Object.entries(AS_MUSTER)) {
    const q = ((as[n] * 1000) / eiweissGezaehlt) / muster;
    if (q < kleinster) {
      kleinster = q;
      limitierend = n;
    }
  }

  return {
    score: Math.round(kleinster * 100) / 100,
    limitierend,
    eiweissGezaehlt,
    eiweissGesamt,
  };
}
