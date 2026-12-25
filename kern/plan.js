// Tagesplan: Plätze, Kartenstapel, Neuberechnung, Mitesser und Vorkochen (SPEC-4). Reines JS ohne DOM, Daten kommen von außen.
import { aehnlich, begrenze, geraeteReichen, passtFilter, teuer } from './alltag.js';
import { gesamtbedarf } from './bedarf.js';
import { alsMahlzeit, passend, titel, varianten, werteVon, zutatName } from './gerichte.js';
import { komponente, summe } from './naehrwerte.js';
import { optimiere } from './optimierer.js';

/** Nährstoffe, mit denen der Tag gerechnet wird. Der Rest kommt erst für die Anzeige dazu. */
const KERN = ['kcal', 'eiweiss', 'fett', 'kh', 'ballaststoffe'];
/** Anteil am Tagesbedarf des Mitessers je Mahlzeitenart. */
const ANTEIL = { fruehstueck: 0.25, mittag: 0.35, abend: 0.3, snack: 0.1 };
/** Couch-Puffer: Anteil der Kalorien aus Eiweiß, Fett und Kohlenhydraten (Mischung aus Süßem und Salzigem). */
const PUFFER = { eiweiss: 0.05, fett: 0.4, kh: 0.55 };
/** Wie stark Nährstofflücken, gute Kombinationen, Eiweißqualität und schon vorhandene oder eingeplante Zutaten die Reihenfolge der Karten bestimmen. */
export const QUALITAET = { luecken: 6, kombination: 0.03, eiweiss: 0.1, da: 0.3, rahmen: 0.3, eigen: 3, quelle: 0.1 };
const FORM_RANG = ['alles', 'flexi', 'pesce', 'vegetarisch', 'vegan'];
/** Box: Portion darf um so viel von der gleichmäßigen Teilung abweichen. */
/** So viel größer als im Rezept vorgesehen darf eine Portion werden, wenn eine andere Mahlzeit ausfällt. */
const MEHR = 1.25;
/** Höchstens so viel mal ihr üblicher Anteil am Tag. Eine ausgefallene Mahlzeit passt noch hinein, bei zweien kommt der Vorschlag für einen Snack. */
const DECKEL = 1.6;
const BOX_MIN = 0.7, BOX_MAX = 1.3;

const HAUPT = {
  1: ['mittag'],
  2: ['mittag', 'abend'],
  3: ['fruehstueck', 'mittag', 'abend'],
  4: ['fruehstueck', 'fruehstueck2', 'mittag', 'abend'],
  5: ['fruehstueck', 'fruehstueck2', 'mittag', 'abend', 'abend2'],
};
const NAMEN = { fruehstueck: 'Frühstück', fruehstueck2: '2. Frühstück', mittag: 'Mittag', abend: 'Abend', abend2: 'Spät' };
const artVon = (id) => id.replace(/\d+$/, '');
/** Snacks gibt es beliebig viele: snack, snack2, snack3 und so weiter */
const PLATZ = /^(fruehstueck2?|mittag|abend2?|snack([2-9]|[1-9]\d{1,2})?)$/;
const platzInfo = (id) => ({ id, art: artVon(id), name: NAMEN[id] || 'Snack', haupt: artVon(id) !== 'snack' });
const snackNr = (id) => Number(id.slice(5) || 1);
/** Reihenfolge am Tag: erst die Mahlzeiten, dann die Snacks */
const rang = (id) => (artVon(id) === 'snack' ? 100 + snackNr(id) : Object.keys(NAMEN).indexOf(id));

/** Mahlzeitenplätze eines Tages. @returns {{id: string, art: string, name: string, haupt: boolean}[]} */
export function plaetzeFuer(profil) {
  const haupt = HAUPT[Math.min(5, Math.max(1, profil.mahlzeiten || 3))];
  const snacks = Array.from({ length: profil.snacks || 0 }, (_, i) => (i ? `snack${i + 1}` : 'snack'));
  return [...haupt, ...snacks].map(platzInfo);
}

/** Datum als JJJJ-MM-TT in Ortszeit. */
export function alsDatum(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const tagNr = (datum) => Math.round(Date.UTC(+datum.slice(0, 4), +datum.slice(5, 7) - 1, +datum.slice(8, 10)) / 864e5);
/** Ganze Tage von a bis b, negativ wenn b davor liegt. */
export const tageZwischen = (a, b) => tagNr(b) - tagNr(a);
/** Datum n Tage später. */
export const plusTage = (datum, n) => new Date((tagNr(datum) + n) * 864e5).toISOString().slice(0, 10);
/** Wochentag wie Date.getDay: 0 = Sonntag. */
export const wochentag = (datum) => (((tagNr(datum) + 4) % 7) + 7) % 7;

/**
 * Leerer Tag. Status je Platz: 'offen' (karte = Vorschlag), 'gewaehlt' (Gericht und Variante stehen fest), 'gegessen' (auch die Mengen).
 * Bis zum Essen gleichen die Mengen gewählter Mahlzeiten den Tag mit aus, außer den von Hand gesetzten in hand {zutat: g roh}.
 * karte = {gericht, variante, gramm: {zutat: g roh}} oder, wenn topf gesetzt ist, {gericht, variante, gegart: g}.
 * Auswärts, Produkt oder ausgelassen: {gericht: null, fremd: {art, titel, symbol, gramm, werte}}; zählt immer fest.
 */
export function neuerTag(profil, datum) {
  return { datum, plaetze: plaetzeFuer(profil).map((p) => ({ id: p.id, status: 'offen', karte: null, topf: null, gast: null, hand: null, weg: [] })) };
}

/** Passt einen gespeicherten Tag an geänderte Mahlzeitenzahl an. Gewähltes und Gegessenes bleibt erhalten. */
export function gleicheTagAn(tag, profil) {
  const soll = [...plaetzeFuer(profil).map((p) => p.id), ...(tag.dazu || [])];
  const alt = new Map(tag.plaetze.map((p) => [p.id, p]));
  const bleibt = tag.plaetze.filter((p) => !soll.includes(p.id) && p.status !== 'offen').map((p) => p.id);
  const reihe = [...new Set([...soll, ...bleibt])].sort((a, b) => rang(a) - rang(b));
  tag.plaetze = reihe.map((id) => alt.get(id) || { id, status: 'offen', karte: null, topf: null, gast: null, hand: null, weg: [] });
  return tag;
}

/** Ausschlüsse zweier Personen zusammen; die strengere Ernährungsform gilt. */
export function gemeinsam(a, b) {
  if (!b) return a;
  const liste = (k) => [...new Set([...(a[k] || []), ...(b[k] || [])])];
  const form = FORM_RANG[Math.max(FORM_RANG.indexOf(a.form || 'alles'), FORM_RANG.indexOf(b.form || 'alles'))];
  return { form, nichtVertragen: liste('nichtVertragen'), nichtMag: liste('nichtMag'), nichtFrei: liste('nichtFrei'), streng: !!b.nichtVertragen?.length };
}

/** Lieblingskachel -> trifft sie auf diese Zutat zu? */
/** „Gesünder essen“: mehr Gemüse, Vollkorn, Hülsenfrüchte, Nüsse und Fisch, weniger Wurst und rotes Fleisch (DGE-Empfehlungen). Bonus in Punkten der Zielfunktion. */
export function gesundWert(g, vorrat) {
  const z = [...g.komponenten, ...(g.varianten?.[0]?.komponenten || [])].filter((x) => !x.optional && x.standard > 0).map((x) => [x.zutat, vorrat.zutaten[x.zutat]]), hat = (t) => z.some(([, v]) => v.tags.includes(t));
  const gruen = Math.min(3, new Set(z.filter(([, v]) => v.markt === 'gemuese' || v.markt === 'obst').map(([id]) => id)).size);
  return gruen * 0.02 + (hat('vollkorn') ? 0.03 : 0) + (hat('huelsenfrucht') ? 0.03 : 0) + (hat('fisch') || hat('nuesse') ? 0.02 : 0) - (z.some(([id]) => id === 'kochschinken' || id === 'putenaufschnitt') ? 0.06 : 0) - (hat('rind') || hat('schwein') ? 0.03 : 0);
}
const GERN = {
  haehnchen: (id) => id === 'haehnchen',
  rind: (id, z) => z.tags.includes('rind'),
  fisch_gern: (id, z) => z.tags.includes('fisch') || z.tags.includes('meeresfruechte'),
  eier: (id) => id === 'ei',
  kaese: (id) => ['feta', 'mozzarella', 'mozzarella_light', 'parmesan', 'gouda', 'bergkaese', 'huettenkaese'].includes(id),
  huelsenfruechte: (id, z) => z.tags.includes('huelsenfrucht'),
  kartoffeln: (id) => id === 'kartoffel' || id === 'suesskartoffel',
  pasta: (id) => /^(nudeln|reisnudeln|gnocchi)/.test(id),
  reis: (id) => /^(reis|reis_vollkorn|risottoreis)$/.test(id),
  haferflocken: (id) => id === 'haferflocken',
  gemuese: (id, z) => z.markt === 'gemuese',
  obst: (id, z) => z.markt === 'obst',
};

/** Kleine feste Zufallszahl 0 bis 1 aus Text, damit die Tage verschieden beginnen. */
function streu(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const nurKern = (w) => Object.fromEntries(KERN.map((k) => [k, w[k] || 0]));
const mal = (w, f) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v * f]));

