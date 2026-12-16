// Blatt „Mitesser“: anlegen und bearbeiten (SPEC-4, Auftrag C).
import { motiv } from './bilder.js';
import { PAL_STUFEN } from '../kern/bedarf.js';
import { auswahl } from './bauteile.js';
import { zeig } from './wachsen.js';
import { oeffneBlatt } from './blatt.js';
import { istZahl, parseZahl } from './profil.js';
import { FORMEN, MAG_NICHT, UNVERTRAEGLICH } from './onboarding/vorlieben.js';

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Glasfeld zum Eintippen. Zahlen werden mit Komma angezeigt. */
function eingabe(name, modus, wert, beiEingabe, klasse = '') {
  const label = baue('label', `feld ${klasse}`.trim());
  const input = baue('input');
  input.type = 'text';
  if (modus) input.inputMode = modus;
  input.autocomplete = 'off';
  input.value = typeof wert === 'string' ? wert : istZahl(wert) ? String(wert).replace('.', ',') : '';
  input.addEventListener('input', () => beiEingabe(input.value));
  label.append(baue('span', 'feld-name', name), input);
  return label;
}

/** Erster Fehler oder null. Grenzen laut SPEC-4. */
function fehlerVon(m) {
  if (m.name.trim() === '') return 'Bitte gib einen Namen ein.';
  if (m.geschlecht !== 'w' && m.geschlecht !== 'm') return 'Bitte wähle Frau oder Mann.';
  if (!istZahl(m.alter)) return 'Bitte gib das Alter ein.';
  if (m.alter < 10 || m.alter > 99) return 'Das Alter muss zwischen 10 und 99 liegen.';
  if (!istZahl(m.groesse)) return 'Bitte gib die Größe in cm ein.';
  if (m.groesse < 120 || m.groesse > 220) return 'Die Größe muss zwischen 120 und 220 cm liegen.';
  if (!istZahl(m.gewicht)) return 'Bitte gib das Gewicht in kg ein.';
  if (m.gewicht < 30 || m.gewicht > 250) return 'Das Gewicht muss zwischen 30 und 250 kg liegen.';
  if (!istZahl(m.pal)) return 'Bitte wähle, wie aktiv der Alltag ist.';
  return null;
}

/**
 * Blatt zum Anlegen (id leer) oder Ändern eines Mitessers. Speichern und Löschen laufen über z.
 * @param {object} z Zustand aus zustand.js
 * @param {string|null} [id]
 */
export function oeffneMitesser(z, id = null) {
  const alt = id ? z.mitesser.find((x) => x.id === id) : undefined;
  const bearbeitet = alt ? alt.id : null;
  const m = {
    name: alt?.name ?? '',
    geschlecht: alt?.geschlecht ?? null,
    alter: alt?.alter ?? null,
    groesse: alt?.groesse ?? null,
    gewicht: alt?.gewicht ?? null,
    pal: alt?.pal ?? null,
    form: alt?.form ?? 'alles',
    nichtVertragen: [...(alt?.nichtVertragen ?? [])],
    nichtMag: [...(alt?.nichtMag ?? [])],
  };

  oeffneBlatt({
    titel: 'Mitesser',
    fuelle: (inhalt, schliesse) => {
      const fehler = baue('p', 'ob-fehler');
      fehler.setAttribute('role', 'alert');
      fehler.hidden = true;

      const kacheln = (titel, liste, feld) => {
        const raster = baue('div', 'w-raster');
        for (const e of liste) {
          const b = baue('button', 'kachel w-kachel');
          b.type = 'button';
          b.setAttribute('aria-pressed', String(m[feld].includes(e.id)));
          const sym = baue('span', 'w-sym', motiv(e.symbol));
          sym.setAttribute('aria-hidden', 'true');
          b.append(sym, baue('span', undefined, e.text));
          b.addEventListener('click', () => {
            const an = m[feld].includes(e.id);
            m[feld] = an ? m[feld].filter((x) => x !== e.id) : [...m[feld], e.id];
            b.setAttribute('aria-pressed', String(!an));
          });
          raster.append(b);
        }
        return [baue('h3', 'w-abschnitt', titel), raster];
      };

      const speichern = baue('button', 'knopf', 'Speichern');
      speichern.type = 'button';
      speichern.addEventListener('click', () => {
        const f = fehlerVon(m);
        fehler.textContent = f ?? '';
        zeig(fehler, f !== null);
        if (f !== null) return;
        z.speichereMitesser({
          id: bearbeitet,
          name: m.name.trim(),
          geschlecht: m.geschlecht,
          alter: m.alter,
          groesse: m.groesse,
          gewicht: m.gewicht,
          pal: m.pal,
          form: m.form,
          nichtVertragen: m.nichtVertragen,
          nichtMag: m.nichtMag,
        });
        schliesse();
      });

      const knoepfe = baue('div', 'w-knoepfe');
      knoepfe.append(speichern);
      if (bearbeitet) {
        const weg = baue('button', 'knopf zweit', 'Löschen');
        weg.type = 'button';
        let sicher = false;
        weg.addEventListener('click', () => {
          if (!sicher) {
            sicher = true;
            weg.textContent = 'Wirklich?';
            return;
          }
          z.loescheMitesser(bearbeitet);
          schliesse();
        });
        knoepfe.append(weg);
      }

      inhalt.append(
        eingabe('Name', null, m.name, (v) => { m.name = v; }, 'w-name'),
        auswahl({
          name: 'Geschlecht',
          optionen: [
            { id: 'w', text: 'Frau' },
            { id: 'm', text: 'Mann' },
          ],
          wert: m.geschlecht,
          klasse: 'seg',
          beiAenderung: (v) => { m.geschlecht = v; },
        }),
        eingabe('Alter', 'numeric', m.alter, (v) => { m.alter = parseZahl(v); }),
        eingabe('Größe (cm)', 'decimal', m.groesse, (v) => { m.groesse = parseZahl(v); }),
        eingabe('Gewicht (kg)', 'decimal', m.gewicht, (v) => { m.gewicht = parseZahl(v); }),
        auswahl({
          name: 'Alltag',
          optionen: PAL_STUFEN.map((s) => ({ id: s.id, text: s.text })),
          wert: PAL_STUFEN.find((s) => s.pal === m.pal)?.id ?? null,
          klasse: 'liste',
          beiAenderung: (v) => { m.pal = PAL_STUFEN.find((s) => s.id === v).pal; },
        }),
        auswahl({
          name: 'Ernährungsform',
          optionen: FORMEN,
          wert: m.form,
          klasse: 'seg',
          beiAenderung: (v) => { m.form = v; },
        }),
        ...kacheln('Verträgt nicht', UNVERTRAEGLICH, 'nichtVertragen'),
        ...kacheln('Mag nicht', MAG_NICHT, 'nichtMag'),
        fehler,
        knoepfe,
      );
    },
  });
}
