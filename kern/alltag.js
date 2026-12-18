// Alltag: Küchengeräte, Kochaufwand, One-Pot, nur Vorrat, Kosten. Reines JS ohne DOM.
import { passend, varianten } from './gerichte.js';

export const GERAETE = [['herd', 'Herd'], ['ofen', 'Ofen'], ['mikrowelle', 'Mikrowelle'], ['airfryer', 'Airfryer'], ['wasserkocher', 'Wasserkocher'], ['mixer', 'Mixer']];
/** Solange nichts eingestellt ist: alles, was die meisten haben */
export const GERAETE_START = ['herd', 'ofen', 'mikrowelle', 'wasserkocher', 'mixer'];
export const FILTER_LEER = { zeit: null, onepot: false, nurDa: false };
/** Gilt immer als vorhanden */
const IMMER = new Set(['salz', 'rapsoel', 'olivenoel']);

/** Lässt sich das Gericht mit diesen Geräten kochen? Eigene Gerichte ohne Angabe: ja. */
export const geraeteReichen = (gericht, geraete) => (gericht.geraete || []).every((x) => x.split('|').some((y) => (geraete || GERAETE_START).includes(y)));
/** Passt das Gericht zu Zeit und One-Pot? */
export const passtFilter = (gericht, f) => (!f?.zeit || gericht.zeit <= f.zeit) && (!f?.onepot || gericht.onepot === true);

/**
 * Engt eine Komponente auf das ein, was zu Hause ist. null = reicht nicht.
 * @param {{zutat, min, standard, max, schritt, rolle}} x
 * @param {number} da g zu Hause (für mich allein)
 */
export function begrenze(x, da) {
  if (x.rolle === 'wuerze' || IMMER.has(x.zutat)) return { min: x.min, standard: x.standard, max: x.max };
  if (da < x.min || (x.min === 0 && !x.optional && x.standard > 0 && da < x.schritt)) return null;
  const max = Math.min(x.max, x.min + Math.floor((da - x.min) / x.schritt + 1e-9) * x.schritt);
  return { min: x.min, standard: Math.min(x.standard, max), max };
}

/**
 * Richtpreise in € je kg (bzw. l), verzehrfertiger Anteil. Grob von Claude geschätzt, nicht recherchiert; in der App änderbar.
 */
