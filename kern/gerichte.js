// Gerichte: Varianten auflösen, nach Profil filtern, für den Optimierer aufbereiten. Reines JS, Daten kommen von außen.
import { komponente, proGramm, summe } from './naehrwerte.js';

/** Ernährungsform -> ausgeschlossene Tags. */
const FORM_AUS = {
  alles: [],
  flexi: [],
  pesce: ['fleisch'],
  vegetarisch: ['fleisch', 'fisch', 'meeresfruechte'],
  vegan: ['fleisch', 'fisch', 'meeresfruechte', 'milch', 'ei', 'honig'],
};
/** Kachel-Id im Profil -> Tag; nicht genannte Ids heißen wie ihr Tag. */
const KACHEL_TAG = { fisch_allergie: 'fisch', rind_nicht: 'rind' };

/** Alle Tags, die ein Profil ausschließt. */
export function ausschluesse(profil) {
  const kacheln = [...(profil.nichtVertragen || []), ...(profil.nichtMag || [])];
  return new Set([...(FORM_AUS[profil.form || 'alles'] || []), ...kacheln.map((k) => KACHEL_TAG[k] || k)]);
}

const klein = (s) => s.toLocaleLowerCase('de-DE').trim();
/** Wortstamm für den Freitext: „Tomaten“ findet auch „Tomate“. */
const stamm = (s) => (s.length > 4 ? s.replace(/(en|n|e|s)$/, '') : s);

/** Prüft, ob eine Zutat durch Tags oder Freitext ausgeschlossen ist. */
function gesperrt(tags, name, aus, frei) {
  return tags.some((t) => aus.has(t)) || frei.some((f) => klein(name).includes(f));
}

/**
 * Löst die Varianten eines Gerichts auf: gemeinsame Komponenten plus die der Variante.
 * @returns {{id: string, name: string, komponenten: object[]}[]}
 */
export function varianten(gericht) {
  const liste = gericht.varianten && gericht.varianten.length ? gericht.varianten : [{ id: 'standard', name: '', komponenten: [] }];
  return liste.map((v) => ({ id: v.id, name: v.name || '', komponenten: [...gericht.komponenten, ...v.komponenten] }));
}

/**
 * Varianten, die zum Profil passen. Ausgeschlossene Zutaten fallen weg, wenn sie optional sind,
 * sonst entfällt die Variante. Gewürze sind immer weglassbar.
 * @param {object} gericht
 * @param {object} profil form, nichtVertragen, nichtMag, nichtFrei
 * @param {{zutaten: object, gewuerze: object}} vorrat Inhalt von gerichte/zutaten.json
 * @returns {{varianten: object[], gewuerze: string[]}} leere varianten = Gericht passt nicht
 */
export function passend(gericht, profil, vorrat) {
  const aus = ausschluesse(profil);
  // Mitesser mit Unverträglichkeit: Zutaten mit unsicheren Angaben bleiben draußen
  if (profil.streng) aus.add('ungeprueft');
  const frei = (profil.nichtFrei || []).map((f) => stamm(klein(f))).filter((f) => f.length > 2);
  if (frei.some((f) => klein(titel(gericht, [])).includes(f))) return { varianten: [], gewuerze: [] };
  const erlaubt = [];
  for (const v of varianten(gericht)) {
    const bleibt = [];
    let geht = true;
    for (const k of v.komponenten) {
      const z = vorrat.zutaten[k.zutat];
      // Nur Laktose im Weg und laktosefrei erhältlich: Zutat bleibt und wird gekennzeichnet
      const ersatz = aus.has('laktose') && z.laktosefrei;
      const tags = ersatz ? z.tags.filter((t) => t !== 'laktose') : z.tags;
      if (!gesperrt(tags, z.name, aus, frei)) bleibt.push(ersatz ? { ...k, laktosefrei: true } : k);
      else if (!k.optional) geht = false;
    }
    if (geht) erlaubt.push({ ...v, komponenten: bleibt });
  }
  const gewuerze = (gericht.gewuerze || []).filter((g) => !gesperrt(vorrat.gewuerze[g], g, aus, frei));
  return { varianten: erlaubt, gewuerze };
}

/** Anzeigename einer Komponente, für Rezept und Einkaufsliste. */
export function zutatName(vorrat, k) {
  return vorrat.zutaten[k.zutat].name + (k.laktosefrei ? ', laktosefrei' : '');
}

const GEWUERZ = { paprika_edelsuess: 'Paprika edelsüß', paprika_geraeuchert: 'geräuchertes Paprikapulver', kreuzkuemmel: 'Kreuzkümmel', koriander_frisch: 'frischer Koriander', kuemmel: 'Kümmel', garam_masala: 'Garam Masala', gemuesebruehe: 'Gemüsebrühe', ras_el_hanout: 'Ras el Hanout', liebstoeckel: 'Liebstöckel' };
/** Anzeigename eines Gewürzes. */
export const gewuerzName = (g) => GEWUERZ[g] || g[0].toUpperCase() + g.slice(1);

/** Bereitet passende Varianten als eine offene Mahlzeit für optimiere() auf. */
export function alsMahlzeit(db, vorrat, id, hauptmahlzeit, variantenListe) {
  return {
    id,
    hauptmahlzeit,
    varianten: variantenListe.map((v) => ({
      id: v.id,
      komponenten: v.komponenten.map((k) => ({
        id: k.zutat,
        min: k.min,
        max: k.max,
        schritt: k.schritt,
        standard: k.standard,
        proGramm: proGramm(db, { code: vorrat.zutaten[k.zutat].code, garart: k.garart }),
      })),
    })),
  };
}

/** Nährwerte einer Variante. menge: 'min' | 'standard' | 'max' oder Objekt Zutat -> Gramm roh. */
export function werteVon(db, vorrat, variante, menge = 'standard') {
  return summe(
    variante.komponenten.map((k) => {
      const gramm = typeof menge === 'string' ? k[menge] : menge[k.zutat];
      return komponente(db, { code: vorrat.zutaten[k.zutat].code, garart: k.garart, gramm }).werte;
    }),
  );
}

const BEDINGT = /\{([a-z_]+):([^{}]*)\}/g;

/**
 * Kochschritte für das, was wirklich im Topf landet. „{walnuesse: und den Walnüssen}“ bleibt nur stehen,
 * wenn die Zutat oder das Gewürz in vorhanden enthalten ist. Leere Schritte entfallen.
 * @param {object} gericht
 * @param {Iterable<string>} vorhanden Ids der Zutaten mit Menge über 0 und der Gewürze
 */
export function schritte(gericht, vorhanden) {
  const da = new Set(vorhanden);
  return gericht.schritte.map((s) => fuelle(s, da)).filter((s) => /\p{L}/u.test(s));
}

/** Name des Gerichts für die vorhandenen Zutaten: „Ofengemüse{feta: mit Feta}“. */
export function titel(gericht, vorhanden) {
  return fuelle(gericht.name, new Set(vorhanden));
}

function fuelle(text, da) {
  return text
    .replace(BEDINGT, (_, id, t) => (da.has(id) ? t : ''))
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/([.!?])(?=\p{Lu})/gu, '$1 ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/(^|[.!?] )(\p{Ll})/gu, (_, vor, z) => vor + z.toLocaleUpperCase('de-DE'));
}

/** Passt eine einzelne Zutat zu Ernährungsform und Ausschlüssen? */
export const zutatPasst = (id, profil, vorrat) => !!vorrat.zutaten[id] && passend({ id: 'zutat', name: vorrat.zutaten[id].name, komponenten: [{ zutat: id }], gewuerze: [] }, profil, vorrat).varianten.length > 0;
