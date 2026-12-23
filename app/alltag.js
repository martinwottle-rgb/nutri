// Alltag (SPEC-8): Filter über den Karten, Wunschessen, Schneller, Küche, Preise, Vorrat abhaken. Präfix a-.
import { foto, teller } from './fotos.js';
import { zeichen } from './bilder.js';
import { auswahl, dickerBalken, schalter } from './bauteile.js';
import { zeig } from './wachsen.js';
import { wischbar } from './wisch.js';
import { baueZuletzt, merkeSuche } from './zuletzt.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { oeffneProdukt, oeffneScanner, onlineTreffer } from './lebensmittel.js';
import { baueSelbst, oeffneFoto, oeffneTeller } from './teller.js';
import { parseZahl } from './profil.js';
import { mitStueck, startGramm, stueckRegler } from '../kern/stueck.js';

const TAGE = ['sonntags', 'montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags'];
const GROESSEN = [['klein', 'Klein'], ['mittel', 'Mittel'], ['gross', 'Groß']];
const zahl = (v) => Math.round(v).toLocaleString('de-DE');
export const euro = (v, genau = true) => `${v.toLocaleString('de-DE', genau ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })} €`;

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}
function knopf(klasse, text, beiKlick) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', beiKlick); return b; }
/** Umschaltbarer Chip */
function chip(text, an, beiKlick) { const b = knopf('a-chip', text, () => beiKlick(b.getAttribute('aria-pressed') !== 'true', b)); b.setAttribute('aria-pressed', String(an)); return b; }
function suchfeld(beiText, warte = 120) {
  const label = el('label', 'feld l-suche'), input = el('input'); let uhr = 0;
  Object.assign(input, { type: 'search', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' }); input.setAttribute('aria-label', 'Suchen');
  input.addEventListener('input', () => { clearTimeout(uhr); uhr = setTimeout(() => beiText(input.value.trim()), warte); });
  label.append(input); return { label, input };
}

// ---------- Filter ----------
/** Chips über den Karten. zeichne() liest den Stand des gewählten Tages. */
export function baueFilter(z) {
  const box = el('div', 'a-filter'); box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Filter');
  const c = [
    [chip('20 min', false, (an) => z.setzeFilter({ zeit: an ? 20 : null })), (f) => f.zeit === 20],
    [chip('10 min', false, (an) => z.setzeFilter({ zeit: an ? 10 : null })), (f) => f.zeit === 10],
    [chip('One-Pot', false, (an) => z.setzeFilter({ onepot: an })), (f) => f.onepot],
    [chip('Vorrat', false, (an) => z.setzeFilter({ nurDa: an })), (f) => f.nurDa],
  ];
  box.append(...c.map((x) => x[0]));
  return { box, zeichne() { const f = z.filter; for (const [b, an] of c) b.setAttribute('aria-pressed', String(!!an(f))); } };
}
export const filterAn = (f) => !!(f.zeit || f.onepot || f.nurDa);

// ---------- Schneller ----------
export function oeffneSchneller(z, platzId, beiWahl) {
  oeffneBlatt({ titel: 'Schneller', fuelle: (box, zu) => {
    const l = z.schneller(platzId), liste = el('div', 'x-liste');
    for (const x of l) { const b = knopf('x-zeile', undefined, () => { z.nimmSchneller(platzId, x.karte); zu(); beiWahl?.(); }); b.append(el('span', 'x-zeile-name', x.name), el('span', 'x-zahl', `${x.zeit} min`)); liste.append(b); }
    box.append(l.length ? liste : el('p', 'leise a-leer', 'Nichts Schnelleres'));
  } });
}

// ---------- Wunschessen ----------
/**
 * Sucht über Gerichte, Auswärtiges und Lebensmittel und trägt fest ein.
 * @param {{datum: string, platzId: string, name: string, sofort?: boolean, beiFertig?: () => void}} p name: Titel, z. B. „Freitag, Abend“; sofort: Auswärtiges gilt heute gleich als gegessen
 */
export function oeffneWunsch(z, { datum, platzId, name, sofort = false, beiFertig }) {
  let blatt = null, inhalt = null, zu = () => {}, text = '', online = null;
  const immer = `Immer ${TAGE[new Date(`${datum}T12:00:00`).getDay()]}`, klein = !platzId.startsWith('abend');
  /** Trägt ein. false: passt nicht zu den Ausschlüssen */
  const trage = (was, jede) => { if (sofort && !jede && !was.gericht) z.ersetze(platzId, was, datum); else if (!z.wuensche(datum, platzId, was, jede)) return false; zu(); beiFertig?.(); return true; };
  const oft = datum >= z.heute, mehr = { woche: oft ? immer : '', beiFertig: trage };
  const fehler = () => { const f = el('p', 'ob-fehler', 'Das passt nicht zu deinen Ausschlüssen.'); f.setAttribute('role', 'alert'); f.hidden = true; return f; };

  function zeigeSuche() {
    blatt?.setzeTitel(name);
    const liste = el('div', 'l-treffer');
    online?.stop(); online = onlineTreffer(z, (p) => oeffneProdukt(z, p, { beiWahl: (t) => zeigeWahl({ art: 'lebensmittel', zutat: t.zutat, name: t.name, kcal: t.kcal }) }));
    const zeige = (t) => {
      text = t; online.suche(t);
      const eigene = z.teller, namen = new Set(eigene.map((x) => x.name)), alsTeller = (x) => ({ art: 'teller', name: x.name, symbol: x.symbol, teile: x.teile, kcal: z.tellerWerte(x.teile).kcal });
      const treffer = t ? z.sucheWunsch(t, platzId) : [...eigene.filter((x) => x.id).map(alsTeller), ...[...(klein ? z.kleines : []), ...z.auswaerts, ...(klein ? [] : z.kleines)].filter((x) => !namen.has(x.name)).map((x) => ({ art: 'auswaerts', name: x.name, kcal: Math.round((x.kcal * x.portionen[1]) / 100), ort: x })), ...eigene.filter((x) => !x.id).map(alsTeller)];
      liste.replaceChildren(...treffer.map((x) => {
        const b = knopf('l-zeile', undefined, () => { if (x.art !== 'teller') { zeigeWahl(x); return; } merkeSuche('gerichte', x.name); oeffneTeller(z, { titel: x.name, symbol: x.symbol, teile: x.teile, ...mehr }); }), karte = x.art === 'lebensmittel' ? null : { id: x.gericht, titel: x.name, hauptzutaten: x.haupt || [x.symbol || x.ort?.symbol], fremd: x.art !== 'gericht' };
        b.append(...(karte && foto(karte).name ? [teller(karte)] : []), el('span', 'l-zeile-name', x.name), el('span', 'l-zeile-kcal', `${zahl(x.kcal)} kcal${x.art === 'lebensmittel' ? ' / 100\u00a0g' : ''}`)); return b;
      }));
      if (!treffer.length) liste.append(el('p', 'leise l-leer', 'Nichts gefunden'));
      liste.append(online.box);
      if (t.length > 2) { const n = el('div', 'a-nicht'); n.append(knopf('knopf zweit', 'Zusammenstellen', () => baueSelbst(z, t, mehr)), knopf('knopf zweit', 'Foto', () => oeffneFoto(z, { text: t, ...mehr }))); liste.append(n); }
      if (!t) liste.prepend(baueZuletzt('gerichte', (x) => { input.value = x; zeige(x); }));
    };
    const { label, input } = suchfeld(zeige); input.value = text; zeige(text);
    schritt(inhalt, [label, liste], true); inhalt.scrollTop = 0; setTimeout(() => input.focus({ preventScroll: true }));
  }

  function zeigeWahl(x) {
    online?.stop();
    if (text) merkeSuche('gerichte', x.name);
    blatt.setzeTitel(x.name);
    const teile = [], f = fehler(), woche = schalter({ name: immer, wert: false, beiAenderung: (an) => { jede = an; } });
    let jede = false, was = () => ({ gericht: x.gericht, variante: x.variante });
    if (x.art !== 'gericht') {
      const a = x.art === 'auswaerts' ? x.ort : null, box = el('div'), info = el('p', 'a-kcal'), ort = a ? { code: a.code } : x.zutat ? { zutat: x.zutat } : { code: x.code };
      const zInfo = z.stueckInfo(x); let gramm = a ? a.portionen[1] : startGramm(zInfo); const max = a ? Math.round((a.portionen[2] * 1.6) / 10) * 10 : 800;
      const sage = () => { info.textContent = `${zahl(z.werteVon({ ...ort, gramm }).kcal)} kcal`; };
      const balken = () => { const st = a ? null : stueckRegler(zInfo, { wert: gramm, min: 10, max }); if (st) gramm = st.wert; box.replaceChildren(dickerBalken({ name: 'Menge', wert: gramm, min: 10, max, ab: 1, bis: 2000, schritt: 10, einheit: 'g', format: (v) => mitStueck(a || zInfo, v), ...(st || {}), beiAenderung: (v) => { gramm = v; sage(); } })); sage(); };
      if (a) teile.push(auswahl({ name: 'Größe', klasse: 'seg', wert: 'mittel', optionen: GROESSEN.map(([id, t]) => ({ id, text: t })), beiAenderung: (id) => { gramm = a.portionen[GROESSEN.findIndex((g) => g[0] === id)]; balken(); } }));
      balken(); teile.push(box, info); was = () => ({ titel: x.name, symbol: a?.symbol, gramm, ...ort });
    } else teile.push(el('p', 'a-kcal', `${zahl(x.kcal)} kcal`));
    const ja = knopf('knopf', 'Eintragen', () => { if (!trage(was(), jede)) zeig(f, true); });
    schritt(inhalt, [...teile, ...(oft ? [woche] : []), f, ja, knopf('knopf zweit', 'Zurück', zeigeSuche)]); inhalt.scrollTop = 0; ja.focus({ preventScroll: true });
  }

  blatt = oeffneBlatt({ titel: name, fuelle: (box, schliesse) => { inhalt = box; zu = schliesse; zeigeSuche(); }, beiZu: () => online?.stop() });
}

/** Abschnitt „Jede Woche“ mit Kreuz je Eintrag, null ohne Einträge */
export function baueWuensche(z) {
  const l = z.wuenscheListe; if (!l.length) return null;
  const box = el('section', 'w-tag'), kopf = el('div', 'w-tag-kopf'); kopf.append(el('h2', 'w-tag-name', 'Jede Woche')); box.append(kopf);
  for (const w of l) {
    const r = el('div', 'a-reihe'), weg = knopf('rund w-rueck', zeichen('kreuz'), () => z.loescheWunsch(w.id)), wann = `${TAGE[w.wochentag][0].toUpperCase()}${TAGE[w.wochentag].slice(1, 2)}, ${w.platz}`;
    weg.setAttribute('aria-label', `${w.name} nicht mehr wiederholen`); weg.dataset.fokus = `wunsch:${w.id}`;
    r.append(el('span', 'w-platz leise', wann), el('span', 'w-gericht', w.name), weg); box.append(wischbar(r, () => z.loescheWunsch(w.id), w.name));
  }
  return box;
}

// ---------- Küche ----------
export function oeffneKueche(z) {
  oeffneBlatt({ titel: 'Küche', fuelle: (box) => {
    const chips = el('div', 'a-chips');
    for (const g of z.geraete) chips.append(chip(g.name, g.an, (an, b) => { b.setAttribute('aria-pressed', String(an)); z.setzeKueche({ geraete: z.geraete.filter((x) => (x.id === g.id ? an : x.an)).map((x) => x.id) }); }));
    let uhr = 0; const spaeter = (teil) => { clearTimeout(uhr); uhr = setTimeout(() => z.setzeKueche(teil), 250); };
    box.append(chips,
      dickerBalken({ name: 'Kochzeit je Mahlzeit', wert: z.profil.kochzeit || 30, min: 10, max: 90, schritt: 5, einheit: 'min', beiAenderung: (v) => spaeter({ kochzeit: v }) }),
      schalter({ name: 'Nur One-Pot', wert: !!z.profil.onepot, beiAenderung: (an) => z.setzeKueche({ onepot: an }) }),
      dickerBalken({ name: 'Budget je Woche', wert: z.profil.budget || 0, min: 0, max: 150, bis: 1000, schritt: 5, einheit: '€', format: (v) => (v ? euro(v, false) : 'Aus'), beiAenderung: (v) => spaeter({ budget: v || null }) }),
      knopf('knopf zweit', 'Preise', () => oeffnePreise(z)));
  } });
}

function oeffnePreise(z) {
  oeffneBlatt({ titel: 'Preise je kg', fuelle: (box) => {
    const liste = el('div', 'a-preise'), reihen = z.preise().map((p) => {
      const r = el('label', 'a-preis'), feld = el('input'), zeig = (v, eigen) => { feld.value = v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); r.classList.toggle('a-eigen', eigen); };
      feld.type = 'text'; feld.inputMode = 'decimal'; feld.autocomplete = 'off'; zeig(p.preis, p.eigen); let alt = feld.value;
      feld.addEventListener('focus', () => { alt = feld.value; feld.select(); });
      // Leeren stellt den Richtpreis wieder her
      feld.addEventListener('blur', () => { if (feld.value === alt) return; const v = feld.value.trim() === '' ? null : parseZahl(feld.value); if (v !== null && !(v >= 0 && v <= 500)) { feld.value = alt; return; } z.setzePreis(p.id, v); const neu = z.preise().find((x) => x.id === p.id); zeig(neu.preis, neu.eigen); });
      feld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); feld.blur(); } });
      r.append(el('span', 'a-preis-name', p.name), feld, el('span', 'leise', '€')); liste.append(r); return { r, name: p.name.toLocaleLowerCase('de-DE') };
    });
    const { label } = suchfeld((t) => { for (const x of reihen) x.r.hidden = !x.name.includes(t.toLocaleLowerCase('de-DE')); }, 60);
    box.append(label, liste);
  } });
}

