// Teller von auswärts: Bausteine, Vorlagen mit tauschbaren Beilagen, Kleinigkeiten und die Antwort einer KI auf ein Foto. Reines JS ohne DOM.
// Werte kommen aus der BLS, die üblichen Mengen in g sind Schätzungen von Claude.
import { komponente } from './naehrwerte.js';

export const GRUPPEN = [['haupt', 'Hauptteil'], ['beilage', 'Beilage'], ['sosse', 'Soße'], ['extra', 'Extras']];
const MAKROS = ['kcal', 'eiweiss', 'fett', 'kh', 'ballaststoffe'];

/** id: [Gruppe, Name, BLS-Code, übliche Menge g] */
export const BAUSTEINE = Object.fromEntries(Object.entries({
  schnitzel: ['haupt', 'Schnitzel', 'Y332132', 180], schnitzel_natur: ['haupt', 'Schnitzel natur', 'Y332212', 160], wiener_schnitzel: ['haupt', 'Wiener Schnitzel', 'Y231322', 170], putenschnitzel: ['haupt', 'Putenschnitzel', 'Y583312', 170], cordon: ['haupt', 'Cordon bleu', 'Y332832', 200],
  rumpsteak: ['haupt', 'Rumpsteak', 'Y134022', 200], huhn: ['haupt', 'Hähnchenbrust', 'Y562032', 160], brathuhn: ['haupt', 'Brathähnchen', 'Y560322', 220], gyros: ['haupt', 'Gyros', 'Y384112', 200], bratwurst: ['haupt', 'Bratwurst', 'Y021312', 120], currywurst: ['haupt', 'Currywurst', 'Y943032', 200], frikadelle: ['haupt', 'Frikadelle', 'Y036122', 130], leberkaese: ['haupt', 'Leberkäse', 'Y026022', 150],
  schweinebraten: ['haupt', 'Schweinebraten', 'Y352212', 160], sauerbraten: ['haupt', 'Sauerbraten', 'Y162113', 220], roulade: ['haupt', 'Rinderroulade', 'Y151112', 220], gulasch: ['haupt', 'Gulasch', 'Y141123', 250], lachs: ['haupt', 'Lachs', 'Y640312', 150], backfisch: ['haupt', 'Fisch paniert', 'Y623312', 170], camembert: ['haupt', 'Camembert gebacken', 'Y780863', 130], falafel: ['haupt', 'Falafel', 'Y9A1050', 120],
  pommes: ['beilage', 'Pommes', 'X654042', 150], bratkartoffeln: ['beilage', 'Bratkartoffeln', 'X651063', 200], kartoffelsalat: ['beilage', 'Kartoffelsalat', 'X1A2010', 200], kartoffelsalat_mayo: ['beilage', 'Kartoffelsalat mit Mayo', 'X1A2020', 200], salzkartoffeln: ['beilage', 'Salzkartoffeln', 'X610042', 220], pueree: ['beilage', 'Kartoffelpüree', 'X634012', 220], kroketten: ['beilage', 'Kroketten', 'X652912', 140],
  spaetzle: ['beilage', 'Spätzle', 'E438032', 200], nudeln: ['beilage', 'Nudeln', 'E432032', 200], reis: ['beilage', 'Reis', 'X820162', 180], knoedel: ['beilage', 'Semmelknödel', 'X980112', 180], brot: ['beilage', 'Brötchen', 'B511000', 60], fladenbrot: ['beilage', 'Fladenbrot', 'B782100', 100], salat: ['beilage', 'Beilagensalat', 'X201400', 120], krautsalat: ['beilage', 'Krautsalat', 'X238310', 120], gemuese: ['beilage', 'Gemüse', 'X518053', 150], rotkohl: ['beilage', 'Rotkohl', 'X537063', 150], sauerkraut: ['beilage', 'Sauerkraut', 'X530353', 150],
  jaeger: ['sosse', 'Jägersoße', 'X3A3000', 100], pilzrahm: ['sosse', 'Pilzsoße', 'X322053', 100], bratensosse: ['sosse', 'Bratensoße', 'X330053', 80], rahm: ['sosse', 'Rahmsoße', 'X358453', 80], pfeffer: ['sosse', 'Pfeffersoße', 'X336661', 80], kaesesosse: ['sosse', 'Käsesoße', 'X327143', 80], hollandaise: ['sosse', 'Hollandaise', 'X371043', 50], tomatensosse: ['sosse', 'Tomatensoße', 'X331353', 100], kraeuterbutter: ['sosse', 'Kräuterbutter', 'Y790160', 15], ketchup: ['sosse', 'Ketchup', 'R141100', 25], mayo: ['sosse', 'Mayo', 'Q993000', 25], remoulade: ['sosse', 'Remoulade', 'Q999000', 25], senf: ['sosse', 'Senf', 'R132000', 15],
  spiegelei: ['extra', 'Spiegelei', 'Y710142', 55], zwiebeln: ['extra', 'Zwiebeln gebraten', 'X548163', 50], roestzwiebeln: ['extra', 'Röstzwiebeln', 'G860192', 15], champignons: ['extra', 'Champignons', 'K701182', 70], speck: ['extra', 'Speck', 'W410482', 30], kaese: ['extra', 'Käse', 'M402600', 30], preiselbeeren: ['extra', 'Preiselbeeren', 'F4A1900', 25], ananas: ['extra', 'Ananas', 'F501100', 60],
}).map(([id, [gruppe, name, code, gramm]]) => [id, { id, gruppe, name, code, gramm }]));

