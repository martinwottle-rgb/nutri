// Modul A: Bedarf, Gewichtsverlauf und Makroziele (SPEC-1, Modul A).
// Reines ES-Modul ohne Abhängigkeiten. Einheiten: kcal, kg (Körper), cm, Jahre, Tage, g (Lebensmittel).

/** Aktivitätsstufen (PAL), Reihenfolge fest. */
export const PAL_STUFEN = [
  { id: 'kaum', pal: 1.3, text: 'Fast nur sitzen oder liegen' },
  { id: 'sitzend', pal: 1.45, text: 'Bürojob, wenig Bewegung in der Freizeit' },
  { id: 'leicht', pal: 1.6, text: 'Bürojob, aber viel zu Fuß oder mit dem Rad' },
  { id: 'aktiv', pal: 1.8, text: 'Viel im Stehen oder Gehen bei der Arbeit' },
  { id: 'sehr_aktiv', pal: 2.0, text: 'Körperlich schwere Arbeit' },
];

/** MET-Werte je Intensität. */
export const SPORT_MET = { leicht: 4, mittel: 6, intensiv: 8 };

/** Konstanten des Hall-Modells (Hall et al. 2011). Energie in kcal, Masse in kg, Zeit in Tagen. */
const KJ_JE_KCAL = 4.184;
const rhoF = 39500 / KJ_JE_KCAL; // kcal je kg Fett
const rhoL = 7600 / KJ_JE_KCAL; // kcal je kg Magermasse
export const HALL = {
  rhoF,
  rhoL,
  gammaF: 13 / KJ_JE_KCAL, // kcal je kg Fett und Tag
  gammaL: 92 / KJ_JE_KCAL, // kcal je kg Magermasse und Tag
  etaF: 750 / KJ_JE_KCAL, // kcal je kg
  etaL: 960 / KJ_JE_KCAL, // kcal je kg
  C: (10.4 * rhoL) / rhoF,
  betaTEF: 0.1,
  betaAT: 0.14,
  tauAT: 14, // Tage
};

/** Abnehmtempi als Prozent des Startgewichts je Woche. */
export const TEMPI_ABNEHMEN = [
  { id: 'sanft', prozent: 0.25 },
  { id: 'normal', prozent: 0.5 },
  { id: 'zuegig', prozent: 0.75 },
  { id: 'schnell', prozent: 1.0 },
];

/**
 * Grundumsatz nach Mifflin-St Jeor (1990).
 * @param {{geschlecht: 'm'|'w', gewicht: number, groesse: number, alter: number}} p
 *   gewicht in kg, groesse in cm, alter in Jahren
 * @returns {number} Grundumsatz in kcal/Tag
 */
export function grundumsatz({ geschlecht, gewicht, groesse, alter }) {
  const basis = 10 * gewicht + 6.25 * groesse - 5 * alter;
  if (geschlecht === 'm') return basis + 5;
  if (geschlecht === 'w') return basis - 161;
  throw new Error('geschlecht muss "m" oder "w" sein');
}

/**
 * Energieverbrauch durch Sport, gemittelt pro Tag.
 * @param {{gewicht: number, einheiten: Array<{proWoche: number, minuten: number, intensitaet: string, kraft?: boolean}>}} p
 *   gewicht in kg, minuten je Einheit
 * @returns {number} kcal/Tag
 */
export function sportProTag({ gewicht, einheiten }) {
  let summe = 0;
  for (const e of einheiten || []) {
    const met = SPORT_MET[e.intensitaet];
    summe += (e.proWoche * (e.minuten / 60) * (met - 1) * gewicht) / 7;
  }
  return summe;
}

/**
 * Gesamtbedarf = Grundumsatz * PAL + Sport.
 * @param {{geschlecht: 'm'|'w', gewicht: number, groesse: number, alter: number, pal: number, sport: Array}} profil
 * @returns {number} kcal/Tag
 */
export function gesamtbedarf(profil) {
  return grundumsatz(profil) * profil.pal + sportProTag({ gewicht: profil.gewicht, einheiten: profil.sport });
}

/**
 * Prüft, ob das Profil mindestens eine Krafteinheit hat.
 * @param {{sport: Array<{kraft?: boolean}>}} profil
 * @returns {boolean}
 */
export function hatKrafttraining(profil) {
  return (profil.sport || []).some((e) => e.kraft === true);
}

/**
 * Körperfett zu Beginn nach Jackson 2002 (wie im Hall-Modell).
 * @param {{geschlecht: 'm'|'w', gewicht: number, groesse: number, alter: number}} p
 *   gewicht in kg, groesse in cm, alter in Jahren
 * @returns {number} Körperfett in kg, mindestens 0.03 * gewicht
 */
