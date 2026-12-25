// Eigenes: Suche in der BLS, Produkte aus Open Food Facts, Auswärtsessen, eigene Gerichte. Reines JS, Daten kommen von außen.

/** Typisches von auswärts. Werte kommen aus der BLS, die Portionen in g (klein, mittel, groß) sind Schätzungen von Claude. */
export const AUSWAERTS = [
  ['Pizza Margherita', 'pizza', 'X912033', 250, 350, 450], ['Pizza Salami', 'pizza', 'X9A5020', 280, 380, 480], ['Flammkuchen', 'pizza', 'X934412', 200, 300, 400],
  ['Döner', 'doener', 'Y921062', 250, 350, 450], ['Döner Hähnchen', 'doener', 'Y921162', 250, 350, 450], ['Falafel im Brot', 'falafel', 'Y9A1060', 250, 330, 420], ['Wrap mit Hähnchen', 'wrap', 'Y599112', 180, 250, 350], ['Burrito', 'wrap', 'X9A4000', 220, 320, 420],
  ['Cheeseburger', 'burger', 'Y911160', 120, 200, 300], ['Pommes', 'pommes', 'X654042', 90, 140, 220], ['Currywurst mit Pommes', 'hotdog', 'Y944062', 250, 350, 450], ['Schnitzel', 'schnitzel', 'Y332132', 130, 180, 280],
  ['Lasagne', 'nudeln', 'X730033', 250, 350, 500], ['Käsespätzle', 'nudeln', 'X711412', 250, 350, 500], ['Risotto', 'reis', 'X850133', 250, 350, 450], ['Sushi', 'sushi', 'Y627112', 150, 250, 400], ['Salat mit Thunfisch', 'salat', 'X295460', 200, 300, 450], ['Gulaschsuppe', 'suppe', 'X456133', 250, 350, 500],
  ['Sandwich', 'sandwich', 'X070160', 120, 180, 260], ['Baguette mit Salami', 'baguette', 'X060030', 120, 180, 250], ['Brezel mit Butter', 'brezel', 'X061410', 60, 90, 120], ['Croissant', 'croissant', 'D771600', 45, 65, 100], ['Torte', 'kuchen', 'D281100', 80, 120, 170], ['Eis', 'eis', 'S242600', 60, 120, 180],
].map(([name, symbol, code, klein, mittel, gross]) => ({ name, symbol, code, portionen: [klein, mittel, gross] }));

// ---------- Suche ----------
const flach = (s) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
const GERICHT = /^[XYDSBWPN]/;

/**
 * Sucht Lebensmittel. Alle Wörter müssen vorkommen. Bekannte Zutaten stehen vorn, dann kurze, rohe BLS-Einträge.
 * @param {object} db baueDb
 * @param {object} vorrat zutaten.json samt eigener Zutaten
 * @param {string} text
 * @param {{art?: 'zutat'|'gericht', n?: number}} [wahl] 'gericht': nur die BLS, Zubereitetes zuerst
 * @returns {{zutat: string|null, code: string, name: string, kcal: number}[]} kcal je 100 g
 */
export function suche(db, vorrat, text, { art = 'zutat', n = 30 } = {}) {
  const worte = flach(text).split(/[^a-z0-9%]+/).filter(Boolean);
  if (!worte.length || worte.join('').length < 2) return [];
  const treffer = [], kcal = (code) => Math.round(db.index.get(code).werte[0]);
  const wert = (name) => {
    const f = flach(name);
    if (!worte.every((w) => f.includes(w))) return null;
    const am = worte.filter((w) => new RegExp(`(^|[^a-z])${w}`).test(f)).length;
    return f.length / 100 - am * 0.5 - (f.startsWith(worte[0]) ? 1 : 0);
  };
  const schon = new Set();
  if (art === 'zutat') for (const [id, z] of Object.entries(vorrat.zutaten)) {
    const p = wert(z.name);
    if (p === null || !db.index.has(z.code)) continue;
    schon.add(z.code); treffer.push({ zutat: id, code: z.code, name: z.name, kcal: kcal(z.code), p: p - 10 });
  }
  for (const e of db.index.values()) {
    if (e.code.includes(':') || schon.has(e.code) || Number.isNaN(e.werte[0])) continue;
    const p = wert(e.name);
    if (p === null) continue;
    const bonus = art === 'gericht' ? (GERICHT.test(e.code) ? -1 : 0) : (/\broh\b/.test(e.name) ? -0.5 : 0) + (/^[XY]/.test(e.code) ? 0.5 : 0);
    treffer.push({ zutat: null, code: e.code, name: e.name, kcal: kcal(e.code), p: p + bonus });
  }
  return treffer.sort((a, b) => a.p - b.p || a.name.localeCompare(b.name, 'de')).slice(0, n).map(({ p, ...t }) => t);
}

