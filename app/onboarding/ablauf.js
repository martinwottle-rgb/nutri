// Rahmen der Einrichtung: volle Seiten mit Foto auf seiner eigenen Farbe, Bedienung unten beim Daumen.
// Die Seiten liefern Inhalt, Farbe und Fehlertext. Der Entwurf liegt unter profilEntwurf.
import { zeichen } from '../bilder.js';
import { baueErstLaden } from '../daten.js';
import { el } from '../rad.js';
import { schreibe } from '../speicher.js';
import { zeig } from '../wachsen.js';
import alltag from './alltag.js';
import bewegung from './bewegung.js';
import fertig from './fertig.js';
import koerper from './koerper.js';
import essen, { kuechen } from './vorlieben.js';
import willkommen from './willkommen.js';
import ziel from './ziel.js';

const SEITEN = [willkommen, koerper, bewegung, ziel, kuechen, essen, alltag, fertig], ENTWURF = 'profilEntwurf', RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const bild = (n) => new URL(`bilder/${n}.webp`, import.meta.url).href;

/**
 * Startet die Einrichtung in wurzel. Beim Neuladen geht es auf profil.schritt weiter.
 * @param {{wurzel: HTMLElement, profil: object, onFertig: (profil: object) => Promise<void>|void, beiAbbruch?: () => void, neu?: boolean}} p beiAbbruch: Profil wird geändert, ohne Willkommen. neu: Gerät ohne Profil, dann lässt sich eine Sicherung laden
 */
export function starteOnboarding({ wurzel, profil, onFertig, beiAbbruch = null, neu = false }) {
  const erste = beiAbbruch ? 1 : 0, letzte = SEITEN.length - 1;
  let index = -1, timer = null, beendet = false, jetzt = null, ende = null, fehlerBox = null;
  const leiste = el('div', 'ob-leiste', ...SEITEN.slice(1).map(() => el('i'))), rahmen = el('section', 'ob', leiste);
  leiste.setAttribute('role', 'progressbar'); leiste.setAttribute('aria-label', 'Fortschritt'); leiste.setAttribute('aria-valuemin', '1'); leiste.setAttribute('aria-valuemax', String(letzte));
  document.body.classList.add('einrichtung'); wurzel.replaceChildren(rahmen);

  const raeume = () => { clearTimeout(timer); ende?.(); ende = null; document.body.classList.remove('einrichtung'); };
  const speichere = () => { clearTimeout(timer); if (!beendet) schreibe(ENTWURF, profil).catch((f) => console.error('Entwurf nicht gespeichert', f)); };
  const zeigeFehler = (t) => { if (t) fehlerBox.textContent = t; zeig(fehlerBox, !!t); };
  /** Nach jeder Änderung. Zeichnet nichts neu. */
  const geaendert = () => { if (beendet) return; clearTimeout(timer); timer = setTimeout(speichere, 300); if (!fehlerBox.hidden) zeigeFehler(SEITEN[index].fehler(profil)); };

  function geh(i) {
    index = i; profil.schritt = i; ende?.(); ende = null; const s = SEITEN[i], alt = jetzt, seite = el('div', 'ob-seite'), schrift = s.schrift || '#2a1530';
    for (const [k, v] of [['--grund', s.grund], ['--text', schrift], ['--an', schrift], ['--an-text', s.gegen || '#ffffff']]) { seite.style.setProperty(k, v); rahmen.style.setProperty(k, v); }
    if (s.hintergrund) { const h = s.hintergrund(); seite.append(h.teil); ende = h.ende; }
    if (s.foto) { const f = new Image(); f.src = bild(s.foto); f.alt = ''; f.className = `ob-foto${s.hoch ? ' ob-hoch' : ''}`; seite.append(f); }
    fehlerBox = el('p', 'ob-fehler'); fehlerBox.setAttribute('role', 'alert'); fehlerBox.hidden = true;
    const titel = s.titel ? el('h1', '', s.titel) : null, inhalt = el('div', `ob-koerper${s.frei ? ' ob-frei' : ''}`, titel, ...s.baue(profil, geaendert)), weiter = el('button', 'knopf', s.weiter || 'Weiter'), fuss = el('div', 'ob-fuss'); weiter.type = 'button';
    if (i > erste || beiAbbruch) { const z = el('button', 'ob-zurueck', zeichen(i > erste ? 'links' : 'kreuz')); z.type = 'button'; z.setAttribute('aria-label', i > erste ? 'Zurück' : 'Abbrechen'); z.addEventListener('click', () => { if (i > erste) geh(i - 1); else { beendet = true; raeume(); beiAbbruch(); } }); fuss.append(z); }
    weiter.addEventListener('click', () => los(weiter)); fuss.append(weiter);
    [...inhalt.children].forEach((k, n) => k.style.setProperty('--i', String(Math.min(n, 5))));
    const unten = el('div', 'ob-unten', fehlerBox, fuss); seite.append(inhalt, unten);
    if (neu && i === 0) unten.append(baueErstLaden(() => { beendet = true; clearTimeout(timer); return () => { beendet = false; }; }));
    rahmen.insertBefore(seite, leiste); jetzt = seite;
    if (alt) { alt.classList.add('raus'); alt.inert = true; setTimeout(() => alt.remove(), RUHE.matches ? 0 : 260); const h = inhalt.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    leiste.style.opacity = i ? '1' : '0'; leiste.setAttribute('aria-valuenow', String(Math.max(1, i))); [...leiste.children].forEach((x, n) => x.classList.toggle('an', n < i)); if (alt) speichere();
  }
  async function los(weiter) {
    document.activeElement?.blur?.(); const m = SEITEN[index].fehler(profil); if (m) { zeigeFehler(m); return; }
    if (index < letzte) { geh(index + 1); return; }
    beendet = true; clearTimeout(timer); weiter.disabled = true;
    try { await onFertig(profil); raeume(); } catch (f) { console.error('Profil nicht gespeichert', f); beendet = false; weiter.disabled = false; zeigeFehler('Das Speichern hat nicht geklappt. Bitte noch einmal.'); }
  }
  geh(Math.min(Math.max(Number(profil.schritt) || 0, erste), letzte));
}
