// Bewegung: Feder, Fingertempo, Gummiband, rollende Ziffern, Seitenwechsel. Art „Lebhaft“.
// Regeln: Am Finger 1:1, danach übernimmt die Feder mit der Fingergeschwindigkeit. Jede Bewegung lässt sich unterbrechen.
const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const de = (v) => v.toLocaleString('de-DE');

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Feder für einen Wert. zu(ziel, tempo) lenkt jederzeit vom aktuellen Wert und Tempo aus um. tempo in Einheiten je Sekunde. */
export function feder(start, beiWert) {
  let x = start, v = 0, ziel = start, bild = 0, zuletzt = 0, omega = 18, zeta = 1, fertig = null;
  const schritt = (t) => {
    let rest = Math.min(0.064, (t - zuletzt) / 1000);
    zuletzt = t;
    while (rest > 0) {
      const dt = Math.min(rest, 0.004);
      v += (-omega * omega * (x - ziel) - 2 * zeta * omega * v) * dt;
      x += v * dt;
      rest -= dt;
    }
    if (Math.abs(x - ziel) < f.genau && Math.abs(v) < f.genau * 20) {
      x = ziel; v = 0; bild = 0;
      beiWert(x);
      const g = fertig; fertig = null;
      if (g) g();
      return;
    }
    beiWert(x);
    bild = requestAnimationFrame(schritt);
  };
  const f = {
    genau: 0.1,
    get x() { return x; },
    halt() { cancelAnimationFrame(bild); bild = 0; v = 0; fertig = null; },
    setze(w) { f.halt(); x = ziel = w; beiWert(x); },
    zu(w, { tempo, daempfung = 1, antwort = 0.35, danach = null } = {}) {
      ziel = w; fertig = danach; zeta = daempfung; omega = (2 * Math.PI) / antwort;
      if (tempo !== undefined) v = tempo;
      if (RUHE.matches) { f.halt(); x = w; beiWert(x); if (danach) danach(); return; }
      if (!bild) { zuletzt = performance.now(); bild = requestAnimationFrame(schritt); }
    },
  };
  return f;
}

/** Fingertempo aus den letzten 80 ms. */
export function tempoMesser() {
  let p = [];
  return {
    neu(x, t) { p = [[x, t]]; },
    dazu(x, t) { p.push([x, t]); p = p.filter((q) => t - q[1] < 80); },
    wert(t) { const a = p[0], b = p.at(-1); return !a || t - b[1] > 60 || b[1] - a[1] < 8 ? 0 : ((b[0] - a[0]) / (b[1] - a[1])) * 1000; },
  };
}
/** Widerstand jenseits der Grenze. */
export const gummi = (ueber, mass) => (ueber * mass * 0.55) / (mass + 0.55 * Math.abs(ueber));

/** Zahl mit rollenden Ziffern. Stellen zählen von rechts, damit Einer Einer bleiben. */
export function rollzahl(ziel, start) {
  const w = el('span', 'rolle'); w.setAttribute('aria-hidden', 'true');
  const text = el('span', 'nur-vorlesen');
  ziel.append(w, text);
  const stelle = (s, z) => { s.firstChild.style.transform = `translateY(${-(Number(z) + 1) * 1.15}em)`; };
  const neu = (z) => {
    if (!/\d/.test(z)) return el('span', 'rolle-p', z);
    const s = el('span', 'rolle-z'), st = el('span', 'rolle-s');
    for (const n of [9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) st.append(el('span', '', n));
    s.append(st); stelle(s, z);
    return s;
  };
  const setze = (v) => {
    const t = de(v); text.textContent = t;
    while (w.childElementCount > t.length) w.firstChild.remove();
    for (let i = 0; i < t.length; i++) {
      const z = t[t.length - 1 - i], alt = w.children[w.childElementCount - 1 - i];
      if (!alt) w.prepend(neu(z));
      else if (alt.className === 'rolle-z' && /\d/.test(z)) stelle(alt, z);
      else if (alt.textContent !== z) alt.replaceWith(neu(z));
    }
  };
  setze(start);
  return setze;
}

/** Große Zahl, deren Ziffern beim Erscheinen auf den Wert rollen. */
export function auftrittZahl(ziel, wert) {
  const setze = rollzahl(ziel, RUHE.matches ? wert : 10 ** (String(Math.round(wert)).length - 1));
  // Zwei Bilder warten, damit der Startwert gezeichnet ist
  requestAnimationFrame(() => requestAnimationFrame(() => setze(wert)));
}

/** Alter Inhalt bleibt deckend über dem neuen liegen und blendet dann aus. So scheint nie der leere Grund durch. Die Elemente wandern aus box heraus. */
export function legeAb(box, ziel, hoch = 0, klasse = '') {
  for (const g of ziel.querySelectorAll(':scope > .abgelegt')) g.remove();
  if (RUHE.matches || !box.childElementCount) return;
  const g = el('div', `abgelegt ${klasse}`.trim()), innen = el('div', 'abgelegt-innen'); g.inert = true; g.setAttribute('aria-hidden', 'true'); if (hoch) innen.style.marginTop = `${-hoch}px`;
  for (const k of [...box.children]) if (!k.classList.contains('abgelegt')) innen.append(k);
  for (const e of innen.querySelectorAll('[data-fokus], [data-f], [data-teil], [data-schluessel]')) for (const n of ['fokus', 'f', 'teil', 'schluessel']) delete e.dataset[n];
  g.append(innen); ziel.append(g);
  const weg = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, delay: 34, easing: 'ease-out', fill: 'both' }); weg.onfinish = () => g.remove();
}
