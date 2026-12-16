// Kochen und Einkaufen: Mahlzeiten, Kochzeit, Vorkochen, Einkaufstage, Planung und Couch-Puffer.
import { auswahl, schalter } from '../bauteile.js';
import { el, klapp, rad, raeder, reihe, spalte } from '../rad.js';

const MEAL_PREP = [{ id: 'nie', text: 'Nie' }, { id: 'manchmal', text: 'Manchmal' }, { id: 'regelmaessig', text: 'Oft' }];
/** Die Ids sind Zeichenketten, im Profil steht die Zahl. */
const PLAN_OPTIONEN = [{ id: '1', text: 'Nur heute' }, { id: '3', text: '3 Tage' }, { id: '7', text: 'Woche' }];
/** Montag zuerst. 0 = Sonntag. */
const WOCHENTAGE = [[1, 'Mo', 'Montag'], [2, 'Di', 'Dienstag'], [3, 'Mi', 'Mittwoch'], [4, 'Do', 'Donnerstag'], [5, 'Fr', 'Freitag'], [6, 'Sa', 'Samstag'], [0, 'So', 'Sonntag']];
const SNACKS = [['gummibaerchen', 'Gummibärchen'], ['schokolade', 'Schokolade'], ['chips', 'Chips'], ['eis', 'Eis'], ['nuesse_snack', 'Nüsse'], ['popcorn', 'Popcorn'], ['kekse', 'Kekse'], ['kaese_snack', 'Käse']];

/**
 * Schaltet einen Wert in einer Liste um. Das Ergebnis folgt der Reihenfolge `reihenfolge`.
 * @param {Array<string|number>} liste
 * @param {string|number} wert
 * @param {Array<string|number>} reihenfolge erlaubte Werte in Anzeigereihenfolge
 * @returns {Array<string|number>} neue Liste
 */
export function umschalten(liste, wert, reihenfolge) {
  const menge = new Set(liste);
  if (menge.has(wert)) menge.delete(wert);
  else menge.add(wert);
  return reihenfolge.filter((x) => menge.has(x));
}

/**
 * Fehler, wenn der Couch-Puffer aktiv ist und kein Tag gewählt wurde.
 * @param {{puffer: {aktiv: boolean, tage: number[]}}} profil
 * @returns {string|null}
 */
export function pufferFehler(profil) {
  if (profil.puffer.aktiv && profil.puffer.tage.length === 0) {
    return 'Wähle mindestens einen Tag für den Puffer.';
  }
  return null;
}

/** Mehrere aus einer Reihe: Wochentage rund, Snacks als Chips */
function mehrere(name, klasse, knopf, liste, wert, beiAenderung) {
  let da = [...wert]; const box = el('div', klasse), ids = liste.map((x) => x[0]); box.setAttribute('role', 'group'); box.setAttribute('aria-label', name);
  for (const [id, text, lang] of liste) { const b = el('button', knopf, text); b.type = 'button'; if (lang) b.setAttribute('aria-label', lang); b.setAttribute('aria-pressed', String(da.includes(id))); b.addEventListener('click', () => { da = umschalten(da, id, ids); b.setAttribute('aria-pressed', String(da.includes(id))); beiAenderung(da); }); box.append(b); }
  return box;
}
const gruppe = (titel, ...k) => el('div', 'ob-gruppe', el('h2', '', titel), ...k);

export default {
  id: 'alltag', titel: 'Kochen und einkaufen', grund: '#a9e1e1', foto: 'aqua',
  baue(p, geaendert) {
    const r = (name, feld, werte) => spalte(name, rad({ name, werte, wert: p[feld], beiWahl: (x) => { p[feld] = x; geaendert(); } })), f = p.puffer;
    const fach = klapp(
      raeder(false, spalte(null, rad({ name: 'Puffer am Tag', werte: reihe(50, 500, 25), wert: f.kcal, zeige: (x) => `${x} kcal`, beiWahl: (x) => { f.kcal = x; geaendert(); } }))),
      mehrere('Puffertage', 'ob-tage', 'ob-tag', WOCHENTAGE, f.tage, (x) => { f.tage = x; geaendert(); }),
      mehrere('Snacks im Puffer', 'a-chips', 'a-chip', SNACKS, f.snacks, (x) => { f.snacks = x; geaendert(); }));
    fach.zeig(f.aktiv);
    return [
      raeder(true, r('Mahlzeiten', 'mahlzeiten', reihe(2, 5)), r('Snacks', 'snacks', reihe(0, 3)), r('Kochzeit in min', 'kochzeit', reihe(10, 90, 5))),
      gruppe('Einkaufstage', mehrere('Einkaufstage', 'ob-tage', 'ob-tag', WOCHENTAGE, p.einkaufstage, (x) => { p.einkaufstage = x; geaendert(); })),
      gruppe('Vorkochen', auswahl({ name: 'Vorkochen', optionen: MEAL_PREP, wert: p.mealPrep, klasse: 'seg', beiAenderung: (x) => { p.mealPrep = x; geaendert(); } })),
      gruppe('Planen für', auswahl({ name: 'Planen für', optionen: PLAN_OPTIONEN, wert: String(p.planTage), klasse: 'seg', beiAenderung: (x) => { p.planTage = Number(x); geaendert(); } })),
      el('div', 'ob-zeilen', schalter({ name: 'Couch-Puffer', wert: f.aktiv, beiAenderung: (an) => { f.aktiv = an; fach.zeig(an); geaendert(); if (an) setTimeout(() => fach.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 400); } })), fach,
    ];
  },
  fehler: pufferFehler,
};
