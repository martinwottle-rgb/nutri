// Blatt: wächst aus dem angetippten Element und geht beim Schließen dorthin zurück. Ohne Herkunft kommt es von unten.
// Am Kopf ziehen, werfen, unterwegs wieder fangen. Der Inhalt scrollt für sich.
import { zeichen } from './bilder.js';
import { feder, gummi, tempoMesser } from './bewegung.js';
import { quelle, wiederfinder } from './wachsen.js';

const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const misch = (a, b, p) => a + (b - a) * p, klemme = (v) => Math.min(1, Math.max(0, v));
const lage = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const sichtbar = (r) => r.w > 0 && r.h > 0 && r.y + r.h > 0 && r.y < innerHeight && r.x + r.w > 0 && r.x < innerWidth;
/** Gemeinsames Bild (data-teil). data-kern: nur dieser Anteil der Breite entspricht dem Gegenstück. */
const kern = (e) => { const r = lage(e), k = Number(e.dataset.kern || 1); return { x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w * k }; };
const offene = new WeakMap(); // Inhalt → Schrittwechsel

/**
 * Öffnet ein Blatt. fuelle(inhalt, schliesse) zeichnet den Inhalt.
 * @param {{titel: string, fuelle: (inhalt: HTMLElement, schliesse: () => void) => void, beiZu?: () => void}} p
 * @returns {{inhalt: HTMLElement, schliesse: () => void, setzeTitel: (t: string) => void}}
 */
