// Hinweis auf eine neue Fassung: Sie liegt fertig geladen bereit und wird mit „Laden“ sofort übernommen, sonst beim nächsten Neustart.
import { zeichen } from './bilder.js';

const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
let wartet = null; const hoerer = new Set();
const gefunden = (r) => { if (!r.waiting || !navigator.serviceWorker.controller) return; wartet = r; for (const h of hoerer) h(); };
/** Meldet sich, sobald neben der laufenden Fassung eine neue fertig geladen ist. Beim allerersten Laden nicht. */
export function beobachte(r) {
  const folge = () => { const n = r.installing; n?.addEventListener('statechange', () => { if (n.state === 'installed') gefunden(r); }); };
  gefunden(r); folge(); r.addEventListener('updatefound', folge);
}
export const neuDa = () => !!wartet?.waiting;
/** Ruft f, wenn eine neue Fassung da ist, auch wenn das schon so ist */
export function beiNeuer(f) { hoerer.add(f); if (neuDa()) f(); }
/** Übernimmt die neue Fassung und lädt neu */
export function lade() {
  const neu = () => location.reload(); navigator.serviceWorker.addEventListener('controllerchange', neu, { once: true });
  setTimeout(() => { wartet?.waiting?.postMessage('jetzt'); setTimeout(neu, 4000); }, 300); // erst sichern lassen, was gerade geändert wurde
}

/** Kleine Leiste über der Seite */
export function zeigeHinweis() {
  if (document.querySelector('.neu')) return;
  const e = document.createElement('div'), t = document.createElement('span'), ja = document.createElement('button'), weg = document.createElement('button'), kurve = 'cubic-bezier(0.22, 1, 0.36, 1)';
  e.className = 'neu'; e.setAttribute('role', 'status'); t.textContent = 'Neue Version'; ja.type = weg.type = 'button'; ja.className = 'a-chip neu-ja'; ja.textContent = 'Laden'; weg.className = 'neu-weg'; weg.setAttribute('aria-label', 'Später'); weg.append(zeichen('kreuz'));
  ja.addEventListener('click', () => { ja.disabled = weg.disabled = true; ja.textContent = 'Lädt'; lade(); });
  weg.addEventListener('click', () => { if (RUHE.matches) { e.remove(); return; } e.animate([{ opacity: 1, scale: '1' }, { opacity: 0, scale: '0.9' }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => e.remove(); });
  e.append(t, ja, weg); document.body.append(e);
  if (!RUHE.matches) e.animate([{ opacity: 0, translate: '0 -14px', scale: '0.94' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 420, easing: kurve });
}

/** Speichern hat nicht geklappt, etwa weil das Gerät voll ist. Bleibt stehen, bis es nochmal versucht wird. */
export function zeigeNichtGespeichert(nochmal) {
  if (document.querySelector('.neu-fehler')) return; document.querySelector('.neu')?.remove();
  const e = document.createElement('div'), ja = document.createElement('button'); e.className = 'neu neu-fehler'; e.setAttribute('role', 'alert'); ja.type = 'button'; ja.className = 'a-chip neu-ja'; ja.textContent = 'Nochmal';
  ja.addEventListener('click', () => { e.remove(); nochmal(); }); e.append('Nicht gespeichert', ja); document.body.append(e);
  if (!RUHE.matches) e.animate([{ opacity: 0, translate: '0 -14px' }, { opacity: 1, translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
}
