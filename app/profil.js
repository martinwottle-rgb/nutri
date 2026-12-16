// Profil: Startwerte, Umwandlung für den Rechenkern und kleine Prüfhilfen.
// Formeln kommen ausschließlich aus dem Kern.
import { tagesziele } from '../kern/bedarf.js';

/** Startwerte eines neuen Profils (frische Objekte bei jedem Aufruf). */
export function neuesProfil() {
  return {
    version: 1,
    schritt: 0,
    geschlecht: null,
    alter: null,
    groesse: null,
    gewicht: null,
    palId: null,
    pal: null,
    sport: { proWoche: 0, minuten: 60, intensitaet: 'mittel', kraft: false },
    mahlzeiten: 3,
    snacks: 1,
    ziel: 'halten',
    muskeln: false,
    gesund: false,
    zielgewicht: null,
    tempoId: null,
    kcal: null,
    ziele: null,
    form: 'alles',
    gern: [],
    nichtVertragen: [],
    nichtMag: [],
    nichtFrei: [],
    puffer: { aktiv: false, kcal: 200, tage: [0, 1, 2, 3, 4, 5, 6], snacks: [] },
    kochzeit: 30,
    mealPrep: 'manchmal',
    einkaufstage: [6],
    planTage: 7,
    angelegt: null,
  };
}

/**
 * Wandelt das Profil für den Kern um. sport wird [] bei proWoche 0,
 * sonst eine Liste mit einem Eintrag.
 * @param {object} profil
 * @returns {object} Kopie mit kernfertigem sport
 */
export function kernProfil(profil) {
  const s = profil.sport;
  const sport =
    !s || !s.proWoche
      ? []
      : [{ proWoche: s.proWoche, minuten: s.minuten, intensitaet: s.intensitaet, kraft: s.kraft === true }];
  return { ...profil, sport };
}

/** true, wenn v eine endliche Zahl ist. */
export function istZahl(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/** true, wenn alle Angaben für die Berechnung des Bedarfs gesetzt sind. */
export function koerperDatenVollstaendig(profil) {
  return (
    (profil.geschlecht === 'w' || profil.geschlecht === 'm') &&
    istZahl(profil.alter) &&
    istZahl(profil.groesse) &&
    istZahl(profil.gewicht) &&
    istZahl(profil.pal)
  );
}

/**
 * Zahl aus Eingabe. Komma und Punkt sind erlaubt, Leerzeichen werden entfernt.
 * @param {string} text
 * @returns {number|null} null bei leerer oder ungültiger Eingabe
 */
export function parseZahl(text) {
  const s = String(text ?? '').trim().replace(/\s/g, '').replace(',', '.');
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(s)) return null;
  return Number(s);
}

/**
 * Makronährstoffe für das Profil bei der gesetzten kcal (aus dem Kern).
 * @returns {object|null} null, wenn ziel oder kcal fehlt
 */
export function berechneZiele(profil) {
  if (!profil.ziel || !istZahl(profil.kcal)) return null;
  return tagesziele({ profil: kernProfil(profil), ziel: profil.ziel, muskeln: profil.muskeln === true, kcal: profil.kcal });
}

/** Früher gab es nur ein Ziel. „Muskeln“ und „Gesünder essen“ sind jetzt Zusätze zur Richtung. Gibt eine Kopie zurück. */
export function ausFrueherem(profil) {
  const p = { ...profil, sport: { ...profil.sport } };
  if (p.ziel === 'gesuender') Object.assign(p, { ziel: 'halten', gesund: true, tempoId: null });
  if (p.ziel === 'muskelaufbau') Object.assign(p, { ziel: 'zunehmen', muskeln: true });
  if (p.ziel == null) p.ziel = 'halten';
  return p;
}