// ---------- Eigene Zutaten ----------
/** Erkennbares im Namen -> Tag. Findet nicht alles, deshalb bekommt Zusammengesetztes zusätzlich 'ungeprueft'. */
const NAME_TAG = [
  [/weizen|roggen|dinkel|gerste|graupen|hafer|brot|brotchen|brezel|nudel|teig|paniert|griess|couscous|bulgur|mehl|muesli|musli|seitan|gluten|keks|kuchen|torte|waffel|pizza|pasta/, ['gluten']],
  [/(^|[^sne])milch|kase|sahne|joghurt|quark|skyr|rahm|molke|kefir|(^|[^sn])butter(?!bohne)/, ['milch', 'laktose']],
  [/(^|[^a-z])(huhner)?ei(er|gelb|klar|weiss)?([^a-z]|$)|eihaltig|ruhrei|spiegelei|mayonnaise/, ['ei']],
  [/soja|tofu|edamame|miso|tempeh/, ['soja']],
  [/(^|[^rskd])nuss|mandel|cashew|pistazie|pekan|macadamia|nougat|marzipan/, ['nuesse']],
  [/erdnuss/, ['erdnuss']], [/sesam|tahin|hummus/, ['sesam']], [/sellerie/, ['sellerie']], [/senf/, ['senf']], [/honig/, ['honig']],
  [/fisch|lachs|forelle|kabeljau|hering|sardine|sardelle|anchovis|makrele|barsch|dorsch|scholle|aal/, ['fisch']],
  [/garnele|krabbe|krebs|hummer|shrimp|languste|meeresfruchte/, ['krebstiere', 'meeresfruechte']], [/muschel|auster|tintenfisch|calamar/, ['meeresfruechte']],
  [/schwein|schinken|speck|salami|kasseler/, ['fleisch', 'schwein']], [/rind|kalb/, ['fleisch', 'rind']], [/hahnchen|huhn(?!erei)|pute|gans|ente(?![a-z])|geflugel/, ['fleisch', 'gefluegel']], [/fleisch(?!tomate)|wurst|hack|lamm|bolognese/, ['fleisch']],
  [/pilz|champignon|pfifferling|morchel/, ['pilze']],
];
const GRUPPE_TAG = { U: ['fleisch'], V: ['fleisch'], W: ['fleisch'], T: ['fisch'], M: ['milch', 'laktose'] };
const GRUPPE_MARKT = { B: 'brot', C: 'trocken', D: 'brot', E: 'trocken', F: 'obst', G: 'gemuese', H: 'trocken', K: 'gemuese', M: 'kuehl', N: 'sonstiges', P: 'sonstiges', Q: 'kuehl', R: 'gewuerz', S: 'sonstiges', T: 'fisch', U: 'fleisch', V: 'fleisch', W: 'kuehl', X: 'sonstiges', Y: 'sonstiges' };
const EINFACH = /^[FGKUTV]/, ZUSAMMENGESETZT = /\bmit\b|gefullt|paniert|konserve|mariniert|sauce|creme|salat|zubereit|fertig/;

function tagsAusName(name) {
  const f = flach(name), ohneTier = /vegan|vegetarisch|pflanzlich/.test(f);
  const tags = NAME_TAG.filter(([m]) => m.test(f)).flatMap(([, t]) => t);
  return ohneTier ? tags.filter((t) => !['fleisch', 'schwein', 'rind', 'gefluegel', 'fisch', ...(/vegan|pflanzlich/.test(f) ? ['milch', 'laktose', 'ei'] : [])].includes(t)) : tags;
}

/** Zutat aus einem BLS-Eintrag. Tags sind nur so gut wie der Name; 'ungeprueft' sperrt sie für Mitesser mit Unverträglichkeiten. */
export function zutatAusBls(eintrag) {
  const g = eintrag.code[0], f = flach(eintrag.name), tags = new Set([...(GRUPPE_TAG[g] || []), ...tagsAusName(eintrag.name)]);
  if (!EINFACH.test(g) || ZUSAMMENGESETZT.test(f)) tags.add('ungeprueft');
  return { id: `bls_${eintrag.code}`, zutat: { name: eintrag.name.replace(/,? roh$/, ''), code: eintrag.code, markt: GRUPPE_MARKT[g] || 'sonstiges', packung: null, tags: [...tags] } };
}

