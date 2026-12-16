// Liest ein Rezept aus eingefügtem Text (Instagram, Bildschirmfoto, Rezeptseite). Reines JS, nichts geht ins Netz.
// Nährwerte kommen nie aus dem Text, nur Zutaten und Mengen. Was nicht eindeutig ist, bekommt sicher: false.
import { NAMEN, WUERZE } from './rezeptzutaten.js';

export const flach = (s) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/[^a-z0-9%]+/g, ' ').trim();

// ---------- Zeichen glätten ----------
const BRUCH = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅜': '3/8', '⅕': '1/5' };
/** Aufzählungszeichen, Emojis und Sonderzeichen weg, Brüche als 1/2 */
function glatt(zeile) {
  return zeile.replace(/\((?:n|en|e|s|er)\)|(?<=\p{L})\/(?:n|en|e|s|er)\b/gu, '').replace(/(\d)️?⃣/g, '$1. ').replace(/[½¼¾⅓⅔⅛⅜⅕]/g, (b) => ` ${BRUCH[b]}`).replace(/⁄/g, '/').replace(/[   ]/g, ' ')
    .replace(/(?!\d)[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{1F1E6}-\u{1F1FF}️‍⃣]+/gu, ' ').replace(/^[\s\-–—•·*▪▫◦●○■□►▸➤➜→✓✔☐~>|+_]+(?=\S)/u, '').replace(/[\s*|_]+$/, '').replace(/\s+/g, ' ').trim();
}

const satzweise = (s) => s.split(/(?<=[.!?])(?<!\b(?:ca|min|max|std|evtl|ggf|bzw|inkl|mind|nr|el|tl|pck|pkg|gr|st|stk|ungef|\d)\.)\s+(?=[\p{Lu}\d])/iu).filter((x) => x.length > 3);

// ---------- Mengen ----------
const WORTZAHL = { ein: 1, eine: 1, einen: 1, einer: 1, eines: 1, einem: 1, a: 1, an: 1, one: 1, zwei: 2, two: 2, drei: 3, three: 3, vier: 4, four: 4, funf: 5, fünf: 5, five: 5, sechs: 6, six: 6, halbe: 0.5, halber: 0.5, halben: 0.5, halbes: 0.5, half: 0.5, 'eine halbe': 0.5, 'ein halber': 0.5, 'einen halben': 0.5, 'ein halbes': 0.5, 'einer halben': 0.5, 'half a': 0.5 };
const Z = '\\d+\\s*\\/\\s*\\d+|\\d+(?:[.,]\\d+)?(?:\\s+\\d\\/\\d)?', CA = '(?:(?:ca|circa|etwa|about|approx|ungefähr|rund|je|jeweils|max|mind)\\.?\\s+|ca\\.|~\\s*)?';
const MENGE = new RegExp(`^${CA}(${Z})(?:\\s*(?:-|–|bis|to|oder)\\s*(${Z}))?\\s*(?:x\\s+)?`, 'i');
const WORTMENGE = new RegExp(`^(${Object.keys(WORTZAHL).sort((a, b) => b.length - a.length).join('|')})\\s+`, 'i');
const EINHEITEN = [
  ['kg', 'kg|kilo|kilogramm'], ['g', 'g|gr|gramm|grams?|gm'], ['ml', 'ml|milliliter'], ['cl', 'cl'], ['dl', 'dl'], ['l', 'l|liter|litre'], ['oz', 'oz|ounces?'], ['lb', 'lbs?|pounds?'],
  ['el', 'el|eßl|essl|esslöffel|eßlöffel|tbsps?|tablespoons?|tbs'], ['tl', 'tl|teel|teelöffel|tsps?|teaspoons?'], ['tasse', 'tassen?|cups?'], ['prise', 'prisen?|pr|msp|messerspitzen?|pinch(?:es)?|dash(?:es)?'], ['schuss', 'schuss|schuß|splash'], ['spritzer', 'spritzer|squeeze'],
  ['dose', 'dosen?|cans?|tins?|konserven?|döschen'], ['glas', 'gläser|glas|jars?'], ['becher', 'becher'], ['pck', 'pck|pkg|packungen|packung|päckchen|pack|packs|package|pkt|beutel|paket|tüten?|schalen?|schälchen|netz'], ['bund', 'bund|bunde|bündel|bunch'], ['topf', 'topf|töpfchen'], ['zehe', 'zehen?|cloves?'], ['knolle', 'knollen?'],
  ['scheibe', 'scheiben?|slices?'], ['hand', 'handvoll|handvolle?|hand ?voll|hände ?voll|handfuls?'], ['stange', 'stangen?|sticks?|stalks?'], ['kolben', 'kolben'], ['riegel', 'riegel|rippen?|stückchen'], ['tafel', 'tafeln?'], ['blatt', 'blätter|blatt|platten?|leaves|leaf'], ['zweig', 'zweige?|stiele?|stängel|sprigs?'], ['block', 'blöcke?|block'], ['cm', 'cm'], ['daumen', 'daumengroß(?:es)?'], ['stk', 'stück|stücke|stk|st|kugeln?|pieces?|filets?|köpfe|kopf|knöllchen'],
].map(([id, m]) => [id, new RegExp(`^(?:${m})(?![a-zäöüß])\\.?\\s*`, 'i')]);
const GROSSE = /^(kleine[rsn]?|small|große[rsn]?|large|big|mittelgroße[rsn]?|mittlere[rsn]?|medium|gehäufte[rsn]?|gestrichene[rsn]?|heaped|level|volle[rsn]?|gute[rsn]?|ganze[rsn]?|reife[rsn]?|ripe)\s+/i;
const GR = (w) => (/^(klein|small)/i.test(w) ? 0.7 : /^(gro|large|big)/i.test(w) ? 1.25 : 1);
const alsZahl = (t) => { const b = t.replace(/\s*\/\s*/, '/').split(/\s+/); return b.reduce((s, x) => { const [a, c] = x.split('/'); return s + (c ? Number(a) / Number(c) : Number(a.replace(',', '.'))); }, 0); };

