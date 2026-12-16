// Seite Einkauf: Liste (offen, Eigenes, erledigt) und Vorrat (SPEC-5, Auftrag A).
import { zeichen } from './bilder.js';
import { auswahl } from './bauteile.js';
import { umbau, zeig } from './wachsen.js';
import { wischbar } from './wisch.js';
import { seiteHerein } from './bewegung.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneVorratWahl } from './alltag.js';
import { parseZahl } from './profil.js';

const KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
const HAKEN_MS = 350;
const TEILEN_MS = 1500;
const ZEITRAUM = [['1', 'Heute'], ['2', '2 Tage'], ['3', '3 Tage'], ['7', 'Woche']];

let ansicht = 'liste'; // 'liste' | 'vorrat', bleibt über Seitenwechsel erhalten

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

function symbol(name) {
  const s = baue('span', undefined, zeichen(name));
  s.setAttribute('aria-hidden', 'true');
  return s;
}

function haken() {
  const h = symbol('haken');
  h.classList.add('e-haken');
  return h;
}

function knopf(text, klasse, fokus) {
  const b = baue('button', `knopf ${klasse}`.trim(), text);
  b.type = 'button';
  b.dataset.fokus = fokus;
  return b;
}

function karte(titel, kinder) {
  const k = baue('section', 'e-karte');
  k.append(baue('h2', undefined, titel), ...kinder);
  return k;
}

function zentriert(text) {
  return baue('p', 'e-leer', text);
}

const wochentag = (datum) => KURZ[new Date(`${datum}T12:00:00`).getDay()];
const menge = (g) => `${g.toLocaleString('de-DE')} g`;
const reduziert = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** Setzt data-fokus auf die Knöpfe einer Auswahl, damit Neuzeichnen den Fokus behält. */
function merkeOpts(el, praefix) {
  el.querySelectorAll('.auswahl-opt').forEach((b, i) => {
    b.dataset.fokus = `${praefix}:${i}`;
  });
}

/**
 * Seite Einkauf. Zeichnet in ort und meldet sich am Zustand an.
 * @param {HTMLElement} ort
 * @param {object} z Zustand aus zustand.js
 * @param {object} werkzeug Werkzeuge des Rahmens (hier ungenutzt)
 * @returns {() => void} räumt auf; offene Haken werden dabei sofort ausgeführt
 */
