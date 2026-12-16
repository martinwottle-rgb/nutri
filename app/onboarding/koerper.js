// Über dich: Geschlecht und drei Drehräder.
import { auswahl } from '../bauteile.js';
import { rad, raeder, reihe, spalte } from '../rad.js';
// Durchschnitt in Deutschland, Größe und Gewicht nach Mikrozensus 2021, Alter gerundet
const SCHNITT = { w: { alter: 46, groesse: 166, gewicht: 69 }, m: { alter: 43, groesse: 179, gewicht: 86 } };
/** Geschlecht und drei Räder, auch für Mitesser. grenzen: je Feld [von, bis] */
export function baueKoerper(p, geaendert, grenzen = { alter: [19, 99], groesse: [130, 220], gewicht: [35, 250] }) {
  // Das Alter hängt nicht am Geschlecht: Es dreht nur mit, solange noch keins eingestellt ist
  let alterFrei = p.alter == null; p.alter ??= 44; p.groesse ??= 172; p.gewicht ??= 77;
  const mach = (name, feld) => rad({ name, werte: reihe(...grenzen[feld]), wert: p[feld], beiWahl: (x) => { p[feld] = x; geaendert(); } });
  const r = { alter: mach('Alter', 'alter'), groesse: mach('Größe in cm', 'groesse'), gewicht: mach('Gewicht in kg', 'gewicht') };
  for (const n of ['pointerdown', 'keydown', 'wheel']) r.alter.addEventListener(n, () => { alterFrei = false; }, { passive: true });
  return [
    auswahl({ name: 'Geschlecht', optionen: [{ id: 'w', text: 'Frau' }, { id: 'm', text: 'Mann' }], wert: p.geschlecht, klasse: 'seg', beiAenderung: (id) => { p.geschlecht = id; for (const k of Object.keys(r)) if (k !== 'alter' || alterFrei) r[k].dreh(SCHNITT[id][k]); geaendert(); } }),
    raeder(true, spalte('Alter', r.alter), spalte('Größe in cm', r.groesse), spalte('Gewicht in kg', r.gewicht)),
  ];
}
export default {
  id: 'koerper', titel: 'Über dich', grund: '#b4ceaf', foto: 'gruen',
  baue: baueKoerper,
  fehler: (p) => (p.geschlecht === 'w' || p.geschlecht === 'm' ? null : 'Frau oder Mann?'),
};