/**
 * Planer für ein Profil. Bei geändertem Profil oder Mitesser neu erstellen.
 * kontext (bei jedem Aufruf): {verlauf: [{datum, gericht}], toepfe: Topf[], tage: {datum: tag}, geschmack: {gericht: Zahl}, vorliebe?: (gericht, platzId, datum) => Zahl,
 *   filter?: (datum) => {zeit, onepot, nurDa}, zuHause?: (zutat) => g, budget?: € je Woche, preis?: (zutat) => € je kg}
 * @param {{db: object, vorrat: object, gerichte: object[], profil: object, mitesser?: object[], naehrstoffe?: object}} p naehrstoffe: baueNaehrstoffe(); ohne zählen nur Kalorien, Makros und Ballaststoffe
 */
export function erstellePlaner({ db, vorrat, gerichte, profil, mitesser = [], naehrstoffe = null }) {
  const nachId = new Map(gerichte.map((g) => [g.id, g]));
  const plaetze = { has: (id) => PLATZ.test(id), get: platzInfo };
  const ziele = profil.ziele;
  const merkerPassend = new Map(), merkerMahlzeit = new Map();

  const gastVon = (id) => (id ? mitesser.find((m) => m.id === id) || null : null);

  /** Passende Varianten eines Gerichts für mich und, falls gesetzt, den Gast. */
  const passendFuer = (gericht, gastId) => {
    const schluessel = `${gericht}|${gastId || ''}`;
    if (!merkerPassend.has(schluessel)) merkerPassend.set(schluessel, passend(nachId.get(gericht), gemeinsam(profil, gastVon(gastId)), vorrat));
    return merkerPassend.get(schluessel);
  };
  /** Variante einer Karte. Altes, das heute nicht mehr passt (neue Unverträglichkeit), bleibt zum Nachsehen lesbar. */
  const varianteVon = (karte, gastId) => passendFuer(karte.gericht, gastId).varianten.find((v) => v.id === karte.variante) || varianten(nachId.get(karte.gericht)).find((v) => v.id === karte.variante);
  const erlaubtKarte = (karte, gastId) => nachId.has(karte.gericht) && passendFuer(karte.gericht, gastId).varianten.some((v) => v.id === karte.variante);
  /** Darf ich aus dem Topf noch essen? Nach geänderten Unverträglichkeiten vielleicht nicht. */
  const erlaubt = (topf) => erlaubtKarte(topf, topf.gast);

  /** Offene Mahlzeit für den Optimierer, auf die Kernnährstoffe gekürzt (rund zehnmal schneller). */
  const mahlzeit = (platzId, gericht, gastId) => {
    const p = plaetze.get(platzId), schluessel = `${gericht}|${gastId || ''}|${p.haupt}`;
    if (!merkerMahlzeit.has(schluessel)) {
      const m = alsMahlzeit(db, vorrat, '', p.haupt, passendFuer(gericht, gastId).varianten);
      for (const v of m.varianten) for (const k of v.komponenten) k.proGramm = nurKern(k.proGramm);
      merkerMahlzeit.set(schluessel, m);
    }
    return { ...merkerMahlzeit.get(schluessel), id: platzId };
  };
  /** Wie mahlzeit, aber nur mit dem, was zu Hause ist. Ohne Varianten, wenn es nicht reicht. */
  const ausVorrat = (platzId, gericht, gastId, k) => {
    const m = mahlzeit(platzId, gericht, gastId), f = gastId ? 2 : 1, liste = passendFuer(gericht, gastId).varianten;
    return { ...m, varianten: m.varianten.map((v) => {
      const roh = liste.find((x) => x.id === v.id).komponenten, komponenten = v.komponenten.map((x, i) => { const e = begrenze(roh[i], k.zuHause(x.id) / f); return e && { ...x, ...e }; });
      return komponenten.every(Boolean) ? { ...v, komponenten } : null;
    }).filter(Boolean) };
  };
  const filterVon = (tag, k) => k.filter?.(tag.datum) || null;
  /** Karte für einen Platz unter dem Filter des Tages oder null */
  const kochbar = (g, p, tag, k) => {
    const f = filterVon(tag, k);
    if (g.weg || !geraeteReichen(g, profil.geraete) || !passtFilter(g, f) || !passendFuer(g.id, p.gast).varianten.length) return null;
    const m = f?.nurDa ? ausVorrat(p.id, g.id, p.gast, k) : mahlzeit(p.id, g.id, p.gast);
    return m.varianten.length ? m : null;
  };
  const summeAnteile = plaetzeFuer(profil).reduce((s, p) => s + ANTEIL[p.art], 0);
  const preisVonGramm = (gramm, k) => Object.entries(gramm).reduce((s, [id, g]) => s + (g * k.preis(id)) / 1000, 0);
  /** Geschätzte Kosten eines Platzes in €, samt Gast. Auswärtiges: null */
  const kosten = (p, k) => {
    if (!p.karte || p.karte.fremd) return null;
    const t = p.topf ? topfVon(p.topf, k) : null;
    return zutaten(p, p.id, k).reduce((s, x) => s + (x.kochen * k.preis(x.zutat)) / 1000, 0) / (t ? t.portionen : 1);
  };

  const werteKarte = (karte, gastId) => werteVon(db, vorrat, varianteVon(karte, gastId), karte.gramm);

  // ---------- Vorkochen ----------
  /** Fest verplante Portionen. Bloße Vorschläge belegen keine Box. */
  const belegt = (topf, tage) => Object.values(tage).flatMap((t) => t.plaetze.filter((p) => p.topf === topf.id && p.status !== 'offen').map((p) => ({ datum: t.datum, platz: p })));
  /** Mein Anteil im Topf, gegart in g. Gewogen zählt der ganze Topf, der Gast bekommt seinen geschätzten Anteil. */
  const topfIch = (topf) => (topf.gewogen ? (topf.gewogen * topf.schaetz.ich) / (topf.schaetz.ich + topf.schaetz.gast) : topf.schaetz.ich);
  const topfGast = (topf) => (topf.gewogen ? topf.gewogen - topfIch(topf) : topf.schaetz.gast);

  /** Was im Topf ist: Rest, freie Portionen, Größe einer gleichmäßigen Portion. */
  const topfStand = (topf, tage) => {
    const alle = belegt(topf, tage), weg = alle.filter((b) => b.platz.status === 'gegessen');
    const gegessen = weg.reduce((s, b) => s + b.platz.karte.gegart, 0);
    const rest = Math.max(0, topfIch(topf) - gegessen), uebrig = topf.portionen - weg.length;
    return { rest, uebrig, frei: topf.leer ? 0 : topf.portionen - alle.length, verplant: alle.length - weg.length, portion: uebrig > 0 ? rest / uebrig : 0, portionGast: topfGast(topf) / topf.portionen, gastId: topf.gast, bis: plusTage(topf.gekocht, topf.tage) };
  };
  /** Geht die Box an diesem Tag? 'ja' | 'frost' (nur eingefroren) | 'nein' */
  const topfGeht = (topf, datum) => {
    const d = tageZwischen(topf.gekocht, datum);
    if (d < 0) return 'nein';
    return d <= topf.tage ? 'ja' : topf.einfrieren && d <= 90 ? 'frost' : 'nein';
  };
  const topfProGramm = (topf) => mal(topf.werte, 1 / topfIch(topf));
  const topfMahlzeit = (platzId, topf, tage) => {
    const s = topfStand(topf, tage), schritt = 10, std = Math.max(schritt, Math.round(s.portion / schritt) * schritt);
    const max = Math.max(std, Math.min(std * BOX_MAX, s.rest - (s.uebrig - 1) * s.portion * BOX_MIN));
    // Die letzte Portion bleibt nicht als Rest stehen: nach unten nur, wenn noch weitere folgen
    const min = s.uebrig > 1 ? Math.ceil((std * BOX_MIN) / schritt) * schritt : std;
    return { id: platzId, hauptmahlzeit: plaetze.get(platzId).haupt, varianten: [{ id: 'box', komponenten: [{ id: 'box', min, standard: std, max: Math.max(min, max), schritt, proGramm: nurKern(topfProGramm(topf)) }] }] };
  };

  // ---------- Tag rechnen ----------
  const pufferWerte = (datum) => {
    const p = profil.puffer;
    if (!p || !p.aktiv || !p.tage.includes(wochentag(datum))) return null;
    return { kcal: p.kcal, eiweiss: (p.kcal * PUFFER.eiweiss) / 4, fett: (p.kcal * PUFFER.fett) / 9, kh: (p.kcal * PUFFER.kh) / 4, ballaststoffe: 0 };
  };
  const topfVon = (id, k) => k.toepfe.find((t) => t.id === id);
  const werteSlot = (p, k) => (p.karte.fremd ? p.karte.fremd.werte : p.topf ? mal(topfProGramm(topfVon(p.topf, k)), p.karte.gegart) : werteKarte(p.karte, p.gast));

  /** Optimierer-Eingabe: Festes zählt voll, alles noch nicht Gegessene ist verstellbar. ersatz ersetzt einen Platz. */
  const eingabe = (tag, k, ersatz) => {
    const fest = [], offen = [], puffer = pufferWerte(tag.datum);
    if (puffer) fest.push(puffer);
    for (const p of tag.plaetze) {
      if (ersatz && p.id === ersatz.id) { offen.push(ersatz); continue; }
      if (!p.karte) continue;
      if (p.status === 'gegessen' || p.karte.fremd) fest.push(nurKern(werteSlot(p, k)));
      else if (p.topf) offen.push(topfMahlzeit(p.id, topfVon(p.topf, k), k.tage));
      else {
        const eng = filterVon(tag, k)?.nurDa ? ausVorrat(p.id, p.karte.gericht, p.gast, k) : null;
        const m = eng?.varianten.some((v) => v.id === p.karte.variante) ? eng : mahlzeit(p.id, p.karte.gericht, p.gast);
        const varianten = m.varianten.filter((v) => v.id === p.karte.variante);
        // Von Hand gesetzte Mengen bleiben stehen, der Rest der Mahlzeit rechnet weiter mit
        const hand = p.status === 'gewaehlt' ? p.hand || {} : {};
        offen.push({ ...m, varianten: varianten.map((v) => ({ ...v, komponenten: v.komponenten.map((x) => (x.id in hand ? { ...x, min: hand[x.id], max: hand[x.id], standard: hand[x.id] } : x)) })) });
      }
    }
    let z = ziele;
    // Fällt etwas aus oder ist etwas Fremdes dabei, wachsen die übrigen Mahlzeiten im gleichen Verhältnis
    if (tag.plaetze.some((p) => p.karte?.fremd)) {
      const anteil = (id) => ANTEIL[plaetze.get(id).art], rest = z.kcal - fest.reduce((s, w) => s + w.kcal, 0);
      const alle = tag.plaetze.filter((p) => (ersatz && p.id === ersatz.id) || !(p.status === 'gegessen' || p.karte?.fremd)).reduce((s, p) => s + anteil(p.id), 0);
      const je = Math.min(rest / alle, (z.kcal / summeAnteile) * DECKEL), zuviel = rest - je * alle;
      if (zuviel > 1) z = { ...z, kcal: z.kcal - zuviel, fett: Math.max(0, z.fett - (zuviel * 0.4) / 9), kh: Math.max(0, z.kh - (zuviel * 0.6) / 4) };
      if (rest > 0) offen.forEach((m, i) => { offen[i] = { ...m, soll: je * anteil(m.id), varianten: filterVon(tag, k)?.nurDa || m.varianten[0]?.id === 'box' ? m.varianten : m.varianten.map((v) => ({ ...v, komponenten: v.komponenten.map((x) => (x.max > x.min ? { ...x, max: x.max * MEHR } : x)) })) }; });
    }
    return { ziele: z, fest, offen, eiweissProHauptmahlzeit: ziele.eiweissProHauptmahlzeit };
  };

  // ---------- Nährstoffe ----------
  const mikroZiele = naehrstoffe?.ziele(profil);
  const alsTeile = (variante, gramm, faktor = 1) => variante.komponenten.filter((x) => gramm[x.zutat] > 0).map((x) => ({ zutat: x.zutat, name: vorrat.zutaten[x.zutat].name, garart: x.garart, rolle: x.rolle, gramm: gramm[x.zutat] * faktor }));
  /** Meine Portion eines Platzes als Liste von Zutaten (g roh) bzw. Auswärtiges am Stück. */
  const teile = (p, k) => {
    if (!p.karte) return [];
    if (p.karte.fremd) { const f = p.karte.fremd; return f.art === 'aus' ? [] : [{ name: f.titel, werte: f.werte, ohne: f.art === 'produkt' || !!f.teile?.some((t) => !t.code && !t.zutat) }]; }
    if (!p.topf) return alsTeile(varianteVon(p.karte, p.gast), p.karte.gramm);
    const t = topfVon(p.topf, k);
    return alsTeile(varianteVon(t, t.gast), t.gramm, (t.portionen * p.karte.gegart) / topfIch(t));
  };
  /** Fest Geplantes und Gegessenes eines Tages reicht für eine Aussage: mindestens 60 % der Kalorien. */
  const zaehlt = (tag, k) => tag.plaetze.filter((p) => p.karte && p.status !== 'offen').reduce((s, p) => s + werteSlot(p, k).kcal, 0) >= ziele.kcal * 0.6;
  const tagTeile = (tag, k) => tag.plaetze.filter((p) => p.status !== 'offen').flatMap((p) => teile(p, k));
  /** Mittlere Deckung der sechs Tage vor datum, null ohne Daten. */
  const merkerVorher = new WeakMap();
  const vorher = (datum, k) => {
    if (!merkerVorher.has(k)) merkerVorher.set(k, new Map());
    const m = merkerVorher.get(k);
    if (!m.has(datum)) {
      const l = [1, 2, 3, 4, 5, 6].map((n) => k.tage?.[plusTage(datum, -n)]).filter((t) => t && zaehlt(t, k)).map((t) => naehrstoffe.deckung(naehrstoffe.summe(tagTeile(t, k)), mikroZiele));
      m.set(datum, l.length ? l[0].map((_, i) => l.reduce((s, x) => s + x[i], 0) / l.length) : null);
    }
    return m.get(datum);
  };
  /** Zuschlag für eine Karte: Lücken des Tages, wenn sie käme, dazu Kombinationen und Eiweißqualität ihrer Mahlzeit. */
  const qualitaet = (tag, platzId, gericht, r, gastId, k) => {
    if (!naehrstoffe) return 0;
    const summe = naehrstoffe.summe([]), eigene = [];
    for (const p of tag.plaetze) {
      const m = r.mahlzeiten.find((x) => x.id === p.id);
      let l;
      if (p.id === platzId) { l = alsTeile(passendFuer(gericht, gastId).varianten.find((v) => v.id === m.variante), m.gramm); eigene.push(...l); }
      else if (!p.karte) continue;
      else if (m && !p.topf) l = alsTeile(varianteVon(p.karte, p.gast), m.gramm);
      else l = teile(m ? { ...p, karte: { ...p.karte, gegart: m.gramm.box } } : p, k);
      naehrstoffe.summe(l).forEach((x, i) => { summe[i] += x; });
    }
    let s = QUALITAET.luecken * naehrstoffe.luecken(summe, mikroZiele, vorher(tag.datum, k));
    s -= QUALITAET.kombination * Math.max(-1, Math.min(2, naehrstoffe.kombinationen(eigene, passendFuer(gericht, gastId).gewuerze).reduce((a, x) => a + x.gewicht, 0)));
    const e = naehrstoffe.eiweiss(eigene);
    if (plaetze.get(platzId).haupt && e.gesamt >= 10 && e.score !== null) s += QUALITAET.eiweiss * Math.max(0, 1 - e.score);
    return s;
  };
  /**
   * Alles für die Bilanz eines Tages. Vorschläge zählen im Plan mit, im Stand nur Gegessenes.
   * @returns {{naehrstoffe: object[], eiweiss: object, kombinationen: {platz, name, liste}[], teile: object[]}}
   */
  const bilanzTag = (tag, k) => {
    const mahlzeiten = tag.plaetze.filter((p) => p.karte).map((p) => ({ p, teile: teile(p, k), zaehlt: p.status === 'gegessen' })), alle = mahlzeiten.flatMap((m) => m.teile);
    return { naehrstoffe: naehrstoffe.bilanz(mahlzeiten, mikroZiele), eiweiss: naehrstoffe.eiweiss(alle), kombinationen: mahlzeiten.map((m) => ({ platz: m.p.id, name: plaetze.get(m.p.id).name, liste: kombinationen(m.p, k) })).filter((x) => x.liste.length), teile: alle };
  };
  /** Kombinationen eines Platzes */
  const kombinationen = (p, k) => {
    if (!naehrstoffe || !p.karte || p.karte.fremd) return [];
    const t = p.topf ? topfVon(p.topf, k) : null;
    return naehrstoffe.kombinationen(teile(p, k), passendFuer(p.karte.gericht, t ? t.gast : p.gast).gewuerze);
  };
  /**
   * Mittel je Tag über die Tage mit genug Angaben (gewählt oder gegessen).
   * @param {string[]} daten Datumsliste
   * @returns {{tage: {datum, werte: object[]|null}[], zahl: number, naehrstoffe: object[], teile: object[], eiweiss: object}} naehrstoffe: plan = Mittel je Tag
   */
  const bilanzWoche = (daten, k) => {
    const tage = daten.map((datum) => { const t = k.tage[datum], gilt = t && zaehlt(t, k), l = gilt ? tagTeile(t, k) : []; return { datum, teile: l, werte: gilt ? naehrstoffe.bilanz([{ teile: l, zaehlt: true }], mikroZiele) : null }; });
    const voll = tage.filter((t) => t.werte), n = Math.max(1, voll.length), alle = voll.flatMap((t) => t.teile);
    const werte = naehrstoffe.bilanz([{ teile: alle, zaehlt: true }], mikroZiele).map((x) => ({ ...x, stand: x.stand / n, plan: x.plan / n }));
    const makros = Object.fromEntries(KERN.map((m) => [m, voll.reduce((s, t) => s + (pufferWerte(t.datum)?.[m] || 0) + k.tage[t.datum].plaetze.filter((p) => p.karte && p.status !== 'offen').reduce((x, p) => x + (werteSlot(p, k)[m] || 0), 0), 0) / n]));
    return { tage: tage.map(({ datum, werte }) => ({ datum, werte })), zahl: voll.length, makros, naehrstoffe: werte, teile: alle, eiweiss: naehrstoffe.eiweiss(alle) };
  };

  /**
   * Makros im Einzelnen, Mittel je Tag. Ein Datum: alles Geplante, auch Vorschläge; sonst nur volle Tage wie in bilanzWoche.
   * @returns {{werte: object, mindestens: object, mahlzeiten: {id, name, kcal}[], quellen: (id: string) => object[]}}
   */
  const makroDetail = (daten, k, einzeln) => {
    const tage = daten.map((d) => k.tage[d]).filter((t) => t && (einzeln || zaehlt(t, k))), n = Math.max(1, tage.length);
    const slots = tage.flatMap((t) => {
      const puffer = t.ohnePuffer ? null : pufferWerte(t.datum);
      return [...t.plaetze.filter((p) => p.karte && (einzeln || p.status !== 'offen')).map((p) => ({ id: p.id, name: plaetze.get(p.id).name, teile: teile(p, k) })), ...(puffer ? [{ id: 'puffer', name: 'Puffer', teile: [{ name: 'Puffer', werte: puffer, ohne: true }] }] : [])];
    });
    const alle = slots.flatMap((s) => s.teile), f = naehrstoffe.fein(alle), je = new Map();
    for (const s of slots) { const snack = artVon(s.id) === 'snack', id = snack ? 'snack' : s.id, m = je.get(id) || { id, name: snack ? 'Snacks' : s.name, kcal: 0 }; m.kcal += naehrstoffe.fein(s.teile).werte.kcal / n; je.set(id, m); }
    return { werte: Object.fromEntries(Object.entries(f.werte).map(([x, w]) => [x, w / n])), mindestens: f.mindestens, mahlzeiten: [...je.values()], quellen: (id) => naehrstoffe.makroQuellen(alle, id).map((q) => ({ ...q, wert: q.wert / n })) };
  };
  /** Makros eines vollen Tages oder null */
  const makrosVon = (datum, k) => { const t = k.tage[datum]; return t && zaehlt(t, k) ? uebersicht({ ...t, plaetze: t.plaetze.filter((p) => p.status !== 'offen') }, k).plan : null; };

  const rechneMengen = (tag, k) => {
    const r = optimiere(eingabe(tag, k));
    for (const m of r.mahlzeiten) {
      const p = tag.plaetze.find((x) => x.id === m.id);
      if (p.topf) p.karte.gegart = m.gramm.box;
      else p.karte.gramm = m.gramm;
    }
    return r;
  };

  /** Vorliebe, Abwechslung und Kochzeit als Zuschlag auf die Zielfunktion. Kleiner ist besser. */
  const zuschlag = (g, tag, platzId, k) => {
    const gern = profil.gern || [], zutaten = [...g.komponenten, ...(g.varianten || []).flatMap((v) => v.komponenten)];
    let s = streu(`${tag.datum}|${platzId}|${g.id}`) * 0.05;
    if (g.kueche.some((x) => gern.includes(x))) s -= 0.04;
    if (profil.gesund) s -= gesundWert(g, vorrat);
    const treffer = gern.filter((x) => GERN[x] && zutaten.some((z) => !z.optional && GERN[x](z.zutat, vorrat.zutaten[z.zutat]))).length;
    s -= Math.min(treffer, 2) * 0.03;
    s -= Math.max(-5, Math.min(5, (k.geschmack || {})[g.id] || 0)) * 0.03;
    // Gelerntes über Zutaten, Arten und Küchen, auch für Gerichte, die noch nie dran waren
    if (k.vorliebe) s -= k.vorliebe(g, platzId, tag.datum);
    if (profil.kochzeit && g.zeit > profil.kochzeit) s += Math.min(0.2, 0.15 * (g.zeit / profil.kochzeit - 1));
    for (const v of k.verlauf || []) {
      const d = Math.abs(tageZwischen(v.datum, tag.datum));
      if (v.gericht === g.id && v.datum !== tag.datum && d <= 4) s += 0.05 * (5 - d);
    }
    // Nicht zweimal am Tag dieselbe Hauptzutat
    const haupt = (x) => x.komponenten.concat(x.varianten?.[0]?.komponenten || []).filter((z) => z.rolle === 'eiweiss' && z.standard > 0).map((z) => z.zutat);
    const heute = new Set(tag.plaetze.filter((p) => p.id !== platzId && p.karte?.gericht).flatMap((p) => haupt(nachId.get(p.karte.gericht))));
    if (haupt(g).some((z) => heute.has(z))) s += 0.06;
    const pflicht = zutaten.filter((z) => !z.optional && z.standard > 0);
    // Verderbliche Reste zuerst verbrauchen
    if (k.reste?.size) s -= Math.min(2, new Set(pflicht.filter((z) => k.reste.has(z.zutat)).map((z) => z.zutat)).size) * 0.05;
    // Was schon da oder eingeplant ist, hält die Einkaufsliste kurz
    if (k.da?.size && pflicht.length) s -= QUALITAET.da * (pflicht.filter((z) => k.da.has(z.zutat)).length / pflicht.length);
    // Später im Zeitraum eher Haltbares: eingekauft wird am Tag kauftag
    if (k.kauftag && k.haltbar) {
      const d = tageZwischen(k.kauftag, tag.datum), kurz = Math.min(...pflicht.map((z) => k.haltbar(z.zutat)));
      if (d > kurz) s += Math.min(0.2, 0.06 * (d - kurz));
    }
    return s;
  };

  /** Eigene und echte Rezepte (mit Quelle) zuerst. Nicht, wenn sie in den drei Tagen davor oder danach dran sind oder abgelehnt wurden. */
  const vorrang = (g, tag, k) => !!(g.eigen || g.quelle) && ((k.geschmack || {})[g.id] || 0) >= 0 && !(k.verlauf || []).some((v) => v.gericht === g.id && v.datum !== tag.datum && Math.abs(tageZwischen(v.datum, tag.datum)) <= 3);

  /**
   * Kartenstapel eines offenen Platzes, beste zuerst. Boxen aus dem Vorrat liegen oben.
   * nur: auf diese Gerichte beschränken.
   * @returns {{gericht, variante, gramm?, topf?, gegart?, punkte: number}[]}
   */
  // Dieselbe Aufgabe kommt beim Vorschlagen und gleich danach beim Stapel wieder: Ergebnis merken
  const geloest = new Map();
  const loese = (e) => {
    const s = JSON.stringify(e); let r = geloest.get(s);
    if (!r) { if (geloest.size > 2000) geloest.clear(); r = optimiere(e); geloest.set(s, r); }
    return r;
  };
  const stapel = (tag, platzId, k, nur = null) => {
    const p = tag.plaetze.find((x) => x.id === platzId), art = plaetze.get(platzId).art;
    const heute = new Set(tag.plaetze.filter((x) => x.id !== platzId && x.karte && x.status !== 'offen').map((x) => x.karte.gericht));
    const vorschlaege = new Set(tag.plaetze.filter((x) => x.id !== platzId && x.karte && x.status === 'offen').map((x) => x.karte.gericht));
    const karten = [];
    for (const t of k.toepfe) {
      const s = topfStand(t, k.tage), g = nachId.get(t.gericht);
      if (!g || t.leer || !erlaubt(t) || p.gast || s.frei < 1 || tag.plaetze.some((x) => x.id !== platzId && x.topf === t.id) || topfGeht(t, tag.datum) !== 'ja' || !g.mahlzeit.includes(art) || p.weg.includes(t.id)) continue;
      const m = topfMahlzeit(platzId, t, k.tage), r = optimiere(eingabe(tag, k, m)).mahlzeiten.find((x) => x.id === platzId);
      karten.push({ gericht: t.gericht, variante: t.variante, topf: t.id, gegart: r.gramm.box, punkte: -10 + tageZwischen(tag.datum, s.bis) });
    }
    for (const g of gerichte) {
      if ((nur && !nur.has(g.id)) || !g.mahlzeit.includes(art) || heute.has(g.id) || p.weg.includes(g.id)) continue;
      const moeglich = kochbar(g, p, tag, k); if (!moeglich) continue;
      const r = loese(eingabe(tag, k, moeglich)), m = r.mahlzeiten.find((x) => x.id === platzId);
      karten.push({ gericht: g.id, variante: m.variante, gramm: { ...m.gramm }, punkte: r.j + (r.imRahmen ? 0 : QUALITAET.rahmen) + zuschlag(g, tag, platzId, k) + qualitaet(tag, platzId, g.id, r, p.gast, k) + (vorschlaege.has(g.id) ? 0.1 : vorrang(g, tag, k) ? -(g.eigen ? QUALITAET.eigen : QUALITAET.quelle) : 0) + (k.budget ? teuer(preisVonGramm(m.gramm, k), ((k.budget / 7) * ANTEIL[art]) / summeAnteile) : 0) });
    }
    return karten.sort((a, b) => a.punkte - b.punkte);
  };

  /** Bis zu fünf Gerichte, die schneller gehen als das gewählte, ähnlichste Zutaten zuerst. @returns {object[]} Karten mit zeit */
  const schneller = (tag, platzId, k) => {
    const p = tag.plaetze.find((x) => x.id === platzId), g = nachId.get(p.karte?.gericht); if (!g || p.topf) return [];
    const jetzt = varianteVon(p.karte, p.gast).komponenten;
    return stapel(tag, platzId, k).filter((c) => !c.topf && c.gericht !== g.id && nachId.get(c.gericht).zeit <= g.zeit - 5)
      .map((c) => ({ ...c, zeit: nachId.get(c.gericht).zeit, gleich: aehnlich(jetzt, varianteVon(c, p.gast).komponenten) })).sort((a, b) => b.gleich - a.gleich || a.punkte - b.punkte).slice(0, 5);
  };

  /** Legt eine Karte aus dem Stapel als Vorschlag auf den Platz. */
  const legeVor = (p, karte) => {
    p.karte = karte ? (karte.topf ? { gericht: karte.gericht, variante: karte.variante, gegart: karte.gegart } : { gericht: karte.gericht, variante: karte.variante, gramm: { ...karte.gramm } }) : null;
    p.topf = karte?.topf || null;
  };

  /**
   * Schlägt alle offenen Plätze neu vor und rechnet die Mengen. ohne: dieser Platz behält seinen Vorschlag.
   * Verändert tag.
   */
  const schlageVor = (tag, k, ohne = null) => {
    const offen = tag.plaetze.filter((p) => p.status === 'offen' && !(p.id === ohne && p.karte));
    for (const p of offen) {
      if (p.karte && !p.topf && kochbar(nachId.get(p.karte.gericht), p, tag, k)?.varianten.some((v) => v.id === p.karte.variante)) continue;
      const art = plaetze.get(p.id).art, schon = new Set(tag.plaetze.filter((x) => x.karte).map((x) => x.karte.gericht));
      const l = gerichte.filter((g) => g.mahlzeit.includes(art) && !p.weg.includes(g.id) && !schon.has(g.id) && kochbar(g, p, tag, k)).map((g) => ({ g, s: zuschlag(g, tag, p.id, k) })).sort((a, b) => a.s - b.s);
      p.topf = null;
      p.karte = l.length ? { gericht: l[0].g.id, variante: kochbar(l[0].g, p, tag, k).varianten[0].id, gramm: {} } : null;
    }
    // Erst alles, dann nur noch die besten 30 je Platz gegeneinander
    const beste = new Map();
    for (let runde = 0; runde < (offen.length > 1 ? 3 : 1); runde++) for (const p of offen) {
      const l = stapel(tag, p.id, k, beste.get(p.id));
      if (!runde) beste.set(p.id, new Set([...l.slice(0, 30).map((c) => c.gericht), ...l.filter((c) => nachId.get(c.gericht).eigen || nachId.get(c.gericht).quelle).map((c) => c.gericht)]));
      legeVor(p, l[0]);
    }
    return rechneMengen(tag, k);
  };

  /** Summen des Tages aus allen Plätzen. stand: nur Gegessenes, plan: alles samt Vorschlägen und Puffer. */
  const uebersicht = (tag, k) => {
    const werte = (l) => summe([{ kcal: 0, eiweiss: 0, fett: 0, kh: 0, ballaststoffe: 0 }, ...l.map((p) => werteSlot(p, k))]);
    const puffer = pufferWerte(tag.datum);
    const mit = tag.plaetze.filter((p) => p.karte);
    const plan = werte(mit);
    if (puffer) for (const n of KERN) plan[n] += puffer[n];
    const ziel = ziele, ab = (n) => Math.abs(plan[n] / ziel[n] - 1);
    return { ziele: ziel, plan, stand: werte(mit.filter((p) => p.status === 'gegessen')), puffer: puffer ? puffer.kcal : 0, imRahmen: ab('kcal') <= 0.05 && ['eiweiss', 'fett', 'kh'].every((n) => ab(n) <= 0.1) };
  };

  /** kcal, die an einem Tag mit Ausgelassenem oder Fremdem trotz größerer Portionen fehlen; 0 unter 7 % des Ziels. Dann lohnt ein Snack. */
  const luecke = (tag, k) => {
    if (!tag.plaetze.some((p) => p.karte?.fremd) || tag.plaetze.some((p) => !p.karte)) return 0;
    const u = uebersicht(tag, k), f = u.ziele.kcal - u.plan.kcal; return f >= u.ziele.kcal * 0.07 ? Math.round(f) : 0;
  };
  /** Legt einen weiteren Snackplatz an. @returns {string} id */
  const snackDazu = (tag) => {
    let n = 1; while (tag.plaetze.some((p) => p.id === (n > 1 ? `snack${n}` : 'snack'))) n++; const id = n > 1 ? `snack${n}` : 'snack';
    tag.dazu = [...(tag.dazu || []), id]; gleicheTagAn(tag, profil); return id;
  };

  /** Nimmt einen Snack heraus. Die übrigen rücken auf, damit kein dazugelegter Platz leer zurückbleibt. Verändert tag. */
  const snackWeg = (tag, id) => {
    const l = tag.plaetze.filter((p) => artVon(p.id) === 'snack'), i = l.findIndex((p) => p.id === id); if (i < 0) return;
    const leer = { status: 'offen', karte: null, topf: null, gast: null, hand: null, weg: [] }, rest = l.filter((p) => p.id !== id).map(({ id: _, ...p }) => p), neu = l.map((p, n) => ({ id: p.id, ...(rest[n] || leer) }));
    const letzter = neu.at(-1).id; if (tag.dazu?.includes(letzter)) { neu.pop(); tag.dazu = tag.dazu.filter((x) => x !== letzter); }
    tag.plaetze = [...tag.plaetze.filter((p) => artVon(p.id) !== 'snack'), ...neu];
  };

  // ---------- Anzeige und Kochen ----------
  const gastAnteil = (gast, platzId) => {
    const alle = plaetzeFuer(profil).map((p) => ANTEIL[p.art]);
    return (gesamtbedarf({ sport: [], ...gast }) * ANTEIL[plaetze.get(platzId).art]) / alle.reduce((a, b) => a + b, 0);
  };
  /** Portion des Gasts: übliche Mischung des Gerichts, auf seinen Bedarf für diese Mahlzeit gebracht. */
  const gastGramm = (karte, gastId, platzId, faktor = 1) => {
    const v = varianteVon(karte, gastId), f = gastAnteil(gastVon(gastId), platzId) / werteVon(db, vorrat, v).kcal;
    return Object.fromEntries(v.komponenten.map((x) => {
      if (x.rolle === 'wuerze') return [x.zutat, x.standard];
      const g = Math.max(x.min * 0.5, Math.min(x.max * 1.3, Math.round((x.standard * f) / x.schritt) * x.schritt));
      return [x.zutat, faktor === 1 || g <= 0 ? g : Math.max(x.schritt, Math.round((g * faktor) / x.schritt) * x.schritt)];
    }));
  };
  const gegart = (x, g) => komponente(db, { code: vorrat.zutaten[x.zutat].code, garart: x.garart, gramm: g }).grammGegart;
  /** Fertiges Gewicht einer Mischung {zutat: g roh} */
  const masseVon = (v, m) => v.komponenten.reduce((s, x) => s + gegart(x, m[x.zutat] || 0), 0);
  /** Von Hand verschobene Gastmenge, gilt nur für dasselbe Gericht */
  const faktorVon = (p) => (p.gastMenge && p.gastMenge.gericht === p.karte?.gericht ? p.gastMenge.faktor : 1);
  /** Teller des Gasts in g fertig: {wert, basis (ohne Verschieben), kcal} oder null */
  const gastTeller = (p, platzId, k) => {
    const t = p.topf ? topfVon(p.topf, k) : null, karte = t ? { gericht: t.gericht, variante: t.variante, gramm: t.gramm } : p.karte, gastId = t ? t.gast : p.gast;
    if (!gastId || !karte?.gericht) return null;
    const v = varianteVon(karte, gastId), basis = masseVon(v, gastGramm(karte, gastId, platzId));
    const m = t ? t.gastGramm : gastGramm(karte, gastId, platzId, faktorVon(p));
    return { wert: masseVon(v, m), basis, kcal: werteVon(db, vorrat, v, m).kcal };
  };
  /** Gastmenge eines Topfs neu, faktor zur geschätzten Menge. Verändert topf. */
  const setzeGastTopf = (topf, faktor, platzId) => {
    if (!topf.gast) return;
    const karte = { gericht: topf.gericht, variante: topf.variante, gramm: topf.gramm }, v = varianteVon(karte, topf.gast);
    topf.gastGramm = gastGramm(karte, topf.gast, platzId, faktor); topf.gastFaktor = faktor;
    topf.schaetz = { ...topf.schaetz, gast: masseVon(v, topf.gastGramm) * topf.portionen };
  };

  /**
   * Zutatenzeilen zum Kochen und Anrichten. Bei Boxen gelten die Mengen des ganzen Topfs.
   * @returns {{zutat, name, rolle, kochen: g roh gesamt, ich: g gegart auf meinem Teller, gast: g gegart|null, min, max, schritt, roh: g roh meine Portion}[]}
   */
  const zutaten = (p, platzId, k) => {
    const topf = p.topf ? topfVon(p.topf, k) : null;
    const gastId = topf ? topf.gast : p.gast, gramm = topf ? topf.gramm : p.karte.gramm, n = topf ? topf.portionen : 1;
    const gast = topf ? topf.gastGramm : gastId ? gastGramm(p.karte, gastId, platzId, faktorVon(p)) : null;
    const teil = topf ? p.karte.gegart / (topfIch(topf) / n) : 1;
    return varianteVon(p.karte, gastId).komponenten.map((x) => ({
      zutat: x.zutat, name: zutatName(vorrat, x), rolle: x.rolle, laktosefrei: !!x.laktosefrei, min: Math.min(x.min, gramm[x.zutat] ?? x.min), max: Math.max(x.max, gramm[x.zutat] || 0), schritt: x.schritt, roh: gramm[x.zutat] || 0,
      kochen: ((gramm[x.zutat] || 0) + (gast ? gast[x.zutat] || 0 : 0)) * n, ich: gegart(x, gramm[x.zutat] || 0) * teil, gast: gast ? gegart(x, gast[x.zutat] || 0) : null,
    })).filter((z) => z.kochen > 0 || z.max > 0);
  };

  /** Auffällige Änderungen gegenüber der üblichen Portion, höchstens zwei: [{zutat, name, stueck, ganz, gramm: +40}]. */
  const unterschied = (karte, gastId) => {
    if (!karte.gramm) return [];
    return varianteVon(karte, gastId).komponenten
      .filter((x) => !['wuerze', 'fett', 'topping'].includes(x.rolle) && x.standard > 0)
      .map((x) => ({ zutat: x.zutat, name: zutatName(vorrat, x), stueck: vorrat.zutaten[x.zutat]?.stueck ?? null, ganz: !!vorrat.zutaten[x.zutat]?.ganz, gramm: karte.gramm[x.zutat] - x.standard, anteil: Math.abs(karte.gramm[x.zutat] / x.standard - 1) }))
      .filter((x) => x.anteil >= 0.2).sort((a, b) => b.anteil - a.anteil).slice(0, 2).map(({ zutat, name, stueck, ganz, gramm }) => ({ zutat, name, stueck, ganz, gramm }));
  };

  /** Anteil der üblichen Portion in Prozent, nach Kalorien */
  const portion = (karte, gastId) => { const v = varianteVon(karte, gastId), s = werteVon(db, vorrat, v).kcal; return s > 0 ? (100 * werteVon(db, vorrat, v, karte.gramm).kcal) / s : 100; };
  /** Mengen der ganzen Mahlzeit im gleichen Verhältnis: {zutat: g}. Gewürze wie Salz gehen mit, gerundet wird auf den Schritt der Zutat. */
  const skaliere = (karte, gastId, gramm, f) => Object.fromEntries(varianteVon(karte, gastId).komponenten.filter((x) => gramm[x.zutat] > 0).map((x) => [x.zutat, Math.max(Math.min(x.schritt, gramm[x.zutat]), Math.round((gramm[x.zutat] * f) / x.schritt) * x.schritt)]));

  /** Name und Eckdaten einer Karte oder eines Platzes. */
  const beschreibe = (karte, { gast = null, topf = null } = {}, k = null) => {
    if (karte.fremd) { const f = karte.fremd; return { id: 'fremd', fremd: true, titel: f.titel, vorhanden: [], zeit: 0, kueche: [], mealprep: { tage: 0, einfrieren: false }, variante: '', varianten: [], werte: f.werte, gramm: f.gramm, aus: f.art === 'aus', frei: !!f.frei, teile: f.teile || null, symbol: f.symbol, hauptzutaten: f.symbol ? [f.symbol] : [] }; }
    const g = nachId.get(karte.gericht), t = topf ? topfVon(topf, k) : null, v = varianteVon(karte, t ? t.gast : gast);
    const gramm = t ? t.gramm : karte.gramm;
    const da = [...v.komponenten.filter((x) => gramm[x.zutat] > 0).map((x) => x.zutat), ...passendFuer(g.id, t ? t.gast : gast).gewuerze];
    const werte = t ? mal(topfProGramm(t), karte.gegart) : werteKarte(karte, gast);
    return { id: g.id, titel: titel(g, da), vorhanden: da, zeit: g.zeit, onepot: g.onepot === true, kueche: g.kueche, mealprep: g.mealprep, variante: v.name, varianten: passendFuer(g.id, t ? t.gast : gast).varianten.map((x) => ({ id: x.id, name: x.name })), werte, hauptzutaten: v.komponenten.filter((x) => gramm[x.zutat] > 0 && x.rolle !== 'wuerze' && x.rolle !== 'fett').map((x) => x.zutat) };
  };

  /**
   * Macht aus einer gewählten Mahlzeit einen Topf mit n Portionen (heute eingeschlossen) und legt die erste auf diesen Platz.
   * Verändert tag und k.toepfe. n = 1 löst den Topf wieder auf, solange keine andere Portion verplant ist.
   */
  const kocheVor = (tag, platzId, n, k, id) => {
    const p = tag.plaetze.find((x) => x.id === platzId);
    const alt = p.topf ? topfVon(p.topf, k) : null;
    const karte = alt ? { gericht: alt.gericht, variante: alt.variante, gramm: alt.gramm } : p.karte, gastId = alt ? alt.gast : p.gast;
    if (alt && belegt(alt, k.tage).length > n) throw new Error('Es sind schon mehr Portionen verplant');
    if (alt) k.toepfe.splice(k.toepfe.indexOf(alt), 1);
    if (n <= 1) { p.topf = null; p.karte = { gericht: karte.gericht, variante: karte.variante, gramm: { ...karte.gramm } }; return null; }
    const v = varianteVon(karte, gastId), g = nachId.get(karte.gericht), gast = gastId ? (alt ? alt.gastGramm : gastGramm(karte, gastId, platzId, faktorVon(p))) : null;
    const masse = (m) => masseVon(v, m);
    const topf = {
      id: alt ? alt.id : id, gericht: g.id, variante: v.id, portionen: n, gramm: { ...karte.gramm }, gast: gastId, gastGramm: gast, gastFaktor: alt ? alt.gastFaktor ?? 1 : faktorVon(p),
      gekocht: alt ? alt.gekocht : tag.datum, gebucht: alt?.gebucht || null, tage: g.mealprep.tage, einfrieren: g.mealprep.einfrieren, gewogen: null,
      schaetz: { ich: masse(karte.gramm) * n, gast: gast ? masse(gast) * n : 0 }, werte: mal(werteVon(db, vorrat, v, karte.gramm), n),
    };
    k.toepfe.push(topf);
    p.topf = topf.id;
    p.karte = { gericht: g.id, variante: v.id, gegart: Math.round(topf.schaetz.ich / n / 10) * 10 };
    return topf;
  };

  /** Bringt einen gespeicherten Tag auf den Stand von Profil und Gerichten: Unpassendes, noch nicht Gegessenes wird wieder offen. */
  const saeubere = (tag, k) => {
    for (const p of tag.plaetze) {
      if (!p.karte || p.karte.fremd) continue;
      const t = p.topf ? topfVon(p.topf, k) : null;
      const geht = nachId.has(p.karte.gericht) && (!p.topf || t) && (p.status === 'gegessen' || (t ? erlaubt(t) : erlaubtKarte(p.karte, p.gast)));
      if (!geht) Object.assign(p, { status: 'offen', karte: null, topf: null, hand: null });
    }
    return gleicheTagAn(tag, profil);
  };

  /** Legt eine freie Portion auf einen Platz. Verändert tag. @returns {boolean} false, wenn es nicht geht */
  const legeBox = (tag, platzId, topfId, k) => {
    const p = tag.plaetze.find((x) => x.id === platzId), t = topfVon(topfId, k);
    if (!p || !t || p.status === 'gegessen' || (p.status !== 'offen' && p.topf === topfId) || !erlaubt(t) || topfGeht(t, tag.datum) === 'nein' || topfStand(t, k.tage).frei < 1) return false;
    p.topf = topfId; p.status = 'gewaehlt'; p.gast = t.gast;
    p.karte = { gericht: t.gericht, variante: t.variante, gegart: Math.round(topfStand(t, k.tage).portion / 10) * 10 };
    return true;
  };

  return { plaetze, gericht: (id) => nachId.get(id), gewuerze: (id, gastId) => passendFuer(id, gastId).gewuerze, stapel, legeVor, schneller, kosten, schlageVor, rechneMengen, uebersicht, luecke, snackDazu, snackWeg, portion, skaliere, zutaten, gastTeller, setzeGastTopf, unterschied, beschreibe, kocheVor, legeBox, saeubere, topfStand, topfGeht, werteSlot, teile, makroDetail, makrosVon, bilanzTag, bilanzWoche, kombinationen, erklaere: (x) => naehrstoffe.erklaere(x), quellen: (l, id) => naehrstoffe.quellen(l, id), reich: (id) => naehrstoffe.reich(id, profil, gerichte) };
}
