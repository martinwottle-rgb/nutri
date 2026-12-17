// Durch Tage blättern: Pfeile links und rechts vom Datum, dazu seitlich wischen. Der Inhalt folgt dem Finger und schiebt sich weiter.
import { zeichen } from './bilder.js';
import { feder, gummi, tempoMesser } from './bewegung.js';

const RUHE = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * @param {{kann: (n: number) => boolean, geh: (n: number) => void, namen: () => [string, string], flaeche: HTMLElement, inhalt: HTMLElement}} p
 *   kann(-1|1): gibt es dort etwas; geh: wechselt und zeichnet neu; flaeche: hier gilt das Wischen; inhalt: wird bewegt
 * @returns {{zeile: HTMLElement, datum: HTMLElement, zeichne: () => void}}
 */
export function baueBlaettern({ kann, geh, namen, flaeche, inhalt }) {
  const zeile = document.createElement('div'), datum = document.createElement('p'); zeile.className = 'tb-zeile'; datum.className = 'tb-datum'; datum.setAttribute('aria-live', 'polite');
  const knopf = (n, bild) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rund'; b.dataset.fokus = `blatt:${n}`; b.append(zeichen(bild)); b.addEventListener('click', () => wechsle(n)); return b; };
  const vor = knopf(-1, 'links'), nach = knopf(1, 'rechts'); zeile.append(vor, datum, nach);
  const x = feder(0, (v) => { const w = flaeche.offsetWidth || 1; inhalt.style.transform = v ? `translateX(${v}px)` : ''; inhalt.style.opacity = v ? String(1 - Math.min(1, Math.abs(v) / w) * 0.9) : ''; });
  /** Das Alte schiebt sich hinaus, das Neue kommt von der anderen Seite. Beim Wischen geht es mit dem Schwung des Fingers weiter. */
  function wechsle(n, tempo = 0) {
    if (!kann(n)) { x.zu(0, { tempo, antwort: 0.32 }); return; }
    if (RUHE.matches) { geh(n); return; }
    const w = flaeche.offsetWidth; geh(n); datum.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
    x.setze(x.x + n * w * 0.6); x.zu(0, { tempo, antwort: 0.36 });
  }
  let griff = null, war = false; const messer = tempoMesser();
  flaeche.classList.add('tb-flaeche');
  flaeche.addEventListener('pointerdown', (e) => { if (e.button > 0 || griff || e.target.closest('[role="slider"], [role="radiogroup"], input')) return; griff = { id: e.pointerId, x: e.clientX, y: e.clientY, zieht: false }; war = false; messer.neu(e.clientX, e.timeStamp); });
  flaeche.addEventListener('pointermove', (e) => {
    if (!griff || e.pointerId !== griff.id) return; const dx = e.clientX - griff.x, dy = e.clientY - griff.y;
    if (!griff.zieht) { if (Math.hypot(dx, dy) < 10) return; if (Math.abs(dy) > Math.abs(dx)) { griff = null; return; } griff.zieht = war = true; griff.x += Math.sign(dx) * 10 - x.x; flaeche.setPointerCapture(e.pointerId); }
    messer.dazu(e.clientX, e.timeStamp); const v = e.clientX - griff.x; x.setze(kann(v > 0 ? -1 : 1) ? v : gummi(v, 60));
  });
  const los = (e) => {
    if (!griff || e.pointerId !== griff.id) return; const g = griff; griff = null; if (!g.zieht) return;
    const t = e.type === 'pointerup' ? messer.wert(e.timeStamp) : 0, ende = x.x + t * 0.18, w = flaeche.offsetWidth;
    if (e.type === 'pointerup' && Math.abs(ende) > w * 0.28) wechsle(ende > 0 ? -1 : 1, t); else x.zu(0, { tempo: t, antwort: 0.32 });
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) flaeche.addEventListener(n, los);
  flaeche.addEventListener('click', (e) => { if (war) { war = false; e.stopPropagation(); e.preventDefault(); } }, { capture: true });
  const zeichne = () => { const [a, b] = namen(); vor.disabled = !kann(-1); nach.disabled = !kann(1); vor.setAttribute('aria-label', a); nach.setAttribute('aria-label', b); };
  return { zeile, datum, zeichne };
}
