// Blatt „Nährstoff“ (SPEC-6, Auftrag B): Prozent und Balken, Woche als Säulen, Woher, Viel davon.
// Kein Text, der etwas erklärt. Präfix n-. Alle Werte kommen aus z.naehrstoff(), hier wird nur gezeigt.
import { oeffneBlatt } from './blatt.js';

const NBSP = ' ';
const TAGE = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
/** Säulen gehen bis 130 %, die Linie liegt bei 100 %. */
const SAEULE_MAX = 1.3;

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Keine NaN und keine Infinity: fehlende oder ungültige Werte zählen als 0. */
const endlich = (v) => (Number.isFinite(v) ? v : 0);
/** Unter 10 eine Nachkommastelle, sonst ganze Zahl. */
const zahl = (v) => {
  const x = endlich(v);
  return x === 0 ? '0' : Math.abs(x) < 10
    ? x.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : Math.round(x).toLocaleString('de-DE');
};
const mitEinheit = (v, einheit) => `${zahl(v)}${einheit ? `${NBSP}${einheit}` : ''}`;
/** Wert / Ziel. null ohne sinnvolles Ziel (fehlend oder 0). */
export const anteil = (wert, ziel) => (Number.isFinite(wert) && Number.isFinite(ziel) && ziel > 0 ? wert / ziel : null);
const prozent = (a) => `${Math.round(endlich(a) * 100)}${NBSP}%`;
/** Für Breiten: zwischen 0 und 1. */
const nah = (a) => Math.min(1, Math.max(0, endlich(a)));
/** Kurzer Wochentag aus „JJJJ-MM-TT“. */
const wochentag = (datum) => (typeof datum === 'string' && datum.length >= 10
  ? TAGE[new Date(Date.UTC(+datum.slice(0, 4), +datum.slice(5, 7) - 1, +datum.slice(8, 10))).getUTCDay()]
  : '');

/** Farbklasse nach Anteil des Plans. Obergrenze: bis 100 % grün, darüber rot. Hinweis immer leise. */
function farbe(art, a) {
  if (art === 'hinweis') return 'n-leise';
  const p = endlich(a) * 100;
  if (art === 'obergrenze') return p <= 100 ? 'n-eiweiss' : 'n-rest';
  if (p < 50) return 'n-rest';
  return p >= 95 ? 'n-eiweiss' : 'n-kcal';
}

/** Großer Prozentwert vom Gegessenen (kommende Tage und Woche: Geplantes), daneben Menge und Ziel. */
export function kopf(n, a, f) {
  const k = el('div', 'n-kopf');
  const wert = n.wert ?? n.plan, ab = n.mindestens && wert > 0 ? `≥${NBSP}` : ''; // Angaben fehlen: es ist mindestens so viel
  const plan = ab + zahl(wert), ziel = mitEinheit(n.ziel, n.einheit);
  const text = n.art === 'obergrenze' ? `${plan} von höchstens ${ziel}` : `${plan} / ${ziel}`;
  k.append(el('span', `n-prozent ${f}`, ab + prozent(a)), el('span', 'n-mengen leise', text));
  return k;
}

/** Balken: heller Teil Plan, voller Teil Stand. */
export function balken(a, sa, f) {
  const b = el('div', `n-balken ${f}`);
  b.setAttribute('aria-hidden', 'true');
  const plan = el('div', 'n-plan');
  plan.style.width = `${nah(a) * 100}%`;
  const stand = el('div', 'n-stand');
  stand.style.width = `${nah(sa) * 100}%`;
  b.append(plan, stand);
  return b;
}

