// Kombinationen: eine Zeile mit Pfeil, Antippen klappt die Erklärung auf. Im Rezept und in der Bilanz gleich.
import { zeichen } from './bilder.js';
import { zeig } from './wachsen.js';

function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }

/** Erklärung. Bei Eiweiß mit der knappen Aminosäure, 100 % deckt den Bedarf. */
function warumTeil({ text, amino, zeilen }) {
  const e = el('div', 'r-warum'); e.append(el('p', null, text)); if (!amino) return e;
  const tab = el('div', 'r-tab'); tab.append(el('span'), el('span', 'r-kopf', 'Eiweiß'), el('span', 'r-kopf', amino));
  zeilen.forEach((x, i) => { const k = i === zeilen.length - 1 ? ' r-zus' : ''; tab.append(el('span', k.trim(), x.name), el('span', `r-zahl${k}`, `${x.eiweiss.toLocaleString('de-DE', { maximumFractionDigits: 1 })} g`), el('span', `r-zahl${k}`, `${Math.round(100 * x.wert)} %`)); });
  e.append(tab); return e;
}

/**
 * @param {object} x Kombination mit mehr = Erklärung
 * @param {string} schluessel eindeutig im Blatt
 * @param {Set<string>} offen aufgeklappte Schlüssel, bleibt über das Neuzeichnen
 */
export function kombiZeile(x, schluessel, offen) {
  const gut = x.art !== 'hemmt', e = el('button', 'r-paar'), auf = el('span', gut ? 'r-auf' : 'r-auf r-ab', `${x.ziel} `), warum = warumTeil(x.mehr), huelle = el('div');
  e.type = 'button'; e.dataset.schluessel = `paar:${schluessel}`; auf.append(zeichen(gut ? 'auf' : 'ab'), el('span', 'bl-nurvor', gut ? 'besser' : 'schlechter'));
  e.append(el('span', null, x.b ? `${x.b} + ${x.a}` : x.a), auf, zeichen('klapp'));
  warum.hidden = !offen.has(schluessel); e.setAttribute('aria-expanded', String(!warum.hidden));
  e.addEventListener('click', () => { const an = !offen.has(schluessel); if (an) offen.add(schluessel); else offen.delete(schluessel); e.setAttribute('aria-expanded', String(an)); zeig(warum, an); });
  huelle.append(e, warum); return huelle;
}
