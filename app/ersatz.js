// Blatt hinter den drei Punkten: Schneller, Auf morgen, Auslassen. Eingetragen wird über das Plus (mahlzeit.js). Präfix x-.
import { zeig } from './wachsen.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { oeffneSchneller } from './alltag.js';

const WOCHE = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];

function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }
function knopf(text, zusatz, aktion) { const b = el('button', zusatz ? `knopf ${zusatz}` : 'knopf', text); b.type = 'button'; b.addEventListener('click', aktion); return b; }

/**
 * @param {object} z Zustand aus app/zustand.js
 * @param {string} platzId
 * @param {string} [tag] Datum; bleibt, auch wenn nach Mitternacht ein anderer Tag offen ist
 */
export function oeffneMehr(z, platzId, tag = z.datum) {
  const platz = z.plaetze(tag).find((p) => p.id === platzId), name = platz?.name ?? '';
  const geplant = platz?.status === 'gewaehlt' && tag === z.datum && tag >= z.heute;
  let blatt = null, inhalt = null, zu = () => {};

  function zeigeStart() {
    blatt?.setzeTitel(name);
    const fehler = el('p', 'ob-fehler', 'Morgen ist dieser Platz schon belegt.'); fehler.setAttribute('role', 'alert'); fehler.hidden = true;
    schritt(inhalt, [
      ...(platz.topf || z.rezept(platzId).fremd ? [] : [knopf('Schneller', 'zweit', () => oeffneSchneller(z, platzId, () => zu()))]),
      knopf('Auf morgen', 'zweit', () => { if (z.verschiebe(platzId)) zu(); else zeig(fehler, true); }), fehler,
      knopf('Auslassen', 'zweit', () => zeigeAuslassen(true)),
    ], true);
    inhalt.scrollTop = 0;
  }

  /** Auslassen: nur heute oder an festen Wochentagen */
  function zeigeAuslassen(zurueck) {
    const tage = new Set(z.ausTage(platzId)), reihe = el('div', 'a-chips x-wochentage');
    blatt?.setzeTitel(`Kein ${name.replace(/^(Mittag|Abend)$/, '$1essen')}`);
    for (const [n, kurz] of WOCHE) { const b = el('button', 'a-chip', kurz); b.type = 'button'; b.setAttribute('aria-pressed', String(tage.has(n))); b.addEventListener('click', () => { const an = !tage.has(n); if (an) tage.add(n); else tage.delete(n); b.setAttribute('aria-pressed', String(an)); }); reihe.append(b); }
    const ja = knopf('Auslassen', null, () => { z.lassAus(platzId, tag); z.setzeAusTage(platzId, [...tage]); zu(); });
    schritt(inhalt, [el('h3', 'x-abschnitt', 'Jede Woche'), reihe, ja, ...(zurueck ? [knopf('Zurück', 'zweit', zeigeStart)] : [])]);
    inhalt.scrollTop = 0;
  }

  blatt = oeffneBlatt({ titel: geplant ? name : `Kein ${name.replace(/^(Mittag|Abend)$/, '$1essen')}`, fuelle: (box, schliesse) => { inhalt = box; zu = schliesse; if (geplant) zeigeStart(); else zeigeAuslassen(false); } });
}
