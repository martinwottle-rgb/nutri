// Onboarding Seite 4: „Dein Alltag“ (SPEC-2).
// Oben die Regeln als reine, exportierte Funktionen (ohne DOM), unten das Zeichnen.
import { motiv } from '../bilder.js';
import { auswahl, dickerBalken, schalter } from '../bauteile.js';

export const MEAL_PREP = [
  { id: 'nie', text: 'Nie' },
  { id: 'manchmal', text: 'Manchmal' },
  { id: 'regelmaessig', text: 'Regelmäßig' },
];

/** Planung als Auswahl; die Ids sind Zeichenketten, im Profil steht die Zahl. */
export const PLAN_OPTIONEN = [
  { id: '1', text: 'Nur heute' },
  { id: '3', text: '3 Tage' },
  { id: '7', text: 'Ganze Woche' },
];

/** Wochentage in Anzeigereihenfolge (Montag zuerst). 0 = Sonntag. */
export const WOCHENTAGE = [
  { id: 1, kurz: 'Mo', lang: 'Montag' },
  { id: 2, kurz: 'Di', lang: 'Dienstag' },
  { id: 3, kurz: 'Mi', lang: 'Mittwoch' },
  { id: 4, kurz: 'Do', lang: 'Donnerstag' },
  { id: 5, kurz: 'Fr', lang: 'Freitag' },
  { id: 6, kurz: 'Sa', lang: 'Samstag' },
  { id: 0, kurz: 'So', lang: 'Sonntag' },
];

export const SNACKS = [
  { id: 'gummibaerchen', text: 'Gummibärchen', symbol: 'bonbon' },
  { id: 'schokolade', text: 'Schokolade', symbol: 'schoko' },
  { id: 'chips', text: 'Chips', symbol: 'chips' },
  { id: 'eis', text: 'Eis', symbol: 'eis' },
  { id: 'nuesse_snack', text: 'Nüsse', symbol: 'nuss' },
  { id: 'popcorn', text: 'Popcorn', symbol: 'popcorn' },
  { id: 'kekse', text: 'Kekse', symbol: 'keks' },
  { id: 'kaese_snack', text: 'Käse', symbol: 'kaese' },
];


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

const WOCHEN_IDS = WOCHENTAGE.map((t) => t.id);
const SNACK_IDS = SNACKS.map((s) => s.id);

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/**
 * Wochentage als runde Knöpfe (Mehrfachauswahl, Montag zuerst).
 * @param {number[]} wert
 * @param {(neu: number[]) => void} beiAenderung
 * @returns {HTMLElement}
 */
function tageReihe(wert, beiAenderung) {
  let aktuell = [...wert];
  const box = el('div', 'at-tage');
  const knoepfe = WOCHENTAGE.map((tag) => {
    const btn = el('button', 'at-tag', tag.kurz);
    btn.type = 'button';
    btn.setAttribute('aria-label', tag.lang);
    btn.setAttribute('aria-pressed', String(aktuell.includes(tag.id)));
    btn.addEventListener('click', () => {
      aktuell = umschalten(aktuell, tag.id, WOCHEN_IDS);
      knoepfe.forEach((k) => k.btn.setAttribute('aria-pressed', String(aktuell.includes(k.id))));
      beiAenderung(aktuell);
    });
    box.append(btn);
    return { btn, id: tag.id };
  });
  return box;
}

export default {
  id: 'alltag',
  titel: 'Dein Alltag',

  zeige(elRoot, profil, geaendert) {
    elRoot.replaceChildren();

    // Kochzeit je Mahlzeit
    elRoot.append(
      dickerBalken({
        name: 'Kochzeit je Mahlzeit',
        wert: profil.kochzeit,
        min: 10,
        max: 90,
        schritt: 5,
        einheit: 'min',
        beiAenderung: (w) => {
          profil.kochzeit = w;
          geaendert();
        },
      }),
    );

    // Meal Prep
    elRoot.append(
      el('h3', 'at-abschnitt', 'Meal Prep'),
      auswahl({
        name: 'Meal Prep',
        optionen: MEAL_PREP,
        wert: profil.mealPrep,
        klasse: 'seg glas klar at-wahl',
        beiAenderung: (neu) => {
          profil.mealPrep = neu;
          geaendert();
        },
      }),
    );

    // Einkaufstage
    elRoot.append(
      el('h3', 'at-abschnitt', 'Einkaufstage'),
      tageReihe(profil.einkaufstage, (neu) => {
        profil.einkaufstage = neu;
        geaendert();
      }),
    );

    // Planung
    elRoot.append(
      el('h3', 'at-abschnitt', 'Planung'),
      auswahl({
        name: 'Planung',
        optionen: PLAN_OPTIONEN,
        wert: String(profil.planTage),
        klasse: 'seg glas klar at-wahl',
        beiAenderung: (neu) => {
          profil.planTage = Number(neu);
          geaendert();
        },
      }),
    );

    // Couch-Puffer
    const pufferBox = el('div', 'at-puffer');
    pufferBox.hidden = !profil.puffer.aktiv;

    const pufferKcal = dickerBalken({
      name: 'Puffer am Tag',
      wert: profil.puffer.kcal,
      min: 50,
      max: 500,
      schritt: 25,
      einheit: 'kcal',
      beiAenderung: (w) => {
        profil.puffer.kcal = w;
        geaendert();
      },
    });

    const snackBox = el('div', 'at-raster');
    const snackKnoepfe = SNACKS.map((s) => {
      const btn = el('button', 'kachel at-snack');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', String(profil.puffer.snacks.includes(s.id)));
      const sym = el('span', 'at-sym', motiv(s.symbol));
      sym.setAttribute('aria-hidden', 'true');
      btn.append(sym, el('span', 'at-name', s.text));
      btn.addEventListener('click', () => {
        profil.puffer.snacks = umschalten(profil.puffer.snacks, s.id, SNACK_IDS);
        btn.setAttribute('aria-pressed', String(profil.puffer.snacks.includes(s.id)));
        geaendert();
      });
      snackBox.append(btn);
      return btn;
    });

    pufferBox.append(
      pufferKcal,
      el('h3', 'at-abschnitt', 'Tage'),
      tageReihe(profil.puffer.tage, (neu) => {
        profil.puffer.tage = neu;
        geaendert();
      }),
      el('h3', 'at-abschnitt', 'Lieblingssnacks'),
      snackBox,
    );

    elRoot.append(
      schalter({
        name: 'Couch-Puffer',
        wert: profil.puffer.aktiv,
        beiAenderung: (w) => {
          profil.puffer.aktiv = w;
          pufferBox.hidden = !w;
          geaendert();
        },
      }),
      pufferBox,
    );
  },

  fehler: pufferFehler,
};