// ---------- Produkte ----------
const OFF_TAG = { 'en:milk': ['milch', 'laktose'], 'en:gluten': ['gluten'], 'en:eggs': ['ei'], 'en:nuts': ['nuesse'], 'en:peanuts': ['erdnuss'], 'en:soybeans': ['soja'], 'en:fish': ['fisch'], 'en:crustaceans': ['krebstiere', 'meeresfruechte'], 'en:molluscs': ['meeresfruechte'], 'en:celery': ['sellerie'], 'en:mustard': ['senf'], 'en:sesame-seeds': ['sesam'] };
const zahl = (v) => { const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v; return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null; };

/** Felder, die von Open Food Facts gebraucht werden. */
export const OFF_FELDER = 'product_name_de,product_name,brands,product_quantity,product_quantity_unit,serving_quantity,serving_quantity_unit,nutriments,allergens_tags';

/**
 * Macht aus der Antwort von Open Food Facts ein Produkt. Werte je 100 g, fehlende sind null.
 * @returns {{ean, name, packung: number|null, stueck: number|null, werte: object, tags: string[], pruefen: boolean}|null} stueck: Portion laut Packung in g; pruefen: Werte fehlen oder passen nicht zusammen
 */
export function produktAusOff(antwort, ean) {
  const p = antwort?.product;
  if (!p) return null;
  const n = p.nutriments || {}, name = String(p.product_name_de || p.product_name || '').trim(), marke = String(p.brands || '').split(',')[0].trim();
  const kj = zahl(n['energy-kj_100g']) ?? zahl(n.energy_100g);
  const salz = zahl(n.salt_100g);
  const werte = { kcal: zahl(n['energy-kcal_100g']) ?? (kj === null ? null : Math.round(kj / 4.184)), eiweiss: zahl(n.proteins_100g), fett: zahl(n.fat_100g), kh: zahl(n.carbohydrates_100g), ballaststoffe: zahl(n.fiber_100g), zucker: zahl(n.sugars_100g), fs_ges: zahl(n['saturated-fat_100g']), natrium: salz === null ? null : Math.round(salz * 400) };
  const titel = [marke && !flach(name).includes(flach(marke)) && !flach(name).split(/\s+/).includes(flach(marke).split(/\s+/)[0]) ? marke : '', name].filter(Boolean).join(' ');
  const menge = zahl(p.product_quantity), tags = new Set(['ungeprueft', ...(p.allergens_tags || []).flatMap((a) => OFF_TAG[a] || []), ...tagsAusName(titel)]);
  const portion = zahl(p.serving_quantity), stueck = portion && portion >= 5 && portion <= 500 && ['g', 'ml', undefined, ''].includes(p.serving_quantity_unit) && !(menge && portion > menge) ? Math.round(portion) : null;
  return { ean, name: titel, packung: menge && ['g', 'ml', undefined, ''].includes(p.product_quantity_unit) ? menge : null, stueck, werte, tags: [...tags], pruefen: !titel || !stimmig(werte) };
}

/** Adresse der Namenssuche bei Open Food Facts. Längere Wörter dürfen einen Tippfehler haben. */
export function suchAdresse(text, n = 20) {
  const woerter = String(text).toLocaleLowerCase('de-DE').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 6);
  if (!woerter.some((w) => w.length >= 3)) return null; // „((a-“ fände nur Zufälliges
  const q = woerter.map((w) => (w.length >= 4 ? `${w}~1` : w)).join(' ');
  return `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=${n}&fields=code,${OFF_FELDER}`;
}

/** Treffer der Namenssuche als Produkte, nur solche mit kcal, jeder Name einmal. */
export function produkteAusSuche(antwort) {
  const gross = (t) => (t === t.toLocaleLowerCase('de-DE') ? t.replace(/(^|\s)\p{L}/gu, (b) => b.toLocaleUpperCase('de-DE')) : t);
  const l = [], namen = new Set();
  for (const h of antwort?.hits || []) {
    if (!/^\d{6,14}$/.test(String(h.code || ''))) continue;
    const marken = (Array.isArray(h.brands) ? h.brands : String(h.brands || '').split(',')).map((b) => gross(String(b).replace(/^[a-z]{2}:/, '').trim())).filter(Boolean);
    const p = produktAusOff({ product: { ...h, brands: marken.join(',') } }, String(h.code));
    if (!p || !p.name || p.werte.kcal === null || namen.has(flach(p.name))) continue;
    namen.add(flach(p.name)); l.push(p);
  }
  return l;
}