// ---------- Vorrat abhaken ----------
/** Antippen legt eine übliche Packung in den Vorrat oder nimmt die Zutat heraus. beiAnderem bekommt Treffer, die nicht in der Liste stehen. */
export function oeffneVorratWahl(z, beiAnderem) {
  oeffneBlatt({ titel: 'Vorrat', fuelle: (box) => {
    const chips = [], gruppen = z.vorratWahl().map((g) => {
      const s = el('section', 'a-gruppe'), reihe = el('div', 'a-chips');
      for (const p of g.posten) { const b = chip(p.name, p.da, (an) => { b.setAttribute('aria-pressed', String(an)); z.hakeVorrat(p.id, an); }); chips.push({ b, name: p.name.toLocaleLowerCase('de-DE'), s }); reihe.append(b); }
      s.append(el('h3', 'a-titel', g.name), reihe); return s;
    });
    const andere = el('div', 'x-liste');
    const { label } = suchfeld((t) => {
      const w = t.toLocaleLowerCase('de-DE'); for (const c of chips) c.b.hidden = !c.name.includes(w); for (const s of gruppen) s.hidden = !chips.some((c) => c.s === s && !c.b.hidden);
      andere.replaceChildren(...(t.length < 2 ? [] : z.suche(t).filter((x) => !x.zutat).slice(0, 12)).map((x) => { const b = knopf('x-zeile', undefined, () => beiAnderem(x)); b.append(el('span', 'x-zeile-name', x.name)); return b; }));
    });
    const kamera = knopf('rund', zeichen('scannen'), () => oeffneScanner(z, { beiWahl: beiAnderem })), zeile = el('div', 'l-suchzeile'); kamera.setAttribute('aria-label', 'Scannen');
    zeile.append(label, kamera); box.append(zeile, ...gruppen, andere);
  } });
}
