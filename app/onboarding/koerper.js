// Seite 1: Über dich. Geschlecht, Körperdaten, Alltag, Sport und Mahlzeiten.
import { PAL_STUFEN } from '../../kern/bedarf.js';
import { auswahl, dickerBalken, schalter, zaehler } from '../bauteile.js';
import { istZahl, parseZahl } from '../profil.js';

function text(tag, klasse, inhalt) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  e.textContent = inhalt;
  return e;
}

/** Zeile mit Name links und Bedienelement rechts. */
function zeile(name, bedienelement) {
  const z = document.createElement('div');
  z.className = 'ob-zeile';
  z.append(text('span', 'ob-zeile-name', name), bedienelement);
  return z;
}

/** Glasfeld zum Eintippen. Das Label umschließt das Eingabefeld. */
function glasFeld(name, eingabemodus, wert, beiEingabe) {
  const label = document.createElement('label');
  label.className = 'feld';
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = eingabemodus;
  input.autocomplete = 'off';
  input.value = istZahl(wert) ? String(wert).replace('.', ',') : '';
  input.addEventListener('input', () => beiEingabe(input.value));
  label.append(text('span', 'feld-name', name), input);
  return label;
}

export default {
  id: 'koerper',
  titel: 'Über dich',

  zeige(el, profil, geaendert) {
    el.append(
      auswahl({
        name: 'Geschlecht',
        optionen: [
          { id: 'w', text: 'Frau' },
          { id: 'm', text: 'Mann' },
        ],
        wert: profil.geschlecht,
        klasse: 'seg',
        beiAenderung: (id) => {
          profil.geschlecht = id;
          geaendert();
        },
      }),
    );

    const felder = document.createElement('div');
    felder.className = 'ob-felder';
    felder.append(
      glasFeld('Alter', 'numeric', profil.alter, (v) => {
        profil.alter = parseZahl(v);
        geaendert();
      }),
      glasFeld('Größe (cm)', 'decimal', profil.groesse, (v) => {
        profil.groesse = parseZahl(v);
        geaendert();
      }),
      glasFeld('Gewicht (kg)', 'decimal', profil.gewicht, (v) => {
        profil.gewicht = parseZahl(v);
        geaendert();
      }),
    );
    el.append(felder);

    el.append(text('p', 'ob-label', 'Wie aktiv ist dein Alltag?'));
    el.append(
      auswahl({
        name: 'Alltag',
        optionen: PAL_STUFEN.map((s) => ({ id: s.id, text: s.text })),
        wert: profil.palId,
        klasse: 'liste',
        beiAenderung: (id) => {
          profil.palId = id;
          profil.pal = PAL_STUFEN.find((s) => s.id === id).pal;
          geaendert();
        },
      }),
    );

    // Sport: Minuten, Intensität und Krafttraining nur ab einer Einheit.
    const sportDetails = document.createElement('div');
    sportDetails.className = 'ob-block';
    sportDetails.hidden = !profil.sport.proWoche;
    sportDetails.append(
      dickerBalken({
        name: 'Minuten pro Einheit',
        wert: profil.sport.minuten,
        min: 15,
        max: 180,
        schritt: 15,
        einheit: 'min',
        beiAenderung: (v) => {
          profil.sport.minuten = v;
          geaendert();
        },
      }),
      auswahl({
        name: 'Intensität',
        optionen: [
          { id: 'leicht', text: 'Leicht' },
          { id: 'mittel', text: 'Mittel' },
          { id: 'intensiv', text: 'Intensiv' },
        ],
        wert: profil.sport.intensitaet,
        klasse: 'seg',
        beiAenderung: (id) => {
          profil.sport.intensitaet = id;
          geaendert();
        },
      }),
      schalter({
        name: 'Krafttraining dabei',
        wert: profil.sport.kraft,
        beiAenderung: (an) => {
          profil.sport.kraft = an;
          geaendert();
        },
      }),
    );

    const sportBlock = document.createElement('div');
    sportBlock.className = 'ob-block';
    sportBlock.append(
      zeile(
        'Sport pro Woche',
        zaehler({
          name: 'Sport pro Woche',
          wert: profil.sport.proWoche,
          min: 0,
          max: 14,
          beiAenderung: (v) => {
            profil.sport.proWoche = v;
            sportDetails.hidden = v === 0;
            geaendert();
          },
        }),
      ),
      sportDetails,
    );
    el.append(sportBlock);

    el.append(
      zeile(
        'Hauptmahlzeiten',
        zaehler({
          name: 'Hauptmahlzeiten',
          wert: profil.mahlzeiten,
          min: 2,
          max: 5,
          beiAenderung: (v) => {
            profil.mahlzeiten = v;
            geaendert();
          },
        }),
      ),
      zeile(
        'Snacks',
        zaehler({
          name: 'Snacks',
          wert: profil.snacks,
          min: 0,
          max: 3,
          beiAenderung: (v) => {
            profil.snacks = v;
            geaendert();
          },
        }),
      ),
    );
  },

  fehler(profil) {
    if (profil.geschlecht !== 'w' && profil.geschlecht !== 'm') return 'Bitte wähle Frau oder Mann.';
    if (!istZahl(profil.alter)) return 'Bitte gib dein Alter ein.';
    if (!Number.isInteger(profil.alter) || profil.alter < 19 || profil.alter > 99) {
      return 'Dein Alter muss eine ganze Zahl zwischen 19 und 99 sein.';
    }
    if (!istZahl(profil.groesse)) return 'Bitte gib deine Größe in cm ein.';
    if (profil.groesse < 130 || profil.groesse > 220) return 'Deine Größe muss zwischen 130 und 220 cm liegen.';
    if (!istZahl(profil.gewicht)) return 'Bitte gib dein Gewicht in kg ein.';
    if (profil.gewicht < 35 || profil.gewicht > 250) return 'Dein Gewicht muss zwischen 35 und 250 kg liegen.';
    if (!profil.pal) return 'Bitte wähle, wie aktiv dein Alltag ist.';
    return null;
  },
};