/** Woche: Säulen je Tag, Linie bei 100 %, Wochentage darunter, der gewählte Tag fett. */
export function woche(tag, tage, n, f) {
  const werte = tage.map((t) => ({ datum: t.datum, x: t.wert == null ? null : anteil(t.wert, n.ziel) }));
  const beschr = werte.map((t) => `${wochentag(t.datum)} ${t.x === null ? 'kein Wert' : prozent(t.x)}`).join(', ');

  const saeulen = el('div', 'n-saeulen');
  saeulen.setAttribute('role', 'img');
  saeulen.setAttribute('aria-label', `Woche: ${beschr}`);

  const grafik = el('div', 'n-grafik');
  const tageZeile = el('div', 'n-wtage');
  for (const t of werte) {
    const spalte = el('div', 'n-spalte');
    if (t.x === null) {
      spalte.append(el('div', 'n-sockel'));
    } else {
      const s = el('div', `n-saeule ${f}`);
      s.style.height = `${(Math.min(t.x, SAEULE_MAX) / SAEULE_MAX) * 100}%`;
      spalte.append(s);
    }
    grafik.append(spalte);
    tageZeile.append(el('span', t.datum === tag ? 'n-wtag n-fett' : 'n-wtag', wochentag(t.datum)));
  }
  grafik.append(el('div', 'n-linie'));
  saeulen.append(grafik, tageZeile);
  return [el('h3', 'n-abschnitt', 'Woche'), saeulen];
}

/** Woher: Zeilen mit Füllung nach Anteil. */
export function woher(n) {
  const liste = el('div', 'n-liste');
  for (const q of n.quellen) {
    const zeile = el('div', 'n-zeile');
    const fuellung = el('div', 'n-fuellung');
    fuellung.style.width = `${nah(q.anteil) * 100}%`;
    zeile.append(fuellung, el('span', 'n-zeile-name', q.name), el('span', 'n-zahl', mitEinheit(q.wert, n.einheit)));
    liste.append(zeile);
  }
  return [el('h3', 'n-abschnitt', 'Woher'), liste];
}

/** Viel davon: Zutaten in üblicher Portion, Prozent vom Ziel. */
function vielDavon(n) {
  const liste = el('div', 'n-liste');
  for (const r of n.reich) {
    const zeile = el('div', 'n-zeile n-reich');
    zeile.append(el('span', 'n-zeile-name', r.name), el('span', 'n-mengen leise', mitEinheit(r.gramm, 'g')), el('span', 'n-zahl', prozent(anteil(r.wert, n.ziel))));
    liste.append(zeile);
  }
  return [el('h3', 'n-abschnitt', 'Viel davon'), liste];
}

function baue(box, tag, n, id) {
  const a = anteil(n.plan, n.ziel);
  const sa = anteil(n.stand, n.ziel);
  const f = farbe(n.art, a);
  const teile = [kopf(n, anteil(n.wert ?? n.plan, n.ziel), f), balken(a, sa, f)];

  if (n.ergaenzen) {
    const karte = el('div', 'n-karte');
    karte.append(el('p', null, 'Vegan: B12 als Präparat ergänzen'));
    teile.push(karte);
  }
  if (id === 'vit_d') teile.push(el('p', 'n-hinweis leise', 'Kommt vor allem von der Sonne'));

  const tage = Array.isArray(n.tage) ? n.tage : [];
  if (tage.some((t) => t.wert != null)) teile.push(...woche(tag, tage, n, f));
  if (Array.isArray(n.quellen) && n.quellen.length) teile.push(...woher(n));
  if (n.art !== 'obergrenze' && Array.isArray(n.reich) && n.reich.length) teile.push(...vielDavon(n));

  box.replaceChildren(...teile);
}

/**
 * Blatt eines Nährstoffs. Titel ist der Name.
 * Alle Mengen in Anzeigeeinheit (z.naehrstoff), Ziel 0 oder fehlend zeigt 0 %, nie NaN.
 * @param {object} z Zustand aus app/zustand.js
 * @param {string} id Nährstoff, z. B. 'eisen'
 * @param {'tag'|'woche'} [bereich='tag']
 * @returns {{inhalt: HTMLElement, schliesse: () => void, setzeTitel: (t: string) => void}}
 */
export function oeffneNaehrstoff(z, id, bereich = 'tag', tag = z.datum) {
  const n = z.naehrstoff(id, bereich, tag) ?? {};
  return oeffneBlatt({
    titel: n.name ?? id,
    fuelle: (box) => baue(box, tag, n, id),
  });
}
