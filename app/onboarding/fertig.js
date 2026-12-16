// Dein Plan: Kalorien und Makros. Berechnet profil.ziele.
import { berechneZiele } from '../profil.js';
import { el, zaehl } from '../rad.js';
import { aktualisiereZiel, datumLang, enddatum, tempiFuer } from './ziel.js';
const FEHLT = 'Geh bitte zurück und prüfe deine Angaben.';
/** Zielgewicht und Datum bei Abnehmen, sonst null. */
function zielDatum(p) { const t = p.ziel === 'abnehmen' && (tempiFuer(p) || []).find((x) => x.id === p.tempoId && x.moeglich); return t ? `${p.zielgewicht.toLocaleString('de-DE')} kg bis ${datumLang(enddatum(t.wochen))}` : null; }
export default {
  id: 'fertig', grund: '#5b341f', schrift: '#ffffff', gegen: '#2a1530', foto: 'korn', weiter: 'Zum ersten Gericht',
  baue(p) {
    aktualisiereZiel(p); const z = (p.ziele = berechneZiele(p)); if (!z) return [el('h1', '', 'Dein Plan'), el('p', '', FEHLT)];
    const n = el('span', 'ob-zahl'), d = zielDatum(p); zaehl(n, z.kcal, 0);
    return [el('h1', '', n, ' kcal am Tag'), d ? el('p', '', d) : null, el('div', 'ob-makros', ...[['Eiweiß', z.eiweiss], ['Fett', z.fett], ['Kohlenhydrate', z.kh]].map(([a, b]) => el('div', '', el('b', '', `${b} g`), el('span', '', a))))].filter(Boolean);
  },
  fehler: (p) => (berechneZiele(p) ? null : FEHLT),
};
