// Seite 2: Dein Ziel. Abnehmen mit Tempi, Muskelaufbau und Zunehmen mit zwei Stufen.
import { gesamtbedarf, planeAufbau, planeTempi } from '../../kern/bedarf.js';
import { auswahl } from '../bauteile.js';
import { istZahl, kernProfil, koerperDatenVollstaendig, parseZahl } from '../profil.js';

const ZIELE = [
  { id: 'halten', text: 'Halten', symbol: 'waage' },
  { id: 'abnehmen', text: 'Abnehmen', symbol: 'ab' },
  { id: 'muskelaufbau', text: 'Muskeln', symbol: 'hantel' },
  { id: 'zunehmen', text: 'Zunehmen', symbol: 'auf' },
  { id: 'gesuender', text: 'Gesünder essen', symbol: 'keim' },
];

const TEMPO_NAMEN = { sanft: 'Sanft', normal: 'Normal', zuegig: 'Zügig', schnell: 'Schnell' };
const AUFBAU_NAMEN = { sanft: 'Sanft', normal: 'Normal' };

function text(tag, klasse, inhalt) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  e.textContent = inhalt;
  return e;
}

/** Enddatum: heute plus wochen mal 7 Tage. */
export function enddatum(wochen, heute = new Date()) {
  const d = new Date(heute);
  d.setDate(d.getDate() + wochen * 7);
  return d;
}

