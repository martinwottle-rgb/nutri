// Mahlzeit selbst zusammenstellen: suchen, antippen, Menge ziehen. Darunter steht, was üblicherweise dazukommt. Präfix k-.
import { zeichen } from './bilder.js';
import { dickerBalken } from './bauteile.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneProdukt, oeffneScanner, onlineTreffer } from './lebensmittel.js';
import { oeffneTeller } from './teller.js';
import { umbau, zeig } from './wachsen.js';
import { merkeSuche } from './zuletzt.js';
import { kurz, nameVon } from '../kern/kombi.js';
import { mitStueck, startGramm, stueckRegler } from '../kern/stueck.js';

const WERTE = [['kcal', 'kcal', ''], ['eiweiss', 'Eiweiß', ' g'], ['fett', 'Fett', ' g'], ['kh', 'KH', ' g']];
const zahl = (v) => Math.round(v).toLocaleString('de-DE');
function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }
function knopf(klasse, text, beiKlick) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', beiKlick); return b; }

/**
 * Blatt zum Zusammenstellen.
 * @param {object} z Zustand
 * @param {{platzId: string, name: string, tag?: string, da?: {id: string, titel: string, symbol: string, teile: object[]}|null, suche?: boolean}} p
 *   da: schon eingetragene Mahlzeit, die geändert wird; suche: gleich ins Suchfeld
 */
