// Rahmen des Onboardings: Fortschritt, Titel, Seiteninhalt, Zurück und Weiter.
// Die Seiten liefern nur ihren Inhalt, Fehlertexte und Werte. Der Entwurf wird unter profilEntwurf gespeichert.
import { seiteHerein } from '../bewegung.js';
import { zeig } from '../wachsen.js';
import { baueErstLaden } from '../daten.js';
import { schreibe } from '../speicher.js';
import alltag from './alltag.js';
import fertig from './fertig.js';
import koerper from './koerper.js';
import vorlieben from './vorlieben.js';
import ziel from './ziel.js';

const SEITEN = [koerper, ziel, vorlieben, alltag, fertig];
const ENTWURF = 'profilEntwurf';

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/**
 * Startet das Onboarding in wurzel. Beim Neuladen geht es auf profil.schritt weiter.
 * @param {{wurzel: HTMLElement, profil: object, onFertig: (profil: object) => Promise<void>|void, beiAbbruch?: () => void, neu?: boolean}} p neu: Gerät ohne Profil, dann lässt sich eine Sicherung laden
 */
export function starteOnboarding({ wurzel, profil, onFertig, beiAbbruch = null, neu = false }) {
  const anzahl = SEITEN.length;
  let index = Math.min(Math.max(Number(profil.schritt) || 0, 0), anzahl - 1);
  let timer = null;
  let beendet = false;

  const fortschritt = el('div', 'ob-fortschritt');
  fortschritt.setAttribute('role', 'progressbar');
  fortschritt.setAttribute('aria-valuemin', '1');
  fortschritt.setAttribute('aria-valuemax', String(anzahl));
  fortschritt.setAttribute('aria-label', 'Fortschritt im Onboarding');
  const fuell = el('div', 'ob-fuell');
  fortschritt.append(fuell);

  const titel = el('h1', 'ob-titel');
  titel.tabIndex = -1;
  const inhalt = el('div', 'ob-inhalt');
  const fehlerBox = el('p', 'ob-fehler');
  fehlerBox.setAttribute('role', 'alert');
  fehlerBox.hidden = true;

  const zurueck = el('button', 'ob-zurueck', 'Zurück');
  zurueck.type = 'button';
  const weiter = el('button', 'ob-weiter', 'Weiter');
  weiter.type = 'button';
  const knoepfe = el('div', 'ob-knoepfe');
  knoepfe.append(zurueck, weiter);

  const rahmen = el('section', 'ob');
  rahmen.append(fortschritt, titel, inhalt, fehlerBox, knoepfe);
  const laden = neu ? baueErstLaden(() => { beendet = true; clearTimeout(timer); return () => { beendet = false; }; }) : null;
  if (laden) rahmen.append(laden);
  wurzel.replaceChildren(rahmen);

  const seite = () => SEITEN[index];

  const zeigeFehler = (meldung) => {
    if (meldung) fehlerBox.textContent = meldung;
    zeig(fehlerBox, !!meldung);
  };

  const speichere = () => {
    clearTimeout(timer);
    timer = null;
    schreibe(ENTWURF, profil).catch((fehlerObj) => console.error('Entwurf nicht gespeichert', fehlerObj));
  };

  /** Wird von den Seiten nach jeder Änderung aufgerufen. Zeichnet nichts neu. */
  const geaendert = () => {
    if (beendet) return;
    clearTimeout(timer);
    timer = setTimeout(speichere, 300);
    // Ist gerade ein Hinweis zu sehen, wird er mit dem neuen Stand aktualisiert.
    if (!fehlerBox.hidden) zeigeFehler(seite().fehler(profil));
  };

  const zeigeSeite = (i) => {
    const richtung = Math.sign(i - index);
    index = i;
    profil.schritt = i;
    const s = seite();
    zeigeFehler(null);

    fuell.style.width = `${((i + 1) / anzahl) * 100}%`;
    fortschritt.setAttribute('aria-valuenow', String(i + 1));
    fortschritt.setAttribute('aria-valuetext', `Seite ${i + 1} von ${anzahl}`);
    titel.textContent = s.titel;

    inhalt.replaceChildren();
    s.zeige(inhalt, profil, geaendert);

    zurueck.hidden = i === 0 && !beiAbbruch;
    zurueck.textContent = i === 0 ? 'Abbrechen' : 'Zurück';
    if (laden) laden.hidden = i !== 0;
    weiter.textContent = i === anzahl - 1 ? 'Los geht’s' : 'Weiter';

    window.scrollTo(0, 0);
    if (richtung) seiteHerein([titel, inhalt], richtung);
    titel.focus({ preventScroll: true });
    speichere();
  };

  zurueck.addEventListener('click', () => {
    if (index > 0) { zeigeSeite(index - 1); return; }
    beendet = true; clearTimeout(timer); beiAbbruch?.();
  });

  weiter.addEventListener('click', async () => {
    const meldung = seite().fehler(profil);
    if (meldung) {
      zeigeFehler(meldung);
      return;
    }
    if (index < anzahl - 1) {
      zeigeSeite(index + 1);
      return;
    }
    beendet = true;
    clearTimeout(timer);
    timer = null;
    weiter.disabled = true;
    try {
      await onFertig(profil);
    } catch (fehlerObj) {
      console.error('Profil nicht gespeichert', fehlerObj);
      beendet = false;
      weiter.disabled = false;
      zeigeFehler('Dein Profil konnte nicht gespeichert werden. Bitte versuch es noch einmal.');
    }
  });

  zeigeSeite(index);
}