export function zeigeEinkauf(ort, z, werkzeug) {
  const wurzel = baue('div', 'e-seite');
  let aktiv = true;
  const wartet = new Map(); // key -> Zeitgeber des Hakens (350 ms)
  let teilenUhr = 0;
  let fokusWunsch = null; // Fokus nach dem nächsten Neuzeichnen
  let dazu = ''; // Text im Feld „Dazu“, bleibt beim Neuzeichnen erhalten

  // Kopf mit Teilen-Knopf
  const kopf = baue('div', 'e-kopf');
  const teilen = baue('button', 'rund e-teilen');
  teilen.type = 'button';
  teilen.dataset.fokus = 'teilen';
  teilen.setAttribute('aria-label', 'Teilen');
  const teilenSym = symbol('teilen');
  teilen.append(teilenSym);
  kopf.append(baue('h1', 'gross', 'Einkauf'), teilen);

  // Umschalter Liste/Vorrat und Zeitraum bleiben stehen, nur ihr Zustand wird gelesen
  const ansichtEl = auswahl({
    name: 'Ansicht',
    optionen: [{ id: 'liste', text: 'Liste' }, { id: 'vorrat', text: 'Vorrat' }],
    wert: ansicht,
    klasse: 'seg',
    beiAenderung: (id) => { ansicht = id; zeichne(); },
  });
  merkeOpts(ansichtEl, 'ansicht');

  const zeitEl = auswahl({
    name: 'Zeitraum',
    optionen: ZEITRAUM.map(([id, text]) => ({ id, text })),
    wert: String(z.einkauf().tage),
    klasse: 'seg',
    beiAenderung: (id) => z.setzeZeitraum(Number(id)),
  });
  merkeOpts(zeitEl, 'zeit');

  const inhalt = baue('div', 'e-inhalt');
  wurzel.append(kopf, ansichtEl, zeitEl, inhalt);
  ort.append(wurzel);

  function hatOffenes(e) {
    return e.gruppen.some((g) => g.posten.length > 0) || e.eigene.some((x) => !x.fertig);
  }

  let gezeigt = null;
  function zeichne() {
    if (!aktiv) return;
    const a = document.activeElement;
    const merk = a && wurzel.contains(a) ? a.dataset.fokus || null : null;
    const ziel = fokusWunsch ?? merk;
    fokusWunsch = null;
    const scroll = window.scrollY;

    const e = z.einkauf();
    zeig(zeitEl, ansicht === 'liste');
    teilen.hidden = !hatOffenes(e);
    const teile = ansicht === 'liste' ? liste(e) : vorrat();
    if (ansicht === gezeigt) umbau(inhalt, () => inhalt.replaceChildren(...teile)); else { inhalt.replaceChildren(...teile); if (gezeigt) seiteHerein([inhalt], ansicht === 'vorrat' ? 1 : -1); }
    gezeigt = ansicht;

    if (ziel) wurzel.querySelector(`[data-fokus="${CSS.escape(ziel)}"]`)?.focus({ preventScroll: true });
    if (window.scrollY !== scroll) window.scrollTo(0, scroll);
  }

  // ---------- Liste ----------

  function liste(e) {
    const teile = [];
    if (e.offen > 0) teile.push(fuelleKnopf(e.offen));
    const leer = e.gruppen.length === 0 && e.eigene.length === 0 && e.erledigt.length === 0;
    if (leer && e.offen === 0) teile.push(zentriert('Alles da'));
    for (const g of e.gruppen) teile.push(karte(g.name, g.posten.map(postenZeile)));
    teile.push(eigeneKarte(e.eigene));
    if (e.erledigt.length) teile.push(karte('Erledigt', e.erledigt.map(erledigtZeile)));
    return teile;
  }

  function fuelleKnopf(n) {
    const b = knopf(n === 1 ? '1 Mahlzeit füllen' : `${n.toLocaleString('de-DE')} Mahlzeiten füllen`, '', 'fuelle');
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await z.fuelle();
      } finally {
        if (aktiv) b.disabled = false;
      }
    });
    return b;
  }

  function postenZeile(p) {
    const b = baue('button', 'e-zeile');
    b.type = 'button';
    b.setAttribute('role', 'checkbox');
    b.setAttribute('aria-checked', String(wartet.has(p.key)));
    b.dataset.fokus = `zeile:${p.key}`;
    b.append(haken(), baue('span', 'e-name', p.name), baue('span', 'e-menge', p.text));
    b.addEventListener('click', () => kaufeBald(p.key, b));
    return b;
  }

  /** Haken füllt sich, nach 350 ms wird gekauft. Je Schlüssel ein eigener Zeitgeber. */
  function kaufeBald(key, zeile) {
    if (wartet.has(key)) return;
    if (reduziert()) {
      z.kaufe(key, true);
      return;
    }
    zeile.setAttribute('aria-checked', 'true');
    const timer = setTimeout(() => {
      wartet.delete(key);
      z.kaufe(key, true);
    }, HAKEN_MS);
    wartet.set(key, timer);
  }

  /** Führt alle wartenden Käufe sofort aus. */
  function alleJetzt() {
    for (const [key, timer] of [...wartet]) {
      clearTimeout(timer);
      wartet.delete(key);
      z.kaufe(key, true);
    }
  }

  function eigeneKarte(eigene) {
    const reihen = eigene.map(eigenZeile);

    const feld = baue('input');
    feld.type = 'text';
    feld.placeholder = 'Dazu';
    feld.setAttribute('aria-label', 'Dazu');
    feld.autocomplete = 'off';
    feld.enterKeyHint = 'done';
    feld.value = dazu;
    feld.dataset.fokus = 'dazu';
    feld.addEventListener('input', () => { dazu = feld.value; });
    feld.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        hinzu();
      }
    });
    const feldZeile = baue('label', 'feld e-dazu');
    feldZeile.append(feld);

    const plus = baue('button', 'rund e-plus');
    plus.type = 'button';
    plus.setAttribute('aria-label', 'Hinzufügen');
    plus.dataset.fokus = 'hinzu';
    plus.append(symbol('plus'));
    plus.addEventListener('click', hinzu);

    const zeile = baue('div', 'e-dazu-zeile');
    zeile.append(feldZeile, plus);
    return karte('Eigenes', [...reihen, zeile]);
  }

  function hinzu() {
    const t = dazu.trim();
    if (!t) return;
    dazu = '';
    fokusWunsch = 'dazu';
    z.neuerEintrag(t);
  }

  function eigenZeile(x) {
    const reihe = baue('div', 'e-reihe');
    const b = baue('button', 'e-zeile');
    b.type = 'button';
    b.setAttribute('role', 'checkbox');
    b.setAttribute('aria-checked', String(x.fertig));
    b.dataset.fokus = `eigen:${x.id}`;
    b.append(haken(), baue('span', 'e-name', x.text));
    b.addEventListener('click', () => z.hakeEintrag(x.id, !x.fertig));

    const weg = baue('button', 'rund e-weg');
    weg.type = 'button';
    weg.setAttribute('aria-label', 'Löschen');
    weg.dataset.fokus = `loesch:${x.id}`;
    weg.append(symbol('kreuz'));
    weg.addEventListener('click', () => z.loescheEintrag(x.id));

    reihe.append(b, weg);
    return wischbar(reihe, () => z.loescheEintrag(x.id), x.text);
  }

  function erledigtZeile(x) {
    const b = baue('button', 'e-zeile e-blass');
    b.type = 'button';
    b.setAttribute('role', 'checkbox');
    b.setAttribute('aria-checked', 'true');
    b.dataset.fokus = `erl:${x.key}`;
    b.append(haken(), baue('span', 'e-name', x.name), baue('span', 'e-menge', x.text));
    b.addEventListener('click', () => z.kaufe(x.key, false));
    return b;
  }

  // ---------- Vorrat ----------

  function vorrat() {
    const hinzu = knopf('Hinzufügen', 'zweit', 'vorrat-hinzu');
    hinzu.addEventListener('click', () => {
      oeffneVorratWahl(z, neuMenge);
    });
    const teile = [hinzu];

    const boxen = z.boxen();
    if (boxen.length) teile.push(boxKarte(boxen));

    const gruppen = z.vorrat();
    for (const g of gruppen) teile.push(karte(g.name, g.posten.map(vorratZeile)));
    if (boxen.length === 0 && gruppen.length === 0) teile.push(zentriert('Noch leer'));
    return teile;
  }

  /** Suchtreffer in den Vorrat: Menge vorbelegen, falls schon da. */
  function neuMenge(t) {
    const id = z.zutatId(t), key = z.vorratKey(id);
    const alt = z.vorrat().flatMap((g) => g.posten).find((p) => p.key === key);
    oeffneMenge({
      key,
      name: z.zutat(id)?.name ?? t.name,
      gramm: alt ? alt.gramm : null,
      gewuerz: alt ? alt.gramm === null : false,
    });
  }

  function boxKarte(boxen) {
    return karte('Boxen', boxen.map((b) => {
      const r = baue('div', 'e-box');
      r.append(baue('span', 'e-name', b.titel), baue('span', 'e-menge', `×${b.frei}${b.bis ? ` bis ${wochentag(b.bis)}` : ''}`));
      return r;
    }));
  }

  /** „bis Do“, ab 7 Tagen weg. */
  function bisText(bis) {
    if (!bis || z.tageZwischen(z.heute, bis) >= 7) return null;
    return `bis ${wochentag(bis)}`;
  }

  function vorratZeile(p) {
    const b = baue('button', 'e-zeile');
    b.type = 'button';
    b.dataset.fokus = `vorrat:${p.key}`;
    const rechts = baue('span', 'e-rechts');
    if (p.gramm !== null) rechts.append(baue('span', 'e-menge', menge(p.gramm)));
    const bis = bisText(p.bis);
    if (bis) rechts.append(baue('span', p.alt ? 'e-bis e-alt' : 'e-bis', bis));
    b.append(baue('span', 'e-name', p.name), rechts);
    b.addEventListener('click', () => oeffneMenge({ key: p.key, name: p.name, gramm: p.gramm, gewuerz: p.gramm === null }));
    return wischbar(b, () => z.setzeVorrat(p.key, 0), p.name);
  }

  /** Mengenblatt. Gewürze (gewuerz) nur mit „Aufgebraucht“. */
  function oeffneMenge({ key, name, gramm, gewuerz }) {
    oeffneBlatt({
      titel: name,
      fuelle: (inhalt, schliesse) => {
        const fehler = baue('p', 'ob-fehler');
        fehler.setAttribute('role', 'alert');
        fehler.hidden = true;
        const knoepfe = baue('div', 'e-knoepfe');
        const teile = [];

        if (!gewuerz) {
          let text = gramm === null ? '' : String(gramm).replace('.', ',');
          const feld = baue('input');
          feld.type = 'text';
          feld.inputMode = 'decimal';
          feld.autocomplete = 'off';
          feld.value = text;
          feld.dataset.fokus = 'menge';
          const label = baue('label', 'feld');
          label.append(baue('span', 'feld-name', 'Menge (g)'), feld);

          const sichere = () => {
            const g = parseZahl(text);
            if (g === null) {
              fehler.textContent = 'Bitte gib eine Menge in g ein.';
              zeig(fehler, true);
              return;
            }
            z.setzeVorrat(key, g);
            schliesse();
          };
          feld.addEventListener('input', () => {
            text = feld.value;
            zeig(fehler, false);
          });
          feld.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              sichere();
            }
          });

          const sichern = knopf('Sichern', '', 'sichern');
          sichern.addEventListener('click', sichere);
          teile.push(label, fehler);
          knoepfe.append(sichern);
        }

        const aufgebraucht = knopf('Aufgebraucht', 'zweit', 'aufgebraucht');
        aufgebraucht.addEventListener('click', () => {
          z.setzeVorrat(key, 0);
          schliesse();
        });
        knoepfe.append(aufgebraucht);
        inhalt.append(...teile, knoepfe);
      },
    });
  }

  // ---------- Teilen ----------

  teilen.addEventListener('click', async () => {
    const text = z.einkaufsText();
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (f) {
        if (f?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    teilenSym.replaceChildren(zeichen('haken'));
    clearTimeout(teilenUhr);
    teilenUhr = setTimeout(() => { teilenSym.replaceChildren(zeichen('teilen')); }, TEILEN_MS);
  });

  // Beim Verlassen der App (Tab weg, Sperren) gehen offene Haken nicht verloren
  const beiVerbergen = () => {
    if (document.hidden) alleJetzt();
  };
  document.addEventListener('visibilitychange', beiVerbergen);

  zeichne();
  const ab = z.beiAenderung(zeichne);
  return () => {
    ab();
    aktiv = false;
    document.removeEventListener('visibilitychange', beiVerbergen);
    alleJetzt();
    clearTimeout(teilenUhr);
  };
}
