// Leiste unten: schwebende Pille, der Name steht nur beim aktiven Bereich. Der Finger kann darüberfahren, gewechselt wird beim Loslassen.
// Zwei deckungsgleiche Ebenen: unten die grauen Zeichen, oben die Markierung mit hellen Zeichen, ausgeschnitten auf das aktive Feld.
// So wechselt die Farbe genau an der Kante der Markierung und nichts blitzt auf. Bewegt wird nur transform und clip-path.
const NS = 'http://www.w3.org/2000/svg', RAND = 6, WEIT = 2.2, SYMBOL = 24, LUECKE = 8;
const el = (tag, klasse) => { const e = document.createElement(tag); if (klasse) e.className = klasse; return e; };
function bild(pfad) { const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', pfad); s.append(p); return s; }

/**
 * @param {Array<[string, string, string]>} bereiche [id, Name, Pfad]
 * @param {(id: string) => void} beiWahl auch beim Tippen auf den aktiven Bereich
 * @returns {{teil: HTMLElement, knoepfe: Map<string, HTMLElement>, setze: (id: string) => void}}
 */
export function baueLeiste(bereiche, beiWahl) {
  const teil = el('nav', 'reiter'), oben = el('div', 'reiter-oben'), knoepfe = new Map(), felder = [], n = bereiche.length;
  teil.setAttribute('aria-label', 'Bereiche'); oben.setAttribute('aria-hidden', 'true');
  for (const [id, name, pfad] of bereiche) {
    const b = el('button', 'reiter-feld'), o = el('span', 'reiter-feld'), t = el('span', 'reiter-name'); b.type = 'button'; b.setAttribute('aria-label', name); t.textContent = name;
    b.append(bild(pfad)); o.append(bild(pfad), t); teil.append(b); oben.append(o); knoepfe.set(id, b); felder.push({ b, o, t });
    // Tastatur und Vorleser; Finger und Maus laufen über die Leiste selbst
    b.addEventListener('click', (e) => { if (e.detail === 0) { aktiv = felder.findIndex((f) => f.b === b); male(); beiWahl(id); } });
  }
  teil.append(oben);
  let aktiv = 0, fest = 0, finger = null, weite = 0;
  const male = () => {
    if (!weite) return;
    const u = (weite - 2 * RAND) / (n - 1 + WEIT), links = RAND + u * aktiv;
    felder.forEach(({ b, o, t }, i) => {
      const an = i === aktiv, mitte = RAND + u * (an ? i + (WEIT - (LUECKE + t.offsetWidth) / u) / 2 : i + 0.5 + (i > aktiv ? WEIT - 1 : 0));
      for (const x of [b, o]) x.style.transform = `translateX(${(mitte - SYMBOL).toFixed(2)}px)`;
      o.classList.toggle('an', an); if (i === fest) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    oben.style.clipPath = `inset(${RAND}px ${(weite - links - u * WEIT).toFixed(2)}px ${RAND}px ${links.toFixed(2)}px round 26px)`;
  };
  const unter = (x) => { const r = teil.getBoundingClientRect(), f = ((x - r.left - RAND) / (r.width - 2 * RAND)) * (n - 1 + WEIT); return Math.max(0, Math.min(n - 1, f < aktiv ? Math.floor(f) : f < aktiv + WEIT ? aktiv : Math.floor(f - WEIT + 1))); };
  teil.addEventListener('pointerdown', (e) => { if (e.button > 0 || finger !== null) return; finger = e.pointerId; teil.setPointerCapture(finger); aktiv = unter(e.clientX); male(); });
  teil.addEventListener('pointermove', (e) => { if (e.pointerId !== finger) return; const i = unter(e.clientX); if (i !== aktiv) { aktiv = i; male(); } });
  teil.addEventListener('pointerup', (e) => { if (e.pointerId !== finger) return; finger = null; beiWahl(bereiche[aktiv][0]); });
  teil.addEventListener('pointercancel', (e) => { if (e.pointerId !== finger) return; finger = null; aktiv = fest; male(); });
  // Erst ohne Bewegung hinlegen, danach gleitet sie
  new ResizeObserver(() => { weite = teil.clientWidth; teil.classList.remove('gleitet'); male(); requestAnimationFrame(() => requestAnimationFrame(() => teil.classList.add('gleitet'))); }).observe(teil);
  document.fonts?.ready.then(male);
  return { teil, knoepfe, setze: (id) => { fest = bereiche.findIndex((x) => x[0] === id); if (finger === null) aktiv = fest; male(); } };
}
