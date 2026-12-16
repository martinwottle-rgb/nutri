// Rezeptblatt: Bild und Werte, Variante, Mitkochen, Portionen, Zutaten, Kochen oder Teller, Schritte, Knopf unten.
// Gezeichnet wird abschnittweise. Was gerade gegriffen oder fokussiert ist, bleibt im DOM, damit Ziehen und Tippen nicht abbrechen.
import { zeichen } from './bilder.js';
import { bildFeld, foto } from './fotos.js';
import { euro } from './alltag.js';
import { auswahl, dickerBalken, zaehler } from './bauteile.js';
import { rollzahl } from './bewegung.js';
import { umbau, zeig } from './wachsen.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneMitesser } from './mitesser.js';
import { gewuerzName } from '../kern/gerichte.js';

const WERTE = [['kcal', 'kcal', ''], ['eiweiss', 'Eiweiß', ' g'], ['fett', 'Fett', ' g'], ['kh', 'KH', ' g']];

const zahl = (v) => Math.round(v).toLocaleString('de-DE');
const gramm = (v) => `${zahl(v)} g`;
/** Ab 50 g auf 5 g runden, darunter auf 1 g. */
const rundeG = (v) => (v >= 50 ? Math.round(v / 5) * 5 : Math.round(v));

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

function knopf(text, zusatz, schluessel, aktion) {
  const b = el('button', zusatz ? `knopf ${zusatz}` : 'knopf', text);
  b.type = 'button';
  b.dataset.schluessel = schluessel;
  b.addEventListener('click', aktion);
  return b;
}

/** Schlüssel an die Knöpfe einer Auswahl hängen, damit der Fokus nach dem Neuzeichnen zurückkommt. */
function schluesselSeg(gruppe, prefix, optionen) {
  gruppe.querySelectorAll('.auswahl-opt').forEach((b, i) => { b.dataset.schluessel = `${prefix}${optionen[i].id}`; });
  return gruppe;
}

/**
 * Öffnet das Rezept eines Platzes als Blatt. Jede Änderung zeichnet die Abschnitte neu.
 * @param {object} z Zustand aus app/zustand.js
 * @param {string} platzId
 */