/** Bekannte Teller: [Name, Symbol, Bausteine] */
export const VORLAGEN = [
  ['Schnitzel mit Pommes', 'schnitzel', 'schnitzel pommes'], ['Wiener Schnitzel mit Kartoffelsalat', 'schnitzel', 'wiener_schnitzel kartoffelsalat preiselbeeren'], ['Jägerschnitzel', 'schnitzel', 'schnitzel pommes jaeger'], ['Rahmschnitzel', 'schnitzel', 'schnitzel_natur spaetzle rahm'], ['Schnitzel mit Spiegelei', 'schnitzel', 'schnitzel bratkartoffeln spiegelei'], ['Cordon bleu', 'schnitzel', 'cordon pommes salat'],
  ['Currywurst mit Pommes', 'hotdog', 'currywurst pommes'], ['Bratwurst mit Pommes', 'hotdog', 'bratwurst pommes senf'], ['Gyrosteller', 'gyros', 'gyros pommes krautsalat'], ['Halbes Hähnchen mit Pommes', 'huhn', 'brathuhn pommes'], ['Steak mit Pommes', 'steak', 'rumpsteak pommes kraeuterbutter salat'],
  ['Schweinebraten mit Knödel', 'braten', 'schweinebraten knoedel bratensosse rotkohl'], ['Sauerbraten mit Knödel', 'braten', 'sauerbraten knoedel rotkohl'], ['Rinderroulade', 'braten', 'roulade pueree rotkohl'], ['Gulasch mit Spätzle', 'gulasch', 'gulasch spaetzle'], ['Leberkäse mit Ei', 'braten', 'leberkaese bratkartoffeln spiegelei'], ['Frikadelle mit Kartoffelsalat', 'braten', 'frikadelle kartoffelsalat senf'], ['Fisch mit Pommes', 'fisch', 'backfisch pommes remoulade'], ['Gebackener Camembert', 'kaese', 'camembert brot salat preiselbeeren'], ['Falafelteller', 'falafel', 'falafel reis salat'],
].map(([name, symbol, teile]) => ({ name, symbol, teile: teile.split(' ').map((id) => teilVon(id)) }));

