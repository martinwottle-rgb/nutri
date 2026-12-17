// Seite Woche: Boxen verteilen (Ziehen nach 350 ms Halten oder Tippen), dazu sieben Tage (SPEC-4, Auftrag C).
import { umbau } from './wachsen.js';
import { zeichen } from './bilder.js';
import { auswahl } from './bauteile.js';
import { oeffneTeller } from './teller.js';
import { teller } from './fotos.js';
import { baueWuensche, euro, oeffneWunsch } from './alltag.js';
import { oeffneVorkochen } from './vorkochen.js';
import { feder } from './bewegung.js';
import { wischbar } from './wisch.js';

const HALTEN = 350;
const WEG = 8;
const RAND = 80;
const WOCHE = 7;
let sicht = 'geplant'; // 'geplant' | 'gegessen', bleibt über Seitenwechsel erhalten
const WOCHENTAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

// Verhindert das Scrollen, solange ein Chip gezogen wird (passive: false beim Hinzufügen).
const verhindern = (e) => {
  if (e.cancelable) e.preventDefault();
};

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

function symbol(name) {
  const s = baue('span', 'w-sym', zeichen(name));
  s.setAttribute('aria-hidden', 'true');
  return s;
}

const kurzTag = (datum) => new Date(`${datum}T12:00:00`).toLocaleDateString('de-DE', { weekday: 'short' });

function tagName(datum, heute, morgen) {
  if (datum === heute) return 'Heute';
  if (datum === morgen) return 'Morgen';
  const d = new Date(`${datum}T12:00:00`);
  return `${WOCHENTAGE[d.getDay()]}, ${d.getDate()}.`;
}

/**
 * Seite Woche. Zeichnet in ort und meldet sich am Zustand an.
 * @param {HTMLElement} ort
 * @param {object} z Zustand aus zustand.js
 * @param {{geh: (id: string) => void}} werkzeug
 * @returns {() => void} räumt auf (Abmelden, laufendes Ziehen beenden)
 */
