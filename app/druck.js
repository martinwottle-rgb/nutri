// Spürbares Tippen fürs Auge: Was berührt wird, sinkt sofort ein und federt beim Loslassen zurück. Auch ein kurzer Tipp bleibt lang genug sichtbar.
const WAS = 'button, [role="button"], .bm-teil, .d-link', KURZ = 110;
let eben = null;
function lass() { if (!eben) return; const { el, zeit } = eben; eben = null; setTimeout(() => el.classList.remove('gedrueckt'), Math.max(0, KURZ - (performance.now() - zeit))); }
document.addEventListener('pointerdown', (e) => {
  const el = e.button > 0 ? null : e.target.closest?.(WAS); lass(); if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
  eben = { el, zeit: performance.now(), x: e.clientX, y: e.clientY }; el.classList.add('gedrueckt');
}, { capture: true, passive: true });
// Wird daraus ein Ziehen oder Scrollen, ist es kein Tipp mehr
document.addEventListener('pointermove', (e) => { if (eben && Math.hypot(e.clientX - eben.x, e.clientY - eben.y) > 10) lass(); }, { capture: true, passive: true });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, lass, { capture: true, passive: true });
