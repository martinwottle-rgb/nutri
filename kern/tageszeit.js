// Welcher Tag und welche Mahlzeit sind jetzt dran? Reines JS ohne DOM.

/** Ab dieser Stunde ist eine Mahlzeit für heute vorbei. */
const ENDE = { fruehstueck: 11, mittag: 15, snack: 20, abend: 20 };
/** So lange bleibt ein gewähltes, noch nicht gegessenes Gericht von heute vorn. */
const SPAET = 22;

/** Ist die Mahlzeit um diese Stunde vorbei? 'fruehstueck2' zählt wie 'fruehstueck', nur das Spätessen bleibt bis zum Schluss. */
export const istVorbei = (platzId, stunde) => stunde >= (platzId === 'abend2' ? SPAET : ENDE[String(platzId).replace(/\d+$/, '')] ?? 24);

/**
 * Womit die App beginnt. @param {{id: string, status: string}[]} plaetze Mahlzeiten von heute
 * @returns {string|null} Mahlzeit von heute oder null: heute ist nichts mehr zu planen, also morgen
 */
export function beginn(plaetze, stunde) {
  const offen = plaetze.find((p) => p.status === 'offen' && !istVorbei(p.id, stunde)); if (offen) return offen.id;
  const gewaehlt = plaetze.filter((p) => p.status === 'gewaehlt'); if (!gewaehlt.length || stunde >= SPAET) return null;
  return (gewaehlt.find((p) => !istVorbei(p.id, stunde)) || gewaehlt.at(-1)).id;
}
