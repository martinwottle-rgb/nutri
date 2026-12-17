// Die Blüte aus dem App-Icon (werkzeuge/icons.mjs, Entwurf 1b) als Diagramm: ein Glasblatt je Wert, Länge = Deckung.
import { feder } from './bewegung.js';

const NS = 'http://www.w3.org/2000/svg';
/** Farben des Icons, dazu Flieder, damit bei ungerader Zahl nie zwei gleiche nebeneinander liegen. */
export const FARBEN = ['#DC9512', '#8A4E9C', '#F6C324', '#7F8420'];
const FLIEDER = '#C08AD2';
/** Mikronährstoffe: [id, Beschriftung, Farbe] im Uhrzeigersinn ab oben. Lange Namen stehen schräg, dort ist Platz. */
export const MIKRO = [
  ['eisen', 'Eisen', '#DC9512'], ['magnesium', 'Magnesium', '#8A4E9C'], ['folat_aeq', 'Folat', '#F6C324'], ['vit_d', 'Vit. D', '#7F8420'],
  ['jod', 'Jod', '#DC9512'], ['calcium', 'Calcium', '#8A4E9C'], ['vit_b12', 'B12', '#F6C324'], ['vit_c', 'Vit. C', '#7F8420'],
];
const M = 170, INNEN = 21, R100 = 104, HOECHSTENS = 1.1, BREIT = 33;
let nr = 0;

function svg(tag, attribute = {}, klasse) {
  const e = document.createElementNS(NS, tag);
  if (klasse) e.setAttribute('class', klasse);
  for (const [k, v] of Object.entries(attribute)) e.setAttribute(k, String(v));
  return e;
}

/** Blütenblatt wie im Icon, von der Mitte nach oben: Länge l, halbe Breite b. */
const blatt = (l, b) => `M${M} ${M}C${M - b * 0.5} ${M - l * 0.2} ${M - b * 1.25} ${M - l * 0.62} ${M - b * 0.82} ${M - l * 0.86}C${M - b * 0.5} ${M - l * 1.04} ${M + b * 0.5} ${M - l * 1.04} ${M + b * 0.82} ${M - l * 0.86}C${M + b * 1.25} ${M - l * 0.62} ${M + b * 0.5} ${M - l * 0.2} ${M} ${M}Z`;
const kreis = (r) => `M${M - r} ${M}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

function verlauf(id, stufen, ziel) {
  const g = svg('linearGradient', { id, ...ziel });
  for (const [offset, farbe, deck] of stufen) g.append(svg('stop', { offset, 'stop-color': farbe, 'stop-opacity': deck }));
  return g;
}

/** Glasschicht: Schatten, Farbe, Schein von oben, Lichtkante innen. setze(d) ändert die Form. */
function glas(p, i, farbe, deck) {
  const g = svg('g'), clip = svg('clipPath', { id: `${p}c${i}` }), form = svg('path'), innen = svg('g', { 'clip-path': `url(#${p}c${i})` });
  const wege = [svg('path', { fill: '#1c0b22', opacity: 0.2, filter: `url(#${p}w)`, transform: 'translate(0 4)' }), svg('path', { fill: farbe, opacity: deck }), svg('path', { fill: `url(#${p}s)` }), svg('path', { fill: 'none', stroke: `url(#${p}k)`, 'stroke-width': 5 })];
  clip.append(form); innen.append(wege[2], wege[3]); g.append(clip, wege[0], wege[1], innen);
  return { g, setze: (d) => { for (const w of [form, ...wege]) w.setAttribute('d', d); } };
}

/** Werte der Mikro-Blume aus z.bilanz().naehrstoffe */
export const mikroWerte = (liste) => MIKRO.map(([id]) => {
  const n = liste.find((x) => x.id === id), teil = (v) => (n?.ziel > 0 ? v / n.ziel : 0), wert = n?.wert ?? n?.plan ?? 0, a = teil(wert);
  return { id, laenge: teil(n?.plan ?? 0), stand: a, text: `${n?.mindestens && a > 0 ? '≥\u00a0' : ''}${Math.round(a * 100).toLocaleString('de-DE')}\u00a0%` };
});
/** [id, name] mit Farben versehen, reihum */
export const bunt = (liste) => liste.map(([id, name], i) => [id, name, liste.length % 4 === 1 && i === liste.length - 1 ? FLIEDER : FARBEN[i % 4]]);

/** Wo die Beschriftung steht: Abstand von der Mitte und Ausrichtung. Lange Namen rücken unten unter die Blätter. */
function ort(grad, lang) {
  const w = (grad - 90) * Math.PI / 180, c = Math.cos(w), s = Math.sin(w), h = Math.abs(s);
  if (Math.abs(c) < 0.1) return [0, 134 * s, 'middle'];
  let dx = h > 0.1 ? 113 : 122, dy = 134 * h;
  if (h > 0.6) { dx = lang ? 30 : h > 0.9 ? 22 : 65; dy = h > 0.9 ? 131 : h > 0.78 ? 122 : 112; }
  else if (h > 0.35) { dx = lang ? 30 : 102; dy = lang ? 112 : 78; }
  return [Math.sign(c) * dx, Math.sign(s) * dy, c > 0 ? 'start' : 'end'];
}

/**
 * @param {{blaetter?: [id, name, farbe][], start?: number, breit?: number, klein?: boolean, kreis?: boolean, stand?: boolean, beiTipp?: (id: string) => void}} o
 *   start: Winkel des ersten Blatts; klein: nur das Bild; kreis: gestrichelte Linie bei 100 %; stand: Geplantes blass, Gegessenes voll; Beschriftet wird das Gegessene; ohne beiTipp ist die Blume nur Bild
 * @returns {{svg: SVGElement, setze: (werte: {id, laenge: number, stand?: number, text?: string, zuViel?: boolean}[]) => void}} laenge 1 = Ziel
 */
