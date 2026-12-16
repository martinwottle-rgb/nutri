// Küchen und „Was isst du?“. Oben die Regeln ohne DOM, unten das Zeichnen.
import { zeichen } from '../bilder.js';
import { bildEl } from '../fotos.js';
import { el, klapp } from '../rad.js';

/** Längstes Freitext-Stück in Zeichen. */
export const MAX_EINTRAG = 40;
export const MAX_KUECHEN = 3;
export const FORMEN = [['alles', 'Alles'], ['flexi', 'Flexitarisch'], ['pesce', 'Mit Fisch'], ['vegetarisch', 'Vegetarisch'], ['vegan', 'Vegan']].map(([id, text]) => ({ id, text }));
const KUECHEN = [['deutsch', 'Deutsch', 'gulasch'], ['italienisch', 'Italienisch', 'nudeln'], ['mediterran', 'Mediterran', 'filet'], ['asiatisch', 'Asiatisch', 'asiafleisch'], ['indisch', 'Indisch', 'huhncurry'], ['mexikanisch', 'Mexikanisch', 'wrap'], ['orientalisch', 'Orientalisch', 'hummus'], ['griechisch', 'Griechisch', 'griechisch'], ['amerikanisch', 'Amerikanisch', 'burger']];

// Ausschlüsse: Name, Felder im Profil. Ein Name kann mehrere Einträge setzen, dann fällt beides weg.
const V = 'nichtVertragen', M = 'nichtMag';
const OHNE = [['Laktose', [[V, 'laktose']]], ['Gluten', [[V, 'gluten']]], ['Nüsse', [[V, 'nuesse']]], ['Ei', [[V, 'ei']]], ['Soja', [[V, 'soja']]], ['Fisch', [[V, 'fisch_allergie'], [M, 'fisch']]], ['Meeresfrüchte', [[V, 'krebstiere'], [M, 'meeresfruechte']]], ['Schwein', [[M, 'schwein']]], ['Pilze', [[M, 'pilze']]], ['Koriander', [[M, 'koriander']]], ['Oliven', [[M, 'oliven']]]];
// Erkennt die Eingabe unter „Andere“ und erscheint dann als eigener Chip
const WEITERE = [['Erdnüsse', [[V, 'erdnuss']]], ['Sellerie', [[V, 'sellerie']]], ['Milch', [[V, 'milch']]], ['Sesam', [[V, 'sesam']]], ['Senf', [[V, 'senf']]], ['Honig', [[M, 'honig']]], ['Rind', [[M, 'rind_nicht']]], ['Geflügel', [[M, 'gefluegel']]], ['Innereien', [[M, 'innereien']]], ['Spinat', [[M, 'spinat']]], ['Rosenkohl', [[M, 'rosenkohl']]], ['Rote Bete', [[M, 'rote_bete']]], ['Zwiebeln', [[M, 'zwiebeln']]]];
const AUCH = { weizen: 'Gluten', nuss: 'Nüsse', eier: 'Ei', huhnerei: 'Ei', garnelen: 'Meeresfrüchte', krebstiere: 'Meeresfrüchte', krabben: 'Meeresfrüchte', muscheln: 'Meeresfrüchte', champignons: 'Pilze', pilz: 'Pilze', olive: 'Oliven', schweinefleisch: 'Schwein', rindfleisch: 'Rind', erdnuss: 'Erdnüsse', zwiebel: 'Zwiebeln', milcheiweiss: 'Milch', kuhmilch: 'Milch', milchprodukte: 'Milch', sojabohnen: 'Soja', lactose: 'Laktose' };
const flach = (s) => s.toLocaleLowerCase('de-DE').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').trim();
const ALLE = [...OHNE, ...WEITERE];
/** Eingetippter Name → bekannter Ausschluss [Name, Felder] oder null */
export const bekannt = (text) => { const t = flach(text), n = (Object.hasOwn(AUCH, t) ? AUCH[t] : null) ?? ALLE.find(([x]) => flach(x) === t)?.[0]; return n ? ALLE.find(([x]) => x === n) : null; };
const gesetzt = (p, [, felder]) => felder.some(([f, id]) => (p[f] || []).includes(id));
/** Setzt oder löst einen Ausschluss mit allen seinen Einträgen */
export function setzeOhne(p, felder, an) { for (const [f, id] of felder) p[f] = an ? [...new Set([...(p[f] || []), id])] : (p[f] || []).filter((x) => x !== id); }

/**
 * Zerlegt Freitext: Trennung an Kommas, Leerraum kürzen, je Eintrag höchstens MAX_EINTRAG Zeichen, leere Teile fallen weg.
 * @param {string} text
 * @returns {string[]}
 */
export function zerlegeFreitext(text) {
  return String(text)
    .split(',')
    .map((teil) => teil.replace(/\s+/g, ' ').trim().slice(0, MAX_EINTRAG).trim())
    .filter((teil) => teil.length > 0);
}

/**
 * Fügt Freitext-Einträge an „nichtFrei“ an. Doppelte (Groß/Klein egal) werden übersprungen.
 * @param {string[]} nichtFrei
 * @param {string} text
 * @returns {string[]} neue Liste
 */
export function fuegeFreitextHinzu(nichtFrei, text) {
  const neu = [...nichtFrei];
  const vorhanden = new Set(nichtFrei.map((s) => s.toLowerCase()));
  for (const eintrag of zerlegeFreitext(text)) {
    const schluessel = eintrag.toLowerCase();
    if (vorhanden.has(schluessel)) continue;
    vorhanden.add(schluessel);
    neu.push(eintrag);
  }
  return neu;
}

