// Gewicht auf der Seite Ich: Schnitt, Verlauf, Eintragen, Vorschlag für neue Kalorien. Präfix gw-.
import { zeichen } from './bilder.js';
import { umbau, zeig } from './wachsen.js';
import { wischbar } from './wisch.js';
import { oeffneBlatt } from './blatt.js';
import { parseZahl } from './profil.js';

const NS = 'http://www.w3.org/2000/svg', B = 320, H = 132, TAG = 864e5;
const kilo = (v) => `${v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
const tagKurz = (d) => new Date(`${d}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const tagLang = (d) => new Date(`${d}T12:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });

function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }
function knopf(klasse, text, fokus, beiKlick) { const b = el('button', klasse, text); b.type = 'button'; b.dataset.fokus = fokus; b.addEventListener('click', beiKlick); return b; }
function form(name, attribute) { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(attribute)) e.setAttribute(k, v); return e; }

/** Verlauf: Punkte sind Einträge, die Linie ist der Schnitt, gestrichelt das Ziel. beiZeig(punkt|null) beim Darüberfahren. */
function kurve({ punkte, linie, ziel, von, bis }, beiZeig) {
  const s = form('svg', { viewBox: `0 0 ${B} ${H}`, class: 'gw-kurve', role: 'img', 'aria-label': `Verlauf von ${kilo(linie[0].kg)} bis ${kilo(linie.at(-1).kg)}` });
  const alle = [...punkte.map((p) => p.kg), ...linie.map((p) => p.kg), ...(ziel ? [ziel] : [])], mitte = (Math.min(...alle) + Math.max(...alle)) / 2, spanne = Math.max(3, Math.max(...alle) - Math.min(...alle));
  const t0 = Date.parse(von), breit = Math.max(1, Date.parse(bis) - t0), x = (d) => 6 + ((Date.parse(d) - t0) / breit) * (B - 12), y = (kg) => H / 2 - ((kg - mitte) / spanne) * (H - 44);
  if (ziel) { const t = form('text', { x: 6, y: y(ziel) + 18, class: 'gw-zieltext' }); t.textContent = kilo(ziel); s.append(form('line', { x1: 6, x2: B - 6, y1: y(ziel), y2: y(ziel), class: 'gw-ziel' }), t); }
  for (const p of punkte) s.append(form('circle', { cx: x(p.datum), cy: y(p.kg), r: 3, class: 'gw-punkt' }));
  s.append(form('path', { d: linie.map((p, i) => `${i ? 'L' : 'M'}${x(p.datum).toFixed(1)} ${y(p.kg).toFixed(1)}`).join(''), class: 'gw-linie' }), form('circle', { cx: x(linie.at(-1).datum), cy: y(linie.at(-1).kg), r: 5, class: 'gw-jetzt' }));
  const marke = form('circle', { r: 6, class: 'gw-marke', visibility: 'hidden' }); s.append(marke);
  const zeig = (e) => { const r = s.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * B, p = punkte.reduce((a, b) => (Math.abs(x(b.datum) - px) < Math.abs(x(a.datum) - px) ? b : a)); marke.setAttribute('cx', x(p.datum)); marke.setAttribute('cy', y(p.kg)); marke.setAttribute('visibility', 'visible'); beiZeig(p); };
  const weg = () => { marke.setAttribute('visibility', 'hidden'); beiZeig(null); };
  s.addEventListener('pointerdown', zeig); s.addEventListener('pointermove', zeig); for (const n of ['pointerleave', 'pointerup', 'pointercancel']) s.addEventListener(n, weg);
  return s;
}

/** Karten für die Seite Ich */
export function baueGewicht(z) {
  const g = z.gewicht(), box = el('div', 'w-liste'), karte = el('section', 'w-karte');
  if (g.vorschlag) {
    const v = g.vorschlag, k = el('section', 'w-karte gw-vorschlag'), zeile = el('p', 'gw-neu'), reihe = el('div', 'gw-knoepfe');
    zeile.append(el('span', 'gw-neu-zahl', `${v.kcal.toLocaleString('de-DE')} kcal`), el('span', 'leise', `statt ${g.kcal.toLocaleString('de-DE')}`));
    reihe.append(knopf('knopf zweit', 'Später', 'gw-spaeter', () => z.spaeterKcal()), knopf('knopf', 'Übernehmen', 'gw-nimm', () => z.nimmKcal()));
    k.append(el('h3', 'a-titel', v.art === 'erreicht' ? 'Ziel erreicht' : 'Neuer Vorschlag'), zeile, reihe); box.append(k);
  }
  if (g.jetzt !== null) {
    const kopf = el('div', 'a-kopf'), zahl = el('span', 'gw-zahl'), neben = el('span', 'leise gw-neben');
    const zeige = (p) => { zahl.textContent = kilo(p ? p.kg : g.jetzt); neben.textContent = p ? tagLang(p.datum) : g.ende ? `Ziel ${tagLang(g.ende)}` : 'im Schnitt'; };
    zeige(null); kopf.append(zahl, neben); karte.append(kopf);
    if (g.punkte.length > 1) { const achse = el('div', 'gw-achse leise'); achse.append(el('span', undefined, tagKurz(g.von)), el('span', undefined, 'Heute')); karte.append(kurve({ ...g, bis: z.heute }, zeige), achse); }
  }
  karte.append(knopf('knopf zweit', 'Eintragen', 'gw-neu', () => oeffneGewicht(z))); box.append(karte);
  return box;
}

export function oeffneGewicht(z) {
  oeffneBlatt({ titel: 'Gewicht', fuelle: (box, zu) => {
    const label = el('label', 'feld'), feld = el('input'), tag = el('label', 'feld'), datum = el('input'), fehler = el('p', 'ob-fehler'), liste = el('div', 'gw-liste');
    Object.assign(feld, { type: 'text', inputMode: 'decimal', autocomplete: 'off', enterKeyHint: 'done', placeholder: 'kg' }); label.append(el('span', 'feld-name', 'kg'), feld);
    Object.assign(datum, { type: 'date', value: z.heute, max: z.heute }); tag.append(el('span', 'feld-name', 'Tag'), datum);
    fehler.setAttribute('role', 'alert'); fehler.hidden = true; let gefragt = null;
    const melde = (t) => { fehler.textContent = t; zeig(fehler, !!t); };
    const sichere = () => {
      const kg = parseZahl(feld.value), d = datum.value;
      if (kg === null || kg < 30 || kg > 400) { melde('Bitte ein Gewicht zwischen 30 und 400 kg.'); return; }
      if (!d || d > z.heute) { melde('Bitte einen Tag bis heute.'); return; }
      // Vertippt? Weit weg vom Schnitt erst beim zweiten Mal annehmen
      const alt = z.gewicht().jetzt; if (alt !== null && Math.abs(kg - alt) / alt > 0.08 && gefragt !== `${kg}${d}`) { gefragt = `${kg}${d}`; melde(`Wirklich ${kilo(kg)}?`); return; }
      z.setzeGewicht(d, Math.round(kg * 10) / 10); zu();
    };
    feld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); sichere(); } });
    const zeichneListe = () => umbau(liste, () => liste.replaceChildren(...z.gewicht().alle.slice(-30).reverse().map((e) => {
      const r = el('div', 'a-reihe'), weg = knopf('rund', zeichen('kreuz'), `gw-weg-${e.datum}`, () => { z.setzeGewicht(e.datum, null); zeichneListe(); }); weg.setAttribute('aria-label', `${tagLang(e.datum)} löschen`);
      r.append(el('span', 'gw-tag', tagLang(e.datum)), el('span', 'gw-wert', kilo(e.kg)), weg); return wischbar(r, () => { z.setzeGewicht(e.datum, null); zeichneListe(); }, tagLang(e.datum));
    })));
    zeichneListe(); const b = knopf('knopf', 'Sichern', 'gw-sichern', sichere); box.append(label, tag, fehler, b, liste); setTimeout(() => feld.focus({ preventScroll: true }));
  } });
}
