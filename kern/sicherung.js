// Sicherung und Anpassungsdatei: bauen und streng prüfen. Reines JS ohne DOM.
import { istLink } from './eigenes.js';
import { varianten } from './gerichte.js';
import { teilOk } from './teller.js';

export const FORMAT = 'nutri-sicherung', ANPASSUNG = 'nutri-anpassung', VERSION = 1;
/** Alles, was gesichert wird, mit dem Leerwert. */
export const TEILE = { tage: {}, toepfe: [], mitesser: [], geschmack: {}, protokoll: [], zuhause: {}, einkauf: {}, eigene: { gerichte: [], zutaten: {}, produkte: {} }, lernen: {}, filter: {}, wuensche: [], gewicht: {}, gemerkt: [] };
const MAX_REGELN = 200;

const istObjekt = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const zahl = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
const datum = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x));
/** Großzügig: Ein langer Name darf nie die ganze Sicherung unbrauchbar machen. */
const text = (x, n = 5000) => typeof x === 'string' && x.length > 0 && x.length <= n;
const liste = (x, f) => Array.isArray(x) && x.every(f);
const werte = (o, f) => istObjekt(o) && Object.entries(o).every(([k, v]) => k !== '__proto__' && f(v, k));
/** Nährwert: endliche Zahl oder unbekannt. JSON macht aus 1e999 sonst Unendlich. */
const wertOk = (v) => v === null || Number.isFinite(v);
const mengen = (o) => werte(o, (v) => zahl(v, 0, 1e5));

/** @returns {object} Inhalt der Sicherungsdatei */
export const baueSicherung = (profil, daten, jetzt) => ({ art: FORMAT, version: VERSION, erstellt: jetzt, profil, daten: Object.fromEntries(Object.keys(TEILE).map((k) => [k, daten[k] ?? TEILE[k]])) });

const profilOk = (p) => istObjekt(p) && ['m', 'w'].includes(p.geschlecht) && zahl(p.alter, 10, 120) && zahl(p.groesse, 100, 250) && zahl(p.gewicht, 30, 400) && zahl(p.pal, 1, 3) && zahl(p.kcal, 800, 8000)
  && ['alles', 'flexi', 'pesce', 'vegetarisch', 'vegan'].includes(p.form) && zahl(p.mahlzeiten, 1, 6) && zahl(p.snacks, 0, 6) && istObjekt(p.ziele) && ['kcal', 'eiweiss', 'fett', 'kh', 'ballaststoffe'].every((n) => zahl(p.ziele[n], 0, 8000))
  && ['gern', 'nichtVertragen', 'nichtMag', 'nichtFrei'].every((n) => p[n] === undefined || liste(p[n], (x) => text(x))) && (p.budget === undefined || p.budget === null || zahl(p.budget, 1, 10000)) && (p.geraete === undefined || liste(p.geraete, (x) => text(x, 20))) && (p.puffer === undefined || (istObjekt(p.puffer) && zahl(p.puffer.kcal, 0, 3000) && liste(p.puffer.tage, (x) => zahl(x, 0, 6))));
const fremdOk = (f) => istObjekt(f) && text(f.titel) && istObjekt(f.werte) && Object.values(f.werte).every(wertOk) && (f.teile === undefined || f.teile === null || liste(f.teile, teilOk));
const karteOk = (c) => istObjekt(c) && (c.fremd ? fremdOk(c.fremd) : text(c.gericht) && (c.gramm === undefined || mengen(c.gramm)) && (c.gegart === undefined || c.gegart === null || zahl(c.gegart, 0, 1e5)) && (c.gramm !== undefined || zahl(c.gegart, 0, 1e5)));
/** Wünsche merken sich das Gericht, die Mengen rechnet erst der Tag. */
const wunschOk = (c) => istObjekt(c) && (c.fremd ? fremdOk(c.fremd) : text(c.gericht) && text(c.variante));
const platzId = (x) => typeof x === 'string' && /^(fruehstueck2?|mittag|abend2?|snack([2-9]|[1-9]\d{1,2})?)$/.test(x);
const platzOk = (p) => istObjekt(p) && platzId(p.id) && ['offen', 'gewaehlt', 'gegessen'].includes(p.status) && liste(p.weg, (x) => text(x)) && (p.karte === null || p.karte === undefined ? p.status === 'offen' : karteOk(p.karte)) && (!p.hand || mengen(p.hand)) && (!p.topf || text(p.topf)) && (!p.gast || text(p.gast));
const tagOk = (t, d) => istObjekt(t) && datum(d) && t.datum === d && liste(t.plaetze, platzOk) && (t.dazu === undefined || liste(t.dazu, platzId));
const topfOk = (t) => istObjekt(t) && text(t.id) && text(t.gericht) && datum(t.gekocht) && mengen(t.gramm) && zahl(t.portionen, 1, 50) && istObjekt(t.schaetz) && zahl(t.schaetz.ich, 0, 1e5) && zahl(t.schaetz.gast, 0, 1e5) && istObjekt(t.werte) && text(t.variante) && (t.gewogen === null || t.gewogen === undefined || zahl(t.gewogen, 1, 1e5));
const zutatOk = (z) => istObjekt(z) && text(z.name) && text(z.code, 60) && liste(z.tags, (x) => text(x));
const gerichtOk = (g) => istObjekt(g) && text(g.id) && text(g.name) && liste(g.mahlzeit, (x) => text(x)) && Array.isArray(g.kueche) && istObjekt(g.mealprep) && liste(g.komponenten, (x) => istObjekt(x) && text(x.zutat) && zahl(x.standard, 0, 1e5) && zahl(x.min, 0, 1e5) && zahl(x.max, 0, 1e5)) && (g.gewuerze === undefined || liste(g.gewuerze, (x) => text(x))) && (g.quelle === undefined || istLink(g.quelle));
const stufeOk = (x) => istObjekt(x) && datum(x.ab) && zahl(x.kcal, 800, 8000);
const planOk = (p) => istObjekt(p) && datum(p.seit) && ['halten', 'abnehmen', 'muskelaufbau', 'zunehmen', 'gesuender'].includes(p.ziel) && (p.zielgewicht === null || zahl(p.zielgewicht, 30, 400)) && (p.ende === null || datum(p.ende)) && zahl(p.versatz, -3000, 3000) && liste(p.stufen, stufeOk) && p.stufen.length > 0
  && istObjekt(p.profil) && ['m', 'w'].includes(p.profil.geschlecht) && zahl(p.profil.alter, 10, 120) && zahl(p.profil.groesse, 100, 250) && zahl(p.profil.gewicht, 30, 400) && zahl(p.profil.pal, 1, 3) && liste(p.profil.sport, (e) => istObjekt(e) && zahl(e.proWoche, 0, 50) && zahl(e.minuten, 0, 1440) && ['leicht', 'mittel', 'intensiv'].includes(e.intensitaet));