export const PREISE = {
  haferflocken: 1.6, reis: 3, risottoreis: 3.5, reis_vollkorn: 3.5, nudeln: 1.8, nudeln_vollkorn: 2, reisnudeln: 6, couscous: 3.5, bulgur: 3.5, quinoa: 9, hirse: 4, gnocchi: 3, mehl: 1, staerke: 3, brot_roggen: 3.5, brot_misch: 3.5, brot_eiweiss: 7, broetchen: 5, tortilla: 5, knaeckebrot: 5, reiswaffel: 9,
  haehnchen: 11, pute: 12, hack_rind: 12, hack_gemischt: 9, rindersteak: 28, rindergulasch: 15, schweinefilet: 13, kochschinken: 13, putenaufschnitt: 15, lachs: 24, seelachs: 11, kabeljau: 18, forelle: 16, raeucherlachs: 30, thunfisch: 10, garnelen: 20,
  ei: 4.5, milch: 1.2, haferdrink: 1.5, sojadrink: 1.4, joghurt: 2, joghurt_mager: 2, sojajoghurt: 3, sojaschnetzel: 9, skyr: 4, magerquark: 2.6, huettenkaese: 5, feta: 9, mozzarella: 8, mozzarella_light: 8, parmesan: 18, gouda: 9, bergkaese: 15, butter: 8, sahne: 5, saure_sahne: 4,
  linsen: 4, linsen_rot: 4, linsen_dose: 4, kichererbsen: 4, kidneybohnen: 4, weisse_bohnen: 4, tofu: 8, sojasauce: 10, miso: 20, edamame: 8, hummus: 8, tahin: 14,
  spinat: 7, brokkoli: 4, blumenkohl: 3.5, karotte: 1.5, paprika: 5, tomate: 4, tomaten_dose: 2, tomaten_passiert: 2, tomatenmark: 5, tomaten_getrocknet: 18, zucchini: 3, aubergine: 4, gurke: 2.5, romana: 6, feldsalat: 12, rucola: 12, zwiebel: 1.6, fruehlingszwiebel: 8, knoblauch: 9, lauch: 3.5, champignons: 8, kuerbis: 3, suesskartoffel: 3, kartoffel: 1.6, mais: 5, weisskohl: 1.5, rote_bete: 4, knollensellerie: 2.5, gruene_bohnen: 4, erbsen: 4, pak_choi: 7, avocado: 9, oliven: 9, ingwer: 8, petersilie: 30, schnittlauch: 35, basilikum: 35,
  apfel: 2.5, banane: 2, beeren: 7, heidelbeeren: 13, erdbeeren: 8, orange: 3, birne: 3, kiwi: 5, zitronensaft: 6, limettensaft: 8, dattel: 9, walnuesse: 15, mandeln: 13, haselnuesse: 15, cashews: 16, mandelmus: 25, erdnussmus: 9, erdnuesse: 7, sonnenblumenkerne: 6, kuerbiskerne: 14, leinsamen: 5, chia: 9, sesam: 9,
  kokosmilch: 5, rapsoel: 2.5, olivenoel: 10, leinoel: 14, sesamoel: 20, honig: 10, ahornsirup: 25, kakao: 18, bitterschokolade: 13, senf: 4, weinessig: 2, balsamico: 8, salz: 1,
  spaetzle: 4, maultaschen: 7, blaetterteig: 6, pizzateig: 4, laugenbrezel: 8, croissant: 10, toast: 2.5, fladenbrot: 3.5, baguette: 4, bagel: 8, milchreis: 2.5, griess: 1.8, semmelknoedel: 4, kloesse: 3, pommes: 2.5, schupfnudeln: 4, lasagneplatten: 3, mienudeln: 5, udon: 6, glasnudeln: 10, reispapier: 12, polenta: 2.5, schweineschnitzel: 9, schweinebraten: 8, kalbsschnitzel: 32, rinderroulade: 18, rinderbrust: 14, haehnchenkeule: 8, entenbrust: 22, lamm: 24, leberkaese: 9, weisswurst: 11, bratwurst: 9, kasseler: 10, parmaschinken: 32, salami: 16, matjes: 14, thunfisch_frisch: 32, muscheln: 14, tintenfisch: 14, sardellen: 45, sauerkraut: 2.5, rotkohl: 1.6, rosenkohl: 4, gruenkohl: 3, kohlrabi: 3, wirsing: 2, chinakohl: 2.2, pfifferlinge: 22, staudensellerie: 3, fenchel: 4, okra: 8, artischocken: 12, mascarpone: 8, ricotta: 6, halloumi: 13, paneer: 13, frischkaese: 7, schmand: 4.5, camembert: 9, butterschmalz: 12, zucker: 1.2, backpulver: 8, apfelmus: 2.5, ananas: 3.5, mango: 5, granatapfel: 14, himbeeren: 16, trauben: 4.5, preiselbeeren: 9, cranberries: 13, kokosraspel: 8, pistazien: 28, popcornmais: 4, kichererbsenmehl: 6, nori: 90, ketchup: 3.5, fischsauce: 10, meerrettich: 14, rotwein: 6, tortellini: 7, tortelloni: 7, pilzravioli: 9, wiener: 10, speck: 15, creme_fraiche: 6, cheddar: 11, joghurt_griechisch: 4, eigelb: 12, paniermehl: 6, zuckerschoten: 10, radieschen: 6, spargel: 10, steinpilze: 35, baerlauch: 30, cornichons: 8, kapern: 20, mayonnaise: 6, pinienkerne: 45, mango_getrocknet: 18, aprikosen_getrocknet: 12, rosinen: 5, walnussoel: 20, weisswein: 6,
};
/** Ohne Preis (eigene Zutaten, Produkte): nach Marktbereich */
const PREIS_MARKT = { obst: 4, gemuese: 4, brot: 4, fleisch: 13, fisch: 18, kuehl: 6, trocken: 5, konserve: 4, gewuerz: 10, tiefkuehl: 7, sonstiges: 6 };
export const preisVon = (id, zutat, eigene = {}) => eigene[id] ?? PREISE[id] ?? PREIS_MARKT[zutat?.markt] ?? 6;

/** Aufschlag für die Reihenfolge, wenn eine Portion mehr kostet, als ihr vom Budget zusteht. */
export const teuer = (kosten, anteil) => (anteil > 0 ? Math.min(0.6, 0.3 * Math.max(0, kosten / anteil - 1)) : 0);

const GEWICHT = { eiweiss: 3, beilage: 2, gemuese: 1, obst: 1 };
const haupt = (liste) => new Map(liste.filter((x) => GEWICHT[x.rolle] && !x.optional && x.standard > 0).map((x) => [x.zutat, GEWICHT[x.rolle]]));
/** Wie viel zwei Zutatenlisten gemeinsam haben, 0 bis 1, gemessen an der ersten. */
export function aehnlich(a, b) {
  const x = haupt(a), y = haupt(b), alle = [...x.values()].reduce((s, v) => s + v, 0);
  return alle ? [...x].reduce((s, [id, v]) => s + (y.has(id) ? v : 0), 0) / alle : 0;
}

/** Gerichte zum Namen, für die Suche nach dem Wunschessen: [{gericht, variante, name}] */
export function sucheGerichte(gerichte, vorrat, profil, text, titel) {
  const flach = (s) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss'), worte = flach(text).split(/[^a-z0-9]+/).filter(Boolean);
  if (worte.join('').length < 2) return [];
  return gerichte.filter((g) => !g.weg).map((g) => {
    const v = passend(g, profil, vorrat).varianten[0]; if (!v) return null;
    const name = titel(g, v.komponenten.map((x) => x.zutat)), f = flach(name), auch = flach(varianten(g).flatMap((x) => x.komponenten).map((x) => vorrat.zutaten[x.zutat].name).join(' '));
    const p = worte.every((w) => f.includes(w)) ? (f.startsWith(worte[0]) ? 0 : 1) : worte.every((w) => f.includes(w) || auch.includes(w)) ? 2 : null;
    return p === null ? null : { gericht: g.id, variante: v.id, name, p };
  }).filter(Boolean).sort((a, b) => a.p - b.p || a.name.localeCompare(b.name, 'de')).map(({ p, ...x }) => x);
}
