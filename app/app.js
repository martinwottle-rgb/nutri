// Start der App: Profil vorhanden → App mit Reitern, sonst Onboarding.
// Ein unvollständiger Entwurf (profilEntwurf) wird als Onboarding fortgesetzt.
import './druck.js';
import { starteHaupt } from './haupt.js';
import { beobachte } from './neu.js';
import { starteOnboarding } from './onboarding/ablauf.js';
import { sichereRoh } from './daten.js';
import { ausFrueherem, berechneZiele, neuesProfil } from './profil.js';
import { lies, loesche, schreibe } from './speicher.js';

const wurzel = document.getElementById('app');

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

async function heute(profil) {
  // Das Startbild bleibt stehen, bis die Daten da sind
  const bild = Object.assign(document.createElement('img'), { className: 'start', src: 'icons/icon-192.png', width: 96, height: 96, alt: 'Nutri lädt' }), da = wurzel.querySelector(':scope > .start') || bild;
  wurzel.replaceChildren(da);
  await starteHaupt({ wurzel, profil, beiProfil: (gewicht) => aendern(profil, gewicht).catch(fehlerAnzeige) });
  da.remove();
}

function fehlerAnzeige(fehler) {
  console.error(fehler);
  document.body.classList.remove('haupt', 'voll');
  const box = el('div', 'fehlstart'), knopf = (klasse, text, f) => { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', f); return b; };
  // Auch wenn die App nicht startet, kommt man an seine Daten
  box.append(el('p', 'ob-fehler', 'Etwas ist schiefgelaufen.'), knopf('knopf', 'Neu laden', () => location.reload()), knopf('knopf zweit', 'Daten sichern', () => sichereRoh().catch((f) => console.error(f))));
  wurzel.replaceChildren(box);
}

/** Startet das Onboarding mit dem Entwurf. Das alte Profil bleibt bis „Los geht’s“ gültig. */
function onboarding(entwurf, alt = null) {
  wurzel.querySelector(':scope > .start')?.remove();
  starteOnboarding({
    wurzel,
    neu: !alt,
    // Das alte Profil gilt weiter
    beiAbbruch: alt ? () => loesche('profilEntwurf').then(() => heute(alt)).catch(fehlerAnzeige) : null,
    profil: { ...neuesProfil(), ...structuredClone(entwurf) },
    onFertig: async (p) => {
      p.schritt = 0;
      p.ziele = berechneZiele(p);
      p.angelegt = new Date().toISOString();
      await schreibe('profil', p);
      await loesche('profilEntwurf');
      await heute(p);
    },
  });
}

/** „Profil ändern“: Entwurf aus dem gespeicherten Profil ab Seite 1. */
async function aendern(profil, gewicht) {
  const entwurf = { ...profil, schritt: 0, ...(gewicht ? { gewicht: Math.round(gewicht * 10) / 10 } : {}) };
  await schreibe('profilEntwurf', entwurf);
  onboarding(entwurf, profil);
}

/**
 * Offline-Betrieb. Wartet beim Start eine neue Fassung, wird sie zuerst übernommen und die Seite einmal neu geladen.
 * Auf dem Entwicklungsserver (Port 8590) bleibt alles frisch. @returns {Promise<boolean>} true: Seite lädt gleich neu
 */
async function offline() {
  if (!('serviceWorker' in navigator) || location.port === '8590') return false;
  const sw = navigator.serviceWorker, melde = () => sw.register(new URL('../sw.js', import.meta.url)).then((r) => { beobachte(r); document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); });
  const r = await sw.getRegistration();
  if (r?.waiting) {
    const neu = new Promise((ok) => sw.addEventListener('controllerchange', () => ok(true), { once: true }));
    r.waiting.postMessage('jetzt');
    if (await Promise.race([neu, new Promise((ok) => setTimeout(() => ok(false), 2000))])) { location.reload(); return true; }
  }
  melde().catch((f) => console.warn('Kein Offline-Betrieb', f));
  return false;
}

async function start() {
  if (await offline().catch(() => false)) return;
  navigator.storage?.persist?.().catch(() => {}); // Bitte an den Browser, die Daten nicht von sich aus zu löschen
  const [entwurf, profil] = [await lies('profilEntwurf'), await lies('profil')].map((p) => p && ausFrueherem(p));
  if (entwurf) return onboarding(entwurf, profil);
  if (profil) return heute(profil);
  return onboarding(neuesProfil());
}

start().catch(fehlerAnzeige);
