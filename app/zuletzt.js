// Letzte Suchen, je Bereich die jüngsten fünf. Gemerkt wird, was gewählt wurde, nicht jeder Tippversuch.
import { lies, schreibe } from './speicher.js';
import { umbau } from './wachsen.js';
import { wischbar } from './wisch.js';

const WIEVIEL = 5; let stand = {};
const geladen = lies('suchen').then((x) => { if (x && typeof x === 'object') stand = { ...x, ...stand }; }).catch(() => {});
const sichere = () => schreibe('suchen', stand).catch((f) => console.error('Nicht gespeichert', f));
export function merkeSuche(bereich, text) { const t = text.trim(); if (t.length < 2) return; stand[bereich] = [t, ...(stand[bereich] || []).filter((x) => x !== t)].slice(0, WIEVIEL); sichere(); }

/** Abschnitt „Zuletzt“. beiWahl bekommt den Text. Leer, solange es nichts gibt. */
export function baueZuletzt(bereich, beiWahl) {
  const box = document.createElement('div'); box.className = 'z-box';
  const zeichne = () => {
    const l = stand[bereich] || []; if (!l.length) { box.replaceChildren(); return; }
    const h = document.createElement('h3'); h.className = 'a-titel'; h.textContent = 'Zuletzt';
    box.replaceChildren(h, ...l.map((t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'x-zeile'; b.dataset.schluessel = `zuletzt:${t}`; const n = document.createElement('span'); n.className = 'x-zeile-name'; n.textContent = t; b.append(n); b.addEventListener('click', () => beiWahl(t)); return wischbar(b, () => { stand[bereich] = stand[bereich].filter((x) => x !== t); sichere(); umbau(box, zeichne); }, t); }));
  };
  zeichne(); geladen.then(() => { if (!box.childElementCount) zeichne(); }); return box;
}
