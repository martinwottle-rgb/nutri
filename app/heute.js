// Seite Heute: Kopf mit drei Ringen, Platzwahl, Wischkarten für offene Plätze, ruhige Karte für belegte Plätze.
import { motiv, zeichen } from './bilder.js';
import { baueFilter, filterAn } from './alltag.js';
import { auswahl } from './bauteile.js';
import { feder, gummi, tempoMesser, seiteHerein } from './bewegung.js';
import { zeig } from './wachsen.js';
import { symbole } from './symbole.js';

const NS = 'http://www.w3.org/2000/svg';
const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const NBSP = ' ';
const MINUS = '−';
const R = 17.5;
const UMFANG = 2 * Math.PI * R;
const RINGE = [
  { id: 'kcal', name: 'Kalorien', einheit: 'kcal', farbe: '--r-kcal' },
  { id: 'eiweiss', name: 'Eiweiß', einheit: 'g', farbe: '--r-eiweiss' },
  { id: 'ballaststoffe', name: 'Ballaststoffe', einheit: 'g', farbe: '--r-rest' },
];

const zahl = (v) => Math.round(v).toLocaleString('de-DE');
const klemme = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}
const verdeckt = (e) => { e.setAttribute('aria-hidden', 'true'); return e; };

/** Knopf mit Text, oder mit Symbol und label, wenn label gesetzt ist. */
function knopf(klasse, text, f, fn, label) {
  const b = el('button', klasse);
  b.type = 'button';
  b.dataset.f = f;
  if (label) {
    b.setAttribute('aria-label', label);
    b.append(verdeckt(el('span', '', text)));
  } else {
    b.textContent = text;
  }
  b.addEventListener('click', fn);
  return b;
}

/** Unsichtbarer Platz, damit die Knöpfe nicht springen, wenn Rückgängig kommt oder geht. */
function platzhalter() {
  return verdeckt(el('span', 'h-platz'));
}

/** Zwei Knöpfe nebeneinander, leere fallen weg. */
function zweier(...knoepfe) {
  const d = el('div', 'h-zweier');
  d.append(...knoepfe.filter(Boolean));
  return d;
}

/** Ring: heller Bogen = Plan, voller Bogen = Stand. Bogen starten leer. */
function baueRing(r) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'h-ring');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('role', 'img');
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', 'rotate(-90 20 20)');
  const bogen = (klasse) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '20');
    c.setAttribute('cy', '20');
    c.setAttribute('r', String(R));
    c.setAttribute('stroke-dasharray', String(UMFANG));
    c.setAttribute('class', `h-bogen ${klasse}`.trim());
    c.style.stroke = `var(${r.farbe})`;
    c.style.strokeDashoffset = String(UMFANG);
    g.append(c);
    return c;
  };
  const plan = bogen('h-plan');
  const stand = bogen('');
  svg.append(g);
  return { svg, plan, stand };
}
const setzeBogen = (c, anteil) => { c.style.strokeDashoffset = String(UMFANG * (1 - anteil)); };

/** Änderungen als eine Zeile: Variante zuerst, dann +40 g Zutat, −20 g Zutat. */
function aenderungen(k) {
  const teile = [];
  if (k.variante) teile.push(k.variante);
  for (const a of k.anders || []) {
    const g = Math.round(a.gramm);
    if (g) teile.push(`${g > 0 ? '+' : MINUS}${zahl(Math.abs(g))}${NBSP}g ${a.name}`);
  }
  return teile.join(', ');
}

/** Eine Karte: Bildfläche mit Symbolen, Name, Änderungen, Werte. oben: die Wischkarte mit Marken. */
function karteEl(k, oben) {
  const e = el('article', oben ? 'h-karte h-oben' : 'h-karte');
  const bild = el('div', 'h-bild');
  const sym = el('div', 'h-symbole');
  symbole(k.hauptzutaten || []).forEach((s, i) => { const e = verdeckt(el('span', 'h-sym', motiv(s))); e.dataset.teil = `essen${i}`; sym.append(e); });
  bild.append(sym);
  if (k.topf) {
    const m = el('span', 'h-marke');
    m.append(verdeckt(el('span', '', zeichen('box'))), ' Box');
    bild.append(m);
  }
  const text = el('div', 'h-text');
  text.append(el('h3', 'h-name', k.titel));
  const aend = k.fremd ? (k.gramm ? `${zahl(k.gramm)}${NBSP}g` : '') : aenderungen(k);
  if (aend) text.append(el('p', 'leise h-zeile', aend));
  const dl = el('dl', 'werte4 h-werte');
  const feld = (dt, dd) => {
    const d = el('div');
    d.append(el('dt', '', dt), el('dd', '', dd));
    dl.append(d);
  };
  feld('kcal', zahl(k.werte.kcal));
  feld('Eiweiß (g)', zahl(k.werte.eiweiss));
  feld('Fett (g)', zahl(k.werte.fett));
  if (k.fremd) feld('KH (g)', zahl(k.werte.kh));
  else if (k.topf) feld('Box', zahl(k.gegart) + NBSP + 'g');
  else feld('Zeit (min)', zahl(k.zeit));
  text.append(dl);
  e.append(bild, text);
  if (oben) {
    for (const [klasse, name] of [['h-ja', 'herz'], ['h-nein', 'kreuz'], ['h-hoch', 'auf']]) {
      const u = el('span', `h-urteil ${klasse}`);
      u.append(verdeckt(el('span', '', zeichen(name))));
      e.append(u);
    }
  }
  return e;
}

