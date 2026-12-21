// Einkauf: was der Plan braucht, was zu Hause ist, was fehlt. Reines JS ohne DOM.
import { gewuerzName, zutatName } from './gerichte.js';
import { plusTage, tageZwischen } from './plan.js';

/** Marktbereiche in der Reihenfolge eines üblichen Rundgangs. */
export const MAERKTE = [['obst', 'Obst'], ['gemuese', 'Gemüse'], ['brot', 'Brot'], ['fleisch', 'Fleisch'], ['fisch', 'Fisch'], ['kuehl', 'Kühlregal'], ['trocken', 'Vorrat'], ['konserve', 'Konserven'], ['gewuerz', 'Gewürze und Öl'], ['tiefkuehl', 'Tiefkühl'], ['sonstiges', 'Sonstiges']];

// Haltbarkeit zu Hause in Tagen, vorsichtig geschätzt (Claude). Ohne Eintrag: haltbar.
const HALTBAR_MARKT = { fisch: 1, fleisch: 2, obst: 5, gemuese: 5, brot: 4, kuehl: 7 };
const HALTBAR = {
  hack_rind: 1, hack_gemischt: 1, spinat: 2, feldsalat: 2, rucola: 2, champignons: 3, basilikum: 3, petersilie: 4, schnittlauch: 4, romana: 4, fruehlingszwiebel: 5, brokkoli: 4, erdbeeren: 2, heidelbeeren: 4,
  kartoffel: 21, suesskartoffel: 14, zwiebel: 30, knoblauch: 30, karotte: 14, kuerbis: 30, weisskohl: 14, rote_bete: 14, knollensellerie: 14, ingwer: 14, apfel: 21, orange: 10, zitronensaft: 60, limettensaft: 60,
  ei: 21, parmesan: 30, bergkaese: 21, gouda: 14, butter: 30, feta: 14, tofu: 14, raeucherlachs: 10, gnocchi: 21, knaeckebrot: 90, tortilla: 30,
};
/** Tage, die eine Zutat nach dem Kauf hält. Infinity = spielt keine Rolle. */
export const haltbar = (id, z) => HALTBAR[id] ?? HALTBAR_MARKT[z.markt] ?? Infinity;

const STUECK = new Set(['paprika', 'zucchini', 'aubergine', 'gurke', 'avocado', 'banane', 'orange', 'birne', 'kiwi', 'brokkoli', 'blumenkohl', 'broetchen', 'lauch', 'romana', 'kuerbis', 'weisskohl', 'knollensellerie']);
const BUND = new Set(['petersilie', 'schnittlauch', 'basilikum', 'fruehlingszwiebel']);
const FLUESSIG = new Set(['milch', 'haferdrink', 'sojadrink', 'rapsoel', 'olivenoel', 'leinoel', 'sesamoel', 'sojasauce', 'weinessig', 'balsamico', 'sahne', 'kokosmilch', 'zitronensaft', 'limettensaft']);

const de = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const menge = (g, id) => { const [k, gr] = FLUESSIG.has(id) ? ['ml', 'l'] : ['g', 'kg']; return g >= 1000 ? `${de(g / 1000)} ${gr}` : `${de(Math.round(g))} ${k}`; };

/** Kaufmenge für einen Fehlbetrag: auf Packungen gerundet. @returns {{gramm: number, text: string}} */
export function packe(id, z, fehlt) {
  if (!z.packung && z.stueck) { const n = Math.max(1, Math.ceil(fehlt / z.stueck - 0.05)); return { gramm: n * z.stueck, text: `${n} Stück` }; }
  if (!z.packung) { const g = Math.ceil(fehlt / 10) * 10; return { gramm: g, text: menge(g, id) }; }
  // Ein paar Gramm Überhang lohnen keine zweite Packung
  const n = Math.max(1, Math.ceil(fehlt / z.packung - 0.05)), gramm = n * z.packung;
  if (id === 'ei') return { gramm, text: `${n * 10} Stück` };
  if (STUECK.has(id) || (z.stueck && z.packung === z.stueck)) return { gramm, text: `${n} Stück` };
  if (BUND.has(id)) return { gramm, text: `${n} Bund` };
  return { gramm, text: n > 1 ? `${n} × ${menge(z.packung, id)}` : menge(z.packung, id) };
}

