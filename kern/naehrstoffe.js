// Vitamine, Mineralstoffe, Eiweißqualität und Kombinationen (SPEC-6). Reines JS ohne DOM, Daten kommen von außen.
import { ausschluesse } from './gerichte.js';
import { AS_MUSTER, GRUPPEN, komponente } from './naehrwerte.js';

/** Anzeige: id wie in lebensmittel.json, einheit zum Anzeigen, teiler von der Datenbankeinheit dorthin. */
export const MIKROS = [
  { id: 'vit_a_rae', name: 'Vitamin A', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_b1', name: 'Vitamin B1', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_b2', name: 'Vitamin B2', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'niacin_aeq', name: 'Niacin', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'pantothen', name: 'Pantothensäure', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_b6', name: 'Vitamin B6', einheit: 'mg', teiler: 1000, gruppe: 'vitamine' },
  { id: 'biotin', name: 'Biotin', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'folat_aeq', name: 'Folat', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_b12', name: 'Vitamin B12', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_c', name: 'Vitamin C', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_d', name: 'Vitamin D', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_e', name: 'Vitamin E', einheit: 'mg', teiler: 1, gruppe: 'vitamine' },
  { id: 'vit_k', name: 'Vitamin K', einheit: 'µg', teiler: 1, gruppe: 'vitamine' },
  { id: 'calcium', name: 'Calcium', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'eisen', name: 'Eisen', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'magnesium', name: 'Magnesium', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'kalium', name: 'Kalium', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'zink', name: 'Zink', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'jod', name: 'Jod', einheit: 'µg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'phosphor', name: 'Phosphor', einheit: 'mg', teiler: 1, gruppe: 'mineralstoffe' },
  { id: 'kupfer', name: 'Kupfer', einheit: 'mg', teiler: 1000, gruppe: 'mineralstoffe' },
  { id: 'mangan', name: 'Mangan', einheit: 'mg', teiler: 1000, gruppe: 'mineralstoffe' },
  // Natrium wird als Salz gezeigt: 1 g Natrium steckt in 2,54 g Salz
  { id: 'natrium', name: 'Salz', einheit: 'g', teiler: 1000 / 2.54, gruppe: 'mineralstoffe' },
];
/** Anzeigename je Aminosäure des Referenzmusters. */
export const AMINO = { his: 'Histidin', ile: 'Isoleucin', leu: 'Leucin', lys: 'Lysin', metcys: 'Methionin', phetyr: 'Phenylalanin', thr: 'Threonin', trp: 'Tryptophan', val: 'Valin' };
const AS = Object.keys(AS_MUSTER);
const AS_TEILE = { metcys: ['met', 'cys'], phetyr: ['phe', 'tyr'] };
/** Vektor: erst die Nährstoffe der Bilanz, dann was die Regeln brauchen. */
const IDS = MIKROS.map((m) => m.id), EXTRA = ['kcal', 'eiweiss', 'fett', 'betacarotin'], ALLE = [...IDS, ...EXTRA], POS = Object.fromEntries(ALLE.map((n, i) => [n, i]));
/** Beim Garen empfindlich; nur hier greift der Erhalt aus den BLS-Paaren. */
const EMPFINDLICH = ['vit_a_rae', 'betacarotin', 'vit_b1', 'vit_b2', 'niacin_aeq', 'pantothen', 'vit_b6', 'biotin', 'folat_aeq', 'vit_b12', 'vit_c', 'vit_e', 'vit_k', 'kalium', 'magnesium', 'jod'];
const VERARBEITETE_TOMATE = new Set(['tomaten_dose', 'tomaten_passiert', 'tomatenmark']);
/** Ab so viel Eisen aus pflanzlichen Quellen lohnt ein Hinweis (mg je Mahlzeit, Festlegung von Claude). */
const EISEN_AB = 1;

/** Was die Makros im Einzelnen zeigen. */
const FEIN = ['kcal', 'eiweiss', 'fett', 'kh', 'ballaststoffe', 'alkohol', 'zucker', 'staerke', 'fs_ges', 'fs_einf', 'fs_mehrf', 'omega3', 'omega6', 'cholesterin'];
/** BLS-Gruppen, deren Zucker als zugesetzt zählt: Süßwaren, Honig, Sirup (S) und süße Getränke (N). Obst, Gemüse, Milch nicht. */
const ZUGESETZT = /^[SN]/;

const median = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/**
 * Anteil, der beim Garen übrig bleibt: Median der BLS-Paare roh/gegart je Garart, höchstens 1.
 * Wird nur für Zutaten ohne eigene gegarte BLS-Variante gebraucht.
 * @returns {Object<string, Object<string, number>>} garart -> Nährstoff -> Anteil
 */
export function erhalt(db) {
  const werte = {}, i = Object.fromEntries(EMPFINDLICH.map((n) => [n, db.namen.indexOf(n)]));
  for (const [schluessel, p] of db.paare) {
    const [code, art] = schluessel.split('|'), roh = db.index.get(code)?.werte, gar = db.index.get(p.gegart)?.werte;
    if (!roh || !gar || p.unsicher || !GRUPPEN[code[0]]) continue;
    for (const n of EMPFINDLICH) if (roh[i[n]] > 0 && gar[i[n]] >= 0) ((werte[art] ??= {})[n] ??= []).push((gar[i[n]] * p.faktor) / roh[i[n]]);
  }
  return Object.fromEntries(Object.entries(werte).map(([art, w]) => [art, Object.fromEntries(Object.entries(w).filter(([, l]) => l.length >= 5).map(([n, l]) => [n, Math.min(1, median(l))]))]));
}

/**
 * Rechnet mit „Teilen“: {zutat, name, gramm: g roh, garart, rolle} oder Auswärtiges {name, werte, ohne: boolean (keine Angaben zu Mikronährstoffen)}.
 * @param {{db: object, vorrat: object, referenz: object, synergien: object}} p
 */
export function baueNaehrstoffe({ db, vorrat, referenz, synergien }) {
  const bleibt = erhalt(db), regel = Object.fromEntries(synergien.regeln.map((r) => [r.id, r])), vektoren = new Map(), profile = new Map();
  const tags = (id) => vorrat.zutaten[id]?.tags || [];
  const oxalat = regel.oxalat_calcium.rechnen.calcium_anrechnung;

  /** Je g Rohgewicht: {v: Werte, fehlt: Set der Nährstoffe ohne Angabe} */
  const vektor = (zutat, garart = 'roh') => {
    const s = `${zutat}|${garart}`;
    if (!vektoren.has(s)) {
      const r = komponente(db, { code: vorrat.zutaten[zutat].code, gramm: 1, garart }), v = Float64Array.from(ALLE, (n) => r.werte[n] || 0);
      if (garart !== 'roh' && r.quelle !== 'bls') for (const [n, f] of Object.entries(bleibt[garart] || {})) v[POS[n]] *= f;
      if (tags(zutat).includes('oxalatreich')) v[POS.calcium] *= oxalat;
      vektoren.set(s, { v, fehlt: new Set(r.fehlend.filter((n) => n in POS)) });
    }
    return vektoren.get(s);
  };
  /** Werte eines Teils als Vektor */
  const werteTeil = (t) => {
    if (t.werte) return Float64Array.from(ALLE, (n) => t.werte[n] || 0);
    const { v } = vektor(t.zutat, t.garart);
    return v.map((x) => x * t.gramm);
  };
  const leer = () => new Float64Array(ALLE.length);
  const plus = (a, b) => { for (let i = 0; i < a.length; i++) a[i] += b[i]; return a; };
  const summe = (teile) => {
    const s = leer();
    for (const t of teile) {
      if (t.werte) { plus(s, werteTeil(t)); continue; }
      const { v } = vektor(t.zutat, t.garart), g = t.gramm;
      for (let i = 0; i < s.length; i++) s[i] += v[i] * g;
    }
    return s;
  };

  const feinVon = new Map();
  /**
   * Fette, Zucker und Stärke im Einzelnen. zugesetzt zählt nur, was sicher zugesetzt ist; bei Auswärtigem und Produkten ist die Herkunft unbekannt.
   * @returns {{werte: Object<string, number>, mindestens: Object<string, boolean>}} g (Cholesterin mg); mindestens: Angaben fehlen für über 15 % der Kalorien
   */
  const fein = (teile) => {
    const namen = [...FEIN, 'zugesetzt'], werte = Object.fromEntries(namen.map((n) => [n, 0])), luecke = { ...werte };
    for (const t of teile) {
      let je, g = 1;
      if (t.werte) je = { ...Object.fromEntries(FEIN.map((n) => [n, t.werte[n]])), zugesetzt: t.werte.zucker > 0 || t.werte.zucker === undefined ? NaN : 0 };
      else {
        const s = `${t.zutat}|${t.garart || 'roh'}`; g = t.gramm;
        if (!feinVon.has(s)) {
          const code = vorrat.zutaten[t.zutat].code, r = komponente(db, { code, gramm: 1, garart: t.garart || 'roh' }), w = Object.fromEntries(FEIN.map((n) => [n, r.fehlend.includes(n) ? NaN : r.werte[n]]));
          feinVon.set(s, { ...w, zugesetzt: code.startsWith('ean:') ? (w.zucker === 0 ? 0 : NaN) : ZUGESETZT.test(code) ? w.zucker : 0 });
        }
        je = feinVon.get(s);
      }
      for (const n of namen) if (Number.isFinite(je[n])) werte[n] += je[n] * g; else luecke[n] += (je.kcal || 0) * g;
    }
    return { werte, mindestens: Object.fromEntries(namen.map((n) => [n, werte.kcal > 0 && luecke[n] / werte.kcal > 0.15])) };
  };
  /** Woher Kalorien oder ein Makro kommen, wie quellen() */
  const makroQuellen = (teile, id) => {
    const je = new Map();
    for (const t of teile) { const w = fein([t]).werte[id]; if (w > 0) je.set(t.name, (je.get(t.name) || 0) + w); }
    const g = [...je.values()].reduce((a, b) => a + b, 0);
    return [...je].map(([name, wert]) => ({ name, wert, anteil: wert / g })).sort((a, b) => b.wert - a.wert);
  };

  /** Tagesziele für ein Profil: {id: {ziel, art: 'empfehlung'|'obergrenze'|'hinweis'}} in Datenbankeinheiten */
  const ziele = (profil) => {
    const alter = Math.max(19, profil.alter || 30), g = Math.max(0, referenz.meta.altersgruppen.findIndex(([a, b]) => alter >= a && alter <= b));
    return Object.fromEntries(IDS.map((n) => [n, { ziel: referenz.werte[n][profil.geschlecht === 'w' ? 'w' : 'm'][g], art: referenz.werte[n].art }]));
  };

  // ---------- Eiweißqualität ----------
  /** Aminosäuren je g Rohgewicht nach Muster, null ohne vollständige Angaben. Immer aus dem Rohprofil. */
  const amino = (zutat) => {
    if (!profile.has(zutat)) {
      const r = komponente(db, { code: vorrat.zutaten[zutat].code, gramm: 1 }), namen = AS.flatMap((a) => AS_TEILE[a] || [a]);
      profile.set(zutat, { eiweiss: r.werte.eiweiss, as: namen.some((n) => r.fehlend.includes(n)) ? null : AS.map((a) => (AS_TEILE[a] || [a]).reduce((s, n) => s + r.werte[n], 0)) });
    }
    return profile.get(zutat);
  };
  /**
   * Eiweißqualität einer Mahlzeit oder eines Tages.
   * @returns {{score: number|null, limitierend: string|null, quoten: Object<string, number>, gezaehlt: number, gesamt: number}} quoten 1 = Muster erfüllt; gezaehlt und gesamt in g Eiweiß
   */
  const eiweiss = (teile) => {
    const s = new Float64Array(AS.length); let gezaehlt = 0, gesamt = 0;
    for (const t of teile) {
      if (t.werte) { gesamt += t.werte.eiweiss || 0; continue; }
      const a = amino(t.zutat), e = a.eiweiss * t.gramm; gesamt += e;
      if (!a.as || !(e > 0)) continue;
      gezaehlt += e; a.as.forEach((x, i) => { s[i] += x * t.gramm; });
    }
    if (!(gezaehlt > 0)) return { score: null, limitierend: null, quoten: {}, gezaehlt: 0, gesamt };
    const q = AS.map((a, i) => (s[i] * 1000) / gezaehlt / AS_MUSTER[a]), score = Math.min(...q);
    return { score, limitierend: AS[q.indexOf(score)], quoten: Object.fromEntries(AS.map((a, i) => [a, q[i]])), gezaehlt, gesamt };
  };
  /** Zwei Eiweißquellen einer Mahlzeit, die sich am stärksten ergänzen, oder null. */
  const ergaenzung = (teile) => {
    const alle = teile.filter((t) => !t.werte && amino(t.zutat).as).map((t) => ({ t, g: amino(t.zutat).eiweiss * t.gramm, e: eiweiss([t]) })).filter((x) => x.g >= 2);
    let best = null;
    for (const a of alle) for (const b of alle) {
      if (a === b || a.e.score >= 0.95 || b.e.quoten[a.e.limitierend] <= 1) continue;
      const gewinn = eiweiss([a.t, b.t]).score - a.e.score;
      if (gewinn >= 0.1 && (!best || gewinn * a.g > best.wert)) best = { a: a.t, b: b.t, limitierend: a.e.limitierend, wert: gewinn * a.g, zeilen: [a, b] };
    }
    return best;
  };

  // ---------- Kombinationen ----------
  const groesste = (teile, n) => teile.map((t) => ({ t, w: werteTeil(t)[POS[n]] })).sort((a, b) => b.w - a.w)[0]?.t;
  /**
   * Was sich in einer Mahlzeit fördert oder hemmt.
   * @param {object[]} teile
   * @param {string[]} gewuerze Ids der Gewürze
   * @returns {{id, art: 'foerdert'|'hemmt'|'ergaenzt', ziel: string, a: string, b: string|null, gewicht: number}[]} a, b: Namen der Zutaten, ziel: Anzeigename
   */
  const kombinationen = (teile, gewuerze = []) => {
    const l = teile.filter((t) => !t.werte && t.gramm > 0), w = summe(l), aus = [];
    const mit = (...x) => l.filter((t) => tags(t.zutat).some((y) => x.includes(y)));
    const dazu = (id, ziel, a, b = null, faktor = 1) => aus.push({ id, art: regel[id].art, ziel, a: a.name ?? a, b: b?.name ?? b, gewicht: regel[id].gewicht * faktor });
    const eisen = mit('eisenquelle_pflanzlich'), ausEisen = eisen.reduce((s, t) => s + werteTeil(t)[POS.eisen], 0);
    if (ausEisen >= EISEN_AB) {
      const q = groesste(eisen, 'eisen'), c = w[POS.vit_c] >= regel.vitc_eisen.ausloeser.ab, fleisch = mit(...regel.fleisch_eisen.ausloeser.tags);
      if (c) dazu('vitc_eisen', 'Eisen', groesste(l.filter((t) => t !== q), 'vit_c') || q, q);
      else if (fleisch.length) dazu('fleisch_eisen', 'Eisen', groesste(fleisch, 'eisen'), q);
      // Phytat nur nennen, wenn nichts in der Mahlzeit dagegenhält
      const phytat = mit('phytatreich').filter((t) => !tags(t.zutat).includes('sauerteig'));
      if (phytat.length && !c && !fleisch.length) dazu('phytat_eisen_zink', 'Eisen', groesste(phytat, 'eisen'));
    }
    if (w[POS.eisen] >= regel.calcium_eisen.betrifft.ab && w[POS.calcium] >= regel.calcium_eisen.ausloeser.ab) dazu('calcium_eisen', 'Eisen', groesste(l, 'calcium'));
    const ox = mit('oxalatreich'); if (ox.some((t) => t.gramm >= 50)) dazu('oxalat_calcium', 'Calcium', ox[0]);
    if (w[POS.betacarotin] >= regel.fett_carotinoide.betrifft.ab) {
      const karotin = groesste(l, 'betacarotin'), fett = groesste(l.filter((t) => t !== karotin), 'fett');
      if (w[POS.fett] >= regel.fett_carotinoide.ausloeser.ab && fett) dazu('fett_carotinoide', 'Vitamin A', fett, karotin);
    }
    const tomate = mit('tomate').filter((t) => (t.garart && t.garart !== 'roh') || VERARBEITETE_TOMATE.has(t.zutat)), fett = groesste(l.filter((t) => !tomate.includes(t)), 'fett');
    if (tomate.length && fett && w[POS.fett] >= regel.tomate_gegart_oel.ausloeser.ab) dazu('tomate_gegart_oel', 'Lycopin', fett, groesste(tomate, 'betacarotin'));
    if (w[POS.vit_d] >= regel.fett_vitd.betrifft.ab && w[POS.fett] >= regel.fett_vitd.ausloeser.ab) {
      const d = groesste(l, 'vit_d'), f = groesste(l.filter((t) => t !== d), 'fett'); if (f) dazu('fett_vitd', 'Vitamin D', f, d);
    }
    const wuerze = gewuerze.flatMap((g) => vorrat.gewuerze[g] || []);
    if (wuerze.includes('kurkuma') && wuerze.includes('schwarzer_pfeffer')) dazu('kurkuma_pfeffer', 'Curcumin', 'Pfeffer', 'Kurkuma');
    const e = ergaenzung(l);
    if (e) { dazu('eiweiss_ergaenzung', 'Eiweiß', e.b, e.a); aus.at(-1).paar = e; }
    const rang = { foerdert: 0, ergaenzt: 0, hemmt: 1 };
    return aus.sort((a, b) => rang[a.art] - rang[b.art] || Math.abs(b.gewicht) - Math.abs(a.gewicht));
  };

  /**
   * Warum eine Kombination gut ist. Bei Eiweiß die knappe Aminosäure jedes Teils und beider zusammen, wert 1 = Bedarf gedeckt.
   * @param {object} x Eintrag aus kombinationen()
   * @returns {{text: string, amino: string|null, zeilen: {name: string, eiweiss: number, wert: number}[]}}
   */
  const erklaere = (x) => {
    const fuelle = (w) => regel[x.id].hinweis.replace(/\{(\w+)\}/g, (_, n) => w[n] ?? ''); if (!x.paar) return { text: fuelle({ ausloeser: x.a, betrifft: x.b }), amino: null, zeilen: [] };
    const { zeilen: [a, b], limitierend: n } = x.paar, beide = eiweiss([a.t, b.t]);
    return { text: fuelle({ a: a.t.name, b: b.t.name, limitierend: AMINO[n] }), amino: AMINO[n], zeilen: [...[a, b].map((y) => ({ name: y.t.name, eiweiss: y.g, wert: y.e.quoten[n] })), { name: 'Zusammen', eiweiss: a.g + b.g, wert: beide.quoten[n] }] };
  };

  // ---------- Bilanz ----------
  /**
   * @param {{teile: object[], zaehlt: boolean}[]} mahlzeiten zaehlt: schon gegessen
   * @param {object} ziel Ergebnis von ziele()
   * @returns {{id, name, einheit, gruppe, art, ziel, stand, plan, mindestens: boolean}[]} in Anzeigeeinheit; mindestens: Angaben fehlen für über 15 % der Kalorien
   */
  const bilanz = (mahlzeiten, ziel) => {
    const stand = leer(), plan = leer(), luecke = leer();
    for (const m of mahlzeiten) for (const t of m.teile) {
      const w = werteTeil(t), fehlt = t.werte ? null : vektor(t.zutat, t.garart).fehlt; plus(plan, w); if (m.zaehlt) plus(stand, w);
      IDS.forEach((n, i) => { if (t.ohne ? !(w[i] > 0) : fehlt?.has(n)) luecke[i] += w[POS.kcal]; });
    }
    return MIKROS.map((m, i) => ({ id: m.id, name: m.name, einheit: m.einheit, gruppe: m.gruppe, art: ziel[m.id].art, ziel: ziel[m.id].ziel / m.teiler, stand: stand[i] / m.teiler, plan: plan[i] / m.teiler, mindestens: plan[POS.kcal] > 0 && luecke[i] / plan[POS.kcal] > 0.15 }));
  };
  /** Woher ein Nährstoff kommt: [{name, wert, anteil}], größte zuerst, gleiche Zutaten zusammen. wert in Anzeigeeinheit */
  const quellen = (teile, id) => {
    const m = MIKROS.find((x) => x.id === id), je = new Map();
    for (const t of teile) { const w = werteTeil(t)[POS[id]]; if (w > 0) je.set(t.name, (je.get(t.name) || 0) + w); }
    const g = [...je.values()].reduce((a, b) => a + b, 0);
    return [...je].map(([name, w]) => ({ name, wert: w / m.teiler, anteil: w / g })).sort((a, b) => b.wert - a.wert);
  };
  /** Zutaten, die in üblicher Portion viel davon liefern und zum Profil passen: [{zutat, name, gramm, wert}] */
  const reich = (id, profil, gerichte, n = 5) => {
    const m = MIKROS.find((x) => x.id === id), aus = ausschluesse(profil), portionen = new Map();
    for (const g of gerichte) if (!g.weg) for (const x of [...g.komponenten, ...(g.varianten || []).flatMap((v) => v.komponenten)]) if (x.standard > 0) { const l = portionen.get(x.zutat) || []; l.push(x); portionen.set(x.zutat, l); }
    return [...portionen].filter(([z]) => vorrat.zutaten[z] && !tags(z).some((t) => aus.has(t) && !(t === 'laktose' && vorrat.zutaten[z].laktosefrei))).map(([z, l]) => {
      const gramm = median(l.map((x) => x.standard)), wert = median(l.map((x) => vektor(z, x.garart).v[POS[id]])) * gramm;
      return { zutat: z, name: vorrat.zutaten[z].name, gramm, wert: wert / m.teiler };
    }).filter((x) => x.wert > 0).sort((a, b) => b.wert - a.wert).slice(0, n);
  };

  /**
   * Strafe für Lücken eines Tages, 0 = alles gedeckt. vorher: mittlere Deckung der letzten Tage je Nährstoff (0 bis 1);
   * was zuletzt fehlte, zählt bis zu dreifach. Vitamin D bleibt außen vor, es ist über Essen kaum zu decken.
   * @param {Float64Array} tag Summe des Tages
   */
  const luecken = (tag, ziel, vorher = null) => {
    let s = 0, g = 0;
    IDS.forEach((n, i) => {
      if (ziel[n].art === 'hinweis') return;
      const d = tag[i] / ziel[n].ziel, f = ziel[n].art === 'obergrenze' ? 1 : 1 + 2 * (1 - Math.min(1, vorher ? vorher[i] : 1)), x = ziel[n].art === 'obergrenze' ? Math.min(1, Math.max(0, d - 1)) : Math.max(0, 1 - d);
      s += f * x * x; g += f;
    });
    return s / g;
  };
  /** Deckung je Nährstoff, 0 bis 1 */
  const deckung = (tag, ziel) => Float64Array.from(ALLE, (n, i) => (ziel[n] ? Math.min(1, tag[i] / ziel[n].ziel) : 1));

  return { fein, makroQuellen, ziele, summe, eiweiss, kombinationen, erklaere, bilanz, quellen, reich, luecken, deckung, vektor };
}
