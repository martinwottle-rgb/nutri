// Lernen aus dem Protokoll: Welche Zutaten, Arten und Küchen werden genommen, welche weggewischt? Reines JS ohne DOM.
// Alles hier ändert nur die Reihenfolge der Karten, nie, was erlaubt ist.

/** Halbwertszeit in Tagen: Älteres zählt weniger. */
const HALB = 60;
/** So viele neutrale Stimmen hat jedes Merkmal von Anfang an; dämpft Zufall. */
const RUHE = 10;
/** Stärkste Wirkung auf die Reihenfolge; die Vorliebe je Gericht wirkt bis 0,15. Mehr als 0,05 kostete in werkzeuge/lernsimulation.mjs Tage im Rahmen und sparte kaum Wischer. */
export const STARK = { gelernt: 0.05, regel: 0.1, regelnMax: 0.2 };
const STIMME = { genommen: 1, nein: -1, spaeter: -0.3 };
/** Ereignisse, die „Rückgängig“ zurücknehmen kann */
const UMKEHRBAR = new Set(['genommen', 'nein', 'spaeter', 'ersetzt', 'ausgelassen', 'verschoben']);
const ROLLEN = new Set(['eiweiss', 'beilage', 'gemuese', 'obst']);
const TAGS = { fleisch: 'Fleisch', gefluegel: 'Geflügel', fisch: 'Fisch', huelsenfrucht: 'Hülsenfrüchte', soja: 'Soja', ei: 'Eier' };
const KUECHE = { deutsch: 'Deutsch', italienisch: 'Italienisch', asiatisch: 'Asiatisch', griechisch: 'Griechisch', mediterran: 'Mediterran', amerikanisch: 'Amerikanisch', orientalisch: 'Orientalisch', mexikanisch: 'Mexikanisch', indisch: 'Indisch' };
const PLATZ = { fruehstueck: 'morgens', mittag: 'mittags', abend: 'abends', snack: 'als Snack' };

const artVon = (platz) => String(platz || '').replace(/\d$/, '');
const tagVon = (datum) => Math.floor(Date.parse(`${datum.slice(0, 10)}T00:00:00Z`) / 864e5);
export const istWochenende = (datum) => [0, 6].includes(new Date(`${datum.slice(0, 10)}T00:00:00Z`).getUTCDay());

/** Merkmale eines Gerichts: 'zutat:lachs', 'art:fisch', 'kueche:asiatisch'. variante fehlt = die erste. */
export function merkmale(gericht, vorrat, variante = null) {
  const v = (gericht.varianten || []).find((x) => x.id === variante) || gericht.varianten?.[0], aus = new Set((gericht.kueche || []).map((x) => `kueche:${x}`));
  for (const x of [...gericht.komponenten, ...(v?.komponenten || [])]) {
    if (x.optional || !(x.standard > 0) || !ROLLEN.has(x.rolle)) continue;
    aus.add(`zutat:${x.zutat}`);
    for (const t of vorrat.zutaten[x.zutat]?.tags || []) if (TAGS[t]) aus.add(`art:${t}`);
  }
  return [...aus];
}

/** Anzeigename eines Merkmals */
export function nameVonMerkmal(m, vorrat) {
  const i = m.indexOf(':'), art = m.slice(0, i), id = m.slice(i + 1);
  return art === 'zutat' ? vorrat.zutaten[id]?.name ?? null : art === 'art' ? TAGS[id] ?? null : art === 'kueche' ? KUECHE[id] ?? null : null;
}

/** Stimmen aus dem Protokoll, Zurückgenommenes fällt weg. @returns {{gericht, variante, platz, datum, zeit, wert}[]} */
export function stimmen(protokoll, seit = null) {
  const liste = [];
  for (const e of protokoll) {
    if (e.art === 'rueckgaengig') { const i = liste.findLastIndex((x) => UMKEHRBAR.has(x.art)); if (i >= 0) liste.splice(i, 1); } else liste.push(e);
  }
  return liste.filter((e) => e.art in STIMME && e.gericht && !e.topf && e.datum && (!seit || e.zeit > seit)).map((e) => ({ gericht: e.gericht, variante: e.variante || null, platz: artVon(e.platz), datum: e.datum, zeit: e.zeit, wert: STIMME[e.art] }));
}

/**
 * @param {{protokoll: object[], gerichte: object[], vorrat: object, heute: string, seit?: string|null, aus?: string[], regeln?: object[]}} p
 *   seit: Älteres ist vergessen; aus: vom Nutzer gelöschte Schlüssel; regeln: aus der Anpassungsdatei
 * @returns {{vorliebe: (gericht: object, platz: string, datum: string) => number, gelernt: () => {schluessel, name, wert}[], zahl: number}} vorliebe: Abzug für die Reihenfolge, positiv = beliebter
 */
