// Onboarding Seite 3: „Was isst du gern?“ (SPEC-2).
// Oben die Regeln als reine, exportierte Funktionen (ohne DOM), unten das Zeichnen.
import { motiv, zeichen } from '../bilder.js';
import { auswahl } from '../bauteile.js';

/** Längstes Freitext-Stück in Zeichen. */
export const MAX_EINTRAG = 40;

export const HINWEIS_UNVERTRAEGLICH = 'Das hast du unten als Unverträglichkeit eingetragen.';

export const FORMEN = [
  { id: 'alles', text: 'Alles' },
  { id: 'flexi', text: 'Flexi' },
  { id: 'pesce', text: 'Fisch' },
  { id: 'vegetarisch', text: 'Vegetar.' },
  { id: 'vegan', text: 'Vegan' },
];

export const KUECHEN = [
  { id: 'deutsch', text: 'Deutsch', symbol: 'brezel' },
  { id: 'italienisch', text: 'Italienisch', symbol: 'pizza' },
  { id: 'mediterran', text: 'Mediterran', symbol: 'olive' },
  { id: 'asiatisch', text: 'Asiatisch', symbol: 'reisnudeln' },
  { id: 'indisch', text: 'Indisch', symbol: 'curry' },
  { id: 'mexikanisch', text: 'Mexikanisch', symbol: 'taco' },
  { id: 'orientalisch', text: 'Orientalisch', symbol: 'falafel' },
  { id: 'griechisch', text: 'Griechisch', symbol: 'salat' },
  { id: 'amerikanisch', text: 'Amerikanisch', symbol: 'burger' },
];

export const ZUTATEN = [
  { id: 'haehnchen', text: 'Hähnchen', symbol: 'gefluegel' },
  { id: 'rind', text: 'Rind', symbol: 'fleisch' },
  { id: 'fisch_gern', text: 'Fisch', symbol: 'fisch' },
  { id: 'eier', text: 'Eier', symbol: 'ei' },
  { id: 'kaese', text: 'Käse', symbol: 'kaese' },
  { id: 'huelsenfruechte', text: 'Hülsenfrüchte', symbol: 'bohne' },
  { id: 'kartoffeln', text: 'Kartoffeln', symbol: 'kartoffel' },
  { id: 'pasta', text: 'Pasta', symbol: 'nudeln' },
  { id: 'reis', text: 'Reis', symbol: 'reis' },
  { id: 'haferflocken', text: 'Haferflocken', symbol: 'hafer' },
  { id: 'gemuese', text: 'Gemüse', symbol: 'brokkoli' },
  { id: 'obst', text: 'Obst', symbol: 'apfel' },
];

export const UNVERTRAEGLICH = [
  { id: 'laktose', text: 'Laktose', symbol: 'milch' },
  { id: 'gluten', text: 'Gluten', symbol: 'aehre' },
  { id: 'nuesse', text: 'Nüsse', symbol: 'nuss' },
  { id: 'erdnuss', text: 'Erdnuss', symbol: 'erdnuss' },
  { id: 'ei', text: 'Ei', symbol: 'ei' },
  { id: 'soja', text: 'Soja', symbol: 'schote' },
  { id: 'fisch_allergie', text: 'Fisch', symbol: 'fisch' },
  { id: 'krebstiere', text: 'Krebstiere', symbol: 'garnele' },
  { id: 'sellerie', text: 'Sellerie', symbol: 'ruebe' },
];

export const MAG_NICHT = [
  { id: 'schwein', text: 'Schwein', symbol: 'schinken' },
  { id: 'rind_nicht', text: 'Rind', symbol: 'fleisch' },
  { id: 'fisch', text: 'Fisch', symbol: 'fisch' },
  { id: 'meeresfruechte', text: 'Meeresfrüchte', symbol: 'garnele' },
  { id: 'innereien', text: 'Innereien', symbol: 'herz' },
  { id: 'spinat', text: 'Spinat', symbol: 'blatt' },
  { id: 'pilze', text: 'Pilze', symbol: 'pilz' },
  { id: 'koriander', text: 'Koriander', symbol: 'kraut' },
  { id: 'oliven', text: 'Oliven', symbol: 'olive' },
  { id: 'rosenkohl', text: 'Rosenkohl', symbol: 'brokkoli' },
  { id: 'rote_bete', text: 'Rote Bete', symbol: 'ruebe' },
  { id: 'zwiebeln', text: 'Zwiebeln', symbol: 'zwiebel' },
];