export function baueBlume({ blaetter = MIKRO, start = 0, breit = BREIT, klein = false, kreis: mitKreis = !klein, stand = false, beiTipp } = {}) {
  const p = `bm${++nr}`, bild = svg('svg', klein ? { viewBox: '42 42 256 256', 'aria-hidden': 'true' } : { viewBox: '0 0 340 340', role: beiTipp ? 'group' : 'img' }, `bm${klein ? ' bm-klein' : ''}${beiTipp ? ' bm-tipp' : ''}`);
  const defs = svg('defs'), weich = svg('filter', { id: `${p}w`, x: '-30%', y: '-30%', width: '160%', height: '160%' });
  weich.append(svg('feGaussianBlur', { stdDeviation: 6 }));
  defs.append(weich,
    verlauf(`${p}s`, [[0, '#fff', 0.34], [0.5, '#fff', 0], [1, '#2a1530', 0.12]], { x2: 0, y2: 1 }),
    verlauf(`${p}k`, [[0, '#fff', 0.95], [0.45, '#fff', 0.12], [1, '#fff', 0.5]], { x2: 0.6, y2: 1 }));
  const mitte = glas(p, 'm', '#2A1530', 1); mitte.setze(kreis(INNEN));

  const teile = blaetter.map(([id, name, farbe], i) => {
    const grad = start + (i * 360) / blaetter.length;
    const halt = svg('g', { transform: `rotate(${grad} ${M} ${M})`, 'data-farbe': farbe }, beiTipp ? 'bm-teil' : ''), wachs = svg('g', {}, 'bm-blatt'), schicht = glas(p, i, farbe, 0.9);
    const blass = stand ? svg('path', { fill: farbe, opacity: 0.28 }) : null;
    wachs.style.setProperty('--i', String(i)); if (blass) wachs.append(blass); wachs.append(schicht.g); halt.append(wachs);
    const teil = { id, name, halt, schicht, blass, jetzt: null };
    const zieh = (n) => feder(0, (v) => { teil.jetzt[n] = v; maleBlatt(teil); }); teil.f = { laenge: zieh('laenge'), stand: zieh('stand') }; for (const f of Object.values(teil.f)) f.genau = 0.002;
    if (klein) return teil;
    const label = svg('g', beiTipp ? { tabindex: 0, role: 'button' } : {}, 'bm-label'), feld = svg('rect', { rx: 10 }, 'bm-feld'), n = svg('text', {}, 'bm-name'), z = svg('text', {}, 'bm-zahl');
    const [dx, dy, anker] = ort(grad % 360, name.length > 14), x = M + dx, y = M + dy, breite = name.length > 14 ? 144 : 78;
    n.textContent = name;
    n.setAttribute('y', y - 3); z.setAttribute('y', y + 14);
    for (const t of [n, z]) { t.setAttribute('x', x); t.setAttribute('text-anchor', anker); }
    for (const [k, v] of Object.entries({ x: Math.min(338 - breite, Math.max(2, anker === 'middle' ? x - breite / 2 : anker === 'start' ? x - 5 : x + 5 - breite)), y: y - 24, width: breite, height: 48 })) feld.setAttribute(k, String(v));
    label.append(feld, n, z);
    if (beiTipp) {
      label.addEventListener('click', () => beiTipp(id)); halt.addEventListener('click', () => beiTipp(id));
      label.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); beiTipp(id); } });
    }
    return Object.assign(teil, { label, zahl: z });
  });

  // Reihenfolge wie im Icon: erst jedes zweite, darüber die übrigen Blätter
  bild.append(defs, ...teile.filter((_, i) => i % 2).map((t) => t.halt), ...teile.filter((_, i) => i % 2 === 0).map((t) => t.halt), mitte.g);
  if (mitKreis) bild.append(svg('circle', { cx: M, cy: M, r: R100 }, 'bm-ziel'));
  if (!klein) bild.append(...teile.map((t) => t.label));

  // Gemessen ab dem Rand der Mitte, damit auch wenig sichtbar bleibt
  const form = (a) => { const l = INNEN + (R100 - INNEN) * Math.min(Math.max(a || 0, 0), HOECHSTENS); return blatt(l, Math.min(breit, l * 0.45)); };
  function maleBlatt(t) { t.schicht.setze(form(stand ? t.jetzt.stand : t.jetzt.laenge)); t.blass?.setAttribute('d', form(t.jetzt.laenge)); }
  const setze = (werte) => {
    for (const t of teile) {
      const w = werte.find((x) => x.id === t.id) || { laenge: 0, text: '' };
      // Beim ersten Mal sofort, danach wachsen die Blätter auf den neuen Wert
      const ziel = { laenge: w.laenge || 0, stand: w.stand || 0 };
      if (!t.jetzt) { t.jetzt = { ...ziel }; for (const n of ['laenge', 'stand']) t.f[n].setze(ziel[n]); } else for (const n of ['laenge', 'stand']) t.f[n].zu(ziel[n], { antwort: 0.5, daempfung: 0.8 });
      if (klein) continue;
      t.zahl.textContent = w.text; t.zahl.classList.toggle('bm-zuviel', !!w.zuViel);
      if (beiTipp) t.label.setAttribute('aria-label', `${t.name}, ${w.text}`);
    }
    if (!klein) bild.setAttribute('aria-label', beiTipp ? 'Mikronährstoffe' : werte.map((w) => `${teile.find((t) => t.id === w.id)?.name} ${w.text}`).join(', '));
  };
  return { svg: bild, setze };
}
