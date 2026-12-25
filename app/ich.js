// Seite Ich: Kalorien und Makros aus dem Profil, Mitesser, Profil ändern (SPEC-4, Auftrag C).
import { umbau } from './wachsen.js';
import { zeichen } from './bilder.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneKueche } from './alltag.js';
import { baueDaten, oeffneGelernt, oeffneQuellen } from './daten.js';
import { baueGerichteListe, oeffneGericht } from './gericht.js';
import { baueGewicht } from './gewicht.js';
import { oeffneMitesser } from './mitesser.js';
import { lade, neuDa } from './neu.js';

const MAKROS = [
  ['eiweiss', 'Eiweiß'],
  ['fett', 'Fett'],
  ['kh', 'Kohlenhydrate'],
  ['ballaststoffe', 'Ballaststoffe'],
];

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Selteneres: Profil, Küche, Gelernt, Quellen */
function oeffneEinstellungen(z, werkzeug) {
  oeffneBlatt({ titel: 'Einstellungen', fuelle: (box, zu) => {
    const liste = baue('div', 'x-liste');
    for (const [name, f] of [['Profil', () => { zu(); werkzeug.beiProfil(); }], ['Küche', () => oeffneKueche(z)], ['Gelernt', () => oeffneGelernt(z)], ['Quellen', oeffneQuellen]]) {
      const b = baue('button', 'x-zeile', undefined); b.type = 'button'; b.append(baue('span', 'x-zeile-name', name), zeichen('rechts')); b.addEventListener('click', () => f()); liste.append(b);
    }
    box.append(liste);
  } });
}

/**
 * Seite Ich. Zeichnet in ort und meldet sich am Zustand an.
 * @param {HTMLElement} ort
 * @param {object} z Zustand aus zustand.js
 * @param {{beiProfil: () => void}} werkzeug
 * @returns {() => void} Abmelden
 */
export function zeigeIch(ort, z, werkzeug) {
  const wurzel = baue('div', 'w-seite');
  ort.append(wurzel);

  const fokusMerken = () => {
    const a = document.activeElement;
    return a && wurzel.contains(a) ? a.dataset.fokus || null : null;
  };
  const fokusSetzen = (schluessel) => {
    if (!schluessel) return;
    wurzel.querySelector(`[data-fokus="${CSS.escape(schluessel)}"]`)?.focus({ preventScroll: true });
  };

  function zeichne() {
    const merk = fokusMerken();
    const scroll = window.scrollY;
    const ziele = z.profil.ziele;

    const karte = baue('section', 'w-karte');
    if (ziele) {
      const kcal = baue('p', 'w-kcal');
      kcal.append(baue('span', 'w-kcal-zahl', ziele.kcal.toLocaleString('de-DE')), baue('span', 'w-kcal-einheit leise', ' kcal'));
      const makro = baue('dl', 'w-makro');
      for (const [schl, name] of MAKROS) {
        makro.append(baue('dt', undefined, name), baue('dd', undefined, `${ziele[schl].toLocaleString('de-DE')} g`));
      }
      karte.append(kcal, makro);
    }

    const liste = baue('div', 'w-liste');
    for (const m of z.mitesser) {
      const b = baue('button', 'w-person', m.name);
      b.type = 'button';
      b.dataset.fokus = `person:${m.id}`;
      b.addEventListener('click', () => oeffneMitesser(z, m.id));
      liste.append(b);
    }

    const neu = baue('button', 'knopf zweit', 'Person hinzufügen');
    neu.type = 'button';
    neu.dataset.fokus = 'neu';
    neu.addEventListener('click', () => oeffneMitesser(z));

    const gericht = baue('button', 'knopf zweit', 'Neues Gericht');
    gericht.type = 'button';
    gericht.dataset.fokus = 'gericht';
    gericht.addEventListener('click', () => oeffneGericht(z));

    const mehr = baue('button', 'knopf zweit', 'Einstellungen');
    mehr.type = 'button';
    mehr.dataset.fokus = 'mehr';
    mehr.addEventListener('click', () => oeffneEinstellungen(z, werkzeug));

    const version = baue('button', 'knopf', 'Neue Version laden');
    version.type = 'button';
    version.addEventListener('click', () => { version.disabled = true; lade(); });

    if (neuDa()) document.querySelector('.neu')?.remove(); // der Knopf hier ersetzt die Leiste
    umbau(wurzel, () => wurzel.replaceChildren(baue('h1', 'gross', 'Ich'), ...(neuDa() ? [version] : []), karte, baue('h2', 'w-abschnitt', 'Gewicht'), baueGewicht(z), baue('h2', 'w-abschnitt', 'Wer isst mit?'), liste, neu, baue('h2', 'w-abschnitt', 'Gerichte'), baueGerichteListe(z), gericht, baueDaten(z), mehr));
    fokusSetzen(merk);
    if (window.scrollY !== scroll) window.scrollTo(0, scroll);
  }

  zeichne();
  const ab = z.beiAenderung(zeichne);
  return ab;
}
