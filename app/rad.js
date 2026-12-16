// Drehrad, Klappfach und Zeilen für die Einrichtung. Das Rad scrollt nativ, also mit dem Schwung des iPhones; die Wölbung kommt aus der Lage.
const RUHE = matchMedia('(prefers-reduced-motion: reduce)'), H = 52;
export const el = (tag, klasse, ...kinder) => { const e = document.createElement(tag); if (klasse) e.className = klasse; e.append(...kinder.filter((x) => x !== null && x !== undefined)); return e; };
/** Zahlen von a bis b in Schritten s */
export const reihe = (a, b, s = 1) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);
const naechster = (werte, wert) => { const i = werte.indexOf(wert); if (i >= 0 || typeof wert !== 'number') return Math.max(0, i); return werte.reduce((m, w, k) => (Math.abs(w - wert) < Math.abs(werte[m] - wert) ? k : m), 0); };
/** @param {{name: string, werte: any[], wert: any, zeige?: (w) => string, text?: boolean, beiWahl: (w) => void}} p text: kleinere Schrift für Wörter. Ein krummer Startwert bleibt, bis gedreht wird. */
export function rad({ name, werte, wert, zeige = String, text = false, beiWahl }) {
  const ul = el('ul', '', ...werte.map((w) => el('li', '', zeige(w)))), box = el('div', `rad${text ? ' rad-text' : ''}`, ul), li = [...ul.children];
  let i = naechster(werte, wert), bild = 0, bereit = false, start = null;
  box.tabIndex = 0; box.setAttribute('role', 'spinbutton'); box.setAttribute('aria-label', name); box.setAttribute('aria-valuemin', '0'); box.setAttribute('aria-valuemax', String(li.length - 1));
  const sage = () => { box.setAttribute('aria-valuenow', String(i)); box.setAttribute('aria-valuetext', zeige(werte[i])); };
  const form = () => { bild = 0; const m = box.scrollTop / H; for (let k = Math.max(0, Math.floor(m) - 4); k < Math.min(li.length, m + 5); k++) { const d = k - m, a = Math.min(1, Math.abs(d) / 3); li[k].style.transform = `rotateX(${(-d * 24).toFixed(1)}deg) scale(${(1 - a * 0.34).toFixed(3)})`; li[k].style.opacity = (1 - a * 0.72).toFixed(2); } };
  const zu = (k, weich = true) => box.scrollTo({ top: Math.max(0, Math.min(li.length - 1, k)) * H, behavior: weich && !RUHE.matches ? 'smooth' : 'auto' });
  box.addEventListener('scroll', () => { bild ||= requestAnimationFrame(form); if (!bereit) return; const n = Math.max(0, Math.min(li.length - 1, Math.round(box.scrollTop / H))); if (n !== i) { i = n; sage(); beiWahl(werte[i]); } }, { passive: true });
  box.addEventListener('keydown', (e) => { const s = { ArrowUp: -1, ArrowDown: 1, PageUp: -10, PageDown: 10, Home: -li.length, End: li.length }[e.key]; if (s) { e.preventDefault(); zu(i + s); } });
  // Antippen dreht dorthin, mit der Maus lässt es sich ziehen
  box.addEventListener('pointerdown', (e) => { start = { y: e.clientY, s: box.scrollTop, weg: 0, maus: e.pointerType === 'mouse' }; });
  box.addEventListener('pointermove', (e) => { if (!start?.maus) return; start.weg = e.clientY - start.y; if (Math.abs(start.weg) > 4) { box.setPointerCapture(e.pointerId); box.classList.add('zieht'); box.scrollTop = start.s - start.weg; } });
  const los = () => { if (box.classList.contains('zieht')) { const z = i; box.classList.remove('zieht'); zu(z); } if (start?.maus) setTimeout(() => { start = null; }); };
  box.addEventListener('pointerup', los); box.addEventListener('pointercancel', los);
  box.addEventListener('click', (e) => { const k = li.indexOf(e.target.closest('li')); if (k >= 0 && k !== i && Math.abs(start?.weg ?? 0) < 5) zu(k); });
  /** Dreht sichtbar zu einem Wert, meldet ihn wie eine Wahl */
  box.dreh = (w) => zu(naechster(werte, w));
  sage();
  // Erst mit Höhe lässt sich scrollen, auch wenn das Rad in einem Klappfach beginnt
  new ResizeObserver(() => { if (!box.clientHeight) return; zu(i, false); form(); requestAnimationFrame(() => { bereit = true; }); }).observe(box);
  return box;
}
export const spalte = (name, r) => el('div', 'radspalte', name ? el('span', 'radname', name) : null, r);
export const raeder = (mitname, ...s) => el('div', `raeder${mitname ? ' mitname' : ''}`, ...s);
/** Fach, das auf- und zugeht. zeig(an) */
export function klapp(...k) { const e = el('div', 'klapp', el('div', '', ...k)); e.inert = true; e.zeig = (an) => { e.classList.toggle('auf', an); e.inert = !an; }; return e; }
/** Zahl, die zum neuen Wert läuft */
export function zaehl(e, ziel, von = e.wert ?? ziel) { const t0 = performance.now(); e.wert = ziel; const lauf = (t) => { if (e.wert !== ziel) return; const a = RUHE.matches ? 1 : Math.min(1, Math.max(0, (t - t0) / 450)), w = 1 - (1 - a) ** 3; e.textContent = Math.round(von + (ziel - von) * w).toLocaleString('de-DE'); if (a < 1) requestAnimationFrame(lauf); }; lauf(t0); }
