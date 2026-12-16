// Seite 5: Dein Plan. Zeigt Tageskalorien und Makros, berechnet profil.ziele.
import { auftrittZahl } from '../bewegung.js';
import { berechneZiele } from '../profil.js';
import { aktualisiereZiel, datumLang, enddatum, tempiFuer } from './ziel.js';

function text(tag, klasse, inhalt) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  e.textContent = inhalt;
  return e;
}

function zeileKV(name, wert) {
  const z = document.createElement('div');
  z.className = 'plan-zeile';
  z.append(text('span', 'plan-name', name), text('span', 'plan-wert', wert));
  return z;
}

/** Zielgewicht und Datum bei Abnehmen, sonst null. */
function zielDatum(profil) {
  if (profil.ziel !== 'abnehmen') return null;
  const tempo = (tempiFuer(profil) || []).find((t) => t.id === profil.tempoId && t.moeglich);
  if (!tempo) return null;
  return `${profil.zielgewicht.toLocaleString('de-DE')} kg bis ${datumLang(enddatum(tempo.wochen))}`;
}

export default {
  id: 'fertig',
  titel: 'Dein Plan',

  zeige(el, profil) {
    aktualisiereZiel(profil);
    profil.ziele = berechneZiele(profil);
    const z = profil.ziele;
    if (!z) {
      el.append(text('p', 'ob-hinweis', 'Dafür fehlen noch Angaben. Geh bitte zurück und prüfe deine Eingaben.'));
      return;
    }

    const kasten = document.createElement('div');
    kasten.className = 'plan-kcal';
    const zahl = text('span', 'plan-zahl', '');
    auftrittZahl(zahl, z.kcal);
    kasten.append(
      zahl,
      text('span', 'plan-einheit', 'kcal am Tag'),
    );
    el.append(kasten);

    const liste = document.createElement('div');
    liste.className = 'plan-liste';
    liste.append(
      zeileKV('Eiweiß', `${z.eiweiss.toLocaleString('de-DE')} g`),
      zeileKV('Fett', `${z.fett.toLocaleString('de-DE')} g`),
      zeileKV('Kohlenhydrate', `${z.kh.toLocaleString('de-DE')} g`),
      zeileKV('Ballaststoffe', `${z.ballaststoffe.toLocaleString('de-DE')} g`),
    );
    if (profil.puffer && profil.puffer.aktiv) {
      liste.append(zeileKV('Couch-Puffer', `${profil.puffer.kcal.toLocaleString('de-DE')} kcal`));
    }
    const datum = zielDatum(profil);
    if (datum) liste.append(zeileKV('Ziel', datum));
    el.append(liste);
  },

  fehler(profil) {
    if (!berechneZiele(profil)) return 'Dafür fehlen noch Angaben. Geh bitte zurück und prüfe deine Eingaben.';
    return null;
  },
};