/** Passen die Kalorien zu Eiweiß, Fett und Kohlenhydraten? Toleranz für Ballaststoffe, Alkohol und Rundung. */
export function stimmig(w) {
  if ([w.kcal, w.eiweiss, w.fett, w.kh].some((v) => v === null || v === undefined || !Number.isFinite(v) || v < 0)) return false;
  if (w.kcal > 900 || w.eiweiss + w.fett + w.kh > 105) return false;
  const aus = w.eiweiss * 4 + w.fett * 9 + w.kh * 4 + (w.ballaststoffe || 0) * 2;
  return Math.abs(aus - w.kcal) <= Math.max(25, w.kcal * 0.2);
}

/** Zutat zu einem Produkt, Werte stehen unter dem Code 'ean:…' in der Datenbank. */
export function zutatAusProdukt(p) {
  return { id: `p_${p.ean}`, zutat: { name: p.name, code: `ean:${p.ean}`, markt: 'sonstiges', packung: p.packung || null, ...(p.stueck ? { stueck: p.stueck } : {}), tags: p.tags } };
}

// ---------- Fehlende Werte von Produkten schätzen ----------
const AMINOS = new Set(['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val']);
const vorrats = new WeakMap(); // db -> vollständige Einträge mit Merkmalen

/** Anteile der Energie und Dichte: so ähnlich sehen sich zwei Lebensmittel. null ohne kcal. */
function merkmale(w) {
  if (!(w.kcal > 0)) return null;
  const e = (n, f) => (Number.isFinite(w[n]) ? (w[n] * f) / w.kcal : null);
  return { eiweiss: e('eiweiss', 4), fett: e('fett', 9), kh: e('kh', 4), zucker: e('zucker', 4), ballaststoffe: e('ballaststoffe', 20), dichte: Math.log(w.kcal) };
}
const GEWICHT = { eiweiss: 3, fett: 3, kh: 3, zucker: 1.5, ballaststoffe: 1, dichte: 0.4 };
function abstand(a, b) { let d = 0; for (const [n, g] of Object.entries(GEWICHT)) if (a[n] !== null && b[n] !== null) d += g * (a[n] - b[n]) ** 2; return d; }

/** Vollständige Einträge der Tabelle mit Merkmalen, einmal je Datenbank */
function vollstaendige(db) {
  let l = vorrats.get(db); if (l) return l;
  l = [];
  for (const x of db.index.values()) {
    if (x.code.includes(':') || x.werte.some((v) => Number.isNaN(v))) continue;
    const w = Object.fromEntries(db.namen.map((n, i) => [n, x.werte[i]])), m = merkmale(w);
    if (m && w.eiweiss > 0) { const t = flach(x.name).split(/[^a-z0-9]+/).filter(Boolean); l.push({ x, w, m, erstes: t[0] || '', woerter: new Set(t) }); }
  }
  vorrats.set(db, l); return l;
}

/**
 * Ähnlichstes vollständiges Lebensmittel der Tabelle zu den Werten eines Produkts: nach Verteilung der Energie, Zucker, Ballaststoffen und Dichte, gleiche Wörter im Namen helfen etwas.
 * @returns {{code, name, werte: object}|null}
 */
