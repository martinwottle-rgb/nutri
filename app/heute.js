// Seite Heute: Das Gericht füllt den Bildschirm. Oben Mahlzeit und Tagesstand, unten die Knöpfe. Wischen wählt.
import { zeichen } from './bilder.js';
import { bildFeld, foto, teller } from './fotos.js';
import { baueFilter, filterAn } from './alltag.js';
import { aendereFremdes } from './mahlzeit.js';
import { auswahl } from './bauteile.js';
import { bruch, stueckZahl } from '../kern/stueck.js';
import { feder, gummi, tempoMesser, legeAb } from './bewegung.js';
import { umbau, zeig } from './wachsen.js';
import { wischbar } from './wisch.js';

const NS = 'http://www.w3.org/2000/svg';
const RUHE = matchMedia('(prefers-reduced-motion: reduce)');
const NBSP = ' ';
const MINUS = '−';
const bahn = (r) => 2 * Math.PI * r;
const RINGE = [
  { r: 17, id: 'kcal', name: 'Kalorien', einheit: 'kcal', farbe: '--r-kcal' },
  { r: 11.5, id: 'eiweiss', name: 'Eiweiß', einheit: 'g', farbe: '--r-eiweiss' },
  { r: 6, id: 'ballaststoffe', name: 'Ballaststoffe', einheit: 'g', farbe: '--r-rest' },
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

/** Drei Ringe ineinander: heller Bogen = Plan, voller Bogen = gegessen. */
function baueRinge() {
  const svg = document.createElementNS(NS, 'svg'), g = document.createElementNS(NS, 'g'); svg.setAttribute('class', 'h-ring'); svg.setAttribute('viewBox', '0 0 40 40'); svg.setAttribute('aria-hidden', 'true'); g.setAttribute('transform', 'rotate(-90 20 20)'); svg.append(g);
  const bogen = (r, klasse) => { const c = document.createElementNS(NS, 'circle'); for (const [k, v] of Object.entries({ cx: 20, cy: 20, r: r.r, 'stroke-dasharray': bahn(r.r), class: `h-bogen ${klasse}`.trim() })) c.setAttribute(k, String(v)); c.style.stroke = `var(${r.farbe})`; c.style.strokeDashoffset = String(bahn(r.r)); g.append(c); return c; };
  return { svg, liste: RINGE.map((r) => ({ ...r, plan: bogen(r, 'h-plan'), stand: bogen(r, '') })) };
}
const setzeBogen = (c, r, anteil) => { c.style.strokeDashoffset = String(bahn(r) * (1 - anteil)); };

/** Änderungen als eine Zeile: Variante zuerst, dann +40 g Zutat, −20 g Zutat. */
function aenderungen(k) {
  const teile = [];
  if (k.variante) teile.push(k.variante);
  for (const a of k.anders || []) {
    const g = Math.round(a.gramm), n = stueckZahl(a, Math.abs(g));
    if (g) teile.push(`${g > 0 ? '+' : MINUS}${n === null ? `${zahl(Math.abs(g))}${NBSP}g` : `${bruch(n)}${NBSP}Stück`} ${a.name}`);
  }
  return teile.join(', ');
}

/** Farben eines Fotos für alles, was darauf steht */
function faerbe(e, k) { const f = foto(k); e.style.setProperty('--grund', f.grund); e.style.setProperty('--text', f.hell ? '#2a1530' : '#ffffff'); e.style.setProperty('--an', f.hell ? '#2a1530' : '#ffffff'); e.style.setProperty('--an-text', f.hell ? '#ffffff' : '#2a1530'); return e; }

/** Was die drei Richtungen tun. Die Marken auf der Karte und die Einführung zeigen dieselben Namen. */
const WEGE = [['h-ja', 'haken', 'Koche ich', 'rechts'], ['h-nein', 'kreuz', 'Nein', 'links'], ['h-hoch', 'merken', 'Merken', 'hoch']];
const GEWISCHT = 'nutri-gewischt';
const schonGewischt = () => { try { return localStorage.getItem(GEWISCHT) === '1'; } catch { return true; } };
const merkeGewischt = () => { try { localStorage.setItem(GEWISCHT, '1'); } catch { /* dann eben noch einmal */ } };
/** Einführung auf der ersten Karte, verschwindet mit dem ersten Antippen */
function baueHilfe() { const h = verdeckt(el('div', 'h-hilfe')); for (const [klasse, , name, pfeil] of WEGE) { const w = el('span', `h-weg ${klasse}-weg`); w.append(zeichen(pfeil), name); h.append(w); } return h; }

/** Eine Karte: Foto auf seiner eigenen Farbe, Name, eine Zeile Werte. oben: die Wischkarte mit Marken. */
function karteEl(k, oben) {
  const e = faerbe(el('article', oben ? 'h-karte h-oben' : 'h-karte'), k), text = el('div', 'h-text'), werte = el('p', 'h-werte');
  const marke = k.aus ? null : k.status === 'gegessen' ? ['haken', 'Gegessen'] : k.gewaehlt ? ['haken', 'Gewählt'] : k.topf ? ['box', 'Box'] : null; if (marke) { const m = el('span', 'h-marke'); m.append(zeichen(marke[0]), marke[1]); text.append(m); }
  text.append(el('h2', 'h-name', k.titel));
  const aend = k.fremd ? '' : aenderungen(k); if (aend) text.append(el('p', 'h-zeile', aend));
  const menge = k.fremd ? k.gramm : k.topf ? k.gegart : null;
  for (const t of [`${zahl(k.werte.kcal)}${NBSP}kcal`, `${zahl(k.werte.eiweiss)}${NBSP}g${NBSP}Eiweiß`, menge ? `${zahl(menge)}${NBSP}g` : k.fremd ? null : `${zahl(k.zeit)}${NBSP}min`]) if (t) werte.append(el('span', '', t));
  if (!k.aus) text.append(werte); e.append(bildFeld(k, 'h-bild'), text);
  if (oben) { for (const [klasse, bild, name] of WEGE) { const u = verdeckt(el('span', `h-urteil ${klasse}`, zeichen(bild))); u.append(el('span', '', name)); e.append(u); } if (!schonGewischt()) e.append(baueHilfe()); }
  return e;
}

/** Vergleichswerte einer Karte für die Änderungserkennung. */
const kartenDaten = (k) => (k ? [k.schluessel, k.titel, k.werte, k.zeit, k.variante, k.hauptzutaten, k.anders, k.topf, k.gegart, k.status, k.gewaehlt] : null);

const istSnack = (id) => /^snack\d*$/.test(id || ''), reiterVon = (id) => (istSnack(id) ? 'snacks' : id);

/**
 * Seite Heute. Zeichnet in ort, meldet sich bei z an und gibt die Abmeldefunktion zurück.
 * Neu zeichnen baut nur die Teile neu, die sich ändern; Fokus und Scrollposition bleiben.
 */
export function zeigeHeute(ort, z, werkzeug) {
  let gleitet = false; const gleite = (b) => { gleitet = true; b.click(); gleitet = false; };
  let zieht = false, ausstehend = false, leisteSig = null, sig = null;

  // ---------- Aufbau (bleibt bestehen) ----------
  const wurzel = el('div', 'h-seite');
  const kopf = el('div', 'h-kopf'), titelEl = el('h1', 'nur-vorlesen'), leiste = el('div', 'h-leiste'), ringe = baueRinge(), ringKnopf = knopf('h-ringe', ringe.svg, 'ringe', () => werkzeug.geh('bilanz'), 'Bilanz');
  const zweite = el('div', 'h-zweite'), datumEl = knopf('h-tag', '', 'tag', () => { tageAuf = tageEl.hidden; datumEl.setAttribute('aria-expanded', String(tageAuf)); zeig(tageEl, tageAuf); }), tageEl = el('div', 'a-filter h-tage'), gemerktEl = el('div', 'h-gemerkt'), zurueckPlatz = el('span', 'h-zurueck'), filter = baueFilter(z);
  const filterKnopf = knopf('rund', zeichen('filter'), 'filter', () => { filterAuf = filter.box.hidden; filterKnopf.setAttribute('aria-expanded', String(filterAuf)); zeig(filter.box, filterAuf); }, 'Filter'); let filterAuf = filterAn(z.filter), tageAuf = false; tageEl.hidden = true; gemerktEl.hidden = true;
  filter.box.hidden = !filterAuf; filterKnopf.setAttribute('aria-expanded', String(filterAuf));
  const reiheEins = el('div', 'h-eins'); reiheEins.append(leiste, ringKnopf); const plusKnopf = knopf('rund', zeichen('plus'), 'plus', () => werkzeug.oeffneEintragen(z.platzId), 'Eintragen'), rechts = el('div', 'h-rechts'); rechts.append(filterKnopf, plusKnopf);
  zweite.append(zurueckPlatz, datumEl, rechts); kopf.append(titelEl, reiheEins, zweite, tageEl, filter.box, gemerktEl);
  const bereich = el('div', 'h-bereich');
  const inhalt = el('div', 'h-inhalt');
  // Flug-Ebene: geworfene Karten bleiben hier, auch wenn der Inhalt neu gebaut wird
  const flug = el('div', 'h-flug');
  bereich.append(inhalt, flug);
  wurzel.append(bereich, kopf);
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
    const name = d === z.heute ? 'Heute' : d === z.plusTage(z.heute, 1) ? 'Morgen' : d === z.plusTage(z.heute, -1) ? 'Gestern' : tag.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
    titelEl.textContent = name; datumEl.replaceChildren(name, zeichen('klapp')); datumEl.setAttribute('aria-label', `Plan für ${name}, Tag wählen`); datumEl.setAttribute('aria-expanded', String(tageAuf)); datumEl.classList.toggle('h-anders', d !== z.heute);
    tageEl.replaceChildren(...Array.from({ length: 7 }, (_, n) => { const i = n - 1, x = z.plusTage(z.heute, i), t = new Date(`${x}T12:00:00`), b = knopf('a-chip', t.toLocaleDateString('de-DE', { weekday: 'short' }), `tag:${x}`, () => { tageAuf = false; zeig(tageEl, false); if (x !== z.datum) z.waehleTag(x); else kopfAktualisieren(); }); b.setAttribute('aria-pressed', String(x === d)); b.classList.toggle('h-heute', i === 0); b.setAttribute('aria-label', i === 0 ? 'Heute' : i < 0 ? 'Gestern' : t.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })); return b; }));
    const u = z.uebersicht(), sage = [];
    for (const r of ringe.liste) {
      const ziel = u.ziele[r.id] || 0, anteil = (w) => (ziel > 0 ? klemme(w / ziel, 0, 1) : 0);
      setzeBogen(r.plan, r.r, anteil(u.plan[r.id])); setzeBogen(r.stand, r.r, anteil(u.stand[r.id]));
      sage.push(`${r.name}: ${zahl(u.stand[r.id])} von ${zahl(ziel)} ${r.einheit} gegessen`);
    }
    ringKnopf.setAttribute('aria-label', `Bilanz. ${sage.join(', ')}`);
    const da = zurueckPlatz.firstChild; if (z.kannZurueck && !da) { zurueckPlatz.append(knopf('rund', zeichen('zurueck'), 'zurueck', () => z.zurueck(), 'Rückgängig')); if (!RUHE.matches) zurueckPlatz.firstChild.animate([{ scale: '0.6', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' }); } else if (!z.kannZurueck && da) da.remove();
  }

  // ---------- Platzwahl ----------
  function leisteAktualisieren() {
    // Alle Snacks stehen unter einem Reiter
    const alleine = z.plaetze().filter((p) => !istSnack(p.id)), snacks = z.snacks(), plaetze = [...alleine, { id: 'snacks', name: 'Snacks', status: !snacks.length || snacks.some((x) => x.status === 'offen') ? 'offen' : snacks.some((x) => x.status === 'gewaehlt') ? 'gewaehlt' : 'gegessen' }], hier = reiterVon(z.platzId);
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
        wert: hier,
        beiAenderung: (id) => { if (id !== reiterVon(z.platzId)) z.waehlePlatz(id); },
      });
      // Vom einzelnen Vorschlag zurück zur Liste
      a.querySelectorAll('[role="radio"]')[plaetze.length - 1].addEventListener('click', () => { if (!gleitet && istSnack(z.platzId)) z.waehlePlatz('snacks'); });
      leiste.replaceChildren(a);
      if (fokus >= 0) knoepfe()[fokus]?.focus({ preventScroll: true });
    }
    const alle = leiste.querySelectorAll('[role="radio"]');
    plaetze.forEach((p, n) => {
      alle[n].classList.toggle('h-fertig', p.status !== 'offen');
      alle[n].setAttribute('aria-label', p.name + { offen: '', gewaehlt: ', gewählt', gegessen: ', gegessen' }[p.status]);
    });
    // Nur den Wert umsetzen: die Auswahl gleitet über ihren eigenen Klick
    const i = plaetze.findIndex((p) => p.id === hier);
    const b = leiste.querySelectorAll('[role="radio"]')[i];
    if (b && b.getAttribute('aria-checked') !== 'true') gleite(b)
    // Bei vielen Mahlzeiten rollt die Leiste zur aktiven mit
    if (b) leiste.scrollTo({ left: b.offsetLeft - (leiste.clientWidth - b.offsetWidth) / 2, behavior: RUHE.matches ? 'auto' : 'smooth' });
  }

  // ---------- Platzinhalt ----------
  function platzAktualisieren(zwang) {
    if (z.platzId === 'snacks') { snacksAktualisieren(zwang); return; }
    const p = z.plaetze().find((x) => x.id === z.platzId);
    if (!p) return;
    const offen = p.status === 'offen';
    const plan = offen && z.datum >= z.heute; // Vergangenes wird nachgetragen, nicht geplant
    plusKnopf.hidden = offen && !plan; filterKnopf.hidden = !plan; zeig(filter.box, plan && filterAuf);
    filter.zeichne(); filterKnopf.classList.toggle('h-aktiv', filterAn(z.filter));
    const karten = offen ? z.karten(3) : []; gemerktAktualisieren(offen ? z.gemerkte() : []);
    const rez = offen ? null : z.rezept(p.id);
    const fehlt = rez?.fremd ? z.luecke() : 0, neu = JSON.stringify([p.id, z.datum, p.status, rez?.teile, fehlt, z.filter, karten.map(kartenDaten), kartenDaten(rez)]);
    if (!zwang && neu === sig) return;
    sig = neu;
    const fokus = inhalt.contains(document.activeElement) ? document.activeElement.dataset.f : undefined;
    let neuer;
    if (offen) neuer = baueOffen(karten);
    else if (rez) neuer = baueRuhig(rez, p.id, fehlt);
    else neuer = el('div');
    const anderer = zuvor && (zuvor.i !== z.plaetze().findIndex((x) => x.id === p.id) || zuvor.tag !== z.datum || zuvor.offen !== offen);
    if (anderer) legeAb(inhalt, inhalt);
    for (const k of [...inhalt.children]) if (!k.classList.contains('abgelegt')) k.remove();
    inhalt.prepend(neuer);
    bewege(neuer, p, offen);
    if (fokus) inhalt.querySelector(`[data-f="${fokus}"]`)?.focus({ preventScroll: true });
  }

  /** Beiseite gelegte Gerichte als Teller unter dem Filter. Antippen holt sie zurück. */
  function gemerktAktualisieren(l) {
    const da = new Map([...gemerktEl.children].map((b) => [b.dataset.f, b])), neu = l.map((g) => da.get(`gemerkt:${g.schluessel}`) ?? (() => { const b = knopf('h-teller', teller(g), `gemerkt:${g.schluessel}`, () => z.hole(g.schluessel), `${g.titel} zurückholen`); b.title = g.titel; return b; })());
    for (const b of neu) if (!b.isConnected && !RUHE.matches) b.firstChild.animate([{ scale: '0.4', opacity: 0 }, { scale: '1', opacity: 1 }], { duration: 320, delay: 180, fill: 'backwards', easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' });
    if (neu.length) gemerktEl.replaceChildren(verdeckt(zeichenIn('merken')), ...neu);
    gemerktEl.hidden = !neu.length;
  }
  const zeichenIn = (n) => el('span', 'h-gemerkt-zeichen', zeichen(n));

  /** Derselbe Platz: Die hinteren Karten rücken vor, Neues klappt auf. Anderer Platz: Der Inhalt schiebt sich aus der Richtung herein. */
  let zuvor = null;
  function bewege(neuer, p, offen) {
    const i = z.plaetze().findIndex((x) => x.id === p.id), alt = zuvor; zuvor = { tag: z.datum, i, offen };
    if (!alt || RUHE.matches) return;
    if (alt.i !== i || alt.tag !== z.datum) return;
    const art = { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
    neuer.querySelector('.h-stapel > :last-child .h-text')?.animate([{ translate: '0 14px', opacity: 0 }, { translate: '0 0', opacity: 1 }], art);
    if (alt.offen !== offen) for (const b of neuer.querySelectorAll('.h-knoepfe > *')) b.animate([{ scale: '0.86', opacity: 0 }, { scale: '1', opacity: 1 }], art);
  }

  function baueLeer(huelle) {
    const leer = el('div', 'h-leer');
    if (z.datum < z.heute) { leer.append(el('p', 'h-leer-text', 'Offen'), knopf('knopf', 'Eintragen', 'nachtragen', () => werkzeug.oeffneEintragen(z.platzId))); huelle.append(leer); return huelle; }
    const eng = filterAn(z.filter);
    leer.append(el('p', 'h-leer-text', eng ? 'Nichts passt' : 'Alle durch'), eng ? knopf('knopf zweit', 'Filter aus', 'filteraus', () => z.filterAus()) : knopf('knopf zweit', 'Von vorn', 'vonvorn', () => z.vonVorn()));
    huelle.append(leer);
    return huelle;
  }

  // ---------- Snacks ----------
  /** Liste mit allem außerhalb der Hauptmahlzeiten. Kommt etwas dazu oder weg, klappt nur diese Zeile. */
  function snacksAktualisieren(zwang) {
    plusKnopf.hidden = filterKnopf.hidden = true; zeig(filter.box, false); gemerktAktualisieren([]);
    const l = z.snacks(), neu = JSON.stringify(['snacks', z.datum, l.map((x) => [x.id, x.status, x.titel, x.kcal])]);
    if (!zwang && neu === sig) return;
    sig = neu; const da = inhalt.querySelector(':scope > .h-snacks:not(.abgelegt *)');
    if (da && da.dataset.tag === z.datum) { umbau(da.firstChild, () => da.firstChild.replaceChildren(...snackZeilen(l))); return; }
    const seite = el('div', 'h-snacks'), liste = el('div', 'h-snackliste'), knoepfe = el('div', 'h-knoepfe'); seite.dataset.tag = z.datum;
    liste.append(...snackZeilen(l)); const b = knopf('knopf', 'Snack', 'snackdazu', () => werkzeug.oeffneEintragen('snacks')); b.prepend(zeichen('plus')); knoepfe.append(b); seite.append(liste, knoepfe);
    if (zuvor) legeAb(inhalt, inhalt);
    for (const k of [...inhalt.children]) if (!k.classList.contains('abgelegt')) k.remove();
    inhalt.prepend(seite); zuvor = { tag: z.datum, i: -1, offen: false };
  }
  function snackZeilen(l) {
    const fest = l.filter((x) => x.status !== 'offen'), summe = el('h2', 'h-name h-summe', `${zahl(fest.reduce((n, x) => n + x.kcal, 0))} kcal`);
    return [summe, ...[...fest, ...l.filter((x) => x.status === 'offen')].map((x) => {
      const reihe = el('div', 'h-snack'), tipp = knopf('h-snack-tipp', '', `snack:${x.id}`, () => {
        if (x.status === 'offen') z.waehlePlatz(x.id);
        else if (x.fremd) { if (x.bild.teile?.length) aendereFremdes(z, { id: x.id, name: 'Snack', titel: x.titel, symbol: x.bild.symbol, teile: x.bild.teile, frei: x.bild.frei }); } else werkzeug.oeffneRezept(x.id);
      }), worte = el('span', 'w-worte'), unten = el('span', 'w-platz leise');
      if (x.status === 'gegessen') unten.append(zeichen('haken'), ' '); unten.append(x.status === 'offen' ? `Vorschlag, ${zahl(x.kcal)} kcal` : `${zahl(x.kcal)} kcal`);
      worte.append(el('span', 'w-gericht', x.titel), unten); tipp.append(teller(x.bild), worte); reihe.append(tipp);
      if (x.status === 'gewaehlt' && z.datum <= z.heute) reihe.append(knopf('rund', zeichen('haken'), `gegessen:${x.id}`, () => z.gegessen(x.id, true), `${x.titel} gegessen`));
      const h = wischbar(reihe, () => z.loescheSnack(x.id), x.titel); h.dataset.fokus = `${x.status === 'offen' ? 'v' : 's'}:${x.titel}:${Math.round(x.kcal)}`; return h;
    })];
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
      if (i === 0) {
        e.tabIndex = 0;
        e.setAttribute('role', 'button');
        e.dataset.f = 'karte';
        oben = verdrahte(e, k);
      } else {
        e.inert = true;
      }
      stapel.append(e);
    }
    const knoepfe = faerbe(el('div', 'h-knoepfe'), karten[0]);
    knoepfe.append(
      knopf('h-neben', zeichen('kreuz'), 'nein', () => oben.wirf('nein'), 'Nein'),
      knopf('h-neben', zeichen('merken'), 'gemerkt', () => oben.wirf('gemerkt'), 'Merken'),
      knopf('knopf', 'Koche ich', 'nimm', () => oben.wirf('nimm')),
      knopf('h-neben', zeichen('mehr'), 'ersatz', () => werkzeug.oeffneMehr(z.platzId), 'Auslassen'),
    );
    huelle.append(stapel, knoepfe);
    return huelle;
  }

  /** Belegter Platz: ruhige Karte, Tippen öffnet das Rezept, darunter die Aktionen. */
  function baueRuhig(rez, id, fehlt) {
    const huelle = el('div', 'h-offen');
    const stapel = el('div', 'h-stapel');
    const e = karteEl(rez, false);
    e.classList.add('h-ruhig');
    e.tabIndex = 0;
    e.setAttribute('role', 'button');
    e.dataset.f = 'karte';
    // Auswärtiges hat kein Rezept, Antippen ändert Menge und Teile
    const oeffnen = () => { if (rez.fremd) aendereFremdes(z, { id, name: z.plaetze().find((x) => x.id === id)?.name, titel: rez.titel, symbol: rez.symbol, teile: rez.teile, frei: rez.frei }); else werkzeug.oeffneRezept(id); };
    if (rez.fremd && !rez.teile?.length) { e.removeAttribute('role'); e.removeAttribute('tabindex'); } else {
      e.addEventListener('click', oeffnen);
      e.addEventListener('keydown', (v) => { if (v.key === 'Enter' || v.key === ' ') { v.preventDefault(); oeffnen(); } });
    }
    stapel.append(e);
    const aktionen = faerbe(el('div', 'h-knoepfe'), rez), anderes = (klasse) => knopf(klasse, 'Anderes', 'anders', () => z.oeffne(id)), mehr = () => knopf('h-neben', zeichen('mehr'), 'ersatz', () => werkzeug.oeffneMehr(id), 'Mehr');
    // Auswärtiges wird nicht gekocht: gleich wieder frei geben statt nur „nicht gegessen“. Essen kann man erst am Tag selbst.
    const snack = () => { const b = knopf('knopf h-snack', 'Snack dazu', 'snack', () => z.snackDazu()); b.prepend(zeichen('plus')); return b; };
    if (rez.aus) aktionen.append(anderes('knopf zweit'), ...(fehlt ? [snack()] : []));
    else if (rez.status === 'gegessen') aktionen.append(...(rez.fremd ? [anderes('knopf zweit'), ...(fehlt ? [snack()] : [])] : [knopf('knopf zweit', 'Doch nicht gegessen', 'doch', () => z.gegessen(id, false))]));
    else { if (z.datum <= z.heute) aktionen.append(anderes('knopf zweit'), knopf('knopf', 'Gegessen', 'gegessen', () => z.gegessen(id, true))); else aktionen.append(anderes('knopf')); if (!rez.fremd) aktionen.append(mehr()); }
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
      e.classList.toggle('h-zieht', Math.abs(px) + Math.abs(py) > 2);
      marke('h-hoch').style.opacity = klemme(-py / (0.2 * h), 0, 1);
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
    /** art: 'nimm' rechts, 'nein' links, 'gemerkt' hoch. Die Karte fliegt in die Flug-Ebene, die Aktion läuft sofort. */
    const wirf = (art, tempo = 0) => {
      if (griff || e.classList.contains('h-fliegt')) return;
      const { w, h } = groesse();
      const hoch = art === 'gemerkt'; merkeGewischt();
      const ziel = hoch ? -(h + 200) : (art === 'nimm' ? 1 : -1) * (w + 200);
      const v = Math.sign(ziel) * Math.max(Math.abs(tempo), 900);
      e.classList.add('h-fliegt');
      e.inert = true;
      flug.append(e);
      if (RUHE.matches) {
        e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).onfinish = () => e.remove();
      } else if (!hoch) {
        fx.zu(ziel, { tempo: v, antwort: 0.5, danach: () => e.remove() });
      }
      aktion(art);
      if (hoch && !RUHE.matches) fliegZum(gemerktEl.querySelector(`[data-f="gemerkt:${CSS.escape(k.schluessel)}"]`), w, h, v);
    };
    /** Die gemerkte Karte schrumpft auf ihren Teller. Passt er nicht hin, fliegt sie nach oben weg. */
    const fliegZum = (platz, w, h, v) => {
      if (!platz) { fy.zu(-(h + 200), { tempo: v, antwort: 0.5, danach: () => e.remove() }); return; }
      const r = platz.getBoundingClientRect(), o = flug.getBoundingClientRect(), x = r.x + r.width / 2 - o.x - w / 2, y = r.y + r.height / 2 - o.y - h / 2, rand = Math.max(0, (h - w) / 2);
      e.style.transformOrigin = '50% 50%';
      e.animate([{ transform: e.style.transform || 'none', clipPath: 'inset(0px 0px round 36px)', opacity: 1 }, { opacity: 1, offset: 0.75 }, { transform: `translate3d(${x}px, ${y}px, 0) scale(${r.width / w})`, clipPath: `inset(${rand}px 0px round ${w / 2}px)`, opacity: 0 }], { duration: 440, easing: 'cubic-bezier(0.3, 0.9, 0.3, 1)', fill: 'forwards' }).onfinish = () => e.remove();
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
      const hilfe = e.querySelector('.h-hilfe'); if (hilfe) { merkeGewischt(); hilfe.classList.add('h-weg-damit'); }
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
      if (g.achse === 'y' && ly < -0.2 * h) {
        endeZug();
        wirf('gemerkt', ty);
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
      if (v.key === 'Enter' || v.key === ' ') {
        v.preventDefault();
        werkzeug.oeffneRezept(z.platzId);
      }
    });
    return { wirf };
  }

  // ---------- Anmeldung ----------
  const ab = z.beiAenderung(() => aktualisiere());
  aktualisiere(true);
  return () => { ab(); z.beendeBlaettern(); };
}