export function oeffneRezept(z, platzId) {
  const anfang = z.rezept(platzId);
  if (!anfang) return;
  const gerichtId = anfang.id;
  let blatt = null, inhalt = null, ab = null, vorbei = false, ansicht = 'kochen';
  const schliesse = () => blatt?.schliesse();

  // Feste Behälter in fester Reihenfolge. Sie werden ersetzt, nur die Balkenzeilen bleiben einzeln.
  const bild = bildFeld(anfang, 'r-bild'); bild.hidden = !foto(anfang).name;
  const werte = el('dl', 'werte4');
  const paare = el('div', 'r-paare'), ganz = el('div'), offen = new Set(); // offen: aufgeklappte Kombinationen
  const vorne = el('div', 'r-abschnitt');
  const balken = el('div', 'r-abschnitt');
  const kochen = el('div', 'r-abschnitt');
  const schritte = el('ol', 'r-schritte r-abschnitt');
  const herkunft = el('div', 'r-abschnitt');
  const fuss = el('div', 'r-fuss');

  const preis = el('p', 'a-kcal');
  const roll = {};
  for (const [s, name, einheit] of WERTE) {
    const dd = el('dd');
    roll[s] = rollzahl(dd, Math.round(anfang.werte[s]));
    if (einheit) dd.append(einheit);
    const paar = el('div');
    paar.append(el('dt', null, name), dd);
    werte.append(paar);
  }

  const reihen = new Map();
  const drossel = { zuletzt: -Infinity, offen: null, timer: 0 };
  function sendeJetzt() {
    drossel.timer = 0;
    const o = drossel.offen;
    if (!o) return;
    drossel.offen = null;
    drossel.zuletzt = performance.now();
    if (o.zutat) z.setzeMenge(platzId, o.zutat, o.menge); else z.setzePortion(platzId, o.menge);
  }
  /** Beim Ziehen höchstens alle 120 ms an den Zustand, der letzte Wert kommt sicher an. */
  function sendeMenge(zutat, menge) {
    drossel.offen = { zutat, menge };
    if (drossel.timer) return;
    drossel.timer = setTimeout(sendeJetzt, Math.max(0, drossel.zuletzt + 120 - performance.now()));
  }

  const schluessel = () => {
    const a = document.activeElement;
    return a && inhalt.contains(a) ? (a.dataset.schluessel ?? null) : null;
  };
  const stelleFokus = (k) => {
    if (k) inhalt.querySelector(`[data-schluessel="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
  };

  /** Ersetzt den Inhalt eines Abschnitts. Ein gerade getipptes Eingabefeld bleibt unberührt. */
  const setze = (c, teile) => {
    if (c.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
    if (teile.length) umbau(c, () => c.replaceChildren(...teile)); // sonst klappt das Alte zu
    zeig(c, teile.length > 0);
  };

  /** Ganze Mahlzeit im gleichen Verhältnis. Was gerade gezogen wird, bleibt stehen. */
  const zeigeGanz = (r) => {
    const an = r.status === 'gewaehlt' && r.portion != null; if (an && !ganz.contains(document.activeElement)) ganz.replaceChildren(dickerBalken({ name: 'Ganze Portion', wert: r.portion, min: Math.min(50, Math.floor(r.portion / 5) * 5), max: Math.max(200, Math.ceil(r.portion / 5) * 5), schritt: 5, einheit: '%', beiAenderung: (v) => sendeMenge(null, v) }));
    zeig(ganz, an);
  };
  const portionen = (wert, min, max) => {
    const zeile = el('div', 'r-zeile');
    const zb = zaehler({ name: 'Portionen', wert, min, max, beiAenderung: (n) => z.vorkochen(platzId, n) });
    zb.querySelectorAll('.zaehler-knopf').forEach((b, i) => { b.dataset.schluessel = i ? 'portionen-plus' : 'portionen-minus'; });
    zeile.append(el('span', null, 'Portionen'), zb);
    return zeile;
  };

  const topfFeld = (r) => {
    const i = r.topfInfo;
    const box = el('div', 'r-abschnitt');
    const eingabe = document.createElement('input');
    eingabe.type = 'text';
    eingabe.inputMode = 'numeric';
    eingabe.autocomplete = 'off';
    eingabe.setAttribute('aria-label', 'Topf (g)');
    eingabe.placeholder = zahl(Math.round(i.geschaetzt / 10) * 10);
    eingabe.value = i.gewogen == null ? '' : zahl(i.gewogen);
    eingabe.dataset.schluessel = 'topf';
    const fest = () => {
      const t = eingabe.value.replace(/\./g, '').replace(',', '.').trim();
      if (t === '') { if (i.gewogen != null) z.wiege(i.id, null); return; }
      const n = Number(t);
      if (!Number.isFinite(n) || n < 100 || n > 20000) { eingabe.value = i.gewogen == null ? '' : zahl(i.gewogen); return; }
      if (Math.round(n) !== i.gewogen) z.wiege(i.id, Math.round(n));
    };
    eingabe.addEventListener('blur', fest);
    eingabe.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); eingabe.blur(); } });
    const feld = el('label', 'feld');
    feld.append(el('span', 'feld-name', 'Topf (g)'), eingabe);
    return feld;
  };

  const mitkochen = (r) => {
    const box = el('div', 'r-abschnitt');
    box.append(el('span', 'r-label', 'Mitkochen'));
    if (!z.mitesser.length) {
      box.append(knopf('Person hinzufügen', 'zweit', 'mitesser-neu', () => oeffneMitesser(z)));
      return box;
    }
    const reihe = el('div', 'r-kacheln');
    for (const m of z.mitesser) {
      const an = r.gast === m.id;
      const k = el('button', 'kachel', m.name);
      k.type = 'button';
      k.setAttribute('aria-pressed', String(an));
      k.dataset.schluessel = `mit-${m.id}`;
      k.addEventListener('click', () => { if (!z.mitkochen(platzId, an ? null : m.id)) schliesse(); });
      reihe.append(k);
    }
    box.append(reihe);
    return box;
  };

  const variante = (r) => {
    const optionen = r.varianten.map((v) => ({ id: v.id, text: v.name }));
    const s = auswahl({ name: 'Variante', optionen, wert: r.varianteId, klasse: 'seg', beiAenderung: (id) => z.setzeVariante(platzId, id) });
    return schluesselSeg(s, 'variante-', optionen);
  };

  const vorneTeile = (r) => {
    if (r.status !== 'gewaehlt') return [];
    if (r.topfInfo) {
      if (!r.topfInfo.kochtag) return [];
      const i = r.topfInfo, teile = [];
      teile.push(portionen(i.portionen, Math.max(1, i.mindestens), Math.max(8, i.mindestens)));
      teile.push(topfFeld(r));
      return teile;
    }
    const teile = [];
    if (r.varianten.length > 1) teile.push(variante(r));
    teile.push(mitkochen(r));
    if (r.vorkochen) teile.push(portionen(1, 1, 8));
    return teile;
  };

  /** Erklärung einer Kombination. Bei Eiweiß mit der knappen Aminosäure, 100 % deckt den Bedarf. */
  const warumTeil = ({ text, amino, zeilen }) => {
    const e = el('div', 'r-warum'); e.append(el('p', null, text)); if (!amino) return e;
    const tab = el('div', 'r-tab'); tab.append(el('span'), el('span', 'r-kopf', 'Eiweiß'), el('span', 'r-kopf', amino));
    zeilen.forEach((x, i) => { const k = i === zeilen.length - 1 ? ' r-zus' : ''; tab.append(el('span', k.trim(), x.name), el('span', `r-zahl${k}`, `${x.eiweiss.toLocaleString('de-DE', { maximumFractionDigits: 1 })} g`), el('span', `r-zahl${k}`, `${Math.round(100 * x.wert)} %`)); });
    e.append(tab); return e;
  };
  /** Was sich in dieser Mahlzeit gut ergänzt, höchstens zwei. Hemmendes steht nur in der Bilanz. */
  const paarTeile = (r) => (r.kombinationen || []).filter((x) => x.art !== 'hemmt' && x.b).slice(0, 2).map((x) => {
    const e = el('button', 'r-paar'), auf = el('span', 'r-auf', `${x.ziel} `), warum = warumTeil(x.mehr), huelle = el('div');
    e.type = 'button'; e.dataset.schluessel = `paar:${x.id}`; auf.append(zeichen('auf')); e.append(el('span', null, `${x.b} + ${x.a}`), auf, zeichen('klapp'));
    warum.hidden = !offen.has(x.id); e.setAttribute('aria-expanded', String(!warum.hidden));
    e.addEventListener('click', () => { const an = !offen.has(x.id); if (an) offen.add(x.id); else offen.delete(x.id); e.setAttribute('aria-expanded', String(an)); zeig(warum, an); });
    huelle.append(e, warum); return huelle;
  });

  const zeile = (x) => {
    const e = el('div', 'r-zeile');
    e.append(el('span', null, x.name), el('span', 'r-zahl', gramm(x.roh)));
    return e;
  };
  const balkenZeile = (x) => dickerBalken({
    name: x.name, wert: x.roh, min: x.min, max: x.max, schritt: x.schritt, einheit: 'g', format: gramm,
    beiAenderung: (v) => sendeMenge(x.zutat, v),
  });
  const balkenListe = (r) => {
    if (r.status === 'offen') return r.zutaten.filter((x) => x.roh > 0).map((x) => ({ zutat: x.zutat, baue: () => zeile(x) }));
    if (r.topfInfo || r.status === 'gegessen') return [];
    return r.zutaten.filter((x) => x.roh > 0 || x.max > x.min)
      .map((x) => ({ zutat: x.zutat, baue: () => (x.max > x.min && x.rolle !== 'wuerze' ? balkenZeile(x) : zeile(x)) }));
  };

  /** Zeilen je Zutat. Die gerade gegriffene oder fokussierte bleibt unverändert im DOM. */
  const zeigeReihen = (liste) => {
    const haelt = (zu) => reihen.get(zu)?.contains(document.activeElement) ?? false;
    const gehalten = [...reihen.values()].some((e) => e.contains(document.activeElement));
    const reihenfolge = [], wanted = new Set();
    for (const { zutat, baue } of liste) {
      wanted.add(zutat);
      let reihe = reihen.get(zutat);
      if (!reihe) { reihe = el('div', 'r-reihe'); reihen.set(zutat, reihe); }
      if (!haelt(zutat)) reihe.replaceChildren(baue());
      reihenfolge.push(reihe);
    }
    for (const [zu, reihe] of [...reihen]) {
      if (!wanted.has(zu) && !haelt(zu)) { reihe.remove(); reihen.delete(zu); }
    }
    if (gehalten) {
      for (const reihe of reihenfolge) if (reihe.parentNode !== balken) balken.append(reihe);
    } else {
      balken.replaceChildren(...reihenfolge);
    }
    zeig(balken, reihenfolge.length > 0 || gehalten);
  };

  const kochenTeile = (r) => {
    const box = r.topfInfo, nurBox = box && !box.kochtag, teller = nurBox || ansicht === 'teller', mitGast = teller && !!r.gast;
    const optionen = [{ id: 'kochen', text: 'Kochen' }, { id: 'teller', text: 'Teller' }];
    const seg = schluesselSeg(auswahl({
      name: 'Ansicht', optionen, wert: ansicht, klasse: 'seg',
      beiAenderung: (id) => { ansicht = id; zeichne(); },
    }), 'modus-', optionen);
    const tab = el('div', mitGast ? 'r-tab' : 'r-tab zwei');
    if (mitGast) tab.append(el('span'), el('span', 'r-kopf', 'Du'), el('span', 'r-kopf', r.gastName ?? 'Gast'));
    // Aus dem Topf zählt das Gewicht der Portion, die Zutaten sind darin nicht mehr zu trennen
    const zeilen = teller && box ? [{ name: 'Portion', ich: r.gegart, gast: box.portionGast }] : r.zutaten;
    for (const x of zeilen) {
      const a = rundeG(teller ? x.ich : x.kochen);
      const b = mitGast ? rundeG(x.gast ?? 0) : 0;
      if (a <= 0 && b <= 0) continue;
      tab.append(el('span', null, x.name), el('span', 'r-zahl', gramm(a)));
      if (mitGast) tab.append(el('span', 'r-zahl', gramm(b)));
    }
    const teile = nurBox ? [tab] : [seg, tab];
    if (r.gewuerze.length && !teller) teile.push(el('p', 'r-gewuerz', `${r.gewuerze.map(gewuerzName).join(', ')}`));
    return teile;
  };

  const fussKnopf = (r) => {
    if (r.status === 'offen') return knopf('Nehmen', null, 'fuss', () => { z.nimm(r.topf || r.id); schliesse(); });
    if (r.status === 'gewaehlt' && z.datum > z.heute) return null; // Essen kann man erst am Tag selbst
    if (r.status === 'gewaehlt') return knopf('Gegessen', null, 'fuss', () => z.gegessen(platzId, true));
    return knopf('Doch nicht gegessen', 'zweit', 'fuss', () => z.gegessen(platzId, false));
  };

  function zeichne(grund) {
    if (vorbei) return;
    const r = z.rezept(platzId);
    if (!r || r.id !== gerichtId || grund === 'genommen') { schliesse(); return; }
    const k = schluessel(), oben = inhalt.scrollTop;
    blatt?.setzeTitel(r.titel);
    for (const [s] of WERTE) roll[s](Math.round(r.werte[s]));
    if (r.kosten != null) preis.textContent = `≈ ${euro(r.kosten)}`;
    zeig(preis, r.kosten != null);
    setze(paare, paarTeile(r));
    setze(vorne, vorneTeile(r));
    zeigeGanz(r);
    zeigeReihen(balkenListe(r));
    setze(kochen, r.status === 'offen' ? [] : kochenTeile(r));
    setze(schritte, (r.topfInfo && !r.topfInfo.kochtag ? [] : r.schritte).map((s) => el('li', null, s)));
    if (r.quelle && !herkunft.childElementCount) { const a = el('a', 'knopf zweit r-original', 'Original'); a.href = r.quelle; a.target = '_blank'; a.rel = 'noopener noreferrer'; herkunft.append(a); }
    herkunft.hidden = !r.quelle;
    setze(fuss, [fussKnopf(r)].filter(Boolean));
    inhalt.scrollTop = oben;
    stelleFokus(k);
  }

  blatt = oeffneBlatt({
    titel: anfang.titel,
    fuelle: (box) => {
      inhalt = box;
      box.append(bild, werte, preis, paare, vorne, ganz, balken, kochen, schritte, herkunft, fuss);
      zeichne();
    },
    beiZu: () => {
      vorbei = true;
      if (drossel.timer) { clearTimeout(drossel.timer); sendeJetzt(); }
      ab?.();
    },
  });
  ab = z.beiAenderung((grund) => zeichne(grund));
}