const PRUEFUNG = {
  gemerkt: (x) => liste(x, (y) => text(y)),
  gewicht: (x) => istObjekt(x) && (x.eintraege === undefined || werte(x.eintraege, (v, d) => datum(d) && zahl(v, 30, 400))) && (!x.plan || planOk(x.plan)) && (!x.spaeter || datum(x.spaeter)),
  tage: (x) => werte(x, tagOk), toepfe: (x) => liste(x, topfOk), mitesser: (x) => liste(x, (m) => istObjekt(m) && text(m.id) && text(m.name) && zahl(m.gewicht, 10, 400)), geschmack: (x) => werte(x, (v) => zahl(v, -5, 5)),
  protokoll: (x) => liste(x, (e) => istObjekt(e) && text(e.art, 40) && text(e.zeit, 40) && datum(e.datum)), zuhause: (x) => werte(x, (v) => istObjekt(v) && (v.gramm === null || zahl(v.gramm, 0, 1e6))),
  einkauf: (x) => istObjekt(x) && (x.tage === undefined || zahl(x.tage, 1, 31)) && (x.gekauft === undefined || werte(x.gekauft, istObjekt)) && (x.preise === undefined || werte(x.preise, (v) => zahl(v, 0, 1000))) && (x.eintraege === undefined || liste(x.eintraege, (e) => istObjekt(e) && text(e.text, 500))),
  eigene: (x) => istObjekt(x) && liste(x.gerichte ?? [], gerichtOk) && werte(x.zutaten ?? {}, zutatOk) && werte(x.produkte ?? {}, (p) => istObjekt(p) && text(p.ean, 20) && text(p.name) && werte(p.werte, wertOk) && [p.packung, p.stueck].every((v) => v === undefined || v === null || Number.isFinite(v))) && (x.teller === undefined || liste(x.teller, (t) => istObjekt(t) && text(t.id) && text(t.name) && liste(t.teile, teilOk) && t.teile.length > 0)),
  filter: (x) => werte(x, (f, d) => datum(d) && istObjekt(f) && (f.zeit === null || zahl(f.zeit, 1, 300))), wuensche: (x) => liste(x, (w) => istObjekt(w) && text(w.id) && platzId(w.platz) && Number.isInteger(w.wochentag) && zahl(w.wochentag, 0, 6) && datum(w.seit) && wunschOk(w.karte)),
  lernen: (x) => istObjekt(x) && (x.aus === undefined || liste(x.aus, (y) => text(y))) && (x.seit === undefined || x.seit === null || text(x.seit, 40)) && (!x.anpassung || regelnOk(x.anpassung.regeln)),
};

const regelOk = (r) => istObjekt(r) && text(r.merkmal, 100) && /^(zutat|art|kueche|gericht):./.test(r.merkmal) && zahl(r.wert, -1, 1) && text(r.text, 60) && (r.platz === undefined || ['fruehstueck', 'mittag', 'abend', 'snack'].includes(r.platz)) && (r.tage === undefined || liste(r.tage, (x) => Number.isInteger(x) && x >= 0 && x <= 6));
const regelnOk = (l) => liste(l, regelOk) && l.length <= MAX_REGELN;

