// Blatt „Kalorien“, „Eiweiß“, „Kohlenhydrate“ oder „Fett“: Blume mit der Aufschlüsselung, Zeilen, Woche, Woher.
// Alle Werte kommen aus z.makro(), hier wird nur gezeigt.
import { oeffneBlatt } from './blatt.js';
import { baueBlume, bunt } from './blume.js';
import { anteil, balken, kopf, woche, woher } from './naehrstoff.js';

const KLASSE = { kcal: 'n-kcal', eiweiss: 'n-eiweiss', kh: 'n-kh', fett: 'n-rest' };

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** @param {'kcal'|'eiweiss'|'kh'|'fett'} id @param {'tag'|'woche'} [bereich] */
export function oeffneMakro(z, id, bereich = 'tag', tag = z.datum) {
  const m = z.makro(id, bereich, tag), a = anteil(m.plan, m.ziel), f = KLASSE[id];
  return oeffneBlatt({
    titel: m.name,
    fuelle: (box) => {
      box.append(kopf(m, anteil(m.wert, m.ziel), f), balken(a, anteil(m.stand, m.ziel), f));
      if (m.blaetter.length) {
        const n = m.blaetter.length, blume = baueBlume({ blaetter: bunt(m.blaetter.map((x) => [x.id, x.name])), start: n === 4 ? 45 : 0, breit: n < 6 ? 42 : 33, kreis: m.kreis });
        blume.setze(m.blaetter);
        const grund = el('div', 'bl-wrap bm-grund'); grund.append(blume.svg); box.append(grund);
      }
      if (m.zeilen.length) {
        const karte = el('dl', 'n-karte n-teile');
        for (const x of m.zeilen) { const zeile = el('div'); zeile.append(el('dt', null, x.name), el('dd', x.zuViel ? 'n-rest' : null, x.text)); karte.append(zeile); }
        box.append(karte);
      }
      if (m.tage.some((t) => t.wert !== null)) box.append(...woche(tag, m.tage, m, f));
      if (m.quellen.length) box.append(...woher(m));
    },
  });
}