/** Menge am Anfang: {wert, einheit|null, groesse, rest} oder null */
function vorn(s) {
  const saft = s.match(/^(?:der )?(?:saft|juice)(?: (?:und|and) (?:abrieb|schale|zest))?(?: von| of)?\s+(?=ein|half|one|a |an |\d|der|the)/i); if (saft) { const t = s.slice(saft[0].length).replace(/^(der|the)\s+/i, ''); return vorn(t) || vorn(`1 ${t}`); }
  if (/^(?:handvoll|handful|prise|pinch|schuss|splash|spritzer|squeeze|bund|bunch|dash)\s+\S/i.test(s)) return vorn(`1 ${s}`);
  let m = s.match(MENGE), wert, rest;
  if (m) { const a = alsZahl(m[1].replace(/^(\d{1,2})\.(\d{3})$/, '$1$2')), b = m[2] ? alsZahl(m[2]) : null; wert = b ? (a + b) / 2 : a; rest = s.slice(m[0].length); if (/^[.)](\s|$)/.test(rest) || /^(%|°|min|std|h\b|uhr|grad|sek)/i.test(rest)) return null; }
  else { m = s.match(WORTMENGE); if (!m) return null; wert = WORTZAHL[m[1].toLowerCase()]; rest = s.slice(m[0].length); }
  if (!Number.isFinite(wert) || wert <= 0) return null;
  let groesse = 1; const gross = () => { const g = rest.match(GROSSE); if (g) { groesse *= GR(g[1]); rest = rest.slice(g[0].length); } };
  gross(); let einheit = null;
  // „1 Dose à 400 g“ und „2 x 125 g“ kommen hier nicht vor, sie stehen in der Klammer oder als x
  for (const [id, m2] of EINHEITEN) { const t = rest.match(m2); if (t && (t[0].length < rest.length || id !== 'stk')) { einheit = id; rest = rest.slice(t[0].length); break; } }
  const x = !einheit && rest.match(/^x?\s*(\d+)\s*(g|ml)\s+/i); if (x) { wert *= Number(x[1]); einheit = x[2].toLowerCase(); rest = rest.slice(x[0].length); }
  if (einheit) gross(); const schnitt = rest.match(/^\((?:à|a|je|ca\.?|etwa)?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\b[^)]*\)\s*/i) || rest.match(/^(?:à|a|je)\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\s+/i); let je = null;
  if (schnitt) { je = alsZahl(schnitt[1]); rest = rest.slice(schnitt[0].length); }
  return { wert, einheit, groesse, je, rest: rest.replace(/^(von|of|vom|the)\s+/i, '').trim() };
}
const HINTEN = new RegExp(`^(.{2,50}?)[\\s:–-]*(?<![\\d/.,])\\s*(${CA}(?:${Z})(?:\\s*(?:-|–|bis)\\s*(?:${Z}))?\\s*[a-zäöüß]*\\.?)(\\s*\\([^)]*\\))?$`, 'i');
/** Eine Zutat: {roh, wert|null, einheit, groesse, je, klammer|null, name} */
function liesZutat(roh) {
  let s = roh.replace(/^(?:etwas|some|optional:?|nach belieben|ggf\.?|evtl\.?|dazu|plus|und|and|nach geschmack)\s+/i, ''), q = vorn(s);
  if (!q) { const h = s.match(HINTEN); if (h) { const t = vorn(`${h[2].trim()} `); if (t && !t.rest && !/\b(für|for)$/i.test(h[1]) && (t.einheit || (kenne(h[1]) && !kenne(h[1]).weich))) q = { ...t, rest: `${h[1].trim()}${h[3] || ''}` }; } }
  let name = q ? q.rest : s, klammer = null;
  name = name.replace(/\(([^)]*)\)?/g, (_, k) => { const g = k.match(/(\d+(?:[.,]\d+)?)\s*(g|ml|kg)\b/i); if (g && !klammer) klammer = { g: alsZahl(g[1]) * (g[2].toLowerCase() === 'kg' ? 1000 : 1), netto: /abtropf|netto|drained/i.test(k) }; return ' '; });
  return { roh, wert: q?.wert ?? null, einheit: q?.einheit ?? null, groesse: q?.groesse ?? 1, je: q?.je ?? null, klammer, name: name.replace(/^[\s:,;.–-]+|[\s:,;.–-]+$/g, '').replace(/\s+/g, ' ') };
}