/** Vergleichswerte einer Karte für die Änderungserkennung. */
const kartenDaten = (k) => (k ? [k.schluessel, k.titel, k.werte, k.zeit, k.variante, k.hauptzutaten, k.anders, k.topf, k.gegart] : null);

/**
 * Seite Heute. Zeichnet in ort, meldet sich bei z an und gibt die Abmeldefunktion zurück.
 * Neu zeichnen baut nur die Teile neu, die sich ändern; Fokus und Scrollposition bleiben.
 */
export function zeigeHeute(ort, z, werkzeug) {
  let zieht = false, ausstehend = false, leisteSig = null, sig = null;

  // ---------- Aufbau (bleibt bestehen) ----------
  const wurzel = el('div', 'h-seite');
  const kopf = el('div', 'h-kopf');
  const links = el('div', 'h-kopf-links');
  const datumEl = el('p', 'leise h-datum');
  const titelEl = el('h1', 'gross h-titel');
  links.append(datumEl, titelEl);
  const ringe = el('div', 'h-ringe');
  const ringListe = RINGE.map((r) => {
    const o = { ...r, ...baueRing(r) };
    ringe.append(o.svg);
    return o;
  });
  kopf.append(links, ringe);
  const leiste = el('div', 'h-leiste');
  const bereich = el('div', 'h-bereich');
  const inhalt = el('div', 'h-inhalt');
  // Flug-Ebene: geworfene Karten bleiben hier, auch wenn der Inhalt neu gebaut wird
  const flug = el('div', 'h-flug');
  bereich.append(inhalt, flug);
  const filter = baueFilter(z);
  wurzel.append(kopf, leiste, filter.box, bereich);
  ort.append(wurzel);

  const endeZug = () => {
    zieht = false;
    if (ausstehend) { ausstehend = false; aktualisiere(); }
  };

  const aktualisiere = (zwang = false) => {
    if (zieht) { ausstehend = true; return; }
    kopfAktualisieren();
    leisteAktualisieren();
    platzAktualisieren(zwang);
  };

  // ---------- Kopf und Ringe ----------
  function kopfAktualisieren() {
    const d = z.datum;
    const tag = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
    datumEl.textContent = tag.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    titelEl.textContent = d === z.heute ? 'Heute' : d === z.plusTage(z.heute, 1) ? 'Morgen' : tag.toLocaleDateString('de-DE', { weekday: 'long' });
    const u = z.uebersicht();
    for (const r of ringListe) {
      const ziel = u.ziele[r.id] || 0;
      const anteil = (w) => (ziel > 0 ? klemme(w / ziel, 0, 1) : 0);
      setzeBogen(r.plan, anteil(u.plan[r.id]));
      setzeBogen(r.stand, anteil(u.stand[r.id]));
      r.svg.setAttribute('aria-label', `${r.name}: ${zahl(u.stand[r.id])} von ${zahl(ziel)} ${r.einheit} gegessen, ${zahl(u.plan[r.id])} geplant`);
    }
  }

  // ---------- Platzwahl ----------
  function leisteAktualisieren() {
    const plaetze = z.plaetze();
    const optionen = plaetze.map((p) => ({ id: p.id, text: p.name }));
    const neu = JSON.stringify(optionen);
    if (neu !== leisteSig) {
      leisteSig = neu;
      const knoepfe = () => [...leiste.querySelectorAll('[role="radio"]')];
      const fokus = knoepfe().indexOf(document.activeElement);
      const a = auswahl({
        name: 'Mahlzeit',
        klasse: plaetze.length > 4 ? 'seg h-viele' : 'seg',
        optionen,
        wert: z.platzId,
        beiAenderung: (id) => { if (id !== z.platzId) z.waehlePlatz(id); },
      });
      leiste.replaceChildren(a);
      if (fokus >= 0) knoepfe()[fokus]?.focus({ preventScroll: true });
    }
    const alle = leiste.querySelectorAll('[role="radio"]');
    plaetze.forEach((p, n) => {
      alle[n].classList.toggle('h-fertig', p.status !== 'offen');
      alle[n].setAttribute('aria-label', p.name + { offen: '', gewaehlt: ', gewählt', gegessen: ', gegessen' }[p.status]);
    });
    // Nur den Wert umsetzen: die Auswahl gleitet über ihren eigenen Klick
    const i = plaetze.findIndex((p) => p.id === z.platzId);
    const b = leiste.querySelectorAll('[role="radio"]')[i];
    if (b && b.getAttribute('aria-checked') !== 'true') b.click();
    // Bei vielen Mahlzeiten rollt die Leiste zur aktiven mit
    if (b) leiste.scrollTo({ left: b.offsetLeft - (leiste.clientWidth - b.offsetWidth) / 2, behavior: RUHE.matches ? 'auto' : 'smooth' });
  }

  // ---------- Platzinhalt ----------
  const zurueckKnopf = () => (z.kannZurueck
    ? knopf('rund h-zurueck', zeichen('zurueck'), 'zurueck', () => z.zurueck(), 'Rückgängig')
    : platzhalter());

  function platzAktualisieren(zwang) {
    const p = z.plaetze().find((x) => x.id === z.platzId);
    if (!p) return;
    const offen = p.status === 'offen';
    zeig(filter.box, offen);
    filter.zeichne();
    const karten = offen ? z.karten(3) : [];
    const rez = offen ? null : z.rezept(p.id);
    const neu = JSON.stringify([p.id, p.status, z.filter, z.kannZurueck, karten.map(kartenDaten), kartenDaten(rez)]);
    if (!zwang && neu === sig) return;
    sig = neu;
    const fokus = inhalt.contains(document.activeElement) ? document.activeElement.dataset.f : undefined;
    let neuer;
    if (offen) neuer = baueOffen(karten);
    else if (rez) neuer = baueRuhig(rez, p.id);
    else neuer = el('div');
    inhalt.replaceChildren(neuer);
    bewege(neuer, p, offen);
    if (fokus) inhalt.querySelector(`[data-f="${fokus}"]`)?.focus({ preventScroll: true });
  }

  /** Derselbe Platz: Die hinteren Karten rücken vor, Neues klappt auf. Anderer Platz: Der Inhalt schiebt sich aus der Richtung herein. */
  let zuvor = null;
  function bewege(neuer, p, offen) {
    const i = z.plaetze().findIndex((x) => x.id === p.id), alt = zuvor; zuvor = { tag: z.datum, i, offen };
    if (!alt || RUHE.matches) return;
    if (alt.i !== i || alt.tag !== z.datum) { seiteHerein([neuer], alt.tag === z.datum ? Math.sign(i - alt.i) : 1); return; }
    const art = { duration: 420, easing: 'cubic-bezier(0.34, 1.3, 0.64, 1)' }, karten = [...neuer.querySelectorAll('.h-stapel > *')].reverse();
    karten.forEach((e, n) => e.animate(offen && alt.offen ? [{ scale: '0.95', translate: '0 12px', opacity: n === karten.length - 1 && n > 0 ? 0 : 1 }, { scale: '1', translate: '0 0', opacity: 1 }] : [{ scale: '0.94', opacity: 0.3 }, { scale: '1', opacity: 1 }], art));
    if (alt.offen !== offen) for (const b of neuer.querySelectorAll('.h-knoepfe > *, .h-aktionen > *')) b.animate([{ scale: '0.8', opacity: 0 }, { scale: '1', opacity: 1 }], art);
  }

  function baueLeer(huelle) {
    const leer = el('div', 'h-leer');
    const eng = filterAn(z.filter);
    leer.append(el('p', 'h-leer-text', eng ? 'Nichts passt' : 'Alle durch'), eng ? knopf('knopf zweit', 'Filter aus', 'filteraus', () => z.filterAus()) : knopf('knopf zweit', 'Von vorn', 'vonvorn', () => z.vonVorn()));
    huelle.append(leer);
    if (z.kannZurueck) {
      const reihe = el('div', 'h-knoepfe');
      reihe.append(zurueckKnopf());
      huelle.append(reihe);
    }
    return huelle;
  }

  /** Offener Platz: Kartenstapel und die vier Knöpfe. */
  function baueOffen(karten) {
    const huelle = el('div', 'h-offen');
    if (!karten.length) return baueLeer(huelle);
    const stapel = el('div', 'h-stapel');
    let oben = null;
    // Von hinten nach vorn anhängen, damit die oberste Karte zuletzt liegt
    for (let i = karten.length - 1; i >= 0; i--) {
      const k = karten[i];
      const e = karteEl(k, i === 0);
      e.style.zIndex = String(10 - i);
      if (i === 0) {
        e.tabIndex = 0;
        e.setAttribute('role', 'button');
        e.dataset.f = 'karte';
        oben = verdrahte(e, k);
      } else {
        e.inert = true;
        e.style.transform = `translateY(${i * 12}px) scale(${1 - i * 0.05})`;
      }
      stapel.append(e);
    }
    const knoepfe = el('div', 'h-knoepfe');
    knoepfe.append(
      zurueckKnopf(),
      knopf('rund', zeichen('kreuz'), 'nein', () => oben.wirf('nein'), 'Nein'),
      knopf('rund', zeichen('auf'), 'spaeter', () => oben.wirf('spaeter'), 'Heute nicht'),
      knopf('rund h-herz', zeichen('herz'), 'nimm', () => oben.wirf('nimm'), 'Nehmen'),
      knopf('rund', '⋯', 'ersatz', () => werkzeug.oeffneErsatz(z.platzId), 'Stattdessen'),
    );
    huelle.append(stapel, knoepfe);
    return huelle;
  }

  /** Belegter Platz: ruhige Karte, Tippen öffnet das Rezept, darunter die Aktionen. */
  function baueRuhig(rez, id) {
    const huelle = el('div', 'h-offen');
    const stapel = el('div', 'h-stapel');
    const e = karteEl(rez, false);
    e.classList.add('h-ruhig');
    e.tabIndex = 0;
    e.setAttribute('role', 'button');
    e.dataset.f = 'karte';
    const oeffnen = () => werkzeug.oeffneRezept(id);
    // Auswärtiges hat kein Rezept
    if (rez.fremd) { e.removeAttribute('role'); e.removeAttribute('tabindex'); } else {
      e.addEventListener('click', oeffnen);
      e.addEventListener('keydown', (v) => { if (v.key === 'Enter') oeffnen(); });
    }
    stapel.append(e);
    const aktionen = el('div', 'h-aktionen');
    const spalte = el('div', 'h-spalte');
    if (rez.status === 'gegessen') {
      // Auswärtiges wird nicht gekocht: gleich wieder frei geben statt nur „nicht gegessen“
      spalte.append(rez.fremd ? knopf('knopf zweit', 'Anderes', 'doch', () => z.oeffne(id)) : knopf('knopf zweit', 'Doch nicht gegessen', 'doch', () => z.gegessen(id, false)));
    } else {
      // Essen kann man erst am Tag selbst
      if (z.datum <= z.heute) spalte.append(knopf('knopf', 'Gegessen', 'gegessen', () => z.gegessen(id, true)));
      spalte.append(
        zweier(knopf('knopf zweit', 'Anderes', 'anders', () => z.oeffne(id)), rez.fremd ? null : knopf('knopf zweit', 'Stattdessen', 'ersatz', () => werkzeug.oeffneErsatz(id))),
      );
    }
    if (z.kannZurueck) aktionen.append(zurueckKnopf());
    aktionen.append(spalte);
    huelle.append(stapel, aktionen);
    return huelle;
  }

  /** Wischkarte: folgt dem Finger, wirft oder federt zurück. Gibt wirf für die Knöpfe zurück. */
  function verdrahte(e, k) {
    let px = 0, py = 0, griff = null;
    const groesse = () => ({ w: e.offsetWidth || 1, h: e.offsetHeight || 1 });
    const marke = (n) => e.querySelector(`.${n}`);
    const zeichne = () => {
      const { w, h } = groesse();
      e.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${(px / w) * 12}deg)`;
      marke('h-ja').style.opacity = klemme(px / (0.35 * w), 0, 1);
      marke('h-nein').style.opacity = klemme(-px / (0.35 * w), 0, 1);
      marke('h-hoch').style.opacity = klemme(-py / (0.3 * h), 0, 1);
    };
    const fx = feder(0, (x) => { px = x; zeichne(); });
    const fy = feder(0, (y) => { py = y; zeichne(); });
    const mx = tempoMesser(), my = tempoMesser();
    const loese = (id) => { if (e.hasPointerCapture(id)) e.releasePointerCapture(id); };
    const federZurueck = (tx, ty) => {
      fx.zu(0, { tempo: tx, daempfung: 0.8, antwort: 0.38 });
      fy.zu(0, { tempo: ty, daempfung: 0.8, antwort: 0.38 });
    };
    const aktion = (art) => {
      if (art === 'nimm') z.nimm(k.schluessel);
      else z.lege(k.schluessel, art);
      aktualisiere(true);
    };
    /** art: 'nimm' rechts, 'nein' links, 'spaeter' hoch. Die Karte fliegt in die Flug-Ebene, die Aktion läuft sofort. */
    const wirf = (art, tempo = 0) => {
      if (griff || e.classList.contains('h-fliegt')) return;
      const { w, h } = groesse();
      const hoch = art === 'spaeter';
      const ziel = hoch ? -(h + 200) : (art === 'nimm' ? 1 : -1) * (w + 200);
      const v = Math.sign(ziel) * Math.max(Math.abs(tempo), 900);
      e.classList.add('h-fliegt');
      e.inert = true;
      flug.append(e);
      if (RUHE.matches) {
        e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = () => e.remove();
      } else if (hoch) {
        fy.zu(ziel, { tempo: v, antwort: 0.5, danach: () => e.remove() });
      } else {
        fx.zu(ziel, { tempo: v, antwort: 0.5, danach: () => e.remove() });
      }
      aktion(art);
    };

    e.addEventListener('pointerdown', (v) => {
      if (v.button > 0 || griff) return;
      fx.halt();
      fy.halt();
      griff = { id: v.pointerId, sx: v.clientX, sy: v.clientY, ax: fx.x - v.clientX, ay: fy.x - v.clientY, achse: null, bewegt: false };
      mx.neu(v.clientX, v.timeStamp);
      my.neu(v.clientY, v.timeStamp);
      e.setPointerCapture(v.pointerId);
      zieht = true;
    });
    e.addEventListener('pointermove', (v) => {
      if (!griff || v.pointerId !== griff.id) return;
      const dx = v.clientX - griff.sx, dy = v.clientY - griff.sy;
      if (!griff.bewegt) {
        if (Math.hypot(dx, dy) < 8) return;
        griff.bewegt = true;
        griff.achse = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      }
      mx.dazu(v.clientX, v.timeStamp);
      my.dazu(v.clientY, v.timeStamp);
      if (griff.achse === 'x') {
        fx.setze(v.clientX + griff.ax);
      } else {
        // Nach unten bremst ein Gummiband, nach oben folgt die Karte dem Finger
        const y = v.clientY + griff.ay;
        fy.setze(y < 0 ? y : gummi(y, 60));
      }
    });
    // Auslösen nur hier. lostpointercapture kommt nach pointerup, dann ist griff schon leer.
    e.addEventListener('pointerup', (v) => {
      if (!griff || v.pointerId !== griff.id) return;
      const g = griff;
      griff = null;
      loese(v.pointerId);
      if (!g.bewegt) {
        federZurueck(0, 0);
        endeZug();
        werkzeug.oeffneRezept(z.platzId);
        return;
      }
      const { w, h } = groesse();
      const tx = mx.wert(v.timeStamp), ty = my.wert(v.timeStamp);
      const lx = fx.x + tx * 0.18, ly = fy.x + ty * 0.18;
      if (g.achse === 'x' && Math.abs(lx) > 0.35 * w) {
        endeZug();
        wirf(lx > 0 ? 'nimm' : 'nein', tx);
        return;
      }
      if (g.achse === 'y' && ly < -0.3 * h) {
        endeZug();
        wirf('spaeter', ty);
        return;
      }
      federZurueck(tx, ty);
      endeZug();
    });
    // Abbruch ohne Aktion: System hat den Zeiger genommen oder Capture ging verloren
    const abbruch = (v) => {
      if (!griff || v.pointerId !== griff.id) return;
      griff = null;
      loese(v.pointerId);
      federZurueck(0, 0);
      endeZug();
    };
    e.addEventListener('pointercancel', abbruch);
    e.addEventListener('lostpointercapture', abbruch);
    e.addEventListener('keydown', (v) => {
      if (v.key === 'Enter') {
        v.preventDefault();
        werkzeug.oeffneRezept(z.platzId);
      }
    });
    return { wirf };
  }

  // ---------- Anmeldung ----------
  const ab = z.beiAenderung(() => aktualisiere());
  aktualisiere(true);
  return ab;
}
