// Blatt „Blüte“ (SPEC-6, Auftrag C): acht Nährstoffe als Blume, Kombinationen.
// Alle Werte kommen aus z.bilanz() bzw. z.bilanzWoche(). Kein Text, der die Bedienung erklärt.
import { kombiZeile } from './kombi.js';
import { umbau } from './wachsen.js';
import { oeffneBlatt } from './blatt.js';
import { baueBlume, mikroWerte } from './blume.js';
import { oeffneNaehrstoff } from './naehrstoff.js';

const TITEL = 'Mikronährstoffe';

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Kombinationen je Mahlzeit, jede Zeile klappt ihre Erklärung auf */
function kombiAbschnitt(liste, offen) {
  const abschnitt = el('section', 'bl-abschnitt');
  abschnitt.append(el('h3', 'bl-ueberschrift', 'Kombinationen'));
  for (const m of liste) {
    const box = el('div', 'r-paare');
    box.append(...m.liste.map((k, i) => kombiZeile(k, `${m.platz}:${k.id}:${i}`, offen)));
    abschnitt.append(el('h4', 'bl-mahlzeit', m.name), box);
  }
  return abschnitt;
}

/**
 * Blatt „Blüte“.
 * @param {object} z Zustand aus app/zustand.js
 * @param {'tag'|'woche'} bereich
 * @param {string} [tag] Datum
 */
export function oeffneBluete(z, bereich = 'tag', tag = z.datum) {
  let ab = null, rose = null, unten = null; const offen = new Set();
  const daten = () => (bereich === 'woche' ? z.bilanzWoche(tag) : z.bilanz(tag));
  const oeffne = (id) => oeffneNaehrstoff(z, id, bereich, tag);

  /** Kombinationen neu setzen; das Diagramm bleibt, damit Fokus und Blätter bleiben. */
  const fuelleUnten = (d) => {
    const teile = [];
    if (bereich !== 'woche' && d.kombinationen?.length) teile.push(kombiAbschnitt(d.kombinationen, offen));
    umbau(unten, () => unten.replaceChildren(...teile));
  };

  oeffneBlatt({
    titel: TITEL,
    fuelle: (inhalt) => {
      const d = daten();
      rose = baueBlume({ beiTipp: oeffne, stand: true });
      rose.svg.dataset.teil = 'mikro'; rose.svg.dataset.kern = String(256 / 340);
      rose.setze(mikroWerte(d.naehrstoffe));
      const wrap = el('div', 'bl-wrap bm-grund');
      wrap.append(rose.svg);
      unten = el('div', 'bl-unten');
      inhalt.append(wrap, unten);
      fuelleUnten(d);
      ab = z.beiAenderung(() => {
        const neu = daten();
        rose.setze(mikroWerte(neu.naehrstoffe));
        fuelleUnten(neu);
      });
    },
    beiZu: () => { ab?.(); ab = null; },
  });
}