/** Schlüssel für Liste und Vorrat: Zutat, laktosefreie Ausführung getrennt, Gewürze mit 'g:'. */
export const schluessel = (id, lf) => (lf ? `${id}|lf` : id);
export const zutatVon = (key) => key.split('|')[0];
export function nameVon(vorrat, key) {
  return key.startsWith('g:') ? gewuerzName(key.slice(2)) : zutatName(vorrat, { zutat: zutatVon(key), laktosefrei: key.endsWith('|lf') });
}

/** Mengen eines Kochvorgangs: {schlüssel: g roh}. p ist ein Platz oder {topf, karte} für den ganzen Topf. */
export function mengenVon(planer, p, platzId, k) {
  const m = {};
  for (const x of planer.zutaten(p, platzId, k)) if (x.kochen > 0) { const s = schluessel(x.zutat, x.laktosefrei); m[s] = (m[s] || 0) + x.kochen; }
  return m;
}

/**
 * Was für die Tage von bis (n Tage) gekocht wird. Gegessenes, Auswärtiges und Boxen aus fertigen Töpfen brauchen nichts.
 * @returns {{mengen: object, gewuerze: Set<string>}}
 */
export function bedarf(planer, k, von, n) {
  const mengen = {}, gewuerze = new Set(), bis = plusTage(von, n - 1);
  const dazu = (m, gericht, gast) => { for (const [s, g] of Object.entries(m)) mengen[s] = (mengen[s] || 0) + g; for (const w of planer.gewuerze(gericht, gast)) gewuerze.add(`g:${w}`); };
  for (const t of Object.values(k.tage)) {
    if (t.datum < von || t.datum > bis) continue;
    for (const p of t.plaetze) if (p.status === 'gewaehlt' && p.karte && !p.karte.fremd && !p.topf) dazu(mengenVon(planer, p, p.id, k), p.karte.gericht, p.gast);
  }
  for (const t of k.toepfe) {
    if (t.gebucht || t.leer || t.gekocht < von || t.gekocht > bis) continue;
    dazu(mengenVon(planer, { topf: t.id, gast: t.gast, karte: { gericht: t.gericht, variante: t.variante, gegart: 0 } }, 'mittag', k), t.gericht, t.gast);
  }
  return { mengen, gewuerze };
}

/** Was fehlt. @returns {{key, name, markt, text, gramm: number|null}[]} */
export function fehlt({ mengen, gewuerze }, zuhause, vorrat) {
  const liste = [];
  for (const [key, braucht] of Object.entries(mengen)) {
    const id = zutatVon(key), z = vorrat.zutaten[id], offen = braucht - (zuhause[key]?.gramm || 0);
    if (offen <= Math.max(2, braucht * 0.03)) continue;
    liste.push({ key, name: nameVon(vorrat, key), markt: z.markt, ...packe(id, z, offen) });
  }
  for (const key of gewuerze) if (!zuhause[key]) liste.push({ key, name: nameVon(vorrat, key), markt: 'gewuerz', text: '', gramm: null });
  return liste;
}

/** Ändert den Vorrat um delta g. @returns {number} was sich wirklich geändert hat (weniger als null gibt es nicht) */
export function buche(zuhause, key, delta, datum) {
  if (delta === null) { zuhause[key] = { gramm: null, seit: datum }; return 0; }
  const alt = zuhause[key]?.gramm || 0, neu = Math.max(0, alt + delta);
  if (neu < 1) delete zuhause[key];
  else zuhause[key] = { gramm: neu, seit: delta > 0 && alt < neu * 0.5 ? datum : zuhause[key]?.seit || datum };
  return neu - alt;
}

/** Letzter guter Tag eines Vorrats oder null. */
export function ablauf(vorrat, key, eintrag) {
  if (key.startsWith('g:')) return null;
  const id = zutatVon(key), h = haltbar(id, vorrat.zutaten[id]);
  return h === Infinity ? null : plusTage(eintrag.seit, h);
}

/** Verderbliche Reste, die bald wegmüssen. Gerichte damit rücken im Stapel nach vorn. */
export function reste(zuhause, vorrat, heute) {
  return new Set(Object.entries(zuhause).filter(([key, e]) => {
    if (key.startsWith('g:') || !vorrat.zutaten[zutatVon(key)] || e.gramm < 30) return false;
    const bis = ablauf(vorrat, key, e);
    return bis !== null && Math.abs(tageZwischen(heute, bis)) <= 7;
  }).map(([key]) => zutatVon(key)));
}