// ---------- Namen ----------
const KENNT = new Map(), LANG = [];
for (const [id, namen, mass] of NAMEN) for (const n of namen.split('|')) KENNT.set(n, { id, mass, name: n });
for (const [id, namen] of WUERZE) for (const n of namen.split('|')) if (!KENNT.has(n)) KENNT.set(n, { wuerze: true, id, name: n });
KENNT.set('salz', { id: 'salz', salz: true, name: 'salz' }); for (const n of ['salt', 'meersalz', 'jodsalz', 'sea salt', 'krautersalz', 'sea salt flakes']) KENNT.set(n, KENNT.get('salz'));
for (const n of ['wasser', 'water', 'eiswurfel', 'ice', 'nudelwasser', 'heisses wasser', 'kochwasser', 'lauwarmes wasser', 'mineralwasser', 'ice cubes', 'eis wurfel']) KENNT.set(n, { wasser: true, name: n });
LANG.push(...[...KENNT.keys()].sort((a, b) => b.length - a.length));
/** Wörter, die an der Zutat nichts ändern */
const BEIWERK = new Set(('frisch frische frischer frisches frischen klein kleine kleiner kleines gross grosse grosser grosses mittelgrosse gehackt gehackte gehackter gehacktes gewurfelt gewurfelte gewurfelter geschnitten geschnittene gerieben geriebene geriebener geriebenes bio optional reif reife reifer fein feine feiner grob grobe gepresst gepresste fur zum das den die der topping garnieren anbraten braten servieren deko zur nach geschmack belieben bedarf wahl etwas und oder als mit von in aus dem tk tiefgekuhlt tiefgekuhlte gefroren gefrorene aufgetaut entkernt entkernte geschalt geschalte halbiert halbierte ringe ringen scheiben wurfel wurfeln streifen stucke stuck stucken gemahlen gemahlene getrocknet getrocknete getrockneter abgetropft abgetropfte zerdruckt zerdruckte natur fresh chopped diced minced sliced grated large small medium ripe for the to taste of and or optional drained rinsed peeled cooked boneless skinless ganz ganze ganzer ungesusst ungesalzen ungesalzene mehr extra prise saft ca ohne haut dunkel hell helle dunkle rote roter rotes grune gruner gelbe weisse sehr gut gute einige ein paar blatter roschen warm warme kalt kalte zimmerwarm flussig flussige gekocht gekochte gekochter gekochtes vorgekocht vorgekochte weich weiche weicher streichzart fest feste dein deine lieblings handvoll zehe zehen feingehackt lightly packed melted finely freshly roughly toasted geroestet gerostet gerostete geroestete schnittfest stuckig stuckige stuckiger passiert geschnetzelt juice half mini teig rollchen dazu packung italienisch italienische quartered halved beaten at room temperature warm cold 5 1 3 10 % mageres mager magere fettarm type 405 550 630 1050').split(' '));
const ENDUNG = /^(?:e?n|e?r|e?s|e)?$/;
/** Findet den längsten bekannten Namen im Text. @returns {{...treffer, rest: string[], weich: boolean}|null} */
function kenne(name) {
  const f = ` ${flach(name)} `; let bester = null;
  for (const n of LANG) {
    if (bester && n.length < bester.name.length) break;
    const i = f.indexOf(` ${n}`); if (i < 0) continue; const nach = f.slice(i + 1 + n.length).split(' ')[0]; if (!ENDUNG.test(nach)) continue;
    if (!bester || i < bester.i) bester = { ...KENNT.get(n), name: n, i, nach };
  }
  if (bester) { const rest = f.replace(` ${bester.name}${bester.nach} `, ' ').trim().split(' ').filter((w) => w && !BEIWERK.has(w)); return { ...bester, rest, weich: rest.length > 0 }; }
  // Zusammengesetztes: „Bauernhähnchen“ endet auf Hähnchen, könnte aber auch etwas anderes sein
  for (const w of f.trim().split(' ')) for (const n of LANG) if (n.length > 3 && !n.includes(' ') && w.length > n.length && w.endsWith(n)) return { ...KENNT.get(n), rest: [w], weich: true };
  return null;
}