/** Zutaten, die je Ernährungsform ausgeblendet und aus „gern“ entfernt werden. */
export const FORM_AUSBLENDUNG = {
  alles: [],
  flexi: [],
  pesce: ['haehnchen', 'rind'],
  vegetarisch: ['haehnchen', 'rind', 'fisch_gern'],
  vegan: ['haehnchen', 'rind', 'fisch_gern', 'eier', 'kaese'],
};

/**
 * Streichung (Feld, Id) → Gegenstück in „gern“, das dabei entfernt wird.
 * Gilt nur beim Hinzufügen der Streichung.
 */
const GEGENSTUECK_STREICHUNG = {
  nichtMag: { rind_nicht: 'rind', fisch: 'fisch_gern' },
  nichtVertragen: { fisch_allergie: 'fisch_gern', ei: 'eier' },
};

/**
 * „Mag ich“ (Id in gern) → Gegenstück in den Streichlisten.
 * `entfernt`: wird aus nichtMag entfernt. `sperrt`: Unverträglichkeit, die das Hinzufügen blockiert.
 */
const GEGENSTUECK_GERN = {
  rind: { entfernt: 'rind_nicht' },
  fisch_gern: { entfernt: 'fisch', sperrt: 'fisch_allergie' },
  eier: { sperrt: 'ei' },
};

/**
 * Zutaten-Ids, die bei der Ernährungsform ausgeblendet sind.
 * @param {string} form
 * @returns {string[]}
 */
export function ausgeblendeteZutaten(form) {
  return FORM_AUSBLENDUNG[form] ? [...FORM_AUSBLENDUNG[form]] : [];
}

/**
 * Entfernt aus „gern“ alles, was die Ernährungsform ausschließt. Gibt eine neue Liste zurück.
 * @param {string[]} gern
 * @param {string} form
 * @returns {string[]}
 */
export function gernNachForm(gern, form) {
  const aus = ausgeblendeteZutaten(form);
  return gern.filter((id) => !aus.includes(id));
}

/**
 * Tipp auf eine Kachel im Abschnitt „gern“ (Küchen und Zutaten).
 * Eine gesetzte Unverträglichkeit blockiert das Hinzufügen; das Entfernen ist immer möglich.
 * @param {{gern: string[], nichtMag: string[], nichtVertragen: string[]}} zustand
 * @param {string} id
 * @returns {{gern: string[], nichtMag: string[], nichtVertragen: string[], hinweis: string|null}}
 */
export function tippeGern(zustand, id) {
  const { gern, nichtMag, nichtVertragen } = zustand;
  if (gern.includes(id)) {
    return { gern: gern.filter((x) => x !== id), nichtMag, nichtVertragen, hinweis: null };
  }
  const regel = GEGENSTUECK_GERN[id] || {};
  if (regel.sperrt && nichtVertragen.includes(regel.sperrt)) {
    return { gern, nichtMag, nichtVertragen, hinweis: HINWEIS_UNVERTRAEGLICH };
  }
  return {
    gern: [...gern, id],
    nichtMag: regel.entfernt ? nichtMag.filter((x) => x !== regel.entfernt) : nichtMag,
    nichtVertragen,
    hinweis: null,
  };
}

/**
 * Tipp auf eine Streich-Kachel („nichtMag“ oder „nichtVertragen“). Tippen schaltet um.
 * Beim Hinzufügen fliegt das Gegenstück aus „gern“.
 * @param {{gern: string[], nichtMag: string[], nichtVertragen: string[]}} zustand
 * @param {'nichtMag'|'nichtVertragen'} feld
 * @param {string} id
 * @returns {{gern: string[], nichtMag: string[], nichtVertragen: string[]}}
 */
