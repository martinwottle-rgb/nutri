// Aufgehen statt ersetzen. Was angetippt wird, wächst zum Neuen und geht beim Schließen dorthin zurück.
// quelle(): das zuletzt angetippte Element. zeig(): ein Element klappt auf oder zu. umbau(): eine Liste ändert sich, Neues klappt auf, Altes zu.
const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const KURVE = 'cubic-bezier(0.22, 1, 0.36, 1)', DAUER = 340;

// ---------- Woher kam der Tipp? ----------
let letzte = null;
const merke = (e) => { const el = e.target.closest?.('.h-karte, button, [role="button"], .bm-teil'); if (el) letzte = { el, zeit: performance.now() }; };
for (const n of ['pointerdown', 'click', 'keydown']) document.addEventListener(n, merke, { capture: true, passive: true });
/** Das eben angetippte Element oder null */
export const quelle = () => (letzte && performance.now() - letzte.zeit < 900 && letzte.el.isConnected ? letzte.el : null);

/** Findet das Element nach einem Neuzeichnen wieder, über seinen Fokusnamen */
export function wiederfinder(el) {
  const namen = ['fokus', 'f', 'schluessel'], n = namen.find((x) => el.dataset[x]), wert = n && el.dataset[n];
  return () => (el.isConnected ? el : n ? document.querySelector(`.seite [data-${n}="${CSS.escape(wert)}"], .blatt [data-${n}="${CSS.escape(wert)}"]`) : null);
}

// ---------- Auf- und Zuklappen ----------
const laeufer = new WeakMap(); // Element → {an, lauf}
const luecke = (el) => { const e = el.parentElement && getComputedStyle(el.parentElement); return e && /flex|grid/.test(e.display) && !/^row/.test(e.flexDirection) ? parseFloat(e.rowGap) || 0 : 0; };
function klappe(el, von, bis, danach) {
  const g = luecke(el), c = getComputedStyle(el), voll = Math.max(von, bis) || 1, bild = (h) => { const a = h / voll; return { height: `${h}px`, minHeight: '0px', opacity: a, marginBottom: `${parseFloat(c.marginBottom) * a - g * (1 - a)}px`, paddingTop: `${parseFloat(c.paddingTop) * a}px`, paddingBottom: `${parseFloat(c.paddingBottom) * a}px` }; };
  el.style.overflow = 'clip'; el.style.boxSizing = 'border-box';
  const lauf = el.animate([bild(von), bild(bis)], { duration: DAUER, easing: KURVE, fill: 'forwards' });
  lauf.onfinish = () => { lauf.cancel(); el.style.overflow = ''; el.style.boxSizing = ''; laeufer.delete(el); danach?.(); };
  return lauf;
}
const stoppe = (el) => { const l = laeufer.get(el); if (!l) return null; const h = el.offsetHeight; l.lauf.onfinish = null; l.lauf.cancel(); el.style.overflow = ''; el.style.boxSizing = ''; laeufer.delete(el); return h; };

/** Zeigt oder versteckt ein Element und klappt es dabei auf oder zu. Lässt sich mittendrin umkehren. */
export function zeig(el, an) {
  const l = laeufer.get(el); if (l ? l.an === an : el.hidden === !an) return;
  if (!el.isConnected || RUHE.matches) { stoppe(el); el.hidden = !an; return; }
  const mitten = stoppe(el); el.hidden = false; const h = el.offsetHeight;
  laeufer.set(el, { an, lauf: an ? klappe(el, mitten ?? 0, h) : klappe(el, mitten ?? h, 0, () => { el.hidden = true; }) });
}

// ---------- Listen ----------
const istGeist = (e) => e.classList.contains('geist');
const name = (e) => { const eigen = e.dataset.fokus ?? e.dataset.schluessel ?? e.dataset.datum; if (eigen) return `${e.tagName}:${eigen}`; const k = e.querySelector('[data-fokus], [data-schluessel]'), t = e.querySelector('h2, h3, h4, dt, .x-zeile-name, .e-name, .w-tag-name') ?? (/^(H\d|LI|P|SPAN)$/.test(e.tagName) ? e : null); return `${e.tagName}.${e.classList[0] ?? ''}:${t ? t.textContent.slice(0, 60) : k ? k.dataset.fokus ?? k.dataset.schluessel : ''}`; };
function kinder(box) { const zahl = new Map(), l = new Map(); let vor = null; for (const el of box.children) { if (istGeist(el) || el.hidden) continue; const n = name(el), i = (zahl.get(n) ?? 0) + 1; zahl.set(n, i); const key = `${n}#${i}`; l.set(key, { el, vor, hoch: 0, tief: null }); vor = key; } return l; }
/** Nur Spalten und Blöcke werden Zeile für Zeile verglichen, Reihen und Raster gelten als eins */
const teilbar = (el) => { if (!/^(DIV|SECTION|UL|OL|DL)$/.test(el.tagName) || !el.childElementCount) return false; const c = getComputedStyle(el); return c.display === 'block' || (c.display === 'flex' && c.flexDirection.startsWith('column')); };
function nimmAuf(box, tiefe) { const l = kinder(box); for (const x of l.values()) { x.hoch = x.el.offsetHeight; if (tiefe > 0 && teilbar(x.el)) x.tief = nimmAuf(x.el, tiefe - 1); } return l; }
function gleiche(box, alt, tiefe) {
  const neu = kinder(box), nach = new Map();
  for (const [key, x] of alt) if (!neu.has(key) && x.hoch > 0) {
    // Der letzte gebliebene Nachbar davor gibt den Ort vor
    let v = x.vor; while (v !== null && !neu.has(v)) v = alt.get(v).vor;
    const g = x.el.isConnected ? x.el.cloneNode(true) : x.el; g.classList.add('geist'); g.inert = true; g.setAttribute('aria-hidden', 'true'); for (const e of [g, ...g.querySelectorAll('[data-fokus], [data-schluessel], [id]')]) { delete e.dataset.fokus; delete e.dataset.schluessel; }
    const anker = nach.get(v) ?? (v === null ? null : neu.get(v).el); if (anker) anker.after(g); else box.prepend(g);
    nach.set(v, g); klappe(g, x.hoch, 0, () => g.remove());
  }
  for (const [key, x] of neu) {
    const a = alt.get(key);
    if (!a) { const h = x.el.offsetHeight; if (h > 0) laeufer.set(x.el, { an: true, lauf: klappe(x.el, 0, h) }); } else if (a.tief && teilbar(x.el)) gleiche(x.el, a.tief, tiefe - 1);
    else if (a.el !== x.el && a.el.textContent !== x.el.textContent) x.el.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 240, easing: 'ease-out' });
  }
}
/** Führt aendern() aus und lässt danach nur das aufklappen, was neu ist, und zuklappen, was fehlt. */
export function umbau(box, aendern, tiefe = 4) {
  if (RUHE.matches || !box.isConnected || !box.childElementCount) { aendern(); return; }
  const alt = nimmAuf(box, tiefe); aendern(); gleiche(box, alt, tiefe);
}
