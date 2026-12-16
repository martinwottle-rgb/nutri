// Dein Ziel: eine Richtung fürs Gewicht, dazu frei kombinierbar Muskeln und gesünder essen.
import { gesamtbedarf, planeAufbau, planeTempi } from '../../kern/bedarf.js';
import { auswahl, schalter } from '../bauteile.js';
import { el, klapp, rad, raeder, reihe, spalte, zaehl } from '../rad.js';
import { berechneZiele, istZahl, kernProfil, koerperDatenVollstaendig } from '../profil.js';

const TEMPO_NAMEN = { sanft: 'Sanft', normal: 'Normal', zuegig: 'Zügig', schnell: 'Schnell' };
const RICHTUNGEN = [{ id: 'abnehmen', text: 'Abnehmen' }, { id: 'halten', text: 'Halten' }, { id: 'zunehmen', text: 'Zunehmen' }];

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

/** Fehlertext oder null. */
export function zielFehler(profil) {
  if (!profil.ziel) return 'Bitte wähle ein Ziel.';
  if (profil.ziel === 'halten' || profil.ziel === 'gesuender') return null;

  if (profil.ziel === 'abnehmen') {
    if (!istZahl(profil.zielgewicht)) return 'Bitte gib dein Zielgewicht in kg ein.';
    if (!istZahl(profil.gewicht) || !koerperDatenVollstaendig(profil)) {
      return 'Geh bitte zurück und prüfe deine Angaben.';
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
    if (!koerperDatenVollstaendig(profil)) return 'Geh bitte zurück und prüfe deine Angaben.';
    const stufen = aufbauFuer(profil);
    if (!stufen.some((s) => s.id === profil.tempoId)) return 'Bitte wähle ein Tempo.';
    return null;
  }
  return 'Bitte wähle ein Ziel.';
}

export default {
  id: 'ziel', titel: 'Dein Ziel', grund: '#f1db81', foto: 'gelb',
  baue(p, geaendert) {
    const min = Math.ceil(18.5 * (p.groesse / 100) ** 2), max = Math.ceil(p.gewicht) - 1, kann = max >= min;
    if (!kann && p.ziel === 'abnehmen') p.ziel = 'halten';
    const zahl = el('span', 'ob-zahl'), dauer = el('span'), stand = el('p', 'ob-stand', el('span', '', zahl, ' kcal am Tag'), dauer), tempo = el('div');
    const rund = () => { aktualisiereZiel(p); const z = berechneZiele(p); if (z) zaehl(zahl, z.kcal); const t = p.ziel === 'abnehmen' && (tempiFuer(p) || []).find((x) => x.id === p.tempoId); dauer.textContent = t ? dauerText(t.wochen) : ''; stand.hidden = !z; };
    const zeichneTempo = () => { const stufen = p.ziel === 'abnehmen' ? (tempiFuer(p) || []).filter((t) => t.moeglich) : aufbauFuer(p) || []; tempo.replaceChildren(...(stufen.length ? [auswahl({ name: 'Tempo', optionen: stufen.map((t) => ({ id: t.id, text: TEMPO_NAMEN[t.id] })), wert: p.tempoId, klasse: 'seg', beiAenderung: (id) => { p.tempoId = id; rund(); geaendert(); } })] : [])); };
    let uhr = 0; const beiGewicht = (x) => { p.zielgewicht = x; geaendert(); clearTimeout(uhr); uhr = setTimeout(() => { rund(); zeichneTempo(); }, 120); };
    const start = kann ? Math.max(min, Math.min(max, p.zielgewicht ?? Math.round(p.gewicht * 0.92))) : null;
    const gewicht = kann ? klapp(raeder(false, spalte(null, rad({ name: 'Zielgewicht', werte: reihe(min, max), wert: start, zeige: (x) => `${x} kg`, beiWahl: beiGewicht }))), el('p', 'ob-klein', 'Schwanger, krank oder mit Essstörung? Bitte erst ärztlich abklären.')) : klapp(), schnell = klapp(tempo);
    const stelle = () => { if (p.ziel === 'abnehmen' && (p.zielgewicht == null || p.zielgewicht > max || p.zielgewicht < min)) p.zielgewicht = start; rund(); if (p.ziel !== 'halten') zeichneTempo(); gewicht.zeig(p.ziel === 'abnehmen'); schnell.zeig(p.ziel !== 'halten'); };
    const richtung = auswahl({ name: 'Gewicht', optionen: RICHTUNGEN.filter((x) => kann || x.id !== 'abnehmen'), wert: p.ziel, klasse: 'seg', beiAenderung: (id) => { p.ziel = id; stelle(); geaendert(); } }); stelle();
    return [richtung, gewicht, schnell, el('div', 'ob-zeilen', schalter({ name: 'Muskeln aufbauen', wert: p.muskeln, beiAenderung: (an) => { p.muskeln = an; rund(); geaendert(); } }), schalter({ name: 'Gesünder essen', wert: p.gesund, beiAenderung: (an) => { p.gesund = an; geaendert(); } })), stand];
  },
  fehler(p) { aktualisiereZiel(p); return zielFehler(p); },
};