export function zeigeWoche(ort, z, werkzeug) {
  const wurzel = baue('div', 'w-seite');
  const boxZeile = baue('div', 'w-boxen');
  const tageEl = baue('div', 'w-tage');
  const kopfEl = baue('div', 'a-kopf'), kostenEl = baue('span', 'a-kosten'), wuenscheEl = baue('div');
  const vorkochen = baue('button', 'knopf zweit w-vorkochen'); vorkochen.type = 'button'; vorkochen.dataset.fokus = 'vorkochen'; vorkochen.append(zeichen('box'), 'Vorkochen'); vorkochen.addEventListener('click', () => oeffneVorkochen(z));
  kopfEl.append(baue('h1', 'gross', 'Woche'), kostenEl);
  const geplant = baue('div', 'w-teil'), gegessen = baue('div', 'w-tage'); let wieviel = WOCHE;
  const sichtEl = auswahl({ name: 'Ansicht', klasse: 'seg', wert: sicht, optionen: [{ id: 'geplant', text: 'Geplant' }, { id: 'gegessen', text: 'Gegessen' }], beiAenderung: (id) => { sicht = id; wechsle(); } });
  geplant.append(vorkochen, boxZeile, tageEl, wuenscheEl); geplant.hidden = sicht !== 'geplant'; gegessen.hidden = !geplant.hidden;
  wurzel.append(kopfEl, sichtEl, geplant, gegessen);
  /** Die andere Ansicht kommt von ihrer Seite herein */
  function wechsle() {
    const an = sicht === 'geplant' ? geplant : gegessen; geplant.hidden = an !== geplant; gegessen.hidden = an !== gegessen; kostenEl.hidden = an !== geplant; if (an === gegessen) zeichneGegessen(); window.scrollTo(0, 0);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) an.animate([{ translate: `${an === geplant ? -40 : 40}px 0`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
  }
  kostenEl.hidden = sicht !== 'geplant';
  ort.append(wurzel);

  let gewaehlt = null; // Topf-Id der gewählten Box (Tippweg)
  let bestaetigt = false; // zweites Tippen auf „Wegwerfen“
  let zug = null; // laufendes Ziehen einer Box
  let ausstehend = false; // Neu zeichnen während des Ziehens verschoben

  const fokusMerken = () => {
    const a = document.activeElement;
    return a && wurzel.contains(a) ? a.dataset.fokus || null : null;
  };
  const fokusSetzen = (schluessel) => {
    if (!schluessel) return;
    wurzel.querySelector(`[data-fokus="${CSS.escape(schluessel)}"]`)?.focus({ preventScroll: true });
  };

  const passt = (id, datum, status, topf) =>
    z.boxGeht(id, datum) !== 'nein' && status !== 'gegessen' && !(status !== 'offen' && topf === id);

  /** Leuchten (passt) oder blass (passt nicht) für eine Box, null räumt auf. */
  function markiere(id) {
    for (const zeile of tageEl.querySelectorAll('.w-zeile')) {
      zeile.classList.remove('w-leuchtet', 'w-blass', 'w-ziel');
      if (id) zeile.classList.add(passt(id, zeile.dataset.datum, zeile.dataset.status, zeile.dataset.topf) ? 'w-leuchtet' : 'w-blass');
    }
  }

  function flush() {
    if (ausstehend && !zug) {
      ausstehend = false;
      zeichne();
    }
  }

  function zeichne() {
    if (zug) {
      ausstehend = true;
      return;
    }
    const merk = fokusMerken();
    const scroll = window.scrollY;
    const g = z.kosten(), jede = baueWuensche(z);
    umbau(wurzel, () => {
      zeichneBoxen();
      zeichneTage(); if (sicht === 'gegessen') zeichneGegessen();
      wuenscheEl.replaceChildren(...(jede ? [jede] : []));
      wuenscheEl.hidden = !jede;
    });
    kostenEl.textContent = g.budget ? `≈ ${euro(g.summe, false)} / ${euro(g.budget, false)}` : '';
    fokusSetzen(merk);
    if (window.scrollY !== scroll) window.scrollTo(0, scroll);
  }

  function zeichneBoxen() {
    const boxen = z.boxen();
    if (gewaehlt && !boxen.some((b) => b.id === gewaehlt)) {
      gewaehlt = null;
      bestaetigt = false;
    }
    boxZeile.replaceChildren();
    boxZeile.hidden = boxen.length === 0;
    if (boxen.length === 0) return;

    const reihe = baue('div', 'w-reihe');
    for (const b of boxen) reihe.append(chip(b));
    boxZeile.append(reihe);

    if (gewaehlt) {
      const weg = baue('button', 'knopf zweit w-weg', bestaetigt ? 'Wirklich?' : 'Wegwerfen');
      weg.type = 'button';
      weg.dataset.fokus = 'weg';
      weg.addEventListener('click', () => {
        if (!bestaetigt) {
          bestaetigt = true;
          zeichne();
          return;
        }
        const id = gewaehlt;
        gewaehlt = null;
        bestaetigt = false;
        z.leereTopf(id);
      });
      boxZeile.append(weg);
    }
  }

  function chip(b) {
    const c = baue('button', 'w-chip');
    c.type = 'button';
    c.dataset.fokus = `box:${b.id}`;
    c.setAttribute('aria-pressed', String(gewaehlt === b.id));
    c.append(teller(b.bild, 'w-teller'), baue('span', 'w-chip-name', `${b.titel} ×${b.frei}`), baue('span', 'w-chip-bis leise', `bis ${kurzTag(b.bis)}`));
    c.addEventListener('click', () => {
      gewaehlt = gewaehlt === b.id ? null : b.id;
      bestaetigt = false;
      zeichne();
    });
    c.addEventListener('pointerdown', (e) => beginne(e, c, b));
    c.addEventListener('pointermove', bewegt);
    c.addEventListener('pointerup', loslassen);
    c.addEventListener('pointercancel', abbrechen);
    c.addEventListener('lostpointercapture', verliere);
    // Fest angemeldet: iOS beachtet erst während der Berührung angemeldete Sperren nicht zuverlässig
    c.addEventListener('touchmove', (e) => { if (zug?.gehoben) verhindern(e); }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    return c;
  }

  function zeichneTage() {
    const heute = z.heute;
    const morgen = z.plusTage(heute, 1);
    const boxen = z.boxen();
    tageEl.replaceChildren();
    for (let i = 0; i < 7; i++) {
      const datum = z.plusTage(heute, i);
      const karte = baue('section', 'w-tag');
      const kopf = baue('div', 'w-tag-kopf');
      kopf.append(baue('h2', 'w-tag-name', tagName(datum, heute, morgen)));
      if (boxen.some((b) => z.boxGeht(b.id, datum) === 'frost')) {
        const frost = baue('span', 'w-frost', zeichen('frost'));
        frost.setAttribute('role', 'img');
        frost.setAttribute('aria-label', 'Einfrieren möglich');
        kopf.append(frost);
      }
      karte.append(kopf);
      for (const p of z.plaetze(datum)) karte.append(zeile(datum, p));
      if (z.luecke(datum)) { const s = baue('button', 'knopf zweit w-snack', zeichen('plus')); s.type = 'button'; s.dataset.fokus = `snack:${datum}`; s.append('Snack dazu'); s.addEventListener('click', () => { z.snackDazu(datum); werkzeug.geh('heute'); }); karte.append(s); }
      tageEl.append(karte);
    }
    markiere(gewaehlt);
  }

  // ---------- Gegessen ----------
  const zahl = (v) => Math.round(v).toLocaleString('de-DE');
  /** Vergangene Tage, gestern zuerst. Was fehlt, lässt sich nachtragen. */
  function zeichneGegessen() {
    const tage = z.vergangen(wieviel), heute = z.plaetze(z.heute).filter((p) => p.status === 'gegessen' && !p.bild?.aus);
    const teile = [...(heute.length ? [{ datum: z.heute, kcal: z.bilanzKcal(z.heute), plaetze: heute }] : []), ...tage].map((t) => {
      const karte = baue('section', 'w-tag'), kopf = baue('div', 'w-tag-kopf'), snack = (p) => /^snack/.test(p.id); karte.dataset.datum = `g:${t.datum}`;
      kopf.append(baue('h2', 'w-tag-name', t.datum === z.heute ? 'Heute' : t.datum === z.plusTage(z.heute, -1) ? 'Gestern' : tagName(t.datum)), baue('span', 'w-tag-kcal', `${zahl(t.kcal)} kcal`)); karte.append(kopf);
      for (const p of t.plaetze) if (!(snack(p) && (p.status === 'offen' || p.bild?.aus))) karte.append(gegessenZeile(t.datum, p));
      if (t.datum !== z.heute) karte.append(nachtragen(t.datum, 'snacks', 'Snack')); return karte;
    });
    if (z.plusTage(z.heute, -wieviel) > z.fruehester) { const b = baue('button', 'knopf zweit', 'Mehr'); b.type = 'button'; b.dataset.fokus = 'mehr'; b.addEventListener('click', () => { wieviel += WOCHE; zeichneGegessen(); }); teile.push(b); }
    umbau(gegessen, () => gegessen.replaceChildren(...teile));
  }
  /** Leerer Platz: Antippen trägt nach */
  function nachtragen(datum, id, name) {
    const wrap = baue('div', 'w-zeile'), b = baue('button', 'w-tipp w-nach'); b.type = 'button'; b.dataset.fokus = `nach:${datum}:${id}`; b.setAttribute('aria-label', `${name} nachtragen`);
    const kreis = baue('span', 'teller w-leer'); kreis.append(symbol('plus')); b.append(kreis, baue('span', 'w-platz leise', name)); b.addEventListener('click', () => werkzeug.oeffneErsatz(id, datum)); wrap.append(b); return wrap;
  }
  function gegessenZeile(datum, p) {
    if (p.status === 'offen') return nachtragen(datum, p.id, p.name);
    const wrap = baue('div', 'w-zeile'), tipp = baue('button', 'w-tipp'), worte = baue('span', 'w-worte'), b = p.bild, da = p.status === 'gegessen'; tipp.type = 'button'; tipp.dataset.fokus = `gegessen:${datum}:${p.id}`;
    const unten = baue('span', 'w-platz leise', b.aus ? p.name : `${p.name}, ${zahl(b.werte.kcal)} kcal`), name = baue('span', 'w-gericht', p.titel); if (!da) name.classList.add('leise');
    worte.append(unten, name); tipp.append(b.aus ? baue('span', 'teller w-leer') : teller(b), worte); wrap.append(tipp);
    tipp.addEventListener('click', () => {
      if (da && b.fremd && b.teile?.length) oeffneTeller(z, { titel: p.titel, symbol: b.symbol, teile: b.teile, knopfText: 'Fertig', beiFertig: (was) => z.aendereFremd(p.id, was, datum) });
      else if (da && !b.fremd) werkzeug.oeffneRezept(p.id, datum); else werkzeug.oeffneErsatz(p.id, datum);
    });
    // Geplant, aber nie abgehakt
    if (!da) { const ja = baue('button', 'rund w-rueck', symbol('haken')); ja.type = 'button'; ja.dataset.fokus = `ja:${datum}:${p.id}`; ja.setAttribute('aria-label', `${p.titel} gegessen`); ja.addEventListener('click', () => z.gegessen(p.id, true, datum)); wrap.append(ja); }
    if (/^snack/.test(p.id)) { const h = wischbar(wrap, () => z.loescheSnack(p.id, datum), p.titel); h.dataset.fokus = `w:${datum}:${p.titel}`; return h; }
    return wrap;
  }

  function zeile(datum, p) {
    const wrap = baue('div', 'w-zeile');
    wrap.dataset.datum = datum;
    wrap.dataset.platz = p.id;
    wrap.dataset.status = p.status;
    wrap.dataset.topf = p.topf || '';

    const tipp = baue('button', 'w-tipp');
    tipp.type = 'button';
    tipp.dataset.fokus = `zeile:${datum}:${p.id}`;
    const worte = baue('span', 'w-worte'); tipp.append(p.bild ? teller(p.bild) : baue('span', 'teller w-leer'), worte); worte.append(baue('span', 'w-platz leise', p.name));

    const gericht = baue('span', 'w-gericht');
    if (p.status === 'offen') {
      gericht.append(baue('span', 'leise', 'Offen'));
    } else {
      if (p.status === 'gegessen' && !p.bild?.aus) gericht.append(symbol('haken'), ' ');
      if (p.topf) gericht.append(symbol('box'), ' ');
      if (p.fest) gericht.append(symbol('nadel'), ' ');
      gericht.append(document.createTextNode(p.titel ?? ''));
    }
    worte.append(gericht);
    tipp.addEventListener('click', () => tippe(datum, p));
    wrap.append(tipp);

    if (p.status === 'offen') {
      const plus = baue('button', 'rund w-rueck');
      plus.type = 'button';
      plus.dataset.fokus = `plus:${datum}:${p.id}`;
      plus.setAttribute('aria-label', `${p.name} eintragen`);
      plus.append(symbol('plus'));
      plus.addEventListener('click', () => oeffneWunsch(z, { datum, platzId: p.id, name: `${tagName(datum, z.heute, z.plusTage(z.heute, 1)).replace(/, \d+\.$/, '')}, ${p.name}` }));
      wrap.append(plus);
    }
    if (p.topf && p.status !== 'gegessen') {
      const rueck = baue('button', 'rund w-rueck');
      rueck.type = 'button';
      rueck.dataset.fokus = `rueck:${datum}:${p.id}`;
      rueck.setAttribute('aria-label', 'Box zurücklegen');
      rueck.append(symbol('kreuz'));
      rueck.addEventListener('click', () => z.nimmBoxZurueck(datum, p.id));
      wrap.append(rueck);
    }
    return wrap;
  }

  /** Tippen auf einen Platz: mit gewählter Box legen, sonst zum Tag springen. */
  function tippe(datum, p) {
    if (gewaehlt) {
      const id = gewaehlt;
      const alt = bestaetigt;
      gewaehlt = null;
      bestaetigt = false;
      if (!z.legeBox(id, datum, p.id)) {
        gewaehlt = id;
        bestaetigt = alt;
      }
      return;
    }
    z.waehleTag(datum);
    z.blaettere(p.id);
    werkzeug.geh('heute');
  }

  // ---------- Ziehen ----------

  function beginne(e, chip, box) {
    if (!e.isPrimary || e.button > 0 || zug) return;
    const m = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, chip, box, gehoben: false, klon: null, fx: null, fy: null, ziel: null, frame: 0, timer: 0 };
    m.timer = setTimeout(() => hebe(m), HALTEN);
    zug = m;
  }

  function bewegt(e) {
    const m = zug;
    if (!m || e.pointerId !== m.id) return;
    m.x = e.clientX;
    m.y = e.clientY;
    if (!m.gehoben) {
      // Vor dem Abheben: Bewegung ist Scrollen, das Ziehen fällt weg
      if (Math.hypot(m.x - m.x0, m.y - m.y0) >= WEG) beende(m, false);
      return;
    }
    m.fx.setze(m.x - m.x0);
    m.fy.setze(m.y - m.y0);
  }

  function loslassen(e) {
    const m = zug;
    if (!m || e.pointerId !== m.id) return;
    if (!m.gehoben) {
      beende(m, false);
      return;
    }
    m.x = e.clientX;
    m.y = e.clientY;
    zielMarkieren(m);
    beende(m, m.ziel !== null);
  }

  function abbrechen(e) {
    const m = zug;
    if (m && e.pointerId === m.id) beende(m, false);
  }

  function verliere(e) {
    const m = zug;
    if (m && m.gehoben && e.pointerId === m.id) beende(m, false);
  }

  function hebe(m) {
    if (zug !== m) return;
    m.timer = 0;
    m.gehoben = true;
    const r = m.chip.getBoundingClientRect();
    const klon = m.chip.cloneNode(true);
    klon.removeAttribute('data-fokus');
    klon.tabIndex = -1;
    klon.setAttribute('aria-hidden', 'true');
    klon.classList.add('w-klon');
    klon.style.left = `${r.left}px`;
    klon.style.top = `${r.top}px`;
    klon.style.width = `${r.width}px`;
    document.body.append(klon);
    m.klon = klon;
    const bild = () => {
      klon.style.transform = `translate(${m.fx.x}px, ${m.fy.x}px)`;
    };
    m.fx = feder(0, bild);
    m.fy = feder(0, bild);
    m.chip.classList.add('w-platzhalter');
    try {
      m.chip.setPointerCapture(m.id);
    } catch {
      // Zeiger ist schon weg, dann endet das Ziehen über pointerup oder pointercancel
    }
    window.addEventListener('touchmove', verhindern, { passive: false });
    markiere(m.box.id);
    rolle(m);
  }

  /** Scrollt am oberen und unteren Rand mit und prüft den Zielplatz. */
  function rolle(m) {
    if (zug !== m || !m.gehoben) return;
    let dy = 0;
    if (m.y < RAND) dy = -Math.min(18, ((RAND - m.y) / RAND) * 18);
    else if (m.y > innerHeight - RAND) dy = Math.min(18, ((m.y - (innerHeight - RAND)) / RAND) * 18);
    if (dy) window.scrollBy(0, dy);
    zielMarkieren(m);
    m.frame = requestAnimationFrame(() => rolle(m));
  }

  function zielMarkieren(m) {
    const unter = document.elementFromPoint(m.x, m.y);
    const zeileUnter = unter?.closest?.('.w-zeile.w-leuchtet') ?? null;
    m.ziel = zeileUnter;
    for (const x of tageEl.querySelectorAll('.w-ziel')) if (x !== zeileUnter) x.classList.remove('w-ziel');
    zeileUnter?.classList.add('w-ziel');
  }

  function beende(m, ablegen) {
    if (zug !== m) return;
    zug = null;
    clearTimeout(m.timer);
    cancelAnimationFrame(m.frame);
    m.chip.classList.remove('w-platzhalter');
    if (!m.gehoben) {
      flush();
      return;
    }
    window.removeEventListener('touchmove', verhindern);
    blockiereKlick();

    const ziel = ablegen ? m.ziel : null;
    if (ziel) {
      const datum = ziel.dataset.datum;
      const platz = ziel.dataset.platz;
      m.klon.remove();
      flush();
      z.legeBox(m.box.id, datum, platz);
      markiere(gewaehlt);
      return;
    }
    // Daneben: die Box federt an ihren Platz zurück
    flush();
    markiere(gewaehlt);
    m.fx.zu(0, { antwort: 0.3, daempfung: 0.9 });
    m.fy.zu(0, { antwort: 0.3, daempfung: 0.9, danach: () => m.klon.remove() });
  }

  /** Der Klick nach einem Ziehen soll nichts auslösen. */
  function blockiereKlick() {
    const f = (e) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener('click', f, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', f, { capture: true }), 400);
  }

  zeichne();
  const ab = z.beiAenderung(zeichne);
  return () => {
    ab();
    if (zug) {
      clearTimeout(zug.timer);
      cancelAnimationFrame(zug.frame);
      zug = null;
    }
    window.removeEventListener('touchmove', verhindern);
    for (const k of document.querySelectorAll('.w-klon')) k.remove();
  };
}
