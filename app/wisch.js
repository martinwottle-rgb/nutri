// Nach links wischen löscht. Ein Stück weit: Der Knopf bleibt offen. Weit oder mit Schwung: gleich gelöscht.
import { zeichen } from './bilder.js';
import { feder, gummi, tempoMesser } from './bewegung.js';

const BREIT = 84; let offen = null;
document.addEventListener('pointerdown', (e) => { if (offen && !offen.huelle.contains(e.target)) offen.zu(); }, { capture: true, passive: true });

/**
 * @param {HTMLElement} zeile @param {() => void} loesche @param {string} name für Vorleser
 * @returns {HTMLElement} Hülle mit der Zeile; statt der Zeile einhängen
 */
export function wischbar(zeile, loesche, name) {
  const huelle = document.createElement('div'), weg = document.createElement('button'); huelle.className = 'wisch'; weg.className = 'wisch-weg'; weg.type = 'button'; weg.tabIndex = -1; weg.setAttribute('aria-label', `${name} löschen`); weg.append(zeichen('muell')); weg.hidden = true;
  zeile.classList.add('wisch-zeile'); huelle.append(weg, zeile); let griff = null, fort = false, war = false; const messer = tempoMesser();
  const x = feder(0, (v) => { zeile.style.transform = v ? `translateX(${v}px)` : ''; weg.hidden = v >= -0.5; weg.style.width = `${Math.max(0, -v)}px`; weg.classList.toggle('wisch-voll', -v > huelle.offsetWidth * 0.5); });
  const ich = { huelle, zu: () => { if (offen === ich) offen = null; if (!fort) x.zu(0, { antwort: 0.32 }); } };
  const raus = (tempo) => { if (fort) return; fort = true; if (offen === ich) offen = null; x.zu(-huelle.offsetWidth, { tempo, antwort: 0.26, danach: loesche }); };
  weg.addEventListener('click', (e) => { e.stopPropagation(); raus(); });
  zeile.addEventListener('pointerdown', (e) => { if (e.button > 0 || fort || griff || e.target.closest('input, select, textarea, [role="slider"]')) return; griff = { id: e.pointerId, x: e.clientX, y: e.clientY, ab: x.x, zieht: false }; war = false; messer.neu(e.clientX, e.timeStamp); });
  zeile.addEventListener('pointermove', (e) => {
    if (!griff || e.pointerId !== griff.id) return; const dx = e.clientX - griff.x, dy = e.clientY - griff.y;
    if (!griff.zieht) { if (Math.hypot(dx, dy) < 8) return; if (Math.abs(dy) > Math.abs(dx)) { griff = null; return; } griff.zieht = war = true; griff.x += Math.sign(dx) * 8; zeile.setPointerCapture(e.pointerId); if (offen && offen !== ich) offen.zu(); }
    messer.dazu(e.clientX, e.timeStamp); const v = griff.ab + e.clientX - griff.x; x.setze(v > 0 ? gummi(v, 40) : v);
  });
  const los = (e) => {
    if (!griff || e.pointerId !== griff.id) return; const g = griff; griff = null; if (!g.zieht) { if (g.ab < -1 && e.type === 'pointerup') { war = true; ich.zu(); } return; }
    const t = e.type === 'pointerup' ? messer.wert(e.timeStamp) : 0, ende = x.x + t * 0.18, w = huelle.offsetWidth;
    if (ende < -w * 0.6) raus(t); else if (ende < -BREIT * 0.5) { offen = ich; x.zu(-BREIT, { tempo: t, daempfung: 0.85 }); } else { ich.zu(); }
  };
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zeile.addEventListener(n, los);
  // Nach dem Wischen ist es kein Tipp
  zeile.addEventListener('click', (e) => { if (war) { war = false; e.stopPropagation(); e.preventDefault(); } }, { capture: true });
  return huelle;
}
