// Gewichtsverlauf und Nachsteuern. Reines JS. Datum als 'JJJJ-MM-TT', Gewicht in kg, Energie in kcal je Tag.
import { gesamtbedarf, grundumsatz, simuliere } from './bedarf.js';

const TAG = 864e5;
export const abstand = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / TAG);
const plus = (d, n) => new Date(Date.parse(d) + n * TAG).toISOString().slice(0, 10);
/**
 * rauschen: Tagesschwankung durch Wasser (kg), großzügig, weil Nachbartage zusammenhängen. vorwissen: so weit liegt der echte Verbrauch üblicherweise neben der Formel (kcal).
 * anlauf: Tage, in denen vor allem Wasser verloren geht. fenster: so weit schaut die Schätzung zurück.
 */
export const REGEL = { rauschen: 0.9, vorwissen: 250, sprung: 1.5, anlauf: 7, fenster: 56, erstNach: 14, mindestens: 5, sicher: 170, pause: 14, schwelle: 80, schritt: 250, frisch: 7 };

/** Einträge als Liste, älteste zuerst: [{datum, kg}] */
export const liste = (eintraege, ab = '') => Object.entries(eintraege).filter(([d]) => d >= ab).sort(([a], [b]) => (a < b ? -1 : 1)).map(([datum, kg]) => ({ datum, kg }));

/** Geglättetes Gewicht an einem Tag: gewichtete Gerade, nahe Tage zählen mehr. null ohne Einträge. */
export function trend(eintraege, datum) {
  const l = liste(eintraege).map((e) => ({ x: abstand(datum, e.datum), y: e.kg })).filter((e) => Math.abs(e.x) <= 28); if (!l.length) return null;
  let g = 0, gx = 0, gy = 0, gxx = 0, gxy = 0; for (const { x, y } of l) { const w = Math.exp(-0.5 * (x / 8) ** 2); g += w; gx += w * x; gy += w * y; gxx += w * x * x; gxy += w * x * y; }
  const mx = gx / g, my = gy / g, sxx = gxx - g * mx * mx, sxy = gxy - g * mx * my;
  // Steigung gedämpft, damit zwei Einträge keinen steilen Trend ergeben
  return my - (sxy / (sxx + 60)) * mx;
}

/** Neuer Plan aus dem Profil. wochen: Dauer bis zum Zielgewicht oder null. versatz: schon bekannte Abweichung. */
export const neuerPlan = ({ profil, datum, wochen = null, versatz = 0 }) => ({
  seit: datum, ziel: profil.ziel, zielgewicht: profil.ziel === 'abnehmen' ? profil.zielgewicht : null, ende: wochen ? plus(datum, wochen * 7) : null, versatz,
  profil: Object.fromEntries(['geschlecht', 'alter', 'groesse', 'gewicht', 'pal', 'sport'].map((n) => [n, profil[n]])), stufen: [{ ab: datum, kcal: profil.kcal }],
});

const zufuhr = (plan, mehr = 0) => (t) => { const d = plus(plan.seit, t - 1); let k = plan.stufen[0].kcal; for (const s of plan.stufen) if (s.ab <= d) k = s.kcal; return k + mehr; };

/**
 * Schätzt, um wie viel die wirksame Zufuhr vom Plan abweicht (mehr = isst mehr oder verbraucht weniger als gerechnet).
 * Das Modell ist in der Abweichung fast gerade, deshalb reicht eine Ausgleichsrechnung mit Vorwissen.
 * @returns {{versatz: number, unsicher: number, zahl: number}}
 */
export function schaetze(plan, eintraege, heute) {
  const R = REGEL, ab = [plus(plan.seit, R.anlauf), plus(heute, -R.fenster)].sort()[1], l = liste(eintraege, ab).filter((e) => e.datum <= heute), tage = Math.max(1, abstand(plan.seit, heute));
  const null0 = simuliere({ profil: plan.profil, zufuhr: zufuhr(plan), tage }), hundert = simuliere({ profil: plan.profil, zufuhr: zufuhr(plan, 100), tage });
  // Unbekannt: Sprung c (Wasser) und Abweichung b
  let a11 = 1 / R.sprung ** 2, a12 = 0, a22 = 1 / R.vorwissen ** 2, r1 = 0, r2 = plan.versatz / R.vorwissen ** 2; const g = 1 / R.rauschen ** 2;
  for (const e of l) { const t = abstand(plan.seit, e.datum), d = (hundert[t] - null0[t]) / 100, y = e.kg - null0[t]; a11 += g; a12 += g * d; a22 += g * d * d; r1 += g * y; r2 += g * d * y; }
  const det = a11 * a22 - a12 * a12; return { versatz: (a11 * r2 - a12 * r1) / det, unsicher: Math.sqrt(a11 / det), zahl: l.length };
}