/** Kleines für zwischendurch, gleiche Form wie AUSWAERTS */
export const KLEINES = [
  ['Brezel', 'brezel', 'B723000', 60, 85, 110, 85, true], ['Butterbrezel', 'brezel', 'X061410', 70, 95, 120, 95, true], ['Belegtes Brötchen', 'baguette', 'X060060', 100, 150, 200], ['Leberkäsbrötchen', 'baguette', 'X041910', 120, 160, 220], ['Croissant', 'croissant', 'D771600', 45, 65, 100, 65, true], ['Apfel', 'apfel', 'F110100', 120, 160, 220, 160], ['Banane', 'banane', 'F503100', 90, 120, 150, 120],
  ['Joghurt mit Frucht', 'joghurt', 'M241300', 125, 150, 250], ['Skyr', 'joghurt', 'M710100', 150, 200, 400], ['Müsliriegel', 'riegel', 'S830000', 25, 40, 60], ['Studentenfutter', 'nuesse', 'H810000', 25, 40, 80], ['Gekochtes Ei', 'ei', 'E111132', 50, 60, 120, 60, true], ['Beilagensalat', 'salat', 'X201400', 100, 150, 250],
].map(([name, symbol, code, klein, mittel, gross, stueck, ganz]) => ({ name, symbol, code, portionen: [klein, mittel, gross], ...(stueck ? { stueck, ganz: !!ganz } : {}) }));

/** Baustein als Teil eines Tellers: {gruppe, name, code, gramm} */
export function teilVon(id) { const b = BAUSTEINE[id]; return { gruppe: b.gruppe, name: b.name, code: b.code, gramm: b.gramm }; }

const flach = (s) => String(s || '').toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').trim();
/** Name aus den Teilen: „Schnitzel mit Pommes und Salat“ */
export function nameAus(teile) {
  const [a, ...rest] = [...teile].sort((x, y) => GRUPPEN.findIndex(([g]) => g === x.gruppe) - GRUPPEN.findIndex(([g]) => g === y.gruppe)).map((t) => t.name); if (!a) return '';
  return rest.length ? `${a} mit ${rest.slice(0, 2).join(' und ')}` : a;
}
const LANG = Object.values(BAUSTEINE).map((b) => [flach(b.name), b]).sort((a, b) => b[0].length - a[0].length);
/** Erkennt Bausteine in einem Suchtext: „Schnitzel mit Reis“ oder „Boerenschnitzel“. Längere Namen zuerst, jeder Textteil zählt nur einmal. */
export function teileAus(text) {
  let rest = flach(text); const l = [];
  for (const [n, b] of LANG) if (n.length >= 4 && rest.includes(n)) { l.push(teilVon(b.id)); rest = rest.replace(n, ' '); }
  return l.sort((x, y) => GRUPPEN.findIndex(([g]) => g === x.gruppe) - GRUPPEN.findIndex(([g]) => g === y.gruppe));
}
/** Vorlagen und gespeicherte Teller, deren Name oder Teile alle Wörter enthalten. „Schnitzel mit Reis“ wird passend gebaut. @returns {{name, symbol, teile}[]} */
export function sucheTeller(text, eigene = []) {
  const worte = flach(text).split(/[^a-z0-9]+/).filter((w) => w && !['mit', 'und', 'auf', 'im'].includes(w)); if (worte.join('').length < 2) return [];
  const l = [...eigene, ...VORLAGEN, ...Object.values(BAUSTEINE).filter((b) => b.gruppe === 'haupt').map((b) => ({ name: b.name, symbol: 'teller', teile: [teilVon(b.id)] }))].filter((t) => { const s = flach(`${t.name} ${t.teile.map((x) => x.name).join(' ')}`).split(/[^a-z0-9]+/); return worte.every((w) => s.some((x) => x.startsWith(w) || x.endsWith(w))); }); // „reis“ soll nicht in „Preiselbeeren“ stecken
  const teile = teileAus(text), deckt = teile.length > 1 && worte.every((w) => teile.some((t) => flach(t.name).includes(w)));
  if (deckt && !l.some((t) => t.teile.length === teile.length)) l.unshift({ name: nameAus(teile), symbol: 'teller', teile });
  return l.filter((t, i) => l.findIndex((x) => x.name === t.name) === i);
}