/**
 * Prüft den Text einer Datei. Fehler: 'format' (keine Nutri-Datei), 'neuer' (aus neuerer App), 'kaputt'.
 * Unbekannte Gerichte in alten Tagen werden geleert statt die ganze Datei abzulehnen.
 * @param {string} inhalt
 * @param {{gerichte: object[], vorrat: object, hatCode: (code: string) => boolean}} p mitgelieferte Gerichte und Zutaten; hatCode: steht der Code in der BLS-Tabelle?
 * @returns {{fehler: string}|{art: 'sicherung', erstellt, tage: number, profil, daten}|{art: 'anpassung', erstellt, regeln}}
 */
export function pruefe(inhalt, { gerichte, vorrat, hatCode }) {
  let d; try { d = JSON.parse(inhalt); } catch { return { fehler: 'format' }; }
  if (!istObjekt(d) || ![FORMAT, ANPASSUNG].includes(d.art)) return { fehler: 'format' };
  if (!Number.isInteger(d.version) || d.version < 1 || Number.isNaN(Date.parse(d.erstellt))) return { fehler: 'kaputt' };
  if (d.version > VERSION) return { fehler: 'neuer' };
  if (d.art === ANPASSUNG) {
    if (!regelnOk(d.regeln) || !d.regeln.length) return { fehler: 'kaputt' };
    const regeln = d.regeln.map(({ merkmal, wert, text: t, platz, tage }) => ({ merkmal, wert, text: t, ...(platz ? { platz } : {}), ...(tage ? { tage } : {}) }));
    return { art: 'anpassung', erstellt: d.erstellt, regeln };
  }
  if (!profilOk(d.profil) || !istObjekt(d.daten)) return { fehler: 'kaputt' };
  const daten = Object.fromEntries(Object.entries(TEILE).map(([k, leer]) => [k, d.daten[k] ?? structuredClone(leer)]));
  for (const k of Object.keys(TEILE)) if (!PRUEFUNG[k](daten[k])) return { fehler: 'kaputt' };
  // Verweise: Zutaten und Gerichte müssen bekannt sein
  const zutaten = new Set([...Object.keys(vorrat.zutaten), ...Object.keys(daten.eigene.zutaten || {})]), alle = new Map([...gerichte, ...(daten.eigene.gerichte || [])].map((g) => [g.id, g]));
  if ((daten.eigene.gerichte || []).some((g) => g.komponenten.some((x) => !zutaten.has(x.zutat)) || (g.gewuerze || []).some((x) => !Object.hasOwn(vorrat.gewuerze || {}, x)))) return { fehler: 'kaputt' };
  if (Object.values(daten.eigene.zutaten || {}).some((z) => !(z.code.startsWith('ean:') ? daten.eigene.produkte?.[z.code.slice(4)] : hatCode(z.code)))) return { fehler: 'kaputt' };
  // Teller: Codes müssen in der Tabelle stehen, Zutaten bekannt sein
  const teileOk = (l) => (l || []).every((t) => (!t.code || hatCode(t.code)) && (!t.zutat || zutaten.has(t.zutat)));
  if (![...(daten.eigene.teller || []), ...Object.values(daten.tage).flatMap((t) => t.plaetze.map((p) => p.karte?.fremd)), ...daten.wuensche.map((w) => w.karte.fremd)].every((x) => teileOk(x?.teile))) return { fehler: 'kaputt' };
  const kennt = (gericht, variante) => { const g = alle.get(gericht); return !!g && varianten(g).some((v) => v.id === variante); };
  daten.toepfe = daten.toepfe.filter((t) => kennt(t.gericht, t.variante)); const toepfe = new Set(daten.toepfe.map((t) => t.id)), gaeste = new Set(daten.mitesser.map((m) => m.id));
  daten.wuensche = daten.wuensche.filter((w) => w.karte.fremd || kennt(w.karte.gericht, w.karte.variante));
  for (const t of Object.values(daten.tage)) for (const p of t.plaetze) {
    if (p.karte && !p.karte.fremd && (!kennt(p.karte.gericht, p.karte.variante) || (p.topf && !toepfe.has(p.topf)) || (!p.topf && !p.karte.gramm))) Object.assign(p, { status: 'offen', karte: null, topf: null, hand: null });
    if (p.gast && !gaeste.has(p.gast)) p.gast = null;
    delete p.alt;
  }
  return { art: 'sicherung', erstellt: d.erstellt, tage: Object.values(daten.tage).filter((t) => t.plaetze.some((p) => p.status !== 'offen')).length, profil: d.profil, daten };
}

/** Kürzt das Protokoll auf die letzten rund 13 Monate. */
export const kuerze = (protokoll, heute) => { const ab = new Date(Date.parse(heute) - 400 * 864e5).toISOString(); return protokoll.length && protokoll[0].zeit < ab ? protokoll.filter((e) => e.zeit >= ab) : protokoll; };

/** Zu alt: über 30 Tage seit der letzten Sicherung, ohne Sicherung seit dem ersten Eintrag. Leeres muss nicht gesichert werden. */
export function sicherungFaellig(gesichert, erster, heute, tage = 30) {
  if (!erster) return false; const von = gesichert ? gesichert.slice(0, 10) : erster;
  return (Date.parse(heute) - Date.parse(von)) / 864e5 > tage;
}