/** Gewicht in den nächsten Tagen, wenn ab morgen kcal gegessen wird. Index 0 = heute mit Trendgewicht. */
export function vorausschau(plan, versatz, heute, jetzt, kcal, tage) {
  const bisher = Math.max(0, abstand(plan.seit, heute)), alt = zufuhr(plan, versatz), v = simuliere({ profil: plan.profil, zufuhr: (t) => (t <= bisher ? alt(t) : kcal + versatz), tage: bisher + tage });
  return v.slice(bisher).map((x) => x - v[bisher] + jetzt);
}
const loese = (plan, versatz, heute, jetzt, ziel, tage) => { let u = 500, o = 7000; for (let i = 0; i < 40; i++) { const m = (u + o) / 2; if (vorausschau(plan, versatz, heute, jetzt, m, tage)[tage] > ziel) o = m; else u = m; } return (u + o) / 2; };
/** Nie unter Grundumsatz und nie mehr als 25 % unter dem Bedarf, beides beim heutigen Gewicht */
export const untergrenze = (profil) => Math.max(grundumsatz(profil), 0.75 * gesamtbedarf(profil));

/**
 * Stand und, wenn es sich lohnt, ein Vorschlag für neue Kalorien.
 * @returns {{jetzt: number|null, ende: string|null, vorschlag: null|{art: 'neu'|'erreicht', kcal: number, gewicht: number, versatz: number}}}
 */
export function stand({ plan, eintraege, heute, spaeter = null }) {
  const R = REGEL, jetzt = trend(eintraege, heute), l = liste(eintraege), letzter = l.at(-1), kcal = plan.stufen.at(-1).kcal, leer = { jetzt, ende: plan.ende, vorschlag: null };
  if (jetzt === null) return leer;
  const { versatz, unsicher, zahl } = schaetze(plan, eintraege, heute), profil = { ...plan.profil, gewicht: jetzt }, unter = untergrenze(profil), abnehmen = plan.ziel === 'abnehmen', da = abnehmen && jetzt <= plan.zielgewicht && zahl >= 3;
  // Wann das Ziel mit den heutigen Kalorien erreicht ist
  let ende = null; if (abnehmen && !da) { const v = vorausschau(plan, versatz, heute, jetzt, kcal, 1100), t = v.findIndex((x) => x <= plan.zielgewicht); ende = t < 0 ? null : plus(heute, t); }
  const aus = { jetzt, ende, vorschlag: null }, seitStufe = abstand(plan.stufen.at(-1).ab, heute);
  if (abstand(letzter.datum, heute) > R.frisch || (spaeter && abstand(spaeter, heute) < R.pause)) return aus;
  const halten = () => loese(plan, versatz, heute, jetzt, jetzt, 84), rund = (x) => Math.round(x / 10) * 10, gewicht = Math.round(jetzt * 10) / 10;
  if (da) return { ...aus, ende: null, vorschlag: { art: 'erreicht', kcal: rund(Math.max(unter, halten())), gewicht, versatz } };
  if (abstand(plan.seit, heute) < R.erstNach || seitStufe < R.pause || zahl < R.mindestens || unsicher > R.sicher) return aus;
  let x;
  if (abnehmen) x = loese(plan, versatz, heute, jetzt, plan.zielgewicht, plan.ende ? Math.max(28, abstand(heute, plan.ende)) : 182);
  else if (plan.ziel === 'halten' || plan.ziel === 'gesuender') x = loese(plan, versatz, heute, jetzt, plan.profil.gewicht, 84);
  else x = plan.stufen[0].kcal - versatz;
  x = rund(Math.max(unter, Math.max(kcal - R.schritt, Math.min(kcal + R.schritt, x))));
  return Math.abs(x - kcal) < R.schwelle ? aus : { ...aus, vorschlag: { art: 'neu', kcal: x, gewicht, versatz } };
}
