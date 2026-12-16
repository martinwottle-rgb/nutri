// Liest EAN-13, UPC-A und EAN-8 aus einem Graubild. Reines JS, ohne Bibliothek, weil Safari keine eigene Erkennung hat.

/** Balkenbreiten der Ziffern (Satz L) in Modulen: Lücke, Balken, Lücke, Balken. G ist rückwärts gelesen, R hat dieselben Breiten wie L. */
const L = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map((s) => [...s].map(Number));
const G = L.map((m) => [...m].reverse());
/** Folge von L und G in der linken Hälfte -> erste Ziffer einer EAN-13. */
const ERSTE = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

/** Prüfziffer und Länge (8 oder 13). UPC-A mit 12 Ziffern vorher mit 0 auffüllen. */
export function gueltig(code) {
  if (!/^(\d{8}|\d{13})$/.test(code)) return false;
  const z = [...code].map(Number), p = z.pop();
  const s = z.reverse().reduce((a, v, i) => a + v * (i % 2 ? 1 : 3), 0);
  return (10 - (s % 10)) % 10 === p;
}

/** Getippte Nummer säubern: Leerzeichen weg, UPC-A auffüllen. @returns {string|null} */
export function bereinige(text) {
  let t = String(text).replace(/\D/g, '');
  if (t.length === 12) t = `0${t}`;
  return gueltig(t) ? t : null;
}

/** Kanten einer Zeile mit Bruchteilen. @returns {{kanten: number[], dunkel: boolean}|null} dunkel: Farbe des ersten Laufs */
function kantenVon(z) {
  const n = z.length, f = Math.max(8, Math.round(n / 24)), schwelle = new Float32Array(n);
  // Schwelle je Abschnitt aus hellstem und dunkelstem Punkt, damit Schatten nicht stören
  const min = [], max = [];
  for (let a = 0; a < n; a += f) { let lo = 255, hi = 0; for (let i = a; i < Math.min(n, a + f); i++) { if (z[i] < lo) lo = z[i]; if (z[i] > hi) hi = z[i]; } min.push(lo); max.push(hi); }
  const mitte = min.map((_, i) => { let lo = 255, hi = 0; for (let j = Math.max(0, i - 2); j <= Math.min(min.length - 1, i + 2); j++) { lo = Math.min(lo, min[j]); hi = Math.max(hi, max[j]); } return hi - lo < 24 ? lo - 1 : (lo + hi) / 2; });
  for (let i = 0; i < n; i++) { const x = i / f - 0.5, a = Math.max(0, Math.min(mitte.length - 1, Math.floor(x))), b = Math.min(mitte.length - 1, a + 1), t = Math.max(0, Math.min(1, x - a)); schwelle[i] = mitte[a] * (1 - t) + mitte[b] * t; }
  const kanten = [0]; let dunkel = z[0] < schwelle[0]; const start = dunkel;
  for (let i = 1; i < n; i++) {
    const d = z[i] < schwelle[i];
    if (d === dunkel) continue;
    const a = z[i - 1] - schwelle[i - 1], b = z[i] - schwelle[i];
    kanten.push(i - 1 + (a === b ? 0.5 : a / (a - b))); dunkel = d;
  }
  kanten.push(n);
  return kanten.length > 44 ? { kanten, dunkel: start } : null;
}

/** Beste Ziffer für vier Läufe. @returns {{z: number, satz: 'L'|'G', fehler: number}} */
function ziffer(br, i, mitG) {
  const s = br[i] + br[i + 1] + br[i + 2] + br[i + 3]; let best = { fehler: Infinity };
  for (const [satz, tafel] of mitG ? [['L', L], ['G', G]] : [['L', L]]) for (let z = 0; z < 10; z++) {
    let f = 0; for (let j = 0; j < 4; j++) f += Math.abs((br[i + j] * 7) / s - tafel[z][j]);
    if (f < best.fehler) best = { z, satz, fehler: f };
  }
  return best;
}

function liesLaeufe(br, dunkelStart) {
  for (const [haelfte, module] of [[6, 95], [4, 67]]) {
    const laeufe = haelfte * 8 + 11;
    for (let i = dunkelStart ? 0 : 1; i + laeufe <= br.length; i += 2) {
      let breite = 0; for (let j = 0; j < laeufe; j++) breite += br[i + j];
      const m = breite / module, eins = (j) => br[i + j] > m * 0.45 && br[i + j] < m * 1.7;
      if (m < 0.9 || !eins(0) || !eins(1) || !eins(2) || !eins(laeufe - 1) || !eins(laeufe - 2) || !eins(laeufe - 3)) continue;
      if (i > 0 && br[i - 1] < m * 4) continue;
      if (i + laeufe < br.length && br[i + laeufe] < m * 4) continue;
      const mitte = 3 + haelfte * 4;
      if (![0, 1, 2, 3, 4].every((j) => eins(mitte + j))) continue;
      let text = '', saetze = '', summe = 0, schlimm = 0;
      for (let h = 0; h < 2; h++) for (let d = 0; d < haelfte; d++) {
        const x = ziffer(br, i + (h ? mitte + 5 : 3) + d * 4, !h && haelfte === 6);
        text += x.z; if (!h) saetze += x.satz; summe += x.fehler; schlimm = Math.max(schlimm, x.fehler);
      }
      if (schlimm > 1.6 || summe / (haelfte * 2) > 0.85) continue;
      if (haelfte === 6) { const e = ERSTE.indexOf(saetze); if (e < 0) continue; text = e + text; }
      if (gueltig(text)) return text;
    }
  }
  return null;
}

/** Liest eine Zeile Grauwerte in beiden Richtungen. @returns {string|null} */
export function liesZeile(z) {
  const k = kantenVon(z); if (!k) return null;
  const br = []; for (let i = 1; i < k.kanten.length; i++) br.push(k.kanten[i] - k.kanten[i - 1]);
  const vor = liesLaeufe(br, k.dunkel); if (vor) return vor;
  return liesLaeufe(br.reverse(), br.length % 2 ? k.dunkel : !k.dunkel);
}

/**
 * Sucht einen Strichcode in einem Graubild: waagerechte, dann senkrechte Zeilen von der Mitte nach außen.
 * Gilt erst, wenn zwei Zeilen dasselbe sagen.
 * @param {Uint8Array|Uint8ClampedArray} grau Breite mal Höhe Werte 0 bis 255
 * @returns {string|null}
 */
export function liesStrichcode(grau, breite, hoehe, zeilen = 24) {
  const stimmen = new Map();
  for (const quer of [true, false]) {
    const quot = quer ? hoehe : breite, lang = quer ? breite : hoehe, z = new Float32Array(lang);
    for (let n = 0; n < zeilen; n++) {
      const y = Math.round(quot / 2 + ((n % 2 ? 1 : -1) * Math.ceil(n / 2) * quot * 0.8) / zeilen);
      if (y < 1 || y >= quot - 1) continue;
      // Drei Nachbarzeilen gemittelt dämpfen das Rauschen
      for (let x = 0; x < lang; x++) z[x] = quer ? (grau[(y - 1) * breite + x] + grau[y * breite + x] + grau[(y + 1) * breite + x]) / 3 : (grau[x * breite + y - 1] + grau[x * breite + y] + grau[x * breite + y + 1]) / 3;
      const c = liesZeile(z); if (!c) continue;
      const s = (stimmen.get(c) || 0) + 1; if (s > 1) return c; stimmen.set(c, s);
    }
  }
  return null;
}
