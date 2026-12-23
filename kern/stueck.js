// Stückangaben: Eier, Bananen, Brötchen und Ähnliches zählt man, statt es zu wiegen.
// Grundlage ist das Stückgewicht der Zutat (stueck, g) und ob es nur ganze Stück gibt (ganz).

const zahl = (v) => Math.round(v).toLocaleString('de-DE');

/** Stückgewicht und Teilbarkeit einer Zutat oder eines Produkts, sonst null. @returns {{g: number, ganz: boolean}|null} */
export const stueckVon = (z) => (z && z.stueck > 0 ? { g: z.stueck, ganz: !!z.ganz } : null);

/** Anzahl Stück, auf halbe (bei ganz auf ganze) gerundet. null ohne Stückgewicht oder unter einem halben Stück. */
export function stueckZahl(z, gramm) {
  const s = stueckVon(z);
  if (!s || !(gramm > 0) || gramm < s.g * 0.5) return null;
  return s.ganz ? Math.max(1, Math.round(gramm / s.g)) : Math.round((2 * gramm) / s.g) / 2;
}

/** 0,5 → ½, 1,5 → 1½, 2 → 2 */
export const bruch = (n) => { const g = Math.floor(n), halb = n - g >= 0.5; return n <= 0 ? '0' : g === 0 ? '½' : `${g.toLocaleString('de-DE')}${halb ? '½' : ''}`; };

/** Startmenge nach Suche oder Scan: ein Stück, sonst 100 g */
export const startGramm = (z) => stueckVon(z)?.g ?? 100;

/** „3 Stück“ oder null */
export const stueckText = (z, gramm) => { const n = stueckZahl(z, gramm); return n === null ? null : `${bruch(n)}\u00a0Stück`; };

/** „165 g (3 Stück)“ oder „165 g“ */
export const mitStueck = (z, gramm) => { const t = stueckText(z, gramm); return `${zahl(gramm)}\u00a0g${t ? ` (${t})` : ''}`; };

/**
 * Regler in Stück statt Gramm: Schritt ein (oder ein halbes) Stück, Anzeige „2 Stück · 110 g“.
 * Ohne Stückgewicht oder wenn ein Stück die Spanne sprengt null, dann bleibt der Regler in Gramm.
 * @returns {{schritt: number, min: number, max: number, wert: number, format: (g: number) => string}|null}
 */
export function stueckRegler(z, { wert, min, max }) {
  const s = stueckVon(z); if (!s) return null;
  const schritt = s.ganz ? s.g : s.g / 2, auf = (v) => Math.round(v / schritt) * schritt;
  // Ein Kürbis für 150 g im Rezept: da hilft ein Regler in Stück nicht
  if (max < s.g || schritt > (max - Math.max(0, min)) / 2) return null;
  // Liegt die Menge zwischen den Stück (200 g Paprika), bleibt es beim Gramm-Regler, sonst springt der Wert
  if (wert > 0 && Math.abs(wert - auf(wert)) > s.g * 0.1) return null;
  const lo = min <= 0 ? 0 : Math.max(s.ganz ? s.g : schritt, auf(min)), hi = Math.max(lo + schritt, auf(max));
  // Genau eingetippte 118 g bleiben 118 g und werden nicht zum glatten Stück
  return { schritt, min: lo, max: hi, wert: wert > 0 ? wert : lo, format: (g) => (Math.abs(g - auf(g)) < 0.5 ? `${bruch(auf(g) / s.g)}\u00a0Stück · ${zahl(g)}\u00a0g` : mitStueck(z, g)) };
}