/** Nährwerte eines Tellers, f: Faktor der ganzen Portion. Teile mit code aus der BLS, mit zutat über codeVon, sonst je = Werte je 100 g. */
export function tellerWerte(db, teile, f = 1, codeVon = () => null) {
  const aus = { kcal: 0, eiweiss: 0, fett: 0, kh: 0, ballaststoffe: 0 };
  for (const t of teile) {
    const g = t.gramm * f, code = t.code || (t.zutat && codeVon(t.zutat)), w = code ? komponente(db, { code, gramm: g }).werte : null;
    for (const [n, x] of Object.entries(w || Object.fromEntries(MAKROS.map((m) => [m, ((t.je?.[m] || 0) * g) / 100])))) if (Number.isFinite(x)) aus[n] = (aus[n] || 0) + x;
  }
  return aus;
}

// ---------- Foto ----------
const MARKE = 'Antworte nur mit diesem JSON';
/** Frage an die KI. name: wonach gesucht wurde */
export const frage = (name = '') => `Schätze die Nährwerte dieser Mahlzeit${name ? ` („${name}“)` : ''}. Nimm das Foto, falls eins dabei ist. Ist dir das Gericht nicht bekannt, such im Internet danach.
Teile sie in ihre Bestandteile auf und schätze das Gewicht verzehrfertig. Denk an Bratfett, Panade und Soße.
${MARKE}, ohne weiteren Text. Alle Nährwerte gelten für die angegebene Menge, gruppe ist haupt, beilage, sosse oder extra:
{"name":"Schnitzel mit Pommes","teile":[{"name":"Schnitzel paniert","gruppe":"haupt","gramm":180,"kcal":395,"eiweiss":34,"fett":20,"kh":19,"ballaststoffe":1}]}`;

const inGrenzen = (x, a, b) => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b;
const kurz = (x, n) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '');
/**
 * Liest die Antwort streng: nur Namen und Zahlen in sinnvollen Grenzen, alles andere fällt weg.
 * @returns {{name: string, teile: object[]}|null} null, wenn nichts Brauchbares darin steht
 */
export function liesAntwort(text) {
  if (String(text).includes(MARKE)) return null; // noch die Frage, nicht die Antwort
  const s = String(text || '').slice(0, 20000), a = s.indexOf('{'), e = s.lastIndexOf('}'); if (a < 0 || e <= a) return null;
  let d; try { d = JSON.parse(s.slice(a, e + 1).replace(/[“”„]/g, '"')); } catch { return null; }
  if (!d || !Array.isArray(d.teile) || !d.teile.length || d.teile.length > 20) return null;
  const teile = [];
  for (const t of d.teile) {
    const name = kurz(t?.name, 60); if (!name || !inGrenzen(t.gramm, 1, 3000)) return null;
    const w = Object.fromEntries(MAKROS.map((m) => [m, t[m] ?? (m === 'ballaststoffe' ? 0 : NaN)]));
    if (!MAKROS.every((m) => inGrenzen(w[m], 0, m === 'kcal' ? 5000 : 1000))) return null;
    // Höchstens reines Fett, und die Makros müssen zu den Kalorien und zum Gewicht passen
    const aus = w.eiweiss * 4 + w.kh * 4 + w.fett * 9; if (w.kcal > t.gramm * 9.2 || w.eiweiss + w.fett + w.kh > t.gramm * 1.05 || Math.abs(aus - w.kcal) > Math.max(60, w.kcal * 0.35)) return null;
    teile.push({ gruppe: GRUPPEN.some(([g]) => g === t.gruppe) ? t.gruppe : 'haupt', name, gramm: Math.round(t.gramm), je: Object.fromEntries(MAKROS.map((m) => [m, Math.round((w[m] / t.gramm) * 1e4) / 100])) });
  }
  return { name: kurz(d.name, 80), teile };
}

/** Gespeicherter Teil in Ordnung? Für Sicherungen. */
export const teilOk = (t) => !!t && typeof t === 'object' && kurz(t.name, 200).length > 0 && inGrenzen(t.gramm, 0, 5000) && (t.gruppe === undefined || GRUPPEN.some(([g]) => g === t.gruppe))
  && (t.code === undefined || t.code === null || (typeof t.code === 'string' && t.code.length <= 60)) && (t.zutat === undefined || typeof t.zutat === 'string') && (t.je === undefined || (t.je && typeof t.je === 'object' && MAKROS.every((m) => inGrenzen(t.je[m] ?? 0, 0, 1000))));
