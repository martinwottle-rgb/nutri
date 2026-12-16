// Startseite: Orangen unter langsam bewegtem Wasser. Ohne WebGL steht das Foto.
import { el } from '../rad.js';
import { wasser } from '../wasser.js';
export default {
  id: 'willkommen', grund: '#a9e1e1', weiter: 'Los geht’s', frei: true,
  hintergrund() {
    const cv = el('canvas', 'ob-see'), foto = new Image(); let see = null, weg = false; foto.src = new URL('bilder/aqua.webp', import.meta.url).href; foto.alt = '';
    const steh = () => { foto.className = 'ob-foto ob-voll'; cv.replaceWith(foto); };
    foto.decode().then(() => requestAnimationFrame(() => { if (weg) return; try { see = wasser(cv, foto, { mitte: Math.min(0.82, (cv.clientHeight - 300) / cv.clientWidth - 0.5) }); } catch (f) { console.error(f); } if (see) see.an(true); else steh(); })).catch(steh);
    cv.addEventListener('pointerdown', (e) => see?.tropfen(e.clientX, e.clientY));
    return { teil: cv, ende() { weg = true; see?.ende(); } };
  },
  baue: () => [el('h1', 'ob-riesig', 'Willkommen bei Nutri'), el('p', 'ob-satz', 'Nutri hilft dir, deine Ernährung einfach zu planen und deine Ziele zu erreichen.')],
  fehler: () => null,
};