// ---------- Aufbau des Textes ----------
const NAHRWERT = /^(?:ca\.?\s*)?[\d.,]*\s*(g|kcal)?\s*(kcal|kalorien|calories|protein|proteine|eiwei(ß|ss)|fett|fat|kh|kohlenhydrate|carbs|ballaststoffe|fiber|fibre|davon zucker|nährwerte|naehrwerte|makros|macros|nutrition)\b(?!\w*pulver)/i;
const K_ZUTAT = /^(?:(?:die|deine|alle|the|all)\s+)?(?:zutaten(?:liste)?|ingredients|(?:das |was )?(?:du|ihr|man) (?:brauchst|braucht|benötigst|benötigt)(?: du| ihr)?|das (?:brauchst du|braucht ihr|kommt rein)|you(?:['’]?ll)? need|what you need|einkaufsliste|du brauchst)(?![a-zäöü])/i;
const K_SCHRITT = /^(?:(?:die|the)\s+)?(?:zubereitung|anleitung|so (?:geht|wird|einfach|machst|gehts)[^:.]*|und so geht|schritte|instructions?|method|directions|steps|how to make|how to|preparation|los gehts?|vorgehen|arbeitsschritte|kochanleitung)(?![a-zäöü])/i;
const K_SCHLUSS = /^(?:nährwerte|naehrwerte|nutrition|makros|macros|tipps?|tips?|notes?|hinweis|pro portion|per serving|je portion|pro stück|pro muffin|kommentare|utensilien|bewertungen|das könnte dir|ähnliche rezepte|weitere rezepte|mehr rezepte)(?![a-zäöü])/i;
const K_TEIL = /^(?:für (?:die|den|das)|for the|zum|topping|toppings|soße|sosse|sauce|dressing|marinade|teig|füllung|außerdem|dazu|belag|streusel|boden|guss|glasur|creme)\b[^\d]{0,30}:?$/i;
const RUF = /speicher|folg(?:e|t)? (?:mir|uns|gerne|für)|follow|link in|rabatt|\bcode\b|werbung|anzeige|kommentier|kommentar|markier|teile? (?:das|den|es|mit|dieses)|save this|comment|schreib mir|\bdm\b|in den kommentaren|abonnier|gewinnspiel|tag a friend|share this|mein(?:em)? shop/i;
const MUELL = /^(?:gefällt|liked by|vor \d+ (?:stunden?|tag(?:en)?|wochen?|minuten?|monaten?)|\d+ (?:days?|hours?|weeks?) ago|(?:…|\.\.\.)?\s*(?:mehr|more)(?: ansehen)?$|alle \d|view all|kommentieren|kommentar hinzufügen|übersetzung anzeigen|see translation|original-?audio|original audio|gefolgt|folgen$|following$|follow$|abonnieren$|likes?$|[\d.,]+ (?:likes?|mal|kommentare?|aufrufe|views)|bezahlte partnerschaft|paid partnership|beitrag$|reels?$|antworten$|drucken$|teilen$|merken$|speichern$|kochbuch$|portionen?$|menge\s+zutat(?:en)?$|utensilien:.*$|(?:arbeitszeit|gesamtzeit|koch-?\/?|backzeit|kochzeit|ruhezeit|schwierigkeit(?:sgrad)?|kalorien|zubereitungszeit)\b.{0,45}$)/i;
const PERSON = 'portion(?:en)?|personen|person|pers|servings?|people|ppl|portions|leute|stück|stk|muffins?|riegel|kugeln|bällchen|balls|bars|cookies|kekse|gläser|waffeln|pancakes|wraps|scheiben|burger|pizzen|brötchen|pfannkuchen';
const zahlwort = (t) => WORTZAHL[t?.toLowerCase()] ?? Number(String(t).replace(',', '.'));
function portionen(text) {
  const t = text.replace(/\n/g, ' \n '), zw = '\\d{1,2}|ein(?:e|en)?|zwei|drei|vier|sechs|one|two|three|four|six', m = t.match(new RegExp(`(?:für|fuer|ergibt|serves|makes|reicht für|for|portionen:?|servings:?|yields?)\\s*(?:ca\\.?|etwa|about)?\\s*(${zw})(?:\\s*(?:-|–|bis)\\s*(\\d{1,2}))?\\s*(${PERSON})?(?![\\w%])(?!\\s*(?:min|std|stunden|tage|grad|°|uhr|g\\b|ml\\b|el\\b|tl\\b|kcal|=|hours?|days?|weeks?|woche))`, 'i')) || t.match(new RegExp(`(?<![\\d,.])(\\d{1,2}|zwei|drei|vier|sechs)(?:\\s*(?:-|–|bis)\\s*(\\d{1,2}))?\\s*(portionen|personen|servings|people|ppl|portion|person|muffins)(?![\\w])(?!\\s*(?:=|:|\\d|enthält|hat|kcal))`, 'i'));
  if (!m) return null; const a = zahlwort(m[1]), b = m[2] ? Number(m[2]) : a, n = Math.round((a + b) / 2);
  return n >= 1 && n <= 30 ? { n, stueck: /st(ü|k)|muffin|riegel|kugel|bäll|balls|bars|cook|keks|waffel|scheib|pancake|pfann|brötchen/i.test(m[3] || '') } : null;
}
function dauer(text) {
  const ganz = text.match(/(?:gesamtzeit|insgesamt|zubereitungszeit|arbeitszeit|fertig in|in (?:nur|unter|ca\.?)|dauert|total time|ready in|nur)\D{0,12}(\d{1,3})\s*(min|std|stunde|hour|h\b)/i) || text.slice(0, 220).match(/(\d{1,3})[\s-]*(min)/i), m = (t, e) => Number(t) * (/^(std|stunde|h)/i.test(e) ? 60 : 1);
  const roh = ganz ? m(ganz[1], ganz[2]) : [...text.matchAll(/(\d{1,3})(?:\s*(?:-|–|bis)\s*(\d{1,3}))?\s*min/gi)].reduce((s, x) => s + Number(x[2] || x[1]), 0) + 10;
  return Math.min(120, Math.max(5, Math.round(roh / 5) * 5));
}
const MAHL = [[/fr(ü|u)hst(ü|u)ck|breakfast|porridge|overnight|oats|müsli|musli|granola|pancake|pfannkuchen|waffel|brunch|rührei|omelett/i, ['fruehstueck']], [/snack|riegel|muffin|keks|cookie|dessert|nachtisch|kuchen|bällchen|balls|brownie|\beis\b|süß|bites|smoothie|chips/i, ['snack']]];
const mengenIn = (s) => (s.match(new RegExp(`(?:^|[\\s,;(])(?:${Z})\\s*(?:kg|g|ml|l|el|tl|tbsp|tsp|cups?|dosen?|prisen?|zehen?|bund|stück|oz|packung|pck|becher|scheiben?)(?![a-zäöü])|(?:^|[,;]\\s*)(?:${Z})\\s+(?!min|std|stunde|grad|uhr|hour|sek|portion|person|x\\b)[a-zäöü]`, 'gi')) || []).length;
/** Trennt „200 g Nudeln, 1 Zwiebel, Salz & Pfeffer“ an Kommas außerhalb von Klammern */
function teile(s) {
  const roh = []; let tiefe = 0, alt = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') tiefe++; else if (s[i] === ')') tiefe = Math.max(0, tiefe - 1); else if (!tiefe && (/[;•|]/.test(s[i]) || (s[i] === ',' && !/\d/.test(s[i + 1] || '')) || (s[i] === '+' && s[i + 1] === ' '))) { roh.push(s.slice(alt, i)); alt = i + 1; } }
  roh.push(s.slice(alt)); return roh.map((x) => x.trim().replace(/\.$/, '')).filter(Boolean);
}
const NURPERSON = new RegExp(`^(?:für|for|ergibt|serves)?\\s*(?:ca\\.?\\s*)?(?:\\d+|eine?|zwei|vier)(?:-\\d+)?\\s*(?:portion(?:en)?|personen|person|servings?|people|ppl)$`, 'i');
function zerlege(zeile) {
  const s = zeile.replace(/^für (?:die|den|das) [^:\d]{2,30}:\s*/i, '').replace(/^(?:topping|dressing|soße|sosse|sauce|marinade|teig|füllung|dazu|außerdem|for the [^:\d]{2,20}):\s*/i, '').trim(); if (!s) return [];
  let l = teile(s).filter((x) => !NURPERSON.test(x)); if (l.length > 1 && vorn(l[0]) && /^\d+(?:[.,]\d+)?\s*(?:g|ml)$/i.test(l.at(-1))) { l[0] += ` (${l.at(-1)})`; l = l.slice(0, -1); }
  if (!l.length) return [];
  const mit = l.filter((x) => vorn(x) || HINTEN.test(x)).length;
  // Ein Komma nach einer einzelnen Menge beschreibt nur: „1 Zwiebel, fein gehackt“
  if (l.length > 1 && mit <= 1 && vorn(l[0])) { const weiter = l.slice(1).filter((x) => { const k = kenne(x); return k && !k.weich && flach(x).split(' ').length <= 4 && !/^(in|fein|grob|gehackt|geschnitten)/i.test(x); }); l = [l[0], ...weiter]; }
  return l.flatMap((x) => {
    const u = x.split(/\s+(?:und|and|&|\+)\s+/i); if (u.length < 2) return [x];
    const alle = u.every((y) => { const k = kenne(y); return k && (vorn(y) || !k.weich); }); return alle && (!vorn(u[0]) || u.slice(1).every((y) => vorn(y) || kenne(y).wuerze || kenne(y).salz)) ? u : [x];
  });
}
const TUT = /(?:braten|kochen|mischen|rühren|schneiden|lassen|backen|geben|verteilen|servieren|köcheln|würfeln|dünsten|rösten|pürieren|stellen|streuen|schmecken|hacken|waschen|schälen|mengen|heizen|gießen|formen|rollen|legen|füllen|toppen|garnieren|anrichten|genießen|ziehen|drücken|verquirlen|schlagen)\b|\b(?:add|cook|stir|mix|bake|fry|simmer|serve|chop|preheat|combine|toss|blend|boil|roast|whisk|heat|finish|saut[eé])\b/i;
/** Wie sehr sieht die Zeile nach einer Zutat aus? */
function istZutat(s) {
  if (!s || s.length > 90 || NAHRWERT.test(s) || /^\d+[.)]\s/.test(s) || RUF.test(s)) return false;
  const z = liesZutat(s), k = kenne(z.name); if (!z.name || z.name.length > 60) return false;
  if (z.wert !== null && z.einheit) return /[a-zäöü]{2}/i.test(z.name) && z.name.split(' ').length <= 8;
  if (z.wert !== null) return !!k && z.name.split(' ').length <= 6; const u = s.split(/,\s*|\s+(?:und|and|&)\s+/i); if (u.length > 1) return s.length < 60 && u.every((x) => { const y = kenne(x); return y && !y.weich; });
  return !!k && !k.weich && z.name.split(' ').length <= 5;
}

/**
 * Zerlegt den Text.
 * @param {string} text
 * @returns {{name: string, portionen: number|null, stueck: boolean, zeit: number, mahlzeit: string[], link: string|null, zutaten: object[], schritte: string[]}}
 */
export function liesRezept(text) {
  const link = text.match(/https:\/\/[^\s<>"']+/)?.[0]?.replace(/[).,]+$/, '') ?? null;
  const roh = text.replace(/https?:\/\/\S+/g, ' ').replace(/\r\n?/g, '\n').replace(/(?:…|\.\.\.)\s*(?:mehr|more)\s*$/gim, '').split('\n').map((z) => z.replace(/(^|\s)[#@][\p{L}\p{N}_.]+/gu, '$1')).map(glatt).filter((z, i, l) => !(/^\d{1,2}$/.test(z) && /^(?:portionen|personen|servings)$/i.test(l[i - 1] || ''))).map((z) => (/^(?:schritt für schritt|step by step|schritt \d{1,2}(?:\s*(?:\/|von)\s*\d{1,2})?):?$/i.test(z) ? 'Zubereitung' : z)).filter((z) => z && !MUELL.test(z) && !/^@?(?=.*[._\d])[a-z0-9._]{4,30}$/.test(z) && /[\p{L}\p{N}]/u.test(z));
  if (/gefällt|… ?mehr|\.\.\. ?mehr|liked by|^vor \d+ /im.test(text) && /^[a-z0-9._]+$/.test(roh[0] || '')) roh.shift();
  const kopfZutat = roh.some((z) => K_ZUTAT.test(z)), kopfSchritt = roh.some((z) => K_SCHRITT.test(z) && (z.length < 45 || /:/.test(z.slice(0, 45))));
  // Umgebrochene Zeilen (Bildschirmfoto) wieder verbinden
  const zeilen = []; for (const z of roh) {
    const vor = zeilen.at(-1), kopf = (x) => K_ZUTAT.test(x) || K_SCHRITT.test(x) || K_SCHLUSS.test(x) || K_TEIL.test(x);
    const offen = vor && !kopf(z) && !kopf(vor) && !/[.!?:]$/.test(vor) && (/[,&(–-]$|\b(und|mit|in|der|die|das|den|für|auf|and|with|the|bei|zu|von|ca\.?|im|oder|dann|eine?n?)$/i.test(vor) || (vor.length > 24 && /^[a-zäöü]/.test(z) && !/^(etwas|eine?|ca|salz|optional)\b/.test(z) && !vorn(z)) || (/^\p{L}/u.test(z) && (/,/.test(vor) || /^[\d.,/\s]+\p{L}{0,8}$/u.test(vor)) && /(?:^|[\s,])(?:\d[\d.,/]*|ein\w*)\s*(?:g|kg|ml|l|el|tl|dosen?|prisen?|bund|becher|zehen?|handvoll|packung|pck|stück|rote|grüne|große|kleine)?$/i.test(vor)) || (vor.split('(').length > vor.split(')').length));
    if (offen) zeilen[zeilen.length - 1] = `${vor.replace(/([a-zäöü])-$/, '$1')}${/[a-zäöü]-$/.test(vor) && /^[a-zäöü]/.test(z) ? '' : ' '}${z}`; else zeilen.push(z);
  }
  const zutaten = [], schritte = []; let teil = 'kopf', name = '';
  const nimmZutaten = (s) => { for (const x of zerlege(s)) if (!NAHRWERT.test(x) && !/^\W*$/.test(x)) zutaten.push(liesZutat(x)); };
  const nimmSchritt = (s) => { const o = satzweise(s.replace(/^(?:schritt\s*)?\d{1,2}\s*[.):]\s*/i, '').trim()).filter((x) => !RUF.test(x) && !NAHRWERT.test(x)).join(' '); if (o.length < 4 || NAHRWERT.test(o) || (K_SCHLUSS.test(o) && o.length < 80)) return; if (o.length > 160 && !/^\d/.test(s)) schritte.push(...satzweise(o)); else schritte.push(o); };
  const saetze = zeilen.flatMap((z) => (!/^\d+[.)]\s/.test(z) && mengenIn(z) >= 2 && teile(z).length >= 2 && !K_SCHRITT.test(z) ? satzweise(z) : [z]));
  for (const z of saetze) {
    if (K_ZUTAT.test(z) && teil !== 'schritt') { teil = 'zutat'; const d = z.replace(K_ZUTAT, '').replace(/^\s*\([^)]*\)/, '').replace(/^\s*(?:für|for)\s+(?:\d+|ein\w*|zwei|vier)(?:-\d+)?\s*[a-zäöü]*/i, '').replace(/^\s*[:\-–]+\s*/, '').trim(); if (d && (mengenIn(d) || istZutat(d))) nimmZutaten(d); continue; }
    if (K_SCHRITT.test(z) && (z.length < 45 || /:/.test(z.slice(0, 45)))) { teil = 'schritt'; const d = /:/.test(z) ? z.slice(z.indexOf(':') + 1).trim() : ''; if (d) nimmSchritt(d); continue; }
    if (K_SCHLUSS.test(z)) { if (teil !== 'kopf') teil = teil === 'zutat' && !kopfSchritt ? 'frei' : 'schluss'; continue; }
    if (K_TEIL.test(z) && !istZutat(z)) { if (teil === 'kopf' || teil === 'frei') teil = 'frei'; continue; }
    if (teil === 'schritt') { nimmSchritt(z); continue; }
    if (teil === 'schluss') continue;
    const nummer = /^(?:schritt\s*)?\d{1,2}\s*[.)]\s+\S/i.test(z), liste = !nummer && mengenIn(z) >= 2 && teile(z).length >= 2 && !(TUT.test(z) && !vorn(z) && !/^[^,]{2,60}[,:]\s*\d/.test(z)), satz = /[.!?]\s+\p{Lu}|[.!?]$/u.test(z) && z.split(' ').length > 5;
    if (nummer) { if (teil === 'zutat' && !zutaten.length && istZutat(z.replace(/^\d+[.)]\s+/, ''))) { nimmZutaten(z.replace(/^\d+[.)]\s+/, '')); continue; } if (zutaten.length) { nimmSchritt(z); if (!kopfZutat || !kopfSchritt) teil = 'frei'; } continue; }
    if (teil === 'zutat') { if (satz && !liste && !istZutat(z) && !kopfSchritt) { teil = 'frei'; nimmSchritt(z); } else if (z.length < 200 || liste) { if (!portionen(z) || vorn(z)) nimmZutaten(z); } continue; }
    if ((liste || (istZutat(z) && (vorn(z) || !TUT.test(z)))) && !(kopfZutat && teil === 'kopf')) { const erst = teile(z)[0]; if (liste && !zutaten.length && !vorn(erst) && !istZutat(erst) && !/:/.test(erst) && !name) name = erst; const p = z.match(/^[^:]{2,60}:\s*(?=.*\d)/); const l = liste && p && !vorn(z) ? z.slice(p[0].length) : z; nimmZutaten(liste && name === erst ? l.slice(l.indexOf(erst) + erst.length).replace(/^[\s,;]+/, '') : l); teil = 'frei'; continue; }
    if (!zutaten.length) { if (!name && !NAHRWERT.test(z) && !RUF.test(z)) name = z; } else if (z.split(' ').length > 2) nimmSchritt(z);
  }
  if (zutaten.length < 2 && !(kopfZutat && zutaten.length)) {
    zutaten.length = 0; const schon = new Set();
    for (const x of zeilen.filter((z) => z !== name).join(' ').split(/[,.;!:]\s+|\s(?:und|mit|and|with|in|dazu|on|top)\s/i)) { const z = liesZutat(x.trim()), k = kenne(z.name); if (!k || k.wasser || schon.has(k.name) || NAHRWERT.test(x)) continue; schon.add(k.name); zutaten.push({ ...z, name: k.name, geraten: true, roh: x.trim().slice(0, 80) }); }
    if (!schritte.length) schritte.push(...satzweise(zeilen.filter((z) => z !== name).join(' ')).filter((x) => !RUF.test(x)));
  }
  // Der Name: erster Satz der ersten brauchbaren Zeile, ohne Portionen und Zeit
  name = (name.split(/(?<=[!?])\s+|\.\s+|\s[–|]\s|:\s/)[0] || '').replace(new RegExp(`[\\s,(–-]*(?:für|ergibt|for|serves|makes)\\s+(?:ca\\.?\\s*)?(?:\\d+|eine?|zwei|vier)(?:-\\d+)?\\s*(?:${PERSON})?.*$`, 'i'), '').replace(/\(\s*\)?/g, '').replace(/[\s,;:.!–-]+$/, '').trim();
  if (name.length > 60) name = name.slice(0, 60).replace(/\s+\S*$/, '');
  const p = portionen(text.replace(/[\p{Extended_Pictographic}️]/gu, ' ')), jePerson = roh.some((z) => K_ZUTAT.test(z) && /\b(?:je|pro|per)\s+(?:person|portion|box|kopf|serving)\b/i.test(z));
  // Mengen je Person: auf das ganze Rezept hochrechnen
  if (jePerson && p) for (const x of zutaten) { if (x.wert !== null) x.wert *= p.n; }
  return { name, portionen: p?.n ?? (jePerson ? 1 : null), stueck: !!p?.stueck, zeit: dauer(text), mahlzeit: (MAHL.find(([m]) => m.test(`${name} `)) || MAHL.find(([m]) => m.test(text.slice(0, 160))) || [0, ['mittag', 'abend']])[1], link, zutaten, schritte };
}

// ---------- Zutaten zuordnen ----------
const GEGART = /(?<!un)gekocht|(?<!un)cooked|(?<!un)gegart/i, FAKTOR = [[/^(reis|risottoreis|reis_vollkorn|quinoa|bulgur|hirse)$/, 2.6], [/^(nudeln|nudeln_vollkorn|reisnudeln)$/, 2.2], [/^couscous$/, 2.3], [/^linsen/, 2.4]];
const GAREN = [['frittieren', /frittier|deep.?fr/i], ['grillen', /\bgrill/i], ['schmoren', /schmor|braise/i], ['ofen', /\bofen|backofen|überback|airfryer|heißluftfritt|\boven|\bbake|roast|auf dem blech/i], ['pfanne', /anbrat|\bbrat|pfanne|\bfry|\bpan\b|sauté|scharf an|anschwitz|anrös|glasig|sear/i], ['duensten', /dünst|dämpf|steam/i], ['kochen', /koch|köchel|simmer|boil|garen|ziehen lassen/i]];
const IMMER = /^(reis|risottoreis|reis_vollkorn|nudeln|nudeln_vollkorn|reisnudeln|couscous|bulgur|quinoa|hirse|gnocchi|linsen|linsen_rot|kartoffel|suesskartoffel|bls:E432000)$/, WARM = /^(haehnchen|pute|hack|rinder|schweine|lachs|seelachs|kabeljau|garnelen|ei$|forelle|bls:[UVTGK]|brokkoli|blumenkohl|zucchini|aubergine|kuerbis|champignons|spinat|gruene_bohnen|lauch|paprika|zwiebel|karotte|knoblauch|tomaten_dose|tomaten_passiert|tofu|erbsen|pak_choi|kartoffel|suesskartoffel|bls:M5245)/;
function garart(id, name, schritte) {
  if (!IMMER.test(id) && !WARM.test(id)) return 'roh';
  const stamm = flach(name).split(' ').at(-1).slice(0, 6), saetze = schritte.flatMap(satzweise), eigen = saetze.filter((s) => flach(s).includes(stamm)), finde = (l) => GAREN.find(([, m]) => l.some((s) => m.test(s)))?.[0];
  return finde(eigen) || (IMMER.test(id) ? 'kochen' : /^(haehnchen|pute|hack|rinder|schweine|lachs|seelachs|kabeljau|garnelen|ei$|bls:U)/.test(id) ? finde(saetze) || 'roh' : 'roh');
}
const ML = { ml: 1, cl: 10, dl: 100, l: 1000 }, GEWICHT = { g: 1, kg: 1000, oz: 28.35, lb: 453.6 };
/** Gramm einer Zeile und ob die Umrechnung verlässlich ist */
function gramm(z, t) {
  const m = t.mass || {}, w = z.wert, gr = z.groesse;
  if (z.klammer && (w === null || !GEWICHT[z.einheit])) { let g = z.klammer.g * (z.einheit && ['dose', 'glas', 'pck'].includes(z.einheit) && w > 1 && z.klammer.g <= 500 ? w : 1); if (z.einheit === 'dose' && m.dose < 300 && !z.klammer.netto && z.klammer.g / (w || 1) >= 380) g *= 0.6; return [g, true]; }
  if (w === null) return [m.el && m.d >= 0.8 ? 10 : m.hand ? Math.min(m.hand, 30) : m.el ? m.el : m.stk || 20, false];
  if (z.je) return [w * z.je * (z.einheit === 'dose' && m.dose < 300 && z.je >= 380 ? 0.6 : 1), true]; const e = z.einheit;
  if (GEWICHT[e]) return [w * GEWICHT[e], true]; if (ML[e]) return [w * ML[e] * (m.d || 1), true];
  const el = m.el || 12; if (e === 'el') return [w * el * gr, !!m.el]; if (e === 'tl') return [w * el / 3 * gr, !!m.el]; if (e === 'tasse') return [w * 240 * (m.d || 0.6), !!m.d];
  if (e === 'prise') return [w * 0.5, true]; if (e === 'schuss') return [w * (m.schuss || 10), true]; if (e === 'spritzer') return [w * (m.spritzer || 5), true];
  if (e === 'cm' || e === 'daumen') return [(e === 'cm' ? w : 1) * (m[e] || 10), !!m[e]];
  if (e && e !== 'stk') return [w * (m[e] || m.stk || m.pck || 100) * gr, !!m[e]];
  return m.stk ? [w * m.stk * gr, true] : [w * (m.pck || 100), false];
}

/**
 * Ordnet die Zutaten zu und rechnet auf eine Portion um.
 * @param {ReturnType<typeof liesRezept>} r
 * @param {(text: string) => {zutat: string|null, code: string, name: string}[]} suche Suche in der BLS für Unbekanntes
 * @returns {{zutaten: {roh: string, treffer: {zutat, code}|null, name: string, gramm: number, garart: string, sicher: boolean}[], gewuerze: string[], dazu: string[], dazuText: string[]}} gramm gilt für das ganze Rezept
 */
export function ordneZu(r, suche) {
  const zutaten = [], gewuerze = new Set(), dazu = [], dazuText = [];
  const schlicht = (id) => r.zutaten.some((z) => kenne(z.name)?.id === id);
  for (const z of r.zutaten) {
    let t = kenne(z.name); if (z.einheit === 'dose' && t?.id === 'tomate') t = { ...t, ...KENNT.get('gehackte tomaten'), name: t.name };
    if (t?.wasser || !z.name) continue;
    if (t?.salz) { zutaten.push({ roh: z.roh, treffer: { zutat: 'salz' }, name: t.name, gramm: z.wert !== null && ['el', 'tl', 'g'].includes(z.einheit) ? z.wert * ({ el: 15, tl: 5, g: 1 })[z.einheit] : 2, garart: 'roh', sicher: true, salz: true }); continue; }
    // „1 TL Paprika“ und „Paprika“ neben Salz sind das Gewürz, „1 Paprika“ ist die Schote
    if (t?.id === 'paprika' && t.name === 'paprika' && (['tl', 'el', 'prise'].includes(z.einheit) || (z.wert === null && schlicht('salz')))) { gewuerze.add('paprika_edelsuess'); continue; }
    if (t?.wuerze) { if (t.id) gewuerze.add(t.id); else { dazu.push(z.name); dazuText.push(z.roh); } continue; }
    if (t) {
      let [g, ok] = gramm(z, t); const roh = FAKTOR.find(([m]) => m.test(t.id)); if (GEGART.test(z.roh) && roh) { g /= roh[1]; ok = false; }
      zutaten.push({ roh: z.roh, treffer: t.id.startsWith('bls:') ? { zutat: null, code: t.id.slice(4) } : { zutat: t.id }, name: t.name, gramm: g, garart: garart(t.id, t.name, r.schritte), sicher: ok && !t.weich && !t.mass.frei && !z.geraten }); continue;
    }
    if (z.wert === null && z.name.split(' ').length > 4) continue;
    const f = suche(z.name)[0] || null; zutaten.push({ roh: z.roh, treffer: f ? { zutat: f.zutat, code: f.code } : null, name: f?.name ?? z.name, gramm: gramm(z, {})[0], garart: 'roh', sicher: false });
  }
  return { zutaten, gewuerze: [...gewuerze], dazu, dazuText: [...new Set(dazuText)] };
}
/** Ohne Angabe: so viele Portionen, dass eine Hauptmahlzeit herauskommt */
export const schaetzePortionen = (kcal, snack) => Math.min(12, Math.max(1, Math.round(kcal / (snack ? 250 : 600))));