export function aehnlichstes(db, werte, name = '') {
  const m = merkmale(werte); if (!m) return null;
  const woerter = flach(name).split(/[^a-z0-9]+/).filter((t) => t.length >= 4);
  let best = null, bestD = Infinity;
  for (const c of vollstaendige(db)) {
    // Steckt das erste Wort des Lebensmittels in einem Wort des Produkts, zählt das viel („Haferdrink“ → Hafer), ein gleiches Wort sonst wenig
    const name = woerter.reduce((s, t) => s + (c.erstes.length >= 4 && t.includes(c.erstes) ? 0.12 : c.woerter.has(t) ? 0.04 : 0), 0);
    const d = abstand(m, c.m) - Math.min(0.2, name);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best ? { code: best.x.code, name: best.x.name, werte: best.w } : null;
}

/** Werte je 100 g mit geschätzten Lücken: Aminosäuren nach Eiweiß, alles andere nach kcal des ähnlichsten Lebensmittels. Angegebenes bleibt. */
export function schaetzeLuecken(db, werte, name = '') {
  const r = aehnlichstes(db, werte, name); if (!r) return { werte: { ...werte }, quelle: null };
  const fk = werte.kcal / r.werte.kcal, fe = Number.isFinite(werte.eiweiss) && r.werte.eiweiss > 0 ? werte.eiweiss / r.werte.eiweiss : fk, aus = { ...werte };
  for (const n of db.namen) {
    if (typeof werte[n] === 'number' && Number.isFinite(werte[n])) continue;
    aus[n] = n === 'wasser' ? r.werte[n] : r.werte[n] * (AMINOS.has(n) ? fe : fk);
  }
  return { werte: aus, quelle: r.name };
}

/** Legt Produkte in die Datenbank, damit sie wie BLS-Einträge rechnen. Fehlende Werte kommen geschätzt vom ähnlichsten Lebensmittel, sonst zählen sie als 0. */
export function ergaenzeDb(db, produkte) {
  for (const p of produkte) {
    const { werte, quelle } = schaetzeLuecken(db, p.werte, p.name);
    db.index.set(`ean:${p.ean}`, { code: `ean:${p.ean}`, name: p.name, werte: Float64Array.from(db.namen, (n) => (typeof werte[n] === 'number' ? werte[n] : NaN)), zusatz: quelle ? { geschaetzt: quelle } : {} });
  }
  return db;
}

// ---------- Eigene Gerichte ----------
const FETT = /^(rapsoel|olivenoel|leinoel|sesamoel|butter)$/, EIWEISS = new Set(['fleisch', 'fisch', 'meeresfruechte', 'ei', 'milch', 'soja', 'huelsenfrucht']);
function rolle(id, z) {
  if (id === 'salz') return 'wuerze';
  if (FETT.test(id) || z.code[0] === 'Q') return 'fett';
  if (z.markt === 'gewuerz') return 'sosse';
  if (z.tags.some((t) => EIWEISS.has(t))) return 'eiweiss';
  return z.markt === 'gemuese' ? 'gemuese' : z.markt === 'obst' ? 'obst' : 'beilage';
}
/** Nur gewöhnliche https-Adressen werden gemerkt und angezeigt */
export const istLink = (x) => typeof x === 'string' && x.trim().length < 500 && /^https:\/\/[^\s<>"'@/]+\.[a-z]{2,}(?:[/?#][^\s<>"']*)?$/i.test(x.trim());
const ohneKlammern = (s) => String(s || '').replace(/[{}]/g, '').trim();

/**
 * Baut aus der Eingabe ein Gericht wie in gerichte/*.json. Mit anpassen darf der Planer jede Menge um 40 % ändern.
 * @param {{id, name, mahlzeit: string[], zeit: number, tage: number, einfrieren: boolean, anpassen: boolean, zutaten: {zutat, gramm, garart?}[], text?: string}} e
 */
export function baueGericht(e, vorrat) {
  const summe = new Map();
  for (const x of e.zutaten) { const alt = summe.get(x.zutat); summe.set(x.zutat, { garart: alt?.garart || x.garart, gramm: (alt?.gramm || 0) + Math.round(x.gramm) }); }
  const komponenten = [...summe].filter(([, x]) => x.gramm > 0).map(([id, { gramm, garart }]) => {
    const r = rolle(id, vorrat.zutaten[id]), fest = !e.anpassen || r === 'wuerze';
    const schritt = gramm >= 100 && gramm % 10 === 0 ? 10 : gramm >= 20 && gramm % 5 === 0 ? 5 : gramm > 100 ? 5 : 1, weit = fest ? 0 : Math.floor((gramm * 0.4) / schritt) * schritt;
    return { zutat: id, ...(garart && garart !== 'roh' ? { garart } : {}), min: gramm - weit, standard: gramm, max: gramm + weit, schritt, rolle: r };
  });
  return { id: e.id, name: ohneKlammern(e.name), mahlzeit: [...e.mahlzeit], kueche: [], zeit: e.zeit || 15, mealprep: { tage: e.tage || 0, einfrieren: !!e.einfrieren }, komponenten, varianten: [], gewuerze: [...new Set(e.gewuerze || [])].filter((g) => Object.hasOwn(vorrat.gewuerze, g)), schritte: ohneKlammern(e.text).split('\n').map((s) => s.trim()).filter(Boolean), eigen: true, ...(istLink(e.quelle) ? { quelle: e.quelle.trim() } : {}) };
}

/** Umkehrung von baueGericht, zum Bearbeiten und als Kopiervorlage. */
export function alsEntwurf(g) {
  return { id: g.id, name: g.name, mahlzeit: [...g.mahlzeit], zeit: g.zeit, tage: g.mealprep.tage, einfrieren: g.mealprep.einfrieren, anpassen: g.komponenten.some((k) => k.max > k.min), zutaten: g.komponenten.map((k) => ({ zutat: k.zutat, gramm: k.standard, garart: k.garart || 'roh' })), text: g.schritte.join('\n'), gewuerze: [...(g.gewuerze || [])], quelle: g.quelle || '' };
}