export function koerperfett({ geschlecht, gewicht, groesse, alter }) {
  const bmi = gewicht / Math.pow(groesse / 100, 2);
  const roh =
    geschlecht === 'm'
      ? (gewicht / 100) * (0.14 * alter + 37.31 * Math.log(bmi) - 103.94)
      : (gewicht / 100) * (0.14 * alter + 39.96 * Math.log(bmi) - 102.01);
  return Math.max(roh, 0.03 * gewicht);
}

/**
 * Simuliert den Gewichtsverlauf nach Hall et al. 2011 (ohne Glykogen und Wasser), Euler mit 1 Tag Schritt.
 * Tage werden ab 1 gezählt: der Eintrag fuer Tag t wird mit zufuhr(t) berechnet (bzw. konstanter Wert).
 * @param {{profil: object, zufuhr: number|((tag: number) => number), tage: number}} p
 *   zufuhr in kcal/Tag, tage in Tagen
 * @returns {number[]} Körpergewicht in kg, Länge tage+1, Index 0 = Start
 */
export function simuliere({ profil, zufuhr, tage }) {
  const { rhoF, rhoL, gammaF, gammaL, etaF, etaL, C, betaTEF, betaAT, tauAT } = HALL;

  const R = grundumsatz(profil);
  const EE0 = gesamtbedarf(profil);
  const palE = EE0 / R;
  let F = koerperfett(profil);
  let L = profil.gewicht - F;
  const delta = (((1 - betaTEF) * palE - 1) * R) / profil.gewicht;
  const K = EE0 - gammaF * F - gammaL * L - delta * profil.gewicht;
  let AT = 0;

  const verlauf = [F + L];
  for (let tag = 1; tag <= tage; tag++) {
    const EI = typeof zufuhr === 'function' ? zufuhr(tag) : zufuhr;
    const dEI = EI - EE0;
    const TEF = betaTEF * dEI;
    const p = C / (C + F);
    const BW = F + L;
    const q = (p * etaL) / rhoL + ((1 - p) * etaF) / rhoF;
    const EE = (K + gammaF * F + gammaL * L + delta * BW + TEF + AT + EI * q) / (1 + q);
    F += ((1 - p) * (EI - EE)) / rhoF;
    L += (p * (EI - EE)) / rhoL;
    AT += (betaAT * dEI - AT) / tauAT;
    verlauf.push(F + L);
  }
  return verlauf;
}

/**
 * Konstante Zufuhr, mit der das Zielgewicht nach genau `wochen` Wochen erreicht wird (Bisektion).
 * @param {{profil: object, zielgewicht: number, wochen: number}} p
 *   zielgewicht in kg, wochen in Wochen
 * @returns {number} kcal/Tag
 */
export function zufuhrFuerZiel({ profil, zielgewicht, wochen }) {
  const tage = 7 * wochen;
  let untergrenzeKcal = 300;
  let obergrenzeKcal = 8000;
  for (let i = 0; i < 60; i++) {
    const mitte = (untergrenzeKcal + obergrenzeKcal) / 2;
    const ende = simuliere({ profil, zufuhr: mitte, tage })[tage];
    if (ende > zielgewicht) obergrenzeKcal = mitte;
    else untergrenzeKcal = mitte;
  }
  return (untergrenzeKcal + obergrenzeKcal) / 2;
}

/**
 * Abnehmtempi für ein Zielgewicht. Wirft einen Fehler, wenn das Zielgewicht unter BMI 18,5 liegt.
 * @param {{profil: object, zielgewicht: number}} p  zielgewicht in kg
 * @returns {Array<object>} je Tempo {id, prozent, wochen, kcal, moeglich} (+ bei nicht moeglich ohne Ergebnis-Zufuhr: kcal = Untergrenze)
 */
export function planeTempi({ profil, zielgewicht }) {
  const hoehe = profil.groesse / 100;
  if (zielgewicht / (hoehe * hoehe) < 18.5) throw new Error('Zielgewicht unter BMI 18,5');

  const untergrenze = Math.max(grundumsatz(profil), 0.75 * gesamtbedarf(profil));
  let verlaufUntergrenze = null;

  return TEMPI_ABNEHMEN.map(({ id, prozent }) => {
    const wochen = Math.ceil((profil.gewicht - zielgewicht) / ((prozent / 100) * profil.gewicht));
    const kcal = zufuhrFuerZiel({ profil, zielgewicht, wochen });
    if (kcal >= untergrenze) {
      return { id, prozent, wochen, kcal: Math.round(kcal), moeglich: true };
    }
    if (verlaufUntergrenze === null) {
      verlaufUntergrenze = simuliere({ profil, zufuhr: untergrenze, tage: 260 * 7 });
    }
    let ersteWoche = null;
    for (let w = 1; w <= 260; w++) {
      if (verlaufUntergrenze[7 * w] <= zielgewicht) {
        ersteWoche = w;
        break;
      }
    }
    return { id, prozent, moeglich: false, kcal: Math.round(untergrenze), wochen: ersteWoche };
  });
}