export function oeffneMahlzeit(z, { platzId, name, tag = z.datum, da = null, suche = true }) {
  let teile = (da?.teile || []).map((t) => ({ ...t })), online = null, uhr = 0, blatt = null;
  // Ein Name, der nicht aus den Teilen kommt („Schnitzelteller“), bleibt stehen
  const eigen = da && da.titel !== nameVon(da.teile) ? da.titel : '', heisst = () => eigen || nameVon(teile);
  const reihen = new Map();

  blatt = oeffneBlatt({ titel: heisst() || name, beiZu: () => { clearTimeout(uhr); online?.stop(); }, fuelle: (box, zu) => {
    const feld = el('label', 'feld l-suche'), input = el('input'), kamera = knopf('rund', zeichen('scannen'), () => oeffneScanner(z, { beiWahl: nimm })), kopf = el('div', 'l-suchzeile');
    input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'search'; input.setAttribute('aria-label', 'Lebensmittel suchen'); kamera.setAttribute('aria-label', 'Scannen'); feld.append(zeichen('lupe'), input); kopf.append(feld, kamera);
    const treffer = el('div', 'k-treffer'), mitte = el('div', 'k-mitte'), werte = el('dl', 'werte4'), dds = {}, liste = el('div', 'k-liste'), dazu = el('div', 'k-dazu');
    for (const [s, n] of WERTE) { const d = el('div'); dds[s] = el('dd'); d.append(el('dt', null, n), dds[s]); werte.append(d); }
    const ja = knopf('knopf', da ? 'Fertig' : 'Eintragen', () => {
      const was = { titel: heisst(), symbol: da?.symbol || 'teller', frei: true, teile };
      if (da) z.aendereFremd(da.id, was, tag); else z.ersetze(platzId, was, tag); zu();
    });
    treffer.hidden = true; mitte.append(werte, liste, dazu, ja);

    const rechne = () => { const w = z.tellerWerte(teile); for (const [s, , e] of WERTE) dds[s].textContent = `${zahl(w[s])}${e}`; };
    const reihe = (t) => {
      if (reihen.has(t)) return reihen.get(t);
      const info = z.stueckInfo(t), max = Math.max(500, Math.ceil(t.gramm / 100) * 100), st = stueckRegler(info, { wert: t.gramm, min: 5, max }), r = el('div', 'k-reihe');
      r.dataset.schluessel = `teil:${t.zutat || t.code || t.name}`;
      const weg = knopf('rund', zeichen('kreuz'), () => { teile = teile.filter((x) => x !== t); reihen.delete(t); zeichne(); }); weg.setAttribute('aria-label', `${t.name} entfernen`);
      r.append(dickerBalken({ name: kurz(t.name), wert: t.gramm, min: 5, max, ab: 1, bis: 2000, schritt: 5, einheit: 'g', format: (v) => mitStueck(info, v), ...(st || {}), beiAenderung: (v) => { t.gramm = v; rechne(); } }), weg);
      reihen.set(t, r); return r;
    };
    const gleich = (a, b) => (a.zutat && a.zutat === b.zutat) || (a.code && a.code === b.code);
    function nimm(t) {
      const neu = { name: t.name, ...(t.zutat ? { zutat: t.zutat } : { code: t.code }) }; merkeSuche('lebensmittel', t.name);
      if (!teile.some((x) => gleich(x, neu))) teile.push({ ...neu, gramm: t.gramm ?? z.letzteMenge(neu) ?? startGramm(z.stueckInfo(neu)) });
      input.value = ''; sucheJetzt(''); zeichne(); box.scrollTo({ top: 0 });
    }
    function zeichne() {
      blatt?.setzeTitel(heisst() || name);
      umbau(liste, () => liste.replaceChildren(...teile.map(reihe)));
      rechne(); zeig(werte, teile.length > 0); zeig(ja, teile.length > 0);
      const l = teile.length ? z.passtDazu(teile, platzId) : [], oft = teile.length ? [] : z.haeufig(platzId);
      const inhalt = [];
      if (l.length) {
        const chips = el('div', 'a-chips');
        chips.append(...l.map((t) => { const b = knopf('a-chip k-chip', zeichen('plus'), () => nimm(t)); b.append(kurz(t.name)); b.setAttribute('aria-label', `${t.name} dazu`); return b; }));
        inhalt.push(el('h3', 'a-titel', 'Passt dazu'), chips);
      }
      if (oft.length) inhalt.push(el('h3', 'a-titel', 'Häufig'), ...oft.map((m) => {
        const b = knopf('x-zeile', undefined, () => { teile = m.teile.map((t) => ({ ...t })); zeichne(); }); b.append(el('span', 'x-zeile-name', m.titel), el('span', 'l-zeile-kcal', `${zahl(m.kcal)} kcal`)); return b;
      }));
      dazu.replaceChildren(...inhalt);
    }

    // ---------- Suche im selben Blatt ----------
    online = onlineTreffer(z, (p) => oeffneProdukt(z, p, { beiWahl: nimm }));
    function sucheJetzt(text) {
      clearTimeout(uhr); const s = text.trim(); online.suche(s); treffer.hidden = !s; mitte.hidden = !!s; if (!s) { treffer.replaceChildren(); return; }
      const l = z.suche(s, 'zutat', 20);
      treffer.replaceChildren(...(l.length ? l.map((t) => { const b = knopf('l-zeile', undefined, () => nimm(t)); b.append(el('span', 'l-zeile-name', t.name), el('span', 'l-zeile-kcal', `${zahl(t.kcal)} kcal`)); return b; }) : [el('p', 'leise l-leer', 'Nichts gefunden')]), online.box);
    }
    input.addEventListener('input', () => { clearTimeout(uhr); uhr = setTimeout(() => sucheJetzt(input.value), 120); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });

    box.append(kopf, treffer, mitte); werte.hidden = ja.hidden = !teile.length; zeichne();
    if (suche) setTimeout(() => input.focus({ preventScroll: true }));
  } });
}

/** Eingetragenes ohne Rezept ändern: selbst Zusammengestelltes hier, Essen von auswärts als Teller. */
export function aendereFremdes(z, { id, name, tag = z.datum, titel, symbol, teile, frei }) {
  if (frei) oeffneMahlzeit(z, { platzId: id, name, tag, da: { id, titel, symbol, teile }, suche: false });
  else oeffneTeller(z, { titel, symbol, teile, knopfText: 'Fertig', beiFertig: (was) => z.aendereFremd(id, was, tag) });
}