export function tippeStreichung(zustand, feld, id) {
  const neu = { gern: zustand.gern, nichtMag: zustand.nichtMag, nichtVertragen: zustand.nichtVertragen };
  const liste = zustand[feld];
  if (liste.includes(id)) {
    neu[feld] = liste.filter((x) => x !== id);
    return neu;
  }
  neu[feld] = [...liste, id];
  const gegen = GEGENSTUECK_STREICHUNG[feld][id];
  if (gegen) neu.gern = zustand.gern.filter((x) => x !== gegen);
  return neu;
}

/**
 * Zerlegt Freitext: Trennung an Kommas, Leerraum kürzen, je Eintrag höchstens MAX_EINTRAG Zeichen, leere Teile fallen weg.
 * @param {string} text
 * @returns {string[]}
 */
export function zerlegeFreitext(text) {
  return String(text)
    .split(',')
    .map((teil) => teil.replace(/\s+/g, ' ').trim().slice(0, MAX_EINTRAG).trim())
    .filter((teil) => teil.length > 0);
}

/**
 * Fügt Freitext-Einträge an „nichtFrei“ an. Doppelte (Groß/Klein egal) werden übersprungen.
 * @param {string[]} nichtFrei
 * @param {string} text
 * @returns {string[]} neue Liste
 */
export function fuegeFreitextHinzu(nichtFrei, text) {
  const neu = [...nichtFrei];
  const vorhanden = new Set(nichtFrei.map((s) => s.toLowerCase()));
  for (const eintrag of zerlegeFreitext(text)) {
    const schluessel = eintrag.toLowerCase();
    if (vorhanden.has(schluessel)) continue;
    vorhanden.add(schluessel);
    neu.push(eintrag);
  }
  return neu;
}

/**
 * Entfernt einen Freitext-Eintrag.
 * @param {string[]} nichtFrei
 * @param {string} eintrag
 * @returns {string[]} neue Liste
 */
export function entferneFreitext(nichtFrei, eintrag) {
  return nichtFrei.filter((x) => x !== eintrag);
}

/**
 * Fehler dieser Seite: keiner.
 * @returns {null}
 */
export function vorliebenFehler() {
  return null;
}

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

