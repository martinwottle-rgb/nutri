// Alles eintragen, was nicht als Vorschlag kommt (hinter jedem Plus): suchen, scannen, Foto, eigene Gerichte, selbst zusammenstellen. Präfix k-.
import { zeichen } from './bilder.js';
import { dickerBalken } from './bauteile.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneProdukt, oeffneScanner, onlineTreffer } from './lebensmittel.js';
import { foto, teller } from './fotos.js';
import { oeffneGericht } from './gericht.js';
import { oeffneFoto, oeffneTeller } from './teller.js';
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
  let eigen = da && da.titel !== nameVon(da.teile) ? da.titel : ''; const heisst = () => eigen || nameVon(teile);
  let symbol = da?.symbol || 'teller'; const reihen = new Map();

  blatt = oeffneBlatt({ titel: heisst() || name, beiZu: () => { clearTimeout(uhr); online?.stop(); }, fuelle: (box, zu) => {
    const feld = el('label', 'feld l-suche'), input = el('input'), kamera = knopf('rund', zeichen('scannen'), () => oeffneScanner(z, { beiWahl: nimm })), bild = knopf('rund', zeichen('foto'), () => oeffneFoto(z, { text: input.value.trim(), beiFertig: trage })), kopf = el('div', 'l-suchzeile'), fehler = el('p', 'ob-fehler', 'Das passt nicht zu deinen Ausschlüssen.');
    fehler.setAttribute('role', 'alert'); fehler.hidden = true; bild.setAttribute('aria-label', 'Foto');
    /** Trägt etwas Fertiges ein und schließt */
    const trage = (was) => { z.ersetze(platzId, was, tag); zu(); };
    const nimmGericht = (id, variante) => { if (z.nimmGericht(platzId, id, tag, variante)) zu(); else { zeig(fehler, true); box.scrollTo({ top: 0 }); } };
    input.type = 'search'; input.autocomplete = 'off'; input.spellcheck = false; input.enterKeyHint = 'search'; input.setAttribute('aria-label', 'Lebensmittel suchen'); kamera.setAttribute('aria-label', 'Scannen'); feld.append(zeichen('lupe'), input); kopf.append(feld, kamera, bild);
    const treffer = el('div', 'k-treffer'), mitte = el('div', 'k-mitte'), werte = el('dl', 'werte4'), dds = {}, liste = el('div', 'k-liste'), dazu = el('div', 'k-dazu');
    for (const [s, n] of WERTE) { const d = el('div'); dds[s] = el('dd'); d.append(el('dt', null, n), dds[s]); werte.append(d); }
    const ja = knopf('knopf', da ? 'Fertig' : 'Eintragen', () => {
      const was = { titel: heisst(), symbol, frei: true, teile };
      if (da) z.aendereFremd(da.id, was, tag); else z.ersetze(platzId, was, tag); zu();
    });
    treffer.hidden = true; mitte.append(werte, liste, dazu, ja);

    const rechne = () => { const w = z.tellerWerte(teile); for (const [s, , e] of WERTE) dds[s].textContent = `${zahl(w[s])}${e}`; };
    const reihe = (t) => {
      if (reihen.has(t)) return reihen.get(t);
      const info = z.stueckInfo(t), max = Math.max(500, Math.ceil(t.gramm / 100) * 100), st = stueckRegler(info, { wert: t.gramm, min: 5, max }), r = el('div', 'k-reihe');
      r.dataset.schluessel = `teil:${t.zutat || t.code || t.name}`;
      const weg = knopf('rund', zeichen('kreuz'), () => { teile = teile.filter((x) => x !== t); reihen.delete(t); if (!teile.length) { eigen = ''; symbol = 'teller'; } zeichne(); }); weg.setAttribute('aria-label', `${t.name} entfernen`);
      r.append(dickerBalken({ name: kurz(t.name), wert: t.gramm, min: 5, max, ab: 1, bis: 2000, schritt: 5, einheit: 'g', format: (v) => mitStueck(info, v), ...(st || {}), beiAenderung: (v) => { t.gramm = v; rechne(); } }), weg);
      reihen.set(t, r); return r;
    };
    const gleich = (a, b) => (a.zutat && a.zutat === b.zutat) || (a.code && a.code === b.code);
    function nimm(t) {
      const neu = { name: t.name, ...(t.zutat ? { zutat: t.zutat } : { code: t.code }) }; merkeSuche('lebensmittel', t.name);
      if (!teile.some((x) => gleich(x, neu))) teile.push({ ...neu, gramm: t.gramm ?? z.letzteMenge(neu) ?? startGramm(z.stueckInfo(neu)) });
      fertigGesucht();
    }
    const fertigGesucht = () => { input.value = ''; sucheJetzt(''); zeichne(); box.scrollTo({ top: 0 }); };
    /** Gespeicherter Teller: alle Teile auf einmal, sein Name bleibt */
    function nimmTeller(x) {
      if (!teile.length) { eigen = x.name !== nameVon(x.teile) ? x.name : ''; symbol = x.symbol || 'teller'; }
      for (const t of x.teile) if (!teile.some((y) => gleich(y, t))) teile.push({ ...t });
      merkeSuche('lebensmittel', x.name); fertigGesucht();
    }
    /** Auswärtiges: übliche Portion als Start */
    function nimmOrt(a) { if (!teile.length && a.symbol) symbol = a.symbol; const t = { name: a.name, code: a.code }; nimm({ ...t, gramm: z.letzteMenge(t) ?? a.portionen[1] }); }
    const ortKcal = (a) => Math.round((a.kcal * a.portionen[1]) / 100);
    /** Zeile einer Liste, mit Foto, wenn es eines gibt */
    const zeile = (name, kcal, karte, beiWahl, je = '') => { const b = knopf('l-zeile', undefined, beiWahl); b.append(...(karte && foto(karte).name ? [teller(karte)] : []), el('span', 'l-zeile-name', name), el('span', 'l-zeile-kcal', `${zahl(kcal)} kcal${je}`)); return b; };
    const fremdKarte = (x) => ({ titel: x.name, hauptzutaten: [x.symbol || 'teller'], fremd: true });
    /** Überschrift und Zeilen. Mehr als viele klappen über „Mehr“ auf. */
    function gruppe(titel, l, viele) {
      if (!l.length) return []; const e = el('div', 'k-gruppe'), rest = l.length > viele + 1 ? l.slice(viele) : [];
      e.append(el('h3', 'a-titel', titel), ...l.slice(0, l.length - rest.length));
      if (rest.length) { const m = knopf('k-mehr', 'Mehr', () => umbau(e, () => { m.replaceWith(...rest); })); e.append(m); } return [e];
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
      if (!teile.length) {
        const eigene = [...z.eigeneGerichte.map((g) => zeile(g.name, g.kcal, { id: g.id, titel: g.name, hauptzutaten: g.haupt }, () => nimmGericht(g.id))), ...z.teller.filter((x) => x.id).map((x) => zeile(x.name, z.tellerWerte(x.teile).kcal, fremdKarte(x), () => nimmTeller(x)))];
        const snack = /^(snack|fruehstueck)/.test(platzId), orte = (snack ? z.kleines : z.auswaerts).map((a) => zeile(a.name, ortKcal(a), fremdKarte(a), () => nimmOrt(a)));
        inhalt.push(...gruppe('Eigene', eigene, 4), ...gruppe(snack ? 'Kleines' : 'Unterwegs', orte, 4), knopf('knopf zweit', 'Neues Gericht', () => oeffneGericht(z, null, { beiFertig: (id) => nimmGericht(id) })));
      }
      dazu.replaceChildren(...inhalt);
    }

    // ---------- Suche im selben Blatt ----------
    online = onlineTreffer(z, (p) => oeffneProdukt(z, p, { beiWahl: nimm }));
    function sucheJetzt(text) {
      clearTimeout(uhr); const s = text.trim(); online.suche(s); treffer.hidden = !s; mitte.hidden = !!s; if (!s) { treffer.replaceChildren(); return; }
      const essen = z.suche(s, 'zutat', 20), fertig = z.sucheWunsch(s, platzId); zeig(fehler, false);
      for (const t of fertig) if (t.art === 'lebensmittel' && !essen.some((x) => gleich(x, t))) essen.push(t);
      // Wer schon zusammenstellt, braucht keine ganzen Rezepte mehr
      const gerichte = fertig.filter((x) => x.art !== 'lebensmittel' && (x.art !== 'gericht' || !teile.length)).map((x) => (x.art === 'gericht' ? zeile(x.name, x.kcal, { id: x.gericht, titel: x.name, hauptzutaten: x.haupt }, () => nimmGericht(x.gericht, x.variante)) : zeile(x.name, x.kcal, fremdKarte({ name: x.name, symbol: x.symbol || x.ort?.symbol }), () => (x.art === 'teller' ? nimmTeller(x) : nimmOrt(x.ort)))));
      const a = gruppe('Lebensmittel', essen.map((t) => zeile(t.name, t.kcal, null, () => nimm(t), ' / 100\u00a0g')), 5), b = gruppe('Gerichte', gerichte, 5), klein = s.toLocaleLowerCase('de-DE');
      const zuerst = teile.length > 0 || !gerichte.some((b) => b.querySelector('.l-zeile-name').textContent.toLocaleLowerCase('de-DE') === klein) && essen.some((t) => t.name.toLocaleLowerCase('de-DE').startsWith(klein)), l = zuerst ? [...a, ...b] : [...b, ...a];
      treffer.replaceChildren(...(l.length ? l : [el('p', 'leise l-leer', 'Nichts gefunden')]), online.box);
    }
    input.addEventListener('input', () => { clearTimeout(uhr); uhr = setTimeout(() => sucheJetzt(input.value), 120); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });

    box.append(kopf, fehler, treffer, mitte); werte.hidden = ja.hidden = !teile.length; zeichne();
    if (suche) setTimeout(() => input.focus({ preventScroll: true }));
  } });
}

/** Hinter jedem Plus: Eingetragenes ohne Rezept geht zum Ändern auf, alles andere beginnt leer. */
export function oeffneEintragen(z, platzId, tag = z.datum) {
  const p = z.plaetze(tag).find((x) => x.id === platzId), rez = p && p.status !== 'offen' ? z.rezept(platzId, tag) : null, da = !!rez?.fremd && rez.teile?.length > 0;
  oeffneMahlzeit(z, { platzId, name: p?.name ?? 'Snack', tag, da: da ? { id: platzId, titel: rez.titel, symbol: rez.symbol, teile: rez.teile } : null });
}

/** Eingetragenes ohne Rezept ändern: selbst Zusammengestelltes hier, Essen von auswärts als Teller. */
export function aendereFremdes(z, { id, name, tag = z.datum, titel, symbol, teile, frei }) {
  if (frei) oeffneMahlzeit(z, { platzId: id, name, tag, da: { id, titel, symbol, teile }, suche: false });
  else oeffneTeller(z, { titel, symbol, teile, knopfText: 'Fertig', beiFertig: (was) => z.aendereFremd(id, was, tag) });
}
