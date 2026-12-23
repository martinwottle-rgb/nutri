// Selbst zusammengestellte Mahlzeiten: Was passt zu dem, was schon drin ist? Reines JS ohne DOM.
// Gelernt wird aus den eingetragenen Tagen. Es gibt keinen eigenen Speicher: Was gelöscht wird, ist auch hier weg.

const flach = (s) => String(s || '').toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');

/** Arten am Anfang des Namens (vor „mit“, Komma, Klammer). Die erste passende zählt. */
const ARTEN = [
  [null, /riegel|keks|kuchen|platzchen|suppe|eintopf|pfannkuchen|pancake|schokolade|praline|limonade|auflauf|dressing|dip\b|\beis\b|likor|pudding|milchreis|(kokos|hefe) ?flocken/],
  ['milch', /(hafer|soja|mandel|reis|kokos|dinkel|erbsen|cashew|haselnuss|barista)[ -]?(drink|milch)|\boat(ly)?\b.*(drink|milk|barista)|barista|(^|\s)(voll|frisch|h-|kuh|heu|weide|land|berg)?milch(\s|$)|buttermilch|kefir/],
  ['muesli', /musli|muesli|granola|flocken|cornflakes|porridge|haferkleie|cerealien|bircher|oats/],
  ['aufstrich', /nussmus|mandelmus|erdnussmus|erdnussbutter|cashewmus|peanut butter|nutella|nougat|nussmus|marmelade|konfiture|fruchtaufstrich|honig|sirup|tahin/],
  ['muesli', /crunch/],
  ['fett', /(^|\s)butter(\s|$)|margarine|joghurtbutter/],
  ['frisch', /frischkase|huttenkase|hummus|quarkaufstrich|streichcreme|guacamole/],
  ['joghurt', /joghurt|skyr|quark(?!bro)|yogurt/],
  ['kaese', /kase|gouda|cheddar|emmentaler|camembert|brie\b|feta|mozzarella|parmesan|halloumi|edamer|tilsiter/],
  ['wurst', /schinken|salami|aufschnitt|wurst(?!chen)|lyoner|mortadella|bacon|speck/],
  ['brot', /brot|brotchen|toast|bagel|baguette|semmel(?!kn)|brezel|croissant|zwieback|reiswaffel|ciabatta/],
  ['nuesse', /nuss|nusse|mandel|cashew|pistazie|pekan|macadamia|kerne|samen\b|studentenfutter/],
  ['obst', /banane|apfel|beere|birne|orange|kiwi|mango|ananas|traube|pfirsich|nektarine|aprikose|pflaume|kirsche|melone|dattel|rosine|cranberr|granatapfel|mandarine|feige|obst|fruchte/],
  ['ei', /(^|\s)(huhner)?ei(er)?(\s|$)|ruhrei|spiegelei|omelett/],
  ['nudeln', /nudel|spaghetti|penne|pasta|fusilli|spatzle|gnocchi|tortellini|tortelloni|ravioli/],
  ['reis', /reis(?!waffel)|couscous|bulgur|quinoa|hirse/],
  ['kartoffel', /kartoffel|pommes/],
  ['fleisch', /hahnchen|huhn|pute|rind|schwein|hack|steak|lamm|ente\b|schnitzel|frikadelle|wurstchen|wiener/],
  ['fisch', /lachs|thunfisch|forelle|kabeljau|seelachs|garnele|hering|matjes|fisch/],
  ['tofu', /tofu|tempeh|seitan|falafel/],
  ['sosse', /sosse|sauce|pesto|ketchup|mayonnaise|senf|passierte|passata/],
  ['gemuese', /tomate|gurke|paprika|zucchini|brokkoli|karotte|mohre|salat|spinat|zwiebel|champignon|pilz|avocado|mais|bohne|erbse|kohl|aubergine|kurbis|lauch|radieschen|rucola|gemuse/],
  ['kaffee', /kaffee|espresso|cappuccino/], ['tee', /tee\b/],
];
/** Davon nimmt man auch zwei: Banane und Beeren, Gurke und Tomate */
const MEHRFACH = new Set(['obst', 'gemuese', 'nuesse', 'aufstrich']);