export default {
  id: 'vorlieben',
  titel: 'Was isst du gern?',

  zeige(elRoot, profil, geaendert) {
    elRoot.replaceChildren();

    /** @type {{btn: HTMLButtonElement, id: string, feld: 'gern'|'nichtMag'|'nichtVertragen', zutat: boolean}[]} */
    const kacheln = [];
    let hinweisText = '';
    const hinweis = el('p', 'vl-hinweis', '');
    hinweis.setAttribute('role', 'status');
    hinweis.hidden = true;

    function kachel(eintrag, feld, zutat, klasse) {
      const btn = el('button', `kachel vl-kachel ${klasse}`);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', 'false');
      btn.append(el('span', 'vl-sym', motiv(eintrag.symbol)), el('span', 'vl-name', eintrag.text));
      btn.querySelector('.vl-sym').setAttribute('aria-hidden', 'true');
      btn.addEventListener('click', () => tippe({ id: eintrag.id, feld, zutat }));
      kacheln.push({ btn, id: eintrag.id, feld, zutat });
      return btn;
    }

    function tippe(k) {
      if (k.feld === 'gern') {
        const r = tippeGern(profil, k.id);
        profil.gern = r.gern;
        profil.nichtMag = r.nichtMag;
        profil.nichtVertragen = r.nichtVertragen;
        hinweisText = r.hinweis || '';
      } else {
        const r = tippeStreichung(profil, k.feld, k.id);
        profil.gern = r.gern;
        profil.nichtMag = r.nichtMag;
        profil.nichtVertragen = r.nichtVertragen;
        hinweisText = '';
      }
      aktualisiere();
      geaendert();
    }

    const freiFeld = el('input', 'vl-eingabe');
    freiFeld.type = 'text';
    freiFeld.id = 'vl-frei';
    freiFeld.autocomplete = 'off';
    freiFeld.enterKeyHint = 'done';
    freiFeld.placeholder = 'z. B. Rosenkohl';
    const chipListe = el('ul', 'vl-chips');

    function chipsZeichnen() {
      chipListe.replaceChildren(
        ...profil.nichtFrei.map((eintrag) => {
          const li = el('li', 'vl-chip');
          li.append(el('span', undefined, eintrag));
          const weg = el('button', 'vl-chip-weg', zeichen('kreuz'));
          weg.type = 'button';
          weg.setAttribute('aria-label', `${eintrag} entfernen`);
          weg.addEventListener('click', () => {
            profil.nichtFrei = entferneFreitext(profil.nichtFrei, eintrag);
            chipsZeichnen();
            freiFeld.focus();
            geaendert();
          });
          li.append(weg);
          return li;
        }),
      );
    }

    function aktualisiere() {
      const aus = ausgeblendeteZutaten(profil.form);
      for (const k of kacheln) {
        const an = profil[k.feld].includes(k.id);
        k.btn.setAttribute('aria-pressed', String(an));
        if (k.zutat) k.btn.hidden = aus.includes(k.id);
      }
      hinweis.textContent = hinweisText;
      hinweis.hidden = hinweisText === '';
    }

    const formWahl = auswahl({
      name: 'Ernährungsform',
      optionen: FORMEN,
      wert: profil.form,
      klasse: 'seg glas klar vl-form',
      beiAenderung: (neu) => {
        profil.form = neu;
        profil.gern = gernNachForm(profil.gern, neu);
        aktualisiere();
        geaendert();
      },
    });

    const kuechenBox = el('div', 'vl-raster');
    for (const e of KUECHEN) kuechenBox.append(kachel(e, 'gern', false, 'vl-gern'));
    const zutatenBox = el('div', 'vl-raster');
    for (const e of ZUTATEN) zutatenBox.append(kachel(e, 'gern', true, 'vl-gern'));
    const freiForm = el('form', 'vl-frei');
    const freiLabel = el('label', 'vl-label', 'Weiteres eintragen');
    freiLabel.htmlFor = 'vl-frei';
    const freiZeile = el('div', 'vl-zeile');
    const freiKnopf = el('button', 'vl-knopf', 'Hinzufügen');
    freiKnopf.type = 'submit';
    freiZeile.append(freiFeld, freiKnopf);
    freiForm.append(freiLabel, freiZeile);
    freiForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const neu = fuegeFreitextHinzu(profil.nichtFrei, freiFeld.value);
      const geandert = neu.length !== profil.nichtFrei.length;
      profil.nichtFrei = neu;
      freiFeld.value = '';
      chipsZeichnen();
      if (geandert) geaendert();
    });

    const unvertraeglichBox = el('div', 'vl-raster');
    for (const e of UNVERTRAEGLICH) unvertraeglichBox.append(kachel(e, 'nichtVertragen', false, 'vl-streich'));
    const magNichtBox = el('div', 'vl-raster');
    for (const e of MAG_NICHT) magNichtBox.append(kachel(e, 'nichtMag', false, 'vl-streich'));

    elRoot.append(
      formWahl,
      el('h3', 'vl-abschnitt', 'Küchen'),
      kuechenBox,
      el('h3', 'vl-abschnitt', 'Zutaten'),
      zutatenBox,
      hinweis,
      el('h2', 'vl-titel', 'Was lieber nicht?'),
      el('h3', 'vl-abschnitt', 'Unverträglichkeiten'),
      unvertraeglichBox,
      el('h3', 'vl-abschnitt', 'Mag ich nicht'),
      magNichtBox,
      freiForm,
      chipListe,
    );

    chipsZeichnen();
    aktualisiere();
  },

  fehler: vorliebenFehler,
};
