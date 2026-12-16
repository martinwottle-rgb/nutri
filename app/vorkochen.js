// Vorkochen: Gericht wählen, Mahlzeiten antippen, fertig. Die erste Mahlzeit ist der Kochtag, die anderen bekommen Boxen.
import { zaehler } from './bauteile.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { teller } from './fotos.js';

function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }
const tagName = (d, z) => (d === z.heute ? 'Heute' : d === z.plusTage(z.heute, 1) ? 'Morgen' : new Date(`${d}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'long' }));
const abstand = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/** @param {object} z Zustand aus app/zustand.js */
export function oeffneVorkochen(z) {
  const blatt = oeffneBlatt({ titel: 'Vorkochen', fuelle: (box, zu) => {
    const liste = () => {
      const l = el('div', 'x-liste');
      for (const g of z.vorkochWahl().slice(0, 30)) {
        const b = el('button', 'x-zeile v-zeile'); b.type = 'button'; b.dataset.schluessel = `v:${g.gericht}`;
        b.append(teller(g.bild), el('span', 'x-zeile-name', g.titel), el('span', 'x-zahl', `${g.tage} Tage`));
        b.addEventListener('click', () => { blatt.setzeTitel(g.titel); schritt(box, plan(g, zu)); }); l.append(b);
      }
      return l;
    };
    box.append(liste());
  } });

  function plan(g, zu) {
    const tage = z.vorkochPlaetze(g.gericht), alle = tage.flatMap((t) => t.plaetze.map((p) => ({ datum: t.datum, id: p.id }))), name = (x) => `${x.datum}:${x.id}`, gewaehlt = new Set();
    let extra = 0;
    const erster = () => alle.find((x) => gewaehlt.has(name(x)))?.datum ?? null;
    /** Reicht eine Box vom Kochtag bis zu diesem Tag? */
    const reicht = (von, d) => { const n = abstand(von, d); return n >= 0 && (n <= g.tage || g.einfrieren); };
    // Vorschlag: einmal am Tag, solange es frisch hält
    for (const x of alle) if (gewaehlt.size < 3 && ![...gewaehlt].some((y) => y.startsWith(x.datum)) && (!erster() || abstand(erster(), x.datum) <= g.tage)) gewaehlt.add(name(x));
    const chips = new Map(), reihen = tage.map((t) => {
      const r = el('div', 'v-tag'), c = el('div', 'a-chips'); r.append(el('span', 'v-name', tagName(t.datum, z)), c);
      for (const p of t.plaetze) {
        const x = { datum: t.datum, id: p.id }, b = el('button', 'a-chip', p.name); b.type = 'button'; b.setAttribute('aria-label', `${tagName(t.datum, z)}, ${p.name}`);
        b.addEventListener('click', () => { const n = name(x); if (gewaehlt.has(n)) gewaehlt.delete(n); else gewaehlt.add(n); const von = erster(); if (von) for (const y of alle) if (!reicht(von, y.datum)) gewaehlt.delete(name(y)); zeichne(); });
        chips.set(name(x), b); c.append(b);
      }
      return { r, t };
    });
    const los = el('button', 'knopf'); los.type = 'button';
    los.addEventListener('click', () => { if (z.planeVor(g.gericht, alle.filter((x) => gewaehlt.has(name(x))), extra)) zu(); });
    function zeichne() {
      const von = erster();
      for (const x of alle) { const b = chips.get(name(x)), an = gewaehlt.has(name(x)); b.setAttribute('aria-pressed', String(an)); b.classList.toggle('v-koch', an && x === alle.find((y) => gewaehlt.has(name(y)))); }
      // Frühere Tage bleiben antippbar, sie werden dann zum Kochtag. Was zu spät ist, tritt zurück.
      for (const { r, t } of reihen) { const aus = !!von && t.datum > von && !reicht(von, t.datum); r.classList.toggle('v-aus', aus); r.inert = aus; }
      const n = gewaehlt.size + extra; los.disabled = !gewaehlt.size; los.textContent = n === 1 ? '1 Portion' : `${n} Portionen einplanen`;
    }
    const teile = [...reihen.map((x) => x.r)];
    if (g.einfrieren) { const r = el('div', 'v-tag v-frost'); r.append(el('span', 'v-name', 'Einfrieren'), zaehler({ name: 'Einfrieren', wert: 0, min: 0, max: 6, beiAenderung: (n) => { extra = n; zeichne(); } })); teile.push(r); }
    const fuss = el('div', 'r-fuss'); fuss.append(los); teile.push(fuss); zeichne();
    return teile;
  }
}