/**
 * Entfernt einen Freitext-Eintrag.
 * @param {string[]} nichtFrei
 * @param {string} eintrag
 * @returns {string[]} neue Liste
 */
export function entferneFreitext(nichtFrei, eintrag) {
  return nichtFrei.filter((x) => x !== eintrag);
}

function chip(text, an, klick) { const b = el('button', 'a-chip', text); b.type = 'button'; b.setAttribute('aria-pressed', String(an)); b.addEventListener('click', () => klick(b)); return b; }

/** Ernährungsform als Chips, genau eine. */
export function baueFormen(p, geaendert) {
  const box = el('div', 'a-chips'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Ernährungsform');
  for (const f of FORMEN) box.append(chip(f.text, p.form === f.id, (b) => { p.form = f.id; for (const x of box.children) x.setAttribute('aria-pressed', String(x === b)); geaendert(); }));
  return box;
}

/** Ausschlüsse als Chips. „Andere“ klappt darunter ein Feld zum Eintippen auf, jeder Eintrag wird ein Chip. */
export function baueOhne(p, geaendert) {
  p.nichtFrei ??= [];
  const box = el('div', 'a-chips'), feld = el('input'), dazu = el('button', 'rund', zeichen('plus')), form = el('form', 'feld ob-andere', feld, dazu), fach = klapp(form), da = new Map();
  Object.assign(feld, { type: 'text', autocomplete: 'off', maxLength: 120, enterKeyHint: 'done', placeholder: 'z. B. Rosenkohl' }); feld.setAttribute('aria-label', 'Andere Zutat'); dazu.type = 'submit'; dazu.setAttribute('aria-label', 'Hinzufügen');
  const andere = chip('Andere', false, () => { const auf = !fach.classList.contains('auf'); fach.zeig(auf); andere.setAttribute('aria-expanded', String(auf)); if (auf) { feld.focus({ preventScroll: true }); setTimeout(() => fach.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 300); } else feld.blur(); });
  andere.removeAttribute('aria-pressed'); andere.setAttribute('aria-expanded', 'false');
  const zeichne = () => {
    const liste = [...OHNE.map((e) => ({ name: e[0], an: gesetzt(p, e), setze: (an) => setzeOhne(p, e[1], an) })), ...WEITERE.filter((e) => gesetzt(p, e)).map((e) => ({ name: e[0], an: true, setze: () => setzeOhne(p, e[1], false) })), ...p.nichtFrei.map((x) => ({ name: x, an: true, setze: () => { p.nichtFrei = entferneFreitext(p.nichtFrei, x); } }))];
    const alt = da.size > 0, bleibt = new Set(liste.map((x) => x.name));
    for (const [n, b] of da) if (!bleibt.has(n)) { b.remove(); da.delete(n); }
    for (const x of liste) {
      let b = da.get(x.name);
      if (!b) { const neu = chip(x.name, x.an, () => neu.tippe()); b = neu; da.set(x.name, b); box.insertBefore(b, andere.parentElement === box ? andere : null); if (alt) b.animate([{ scale: '0.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' }); }
      b.setAttribute('aria-pressed', String(x.an)); b.tippe = () => { x.setze(!x.an); zeichne(); geaendert(); };
    }
    if (!andere.parentElement) box.append(andere);
  };
  const nimm = () => { if (!feld.value.trim()) return; const frei = []; for (const t of zerlegeFreitext(feld.value)) { const e = bekannt(t); if (e) setzeOhne(p, e[1], true); else frei.push(t); } p.nichtFrei = fuegeFreitextHinzu(p.nichtFrei, frei.join(',')); feld.value = ''; zeichne(); geaendert(); };
  form.addEventListener('submit', (e) => { e.preventDefault(); nimm(); feld.focus({ preventScroll: true }); });
  // Wer tippt und gleich weitergeht, verliert nichts
  feld.addEventListener('blur', nimm);
  zeichne(); return el('div', 'ob-gruppe', box, fach);
}

export const kuechen = {
  id: 'kuechen', titel: 'Welche Küchen magst du?', grund: '#efe6d3',
  baue(p, geaendert) {
    p.gern = p.gern.filter((x) => KUECHEN.some((k) => k[0] === x)).slice(0, MAX_KUECHEN);
    const nr = el('span', 'ob-zahl'), gitter = el('div', 'ob-kuechen');
    const male = () => { nr.textContent = `${p.gern.length} von ${MAX_KUECHEN}`; gitter.classList.toggle('voll', p.gern.length >= MAX_KUECHEN); for (const b of gitter.children) b.setAttribute('aria-pressed', String(p.gern.includes(b.dataset.k))); };
    for (const [id, name, bild] of KUECHEN) {
      const b = el('button', 'ob-kueche', el('span', 'teller', bildEl(bild, true), el('span', 'ob-haken', zeichen('haken'))), name); b.type = 'button'; b.dataset.k = id;
      b.addEventListener('click', () => { if (p.gern.includes(id)) p.gern = p.gern.filter((x) => x !== id); else if (p.gern.length < MAX_KUECHEN) p.gern = [...p.gern, id]; else return; male(); geaendert(); }); gitter.append(b);
    }
    male(); return [el('p', 'ob-stand', `Wähle bis zu ${MAX_KUECHEN}`, nr), gitter];
  },
  fehler: () => null,
};

export default {
  id: 'essen', titel: 'Was isst du?', grund: '#b4ceaf', foto: 'gruen', hoch: true,
  baue: (p, geaendert) => [baueFormen(p, geaendert), el('div', 'ob-gruppe', el('h2', '', 'Ohne'), baueOhne(p, geaendert))],
  fehler: () => null,
};