export function oeffneBlatt({ titel, fuelle, beiZu }) {
  const b = document.createElement('dialog'), kopf = document.createElement('div'), h2 = document.createElement('h2'), x = document.createElement('button'), inhalt = document.createElement('div');
  const von = RUHE.matches ? null : quelle(), finde = von ? wiederfinder(von) : () => null;
  b.className = 'blatt'; kopf.className = 'blatt-kopf'; inhalt.className = 'blatt-inhalt'; x.className = 'rund blatt-zu';
  h2.textContent = titel; h2.tabIndex = -1; h2.autofocus = true; h2.id = `blatt-${Math.round(performance.now() * 10)}`; b.setAttribute('aria-labelledby', h2.id);
  x.type = 'button'; x.append(zeichen('kreuz')); x.setAttribute('aria-label', 'Schließen');
  kopf.append(h2, x); b.append(kopf, inhalt); document.body.append(b);
  // Eigene Schicht zum Abdunkeln: Nur ihre Deckkraft ändert sich, das Blatt muss dafür nicht neu berechnet werden
  const dunkel = document.createElement('div'); dunkel.className = 'blatt-dunkel'; dunkel.setAttribute('aria-hidden', 'true'); if (dunkel.showPopover) dunkel.popover = 'manual'; document.body.append(dunkel);
  let hoch = 0; const masse = new ResizeObserver(() => { hoch = b.offsetHeight; }); masse.observe(b);
  let h = 600, griff = null, zu = false, weg = null, versatz = 0; const messer = tempoMesser();

  // ---------- Wachsen ----------
  /** Merkt sich Herkunft, Ziel und gemeinsame Bilder. null, wenn es nichts zu verbinden gibt. */
  function verbinde(quell) {
    if (!quell) return null; const s = lage(quell); if (!sichtbar(s)) return null;
    b.style.transform = 'none'; b.style.clipPath = ''; const z = lage(b), bild = quell instanceof SVGElement, css = getComputedStyle(quell), geist = bild ? document.createElement('div') : quell.cloneNode(true);
    geist.classList.add('blatt-geist'); geist.setAttribute('aria-hidden', 'true'); geist.inert = true;
    for (const e of [geist, ...geist.querySelectorAll('[data-fokus], [data-f], [data-schluessel], [data-teil]')]) { if (e.dataset.teil) e.style.visibility = 'hidden'; for (const n of ['fokus', 'f', 'schluessel', 'teil']) delete e.dataset[n]; }
    Object.assign(geist.style, { width: `${s.w}px`, height: `${s.h}px`, transform: `scale(${z.w / s.w})` }); if (bild) geist.style.background = quell.dataset.farbe || 'transparent';
    const oben = inhalt.scrollTop > 0, teile = oben ? [] : [...(quell.dataset?.teil ? [quell] : []), ...quell.querySelectorAll('[data-teil]')].map((q) => ({ q, e: inhalt.querySelector(`[data-teil="${q.dataset.teil}"]`) })).filter((t) => t.e).map((t) => { const e = t.e; e.classList.add('teil-fertig'); for (let k = e; k !== inhalt; k = k.parentElement) if (!k.classList.contains('traegt')) { k.classList.add('traegt'); if (k !== e) trenne(k); } e.style.transform = ''; return { e, von: kern(t.q), da: kern(e) }; });
    b.classList.add('waechst'); b.classList.toggle('waechst-oben', oben); b.append(geist);
    const blenden = [kopf, ...[...inhalt.children].filter((e) => !e.classList.contains('traegt')), ...b.querySelectorAll('.blatt-grund, .teil-fertig .bm-label, .teil-fertig .bm-ziel')]; hoch = z.h;
    return { blenden, quell, s, z, geist, teile, rund: parseFloat(css.borderTopLeftRadius) || 14, bild };
  }
  /** Die Fläche unter einem gemeinsamen Bild blendet für sich, sonst verdeckt sie unterwegs das Alte. */
  function trenne(k) {
    const c = getComputedStyle(k), leer = c.backgroundImage === 'none' && /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c.backgroundColor); if (leer) return;
    const g = document.createElement('span'); g.className = 'blatt-grund'; g.style.backgroundColor = c.backgroundColor; g.style.backgroundImage = c.backgroundImage; k.style.background = 'none'; k.prepend(g);
  }
  function loese() {
    if (!weg) return; weg.geist.remove(); weg.quell.style.visibility = ''; b.classList.remove('waechst', 'waechst-oben'); b.style.clipPath = ''; b.style.opacity = '';
    for (const e of weg.blenden) e.style.opacity = ''; for (const t of weg.teile) t.e.style.transform = ''; for (const e of b.querySelectorAll('.traegt')) e.classList.remove('traegt'); for (const g of b.querySelectorAll('.blatt-grund')) { g.parentElement.style.background = ''; g.remove(); } weg = null;
  }
  function zeichne() {
    const yy = y.x + hub.x, p = weg ? auf.x : 1;
    dunkel.style.opacity = klemme(p) * klemme(1 - y.x / h);
    if (!weg) { b.style.transform = `translateY(${yy}px)`; return; }
    const { s, z } = weg, hoehe = hoch, zy = z.y + (z.h - hoehe), r = { x: misch(s.x, z.x, p), y: misch(s.y, zy, p), w: Math.max(1, misch(s.w, z.w, p)), h: misch(s.h, hoehe, p) }, k = r.w / z.w;
    b.style.transform = `translate(${r.x - z.x}px, ${r.y - zy + yy}px) scale(${k})`;
    b.style.clipPath = `inset(0 0 ${Math.max(0, hoehe - r.h / k)}px 0 round ${misch(weg.rund, 28, klemme(p)) / k}px ${misch(weg.rund, 28, klemme(p)) / k}px ${misch(weg.rund, 0, klemme(p)) / k}px ${misch(weg.rund, 0, klemme(p)) / k}px)`;
    b.style.opacity = klemme(p * 60); if (!weg.bild) weg.quell.style.visibility = p > 0.012 ? 'hidden' : '';
    weg.geist.style.opacity = klemme(1 - p / 0.4); const sicht = klemme((p - 0.2) / 0.5); if (sicht !== weg.sicht) { weg.sicht = sicht; for (const e of weg.blenden) e.style.opacity = sicht; }
    for (const t of weg.teile) { const g = t.da, cy = g.y + (zy - z.y), mx = misch(t.von.x, g.x, p), my = misch(t.von.y, cy, p), lx = (mx - r.x) / k, ly = (my - r.y) / k; t.e.style.transform = `translate(${lx - (g.x - z.x)}px, ${ly - (cy - zy)}px) scale(${misch(t.von.w, g.w, p) / (k * g.w)})`; }
  }
  const y = feder(0, () => zeichne()), hub = feder(0, () => zeichne()), auf = feder(1, () => zeichne()); auf.genau = 0.001;

  // ---------- Öffnen und Schließen ----------
  const ende = () => { if (!b.isConnected) return; loese(); masse.disconnect(); dunkel.remove(); b.close(); b.remove(); beiZu?.(); };
  const schliesse = (tempo) => {
    if (zu) return; zu = true; const t = typeof tempo === 'number' ? tempo : undefined;
    if (!weg) { const mitte = y.x; weg = von && !RUHE.matches ? verbinde(finde()) : null; if (weg) { auf.setze(1); y.setze(mitte); } }
    if (weg) { y.zu(0, { tempo: t === undefined ? undefined : t * 0.4, antwort: 0.3 }); auf.zu(0, { antwort: 0.36, danach: ende }); } else y.zu(h + 20, { tempo: t, antwort: 0.35, danach: ende });
  };
  const oeffne = (tempo, daempfung = 1) => { zu = false; y.zu(0, { tempo, daempfung, antwort: 0.38 }); if (weg) auf.zu(1, { antwort: 0.42, daempfung: 0.92, danach: () => { loese(); zeichne(); } }); };
  x.addEventListener('click', () => schliesse());
  b.addEventListener('cancel', (e) => { if (e.target !== b) return; e.preventDefault(); schliesse(); });
  b.addEventListener('close', ende); // ein zweites Escape lässt sich der Browser nicht abfangen und schließt dann selbst
  b.addEventListener('click', (e) => { if (e.target === b && e.clientY < b.getBoundingClientRect().top) schliesse(); });
  kopf.addEventListener('pointerdown', (e) => { if (e.button > 0 || griff || e.target.closest('button')) return; if (zu) oeffne(); y.halt(); griff = { id: e.pointerId, y: e.clientY - y.x }; kopf.setPointerCapture(e.pointerId); messer.neu(e.clientY, e.timeStamp); });
  kopf.addEventListener('pointermove', (e) => { if (!griff || e.pointerId !== griff.id) return; messer.dazu(e.clientY, e.timeStamp); const v = e.clientY - griff.y; y.setze(v < 0 ? gummi(v, 60) : v); });
  const los = (e) => { if (!griff || e.pointerId !== griff.id) return; griff = null; const t = messer.wert(e.timeStamp); if (y.x + t * 0.2 > h * 0.4) schliesse(t); else oeffne(t, 0.8); };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) kopf.addEventListener(n, los);

  // ---------- Schritt im Blatt ----------
  let zeile = null;
  offene.set(inhalt, (teile, zurueck) => {
    const q = quelle(), hAlt = b.offsetHeight, kasten = lage(inhalt), oben = inhalt.scrollTop, geist = document.createElement('div');
    if (RUHE.matches || !b.open || weg) { inhalt.replaceChildren(...teile); return; }
    if (!zurueck && q && inhalt.contains(q)) { const r = lage(q); zeile = { oben: Math.max(0, r.y - kasten.y), unten: Math.max(0, kasten.y + kasten.h - r.y - r.h), links: r.x - kasten.x, rechts: kasten.x + kasten.w - r.x - r.w }; } else if (!zurueck) zeile = null;
    geist.className = 'blatt-inhalt blatt-alt'; geist.inert = true; geist.setAttribute('aria-hidden', 'true'); Object.assign(geist.style, { top: `${inhalt.offsetTop}px`, height: `${kasten.h}px` });
    geist.append(...inhalt.childNodes); inhalt.replaceChildren(...teile); b.append(geist); geist.scrollTop = oben; inhalt.scrollTop = 0;
    const neu = b.offsetHeight; h = neu; hub.setze(hub.x + neu - hAlt); hub.zu(0, { antwort: 0.4 });
    const eng = zeile ? `inset(${zeile.oben}px ${zeile.rechts}px ${zeile.unten}px ${zeile.links}px round 16px)` : 'inset(40% 20% 40% 20% round 28px)', weit = 'inset(0 0 0 0 round 0px)', wie = { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' };
    const wer = zurueck ? geist : inhalt; wer.style.background = 'var(--blatt)'; geist.style.zIndex = zurueck ? 1 : 0; inhalt.style.position = 'relative'; inhalt.style.zIndex = zurueck ? 0 : 1;
    const fertig = () => { geist.remove(); if (zurueck || !b.querySelector('.blatt-alt')) { inhalt.style.background = inhalt.style.position = inhalt.style.zIndex = ''; } };
    const l = wer.animate(zurueck ? [{ clipPath: weit, opacity: 1 }, { opacity: 1, offset: 0.6 }, { clipPath: eng, opacity: 0 }] : [{ clipPath: eng, opacity: 0.4 }, { opacity: 1, offset: 0.35 }, { clipPath: weit, opacity: 1 }], wie); l.onfinish = () => { l.cancel(); fertig(); };
    if (!zurueck) geist.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
  });

  fuelle(inhalt, () => schliesse());
  dunkel.showPopover?.(); b.showModal(); h = b.offsetHeight; weg = verbinde(von);
  if (weg) { auf.setze(0); oeffne(); } else { y.setze(h); oeffne(); }
  return { inhalt, schliesse: () => schliesse(), setzeTitel: (t) => { if (h2.textContent === t) return; h2.textContent = t; if (b.open && !RUHE.matches) h2.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 }); } };
}

/** Wechselt den Inhalt eines Blatts: Der Schritt klappt aus der angetippten Zeile auf, mit zurueck klappt er dorthin ein. */
export function schritt(inhalt, teile, zurueck = false) { const f = offene.get(inhalt); if (f) f(teile, zurueck); else inhalt.replaceChildren(...teile); }
