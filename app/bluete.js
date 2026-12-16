// Blatt „Blüte“ (SPEC-6, Auftrag C): acht Nährstoffe als Blume, Kombinationen.
// Alle Werte kommen aus z.bilanz() bzw. z.bilanzWoche(). Kein Text, der die Bedienung erklärt.
import { zeichen } from './bilder.js';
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

/** Kombinationen je Mahlzeit: Paare mit Marke, Pfeil nur sichtbar, Wort nur für Vorleser. */
function kombiAbschnitt(liste) {
  const abschnitt = el('section', 'bl-abschnitt');
  abschnitt.append(el('h3', 'bl-ueberschrift', 'Kombinationen'));
  for (const m of liste) {
    abschnitt.append(el('h4', 'bl-mahlzeit', m.name));
    for (const k of m.liste) {
      const gut = k.art !== 'hemmt';
      const marke = el('span', `bl-marke ${gut ? 'bl-gut' : 'bl-schlecht'}`);
      const pfeil = el('span', null, zeichen(gut ? 'auf' : 'ab'));
      pfeil.setAttribute('aria-hidden', 'true');
      marke.append(`${k.ziel} `, pfeil, el('span', 'bl-nurvor', gut ? 'besser' : 'schlechter'));
      const zeile = el('div', 'bl-kombi');
      zeile.append(el('span', 'bl-kombitext', k.b ? `${k.b} + ${k.a}` : k.a), marke);
      abschnitt.append(zeile);
    }
  }
  return abschnitt;
}

/**
 * Blatt „Blüte“.
 * @param {object} z Zustand aus app/zustand.js
 * @param {'tag'|'woche'} bereich
 */
export function oeffneBluete(z, bereich = 'tag') {
  let ab = null, rose = null, unten = null;
  const daten = () => (bereich === 'woche' ? z.bilanzWoche() : z.bilanz());
  const oeffne = (id) => oeffneNaehrstoff(z, id, bereich);

  /** Kombinationen neu setzen; das Diagramm bleibt, damit Fokus und Blätter bleiben. */
  const fuelleUnten = (d) => {
    const teile = [];
    if (bereich !== 'woche' && d.kombinationen?.length) teile.push(kombiAbschnitt(d.kombinationen));
    umbau(unten, () => unten.replaceChildren(...teile));
  };

  oeffneBlatt({
    titel: TITEL,
    fuelle: (inhalt) => {
      const d = daten();
      rose = baueBlume({ beiTipp: oeffne });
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