export function datumLang(d) {
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Abnehmtempi aus dem Kern, oder null, wenn Zielgewicht oder Körperdaten fehlen. */
export function tempiFuer(profil) {
  if (profil.ziel !== 'abnehmen') return null;
  if (!istZahl(profil.zielgewicht) || !istZahl(profil.gewicht)) return null;
  if (profil.zielgewicht >= profil.gewicht || !koerperDatenVollstaendig(profil)) return null;
  try {
    return planeTempi({ profil: kernProfil(profil), zielgewicht: profil.zielgewicht });
  } catch {
    return null;
  }
}

/** Zwei Stufen für Muskelaufbau oder Zunehmen, sonst null. */
export function aufbauFuer(profil) {
  if (profil.ziel !== 'muskelaufbau' && profil.ziel !== 'zunehmen') return null;
  if (!koerperDatenVollstaendig(profil)) return null;
  return planeAufbau({ profil: kernProfil(profil), ziel: profil.ziel });
}

/**
 * Rechnet kcal und tempoId für das gewählte Ziel neu. Ein gewähltes Tempo bleibt,
 * solange es noch möglich ist; sonst normal, bei Abnehmen ohne normal das schnellste mögliche.
 */
export function aktualisiereZiel(profil) {
  if (profil.ziel === 'halten' || profil.ziel === 'gesuender') {
    profil.tempoId = null;
    profil.kcal = koerperDatenVollstaendig(profil) ? Math.round(gesamtbedarf(kernProfil(profil))) : null;
    return;
  }

  let stufen;
  let vorgabe;
  if (profil.ziel === 'abnehmen') {
    stufen = (tempiFuer(profil) || []).filter((t) => t.moeglich);
    vorgabe = 'normal';
  } else if (profil.ziel === 'muskelaufbau' || profil.ziel === 'zunehmen') {
    stufen = aufbauFuer(profil) || [];
    vorgabe = 'sanft';
  } else {
    profil.tempoId = null;
    profil.kcal = null;
    return;
  }

  const wahl =
    stufen.find((s) => s.id === profil.tempoId) ||
    stufen.find((s) => s.id === vorgabe) ||
    stufen[stufen.length - 1] ||
    null;
  profil.tempoId = wahl ? wahl.id : null;
  profil.kcal = wahl ? wahl.kcal : null;
}

/** Dauer eines Tempos, z. B. „18 Wochen“. */
export function dauerText(wochen) {
  return `${wochen.toLocaleString('de-DE')} ${wochen === 1 ? 'Woche' : 'Wochen'}`;
}

/** Fehlertext für Seite 2 oder null. */
export function zielFehler(profil) {
  if (!profil.ziel) return 'Bitte wähle ein Ziel.';
  if (profil.ziel === 'halten' || profil.ziel === 'gesuender') return null;

  if (profil.ziel === 'abnehmen') {
    if (!istZahl(profil.zielgewicht)) return 'Bitte gib dein Zielgewicht in kg ein.';
    if (!istZahl(profil.gewicht) || !koerperDatenVollstaendig(profil)) {
      return 'Bitte fülle zuerst Seite 1 vollständig aus.';
    }
    if (profil.zielgewicht >= profil.gewicht) return 'Das Zielgewicht muss unter deinem Gewicht liegen.';
    try {
      planeTempi({ profil: kernProfil(profil), zielgewicht: profil.zielgewicht });
    } catch (fehler) {
      if (/BMI/.test(fehler.message)) return 'Dieses Zielgewicht liegt unter einem gesunden BMI von 18,5.';
      return 'Dieses Zielgewicht können wir nicht berechnen.';
    }
    const tempi = tempiFuer(profil) || [];
    if (!tempi.some((t) => t.moeglich)) return 'Für dieses Ziel gibt es kein gesundes Tempo. Wähle ein anderes Ziel.';
    if (!tempi.some((t) => t.moeglich && t.id === profil.tempoId)) return 'Bitte wähle ein Tempo.';
    return null;
  }

  if (profil.ziel === 'muskelaufbau' || profil.ziel === 'zunehmen') {
    if (!koerperDatenVollstaendig(profil)) return 'Bitte fülle zuerst Seite 1 vollständig aus.';
    const stufen = aufbauFuer(profil);
    if (!stufen.some((s) => s.id === profil.tempoId)) return 'Bitte wähle ein Tempo.';
    return null;
  }
  return 'Bitte wähle ein Ziel.';
}

export default {
  id: 'ziel',
  titel: 'Dein Ziel',

  zeige(el, profil, geaendert) {
    aktualisiereZiel(profil);

    const bereich = document.createElement('div');
    bereich.className = 'ob-block';

    const tempoBox = document.createElement('div');
    tempoBox.className = 'ob-block';

    const zeichneTempo = () => {
      tempoBox.replaceChildren();
      if (profil.ziel === 'abnehmen') {
        const tempi = tempiFuer(profil);
        if (!tempi) return;
        const moeglich = tempi.filter((t) => t.moeglich);
        if (moeglich.length) {
          tempoBox.append(
            text('p', 'ob-label', 'Wie schnell?'),
            auswahl({
              name: 'Tempo',
              optionen: moeglich.map((t) => ({ id: t.id, text: TEMPO_NAMEN[t.id], rechts: dauerText(t.wochen) })),
              wert: profil.tempoId,
              klasse: 'tempo-liste',
              beiAenderung: (id) => {
                profil.tempoId = id;
                profil.kcal = moeglich.find((t) => t.id === id).kcal;
                geaendert();
              },
            }),
          );
        }
      } else if (profil.ziel === 'muskelaufbau' || profil.ziel === 'zunehmen') {
        const stufen = aufbauFuer(profil);
        if (!stufen) return;
        tempoBox.append(
          auswahl({
            name: 'Stufe',
            optionen: stufen.map((s) => ({
              id: s.id,
              text: AUFBAU_NAMEN[s.id],
              rechts: `${s.kcal.toLocaleString('de-DE')} kcal`,
            })),
            wert: profil.tempoId,
            klasse: 'tempo-liste',
            beiAenderung: (id) => {
              profil.tempoId = id;
              profil.kcal = stufen.find((s) => s.id === id).kcal;
              geaendert();
            },
          }),
        );
      }
    };

    const zeichneBereich = () => {
      bereich.replaceChildren();
      if (profil.ziel === 'abnehmen') {
        const label = document.createElement('label');
        label.className = 'feld';
        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'decimal';
        input.autocomplete = 'off';
        input.value = istZahl(profil.zielgewicht) ? String(profil.zielgewicht).replace('.', ',') : '';
        input.addEventListener('input', () => {
          profil.zielgewicht = parseZahl(input.value);
          aktualisiereZiel(profil);
          zeichneTempo();
          geaendert();
        });
        label.append(text('span', 'feld-name', 'Zielgewicht (kg)'), input);
        bereich.append(
          label,
          tempoBox,
          text('p', 'ob-fuss', 'Schwanger, krank oder mit Essstörung? Bitte erst ärztlich abklären.'),
        );
        zeichneTempo();
      } else if (profil.ziel === 'muskelaufbau' || profil.ziel === 'zunehmen') {
        bereich.append(text('p', 'ob-label', 'Wie viel?'), tempoBox);
        zeichneTempo();
      }
    };

    el.append(
      auswahl({
        name: 'Ziel',
        optionen: ZIELE,
        wert: profil.ziel,
        klasse: 'ziel-kacheln',
        beiAenderung: (id) => {
          profil.ziel = id;
          aktualisiereZiel(profil);
          zeichneBereich();
          geaendert();
        },
      }),
      bereich,
    );
    zeichneBereich();
  },

  fehler(profil) {
    return zielFehler(profil);
  },
};