/** Art eines Lebensmittels nach dem Namen, null wenn nicht erkannt. Knuspermüsli, Fruchtmüsli und Haferflocken sind alle „muesli“. */
export function artVon(name) {
  const n = flach(name).replace(/^hafer flocken/, 'haferflocken'), kopf = n.split(/,|\(|\smit\s/)[0].trim() || n;
  const a = ARTEN.find(([, r]) => r.test(kopf));
  return a ? a[0] : null;
}

/** Übliche Partner, solange noch nichts gelernt ist: Art → Zutaten-Ids */
const UEBLICH = {
  muesli: 'haferdrink milch banane joghurt beeren', joghurt: 'beeren haferflocken banane honig walnuesse', brot: 'butter gouda frischkaese kochschinken tomate', milch: 'haferflocken banane kakao',
  ei: 'brot_misch butter tomate', nudeln: 'tomaten_passiert parmesan olivenoel', reis: 'haehnchen brokkoli paprika tofu', kartoffel: 'magerquark butter ei', fleisch: 'reis kartoffel brokkoli', fisch: 'kartoffel reis spinat',
  tofu: 'reis brokkoli sojasauce', kaese: 'brot_misch tomate trauben', wurst: 'brot_misch butter gurke', frisch: 'brot_misch gurke tomate', aufstrich: 'brot_misch butter', fett: 'brot_misch gouda honig', gemuese: 'olivenoel feta', obst: 'joghurt haferflocken walnuesse', nuesse: 'joghurt banane',
};
export const ueblich = (art) => (UEBLICH[art] || '').split(' ').filter(Boolean);

const platzArt = (id) => String(id || '').replace(/\d+$/, '').replace(/^snacks$/, 'snack');
const alter = (von, bis) => Math.max(0, (Date.parse(bis) - Date.parse(von)) / 864e5);
const frische = (m, heute) => 0.5 ** (alter(m.datum, heute) / 45);

/**
 * Eingetragene Mahlzeiten aus den Tagen, neueste zuerst. Nur was es wirklich gab oder fest geplant ist.
 * @param {object} tage {datum: {plaetze}}
 * @param {(teil: object) => string|null} schluessel eindeutig je Lebensmittel
 * @returns {{datum: string, platz: string, titel: string, teile: object[]}[]} teile mit key und art
 */
export function mahlzeiten(tage, schluessel) {
  const l = [];
  for (const [datum, t] of Object.entries(tage)) for (const p of t.plaetze) {
    const f = p.karte?.fremd; if (p.status === 'offen' || !f?.teile?.length) continue;
    const teile = f.teile.map((x) => ({ ...x, key: schluessel(x), art: artVon(x.name) })).filter((x) => x.key && x.gramm > 0);
    if (teile.length) l.push({ datum, platz: platzArt(p.id), titel: f.titel, frei: !!f.frei, teile });
  }
  return l.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
}

/** Menge vom letzten Mal, sonst null */
export function letzteMenge(l, key) { for (const m of l) { const t = m.teile.find((x) => x.key === key); if (t) return t.gramm; } return null; }

/**
 * Was passt dazu? Dasselbe Lebensmittel zählt voll, dieselbe Art halb. So gilt die Hafermilch zu Haferflocken auch für Knuspermüsli.
 * Gleiche Mahlzeit und Neueres zählen mehr. Von Milch, Brot oder Müsli kommt nur eines infrage, und nur solange keines drin ist.
 * @param {object[]} l aus mahlzeiten()
 * @param {{key: string, name: string}[]} teile schon in der Mahlzeit
 * @param {{platz: string, heute: string, n?: number, start?: (id: string) => object|null}} p start: Zutaten-Id → Teil mit key für Übliches, null wenn ausgeschlossen
 * @returns {object[]} Teile {name, zutat|code, gramm, key}
 */
export function passtDazu(l, teile, { platz, heute, n = 5, start = () => null }) {
  if (!teile.length) return [];
  const da = teile.map((t) => ({ key: t.key, art: artVon(t.name) })), drin = new Set(da.map((x) => x.key)), arten = new Set(da.map((x) => x.art).filter(Boolean)), hier = platzArt(platz), punkte = new Map();
  const geht = (x) => !drin.has(x.key) && !(x.art && arten.has(x.art) && !MEHRFACH.has(x.art));
  const gib = (x, w) => { const p = punkte.get(x.key); if (p) p.wert += w; else punkte.set(x.key, { teil: x, wert: w }); };
  for (const m of l) {
    if (m.teile.length < 2) continue;
    const gewicht = frische(m, heute) * (m.platz === hier ? 1 : 0.5);
    for (const c of m.teile) {
      if (!geht(c)) continue;
      let nah = 0; for (const x of da) nah += Math.max(0, ...m.teile.filter((y) => y.key !== c.key).map((y) => (y.key === x.key ? 1 : x.art && y.art === x.art ? 0.5 : 0)));
      if (nah > 0) gib(c, (gewicht * nah) / da.length);
    }
  }
  // Übliches füllt nur auf, schon ein einziges eigenes Mal wiegt mehr
  da.forEach((x) => ueblich(x.art).forEach((id, i) => { const t = start(id); if (t) { const y = { ...t, art: artVon(t.name) }; if (geht(y)) gib(y, (0.02 - i * 0.001) / da.length); } }));
  const aus = [], gelernt = new Set();
  for (const { teil, wert } of [...punkte.values()].sort((a, b) => b.wert - a.wert)) {
    if (teil.art && !MEHRFACH.has(teil.art) && gelernt.has(teil.art)) continue;
    if (wert > 0.02) gelernt.add(teil.art); // Übliches darf zwei Milchsorten anbieten, Gelerntes legt sich fest
    const { key, art, gruppe, ...rest } = teil; aus.push({ ...rest, key, gramm: letzteMenge(l, key) ?? teil.gramm }); if (aus.length >= n) break;
  }
  return aus;
}

/** Häufigste selbst zusammengestellte Mahlzeiten für diese Tageszeit: [{titel, teile}], Mengen vom letzten Mal */
export function haeufig(l, { platz, heute, n = 4 }) {
  const hier = platzArt(platz), g = new Map();
  for (const m of l) {
    if (!m.frei || m.platz !== hier) continue;
    const k = m.teile.map((t) => t.key).sort().join('|'), x = g.get(k);
    if (x) x.wert += frische(m, heute); else g.set(k, { wert: frische(m, heute), titel: m.titel, teile: m.teile });
  }
  return [...g.values()].sort((a, b) => b.wert - a.wert).slice(0, n).map(({ titel, teile }) => ({ titel, teile: teile.map(({ key, art, ...t }) => ({ ...t })) }));
}

/** Ohne Zusätze wie „, gesüßt“ oder „(Dose)“; „3,5 %“ bleibt ganz */
export const kurz = (n) => String(n).split(/,\s|\s\(/)[0].trim();
/** „Knuspermüsli mit Hafermilch und Banane“ */
export function nameVon(teile) {
  const [a, ...rest] = teile.map((t) => kurz(t.name)); if (!a) return '';
  return (rest.length ? `${a} mit ${rest.slice(0, 2).join(' und ')}` : a).slice(0, 200);
}