/**
 * Zielzufuhr für Zunehmen oder Muskelaufbau (ohne Modell).
 * @param {{profil: object, ziel: 'muskelaufbau'|'zunehmen'}} p
 * @returns {Array<{id: string, kcal: number}>} kcal/Tag
 */
export function planeAufbau({ profil, ziel }) {
  const TDEE = gesamtbedarf(profil);
  if (ziel === 'muskelaufbau') {
    return [
      { id: 'sanft', kcal: Math.round(1.05 * TDEE) },
      { id: 'normal', kcal: Math.round(1.1 * TDEE) },
    ];
  }
  if (ziel === 'zunehmen') {
    return [
      { id: 'sanft', kcal: Math.round(TDEE + 300) },
      { id: 'normal', kcal: Math.round(TDEE + 500) },
    ];
  }
  throw new Error('ziel muss "muskelaufbau" oder "zunehmen" sein');
}

/**
 * Referenzgewicht für Makros: bei BMI > 25 das Gewicht bei BMI 25, sonst das Gewicht.
 * @param {{gewicht: number, groesse: number}} profil  gewicht in kg, groesse in cm
 * @returns {number} kg
 */
export function referenzgewicht(profil) {
  const hoehe = profil.groesse / 100;
  const bmi = profil.gewicht / (hoehe * hoehe);
  return bmi > 25 ? 25 * hoehe * hoehe : profil.gewicht;
}

/** Eiweißfaktoren in g je kg Referenzgewicht (ohne / mit Krafttraining). */
const EIWEISS_FAKTOR = {
  halten: { ohne: 1.0, mit: 1.6 },
  gesuender: { ohne: 1.0, mit: 1.6 },
  abnehmen: { ohne: 1.6, mit: 2.0 },
  muskelaufbau: { ohne: 1.8, mit: 1.8 },
  zunehmen: { ohne: 1.2, mit: 1.6 },
};

/**
 * Makronährstoff-Ziele. Rundung erst am Ende, auf 1 g bzw. 1 kcal.
 * @param {{profil: object, ziel: 'halten'|'gesuender'|'abnehmen'|'muskelaufbau'|'zunehmen', kcal: number}} p
 *   kcal in kcal/Tag
 * @returns {{kcal: number, eiweiss: number, fett: number, kh: number, ballaststoffe: number, zuckerMax: number, eiweissProHauptmahlzeit: number|null}} Mengen in g
 */
export function makroziele({ profil, ziel, kcal }) {
  const faktorTabelle = EIWEISS_FAKTOR[ziel];
  if (!faktorTabelle) throw new Error(`unbekanntes ziel: ${ziel}`);

  const ref = referenzgewicht(profil);
  const faktor = faktorTabelle[hatKrafttraining(profil) ? 'mit' : 'ohne'];
  const eiweiss = faktor * ref;

  const untereFett = 0.8 * ref;
  const obereFett = (0.35 * kcal) / 9;
  const fett = Math.max(Math.min(Math.max((0.3 * kcal) / 9, untereFett), obereFett), untereFett);

  const ballaststoffe = 30;
  const kh = Math.max(0, (kcal - 4 * eiweiss - 9 * fett - 2 * ballaststoffe) / 4);
  const zuckerMax = (0.1 * kcal) / 4;
  const eiweissProHauptmahlzeit = faktor >= 1.6 ? 0.4 * ref : null;

  return {
    kcal: Math.round(kcal),
    eiweiss: Math.round(eiweiss),
    fett: Math.round(fett),
    kh: Math.round(kh),
    ballaststoffe,
    zuckerMax: Math.round(zuckerMax),
    eiweissProHauptmahlzeit: eiweissProHauptmahlzeit === null ? null : Math.round(eiweissProHauptmahlzeit),
  };
}

/**
 * Ziele aus Richtung und Zusätzen. Die Richtung bestimmt die Kalorien, „Muskeln aufbauen“ das Eiweiß.
 * @param {{profil: object, ziel: string, muskeln?: boolean, kcal: number}} p ziel wie bei makroziele
 * @returns {ReturnType<typeof makroziele>}
 */
export function tagesziele({ profil, ziel, muskeln = false, kcal }) {
  if (!muskeln) return makroziele({ profil, ziel, kcal });
  // Muskelaufbau setzt Krafttraining voraus; der Kalorienbedarf bleibt davon unberührt
  const sport = [...(profil.sport || []), { proWoche: 1, minuten: 0, intensitaet: 'leicht', kraft: true }];
  return makroziele({ profil: { ...profil, sport }, ziel: ziel === 'abnehmen' ? 'abnehmen' : 'muskelaufbau', kcal });
}