export function baueLernen({ protokoll, gerichte, vorrat, heute, seit = null, aus = [], regeln = [] }) {
  const nachId = new Map(gerichte.map((g) => [g.id, g])), weg = new Set(aus), jetzt = tagVon(heute);
  const s = stimmen(protokoll, seit).filter((x) => nachId.has(x.gericht)).map((x) => ({ ...x, g: 0.5 ** (Math.max(0, jetzt - tagVon(x.zeit || x.datum)) / HALB) }));
  // Gemessen am eigenen Schnitt: Wer fast alles nimmt, mag nicht alles besonders
  const menge = s.reduce((a, x) => a + x.g, 0), schnitt = menge ? s.reduce((a, x) => a + x.g * x.wert, 0) / menge : 0;
  const summe = new Map(), dazu = (key, g, v) => { const e = summe.get(key) || { g: 0, v: 0 }; e.g += g; e.v += g * v; summe.set(key, e); };
  for (const x of s) for (const m of merkmale(nachId.get(x.gericht), vorrat, x.variante)) {
    const v = x.wert - schnitt; dazu(m, x.g, v); dazu(`${m}@${x.platz}`, x.g, v); if (istWochenende(x.datum)) dazu(`${m}@we`, x.g, v);
  }
  const begrenzt = (x) => Math.max(-1, Math.min(1, x));
  const allgemein = (m) => { const e = summe.get(m); return e && !weg.has(m) ? begrenzt(e.v / (e.g + RUHE)) : 0; };
  /** Im Zusammenhang (Tageszeit, Wochenende), gestützt auf die allgemeine Vorliebe */
  const dort = (m, wo) => { if (weg.has(m)) return 0; const a = allgemein(m), e = summe.get(`${m}@${wo}`); return e && !weg.has(`${m}@${wo}`) ? begrenzt((e.v + RUHE * a) / (e.g + RUHE)) : a; };
  const wertVon = (m, platz, datum) => { const a = allgemein(m); return begrenzt(a + (dort(m, platz) - a) + (istWochenende(datum) ? dort(m, 'we') - a : 0)); };
  const merker = new Map();

  return {
    zahl: s.length,
    vorliebe(gericht, platz, datum) {
      const art = artVon(platz), key = `${gericht.id}|${art}|${datum}`;
      if (!merker.has(key)) {
        const ms = merkmale(gericht, vorrat), w = ms.map((m) => wertVon(m, art, datum)), tag = new Date(`${datum}T00:00:00Z`).getUTCDay();
        // Das Beste und das Schlechteste zählen, nicht die Zahl der Zutaten
        const gelernt = Math.max(0, ...w) + Math.min(0, ...w);
        const r = regeln.filter((x) => (x.merkmal === `gericht:${gericht.id}` || ms.includes(x.merkmal)) && (!x.platz || x.platz === art) && (!x.tage || x.tage.includes(tag))).reduce((a, x) => a + x.wert, 0);
        merker.set(key, STARK.gelernt * gelernt + Math.max(-STARK.regelnMax, Math.min(STARK.regelnMax, STARK.regel * r)));
      }
      return merker.get(key);
    },
    /** Deutliche Vorlieben zum Anzeigen, stärkste zuerst, höchstens zwölf */
    gelernt() {
      const l = [];
      for (const [key, e] of summe) {
        if (e.g < 8 || weg.has(key) || weg.has(key.split('@')[0])) continue;
        const [m, wo] = key.split('@'), a = allgemein(m), wert = wo ? dort(m, wo) : a, name = nameVonMerkmal(m, vorrat);
        if (name && Math.abs(wert) >= 0.3 && (!wo || Math.abs(wert - a) >= 0.15)) l.push({ schluessel: key, name: wo ? `${name} ${wo === 'we' ? 'am Wochenende' : PLATZ[wo] || ''}`.trim() : name, wert, m, wo });
      }
      l.sort((a, b) => Math.abs(b.wert) - Math.abs(a.wert));
      // Einzelne Zutat nicht nennen, wenn ihre Art schon mit gleicher Richtung dasteht
      const arten = l.filter((x) => x.m.startsWith('art:'));
      return l.filter((x) => !x.m.startsWith('zutat:') || !arten.some((y) => y.wo === x.wo && Math.sign(y.wert) === Math.sign(x.wert) && (vorrat.zutaten[x.m.slice(6)]?.tags || []).includes(y.m.slice(4)))).slice(0, 12).map(({ schluessel, name, wert }) => ({ schluessel, name, wert }));
    },
  };
}
