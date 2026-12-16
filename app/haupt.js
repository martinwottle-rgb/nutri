// Rahmen nach dem Onboarding: Reiter unten, Seiten Heute, Woche, Bilanz, Einkauf, Ich.
import { seiteHerein } from './bewegung.js';
import { zeigeBilanz } from './bilanz.js';
import { zeigeHeute } from './heute.js';
import { zeigeEinkauf } from './einkauf.js';
import { oeffneErsatz } from './ersatz.js';
import { zeigeIch } from './ich.js';
import { oeffneRezept } from './rezept.js';
import { zeigeWoche } from './woche.js';
import { ladeZustand } from './zustand.js';

const NS = 'http://www.w3.org/2000/svg';
const REITER = [
  ['heute', 'Heute', 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8'],
  ['woche', 'Woche', 'M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3M3 10h18M8 3v4M16 3v4'],
  ['bilanz', 'Bilanz', 'M5 20v-8M10 20V6M15 20v-9M20 20V4'],
  ['einkauf', 'Einkauf', 'M4 8h16l-1.6 10.2a2.5 2.5 0 0 1-2.5 2.1H8.1a2.5 2.5 0 0 1-2.5-2.1zM8.5 8l2.2-4.5M15.5 8l-2.2-4.5M10 12v4.5M14 12v4.5'],
  ['ich', 'Ich', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c1.2-4 4.4-6 8-6s6.8 2 8 6'],
];
const SEITEN = { heute: zeigeHeute, woche: zeigeWoche, bilanz: zeigeBilanz, einkauf: zeigeEinkauf, ich: zeigeIch };

/** Startet die App. beiProfil wird aufgerufen, wenn das Profil geändert werden soll. */
export async function starteHaupt({ wurzel, profil, beiProfil }) {
  const z = await ladeZustand(profil);
  document.body.classList.add('haupt');
  const ort = document.createElement('div'); ort.className = 'seite';
  const leiste = document.createElement('nav'); leiste.className = 'reiter'; leiste.setAttribute('aria-label', 'Bereiche');
  const knoepfe = new Map();
  let aktiv = null, aufraeumen = null;
  const geh = (id) => {
    const alt = REITER.findIndex((r) => r[0] === aktiv), neu = REITER.findIndex((r) => r[0] === id);
    aufraeumen?.(); aktiv = id; ort.replaceChildren();
    for (const [k, b] of knoepfe) if (k === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    aufraeumen = SEITEN[id](ort, z, werkzeug) || null;
    window.scrollTo(0, 0);
    if (alt >= 0 && alt !== neu) seiteHerein([ort], Math.sign(neu - alt));
  };
  const werkzeug = { oeffneRezept: (platzId) => oeffneRezept(z, platzId), oeffneErsatz: (platzId) => oeffneErsatz(z, platzId), geh, beiProfil: () => { aufraeumen?.(); document.body.classList.remove('haupt'); beiProfil(z.gewicht().jetzt); } };
  for (const [id, text, pfad] of REITER) {
    const b = document.createElement('button'), s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), t = document.createElement('span');
    b.type = 'button'; s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', pfad); s.append(p); t.textContent = text; b.append(s, t);
    b.addEventListener('click', () => { if (id === 'heute' && z.datum !== z.heute) z.waehleTag(z.heute); if (id !== aktiv) geh(id); else window.scrollTo({ top: 0, behavior: 'smooth' }); });
    knoepfe.set(id, b); leiste.append(b);
  }
  // Punkt am Reiter Ich, wenn ein Vorschlag wartet
  const hinweis = () => { const b = knoepfe.get('ich'), da = !!z.gewicht().vorschlag; b.classList.toggle('gw-hinweis', da); if (da) b.setAttribute('aria-label', 'Ich, neuer Vorschlag'); else b.removeAttribute('aria-label'); };
  z.beiAenderung(hinweis); hinweis();
  wurzel.replaceChildren(ort, leiste);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) z.pruefeDatum(); });
  geh('heute');
  wurzel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
}
