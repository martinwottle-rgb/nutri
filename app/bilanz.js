// Seite Bilanz: Tag oder Woche. Makro-Karte mit Blume und vier Zeilen, Kacheln für Vitamine und Mineralstoffe, Blüte (SPEC-6, Auftrag A).
import { auswahl } from './bauteile.js';
import { baueBlume, mikroWerte } from './blume.js';
import { oeffneBluete } from './bluete.js';
import { oeffneMakro } from './makro.js';
import { oeffneNaehrstoff } from './naehrstoff.js';

const NS = 'http://www.w3.org/2000/svg';
const NBSP = ' ';
const MAKRO = [
  { id: 'kcal', name: 'Kalorien', einheit: 'kcal', farbe: '#DC9512' },
  { id: 'eiweiss', name: 'Eiweiß', einheit: 'g', farbe: '#7F8420' },
  { id: 'kh', name: 'Kohlenhydrate', einheit: 'g', farbe: '#F6C324' },
  { id: 'fett', name: 'Fett', einheit: 'g', farbe: '#8A4E9C' },
];
const MINI = { vb: 30, r: 13, breite: 4 };

let bereich = 'tag'; // 'tag' | 'woche', bleibt über Seitenwechsel erhalten

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

const fmt = (v) => (Math.abs(v) < 10
  ? v.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  : Math.round(v).toLocaleString('de-DE'));
const mitEinheit = (v, einheit) => `${fmt(v)}${NBSP}${einheit}`;
const prozent = (a) => `${Math.round(a * 100).toLocaleString('de-DE')}${NBSP}%`;
const anteil = (wert, ziel) => (ziel > 0 ? wert / ziel : 0);
const datumAus = (s) => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const monat = (d) => d.toLocaleDateString('de-DE', { month: 'long' });

/** Farbe eines Nährstoffs nach Anteil des Plans am Ziel. */
function farbeFuer(art, a) {
  if (art === 'hinweis') return '--leise';
  if (art === 'obergrenze') return a <= 1 ? '--r-eiweiss' : '--r-rest';
  if (a < 0.5) return '--r-rest';
  if (a < 0.95) return '--r-kcal';
  return '--r-eiweiss';
}

/** SVG mit gedrehter Gruppe; die Bögen starten oben. */
function svgRing(vb, klasse) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${vb} ${vb}`);
  svg.setAttribute('class', `b-ring ${klasse}`);
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', `rotate(-90 ${vb / 2} ${vb / 2})`);
  svg.append(g);
  return { svg, g };
}

/** Ein Bogen. hell = Plan (30 % Deckkraft), sonst Stand. */
function bogen(g, vb, r, breite, hell) {
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', String(vb / 2));
  c.setAttribute('cy', String(vb / 2));
  c.setAttribute('r', String(r));
  c.setAttribute('stroke-width', String(breite));
  c.setAttribute('stroke-dasharray', String(2 * Math.PI * r));
  c.setAttribute('class', hell ? 'b-bogen b-hell' : 'b-bogen');
  g.append(c);
  return { el: c, umfang: 2 * Math.PI * r };
}

/** Bogen auf den Anteil setzen. Bei 0 oder null ist er ausgeblendet. */
function setzeBogen(b, a, farbe) {
  b.el.style.stroke = `var(${farbe})`;
  if (!(a > 0)) {
    b.el.style.display = 'none';
    return;
  }
  b.el.style.display = '';
  b.el.style.strokeDashoffset = String(b.umfang * (1 - Math.min(a, 1)));
}

/** Seite Bilanz. Zeichnet in ort und meldet sich am Zustand an. Werte werden bei Änderungen nur umgesetzt. */
export function zeigeBilanz(ort, z, werkzeug) {
  const wurzel = baue('div', 'b-seite');
  let aktiv = true;
  let sig = null; // Aufbau-Schlüssel: leer, Nährstoffe; bei Änderung neu bauen
  let makroZeilen = [];
  let makroBlume = null;
  let blume = null; // kleine Blüte im Look des App-Icons, zeigt die echten Werte
  let kacheln = new Map();

  const datumEl = baue('p', 'leise b-datum');
  const kopf = baue('div', 'b-kopf');
  kopf.append(datumEl, baue('h1', 'gross', 'Bilanz'));

  const bereichEl = auswahl({
    name: 'Zeitraum',
    optionen: [{ id: 'tag', text: 'Tag' }, { id: 'woche', text: 'Woche' }],
    wert: bereich,
    klasse: 'seg',
    beiAenderung: (id) => { bereich = id; zeichne(); },
  });

  const inhalt = baue('div', 'b-inhalt');
  wurzel.append(kopf, bereichEl, inhalt);
  ort.append(wurzel);

  /** Vitamine und Mineralstoffe; Ballaststoffe kommen als erste Mineralstoff-Kachel dazu. */
  function gruppen(sicht) {
    const liste = sicht.naehrstoffe.map((x) => ({ ...x, tippbar: true }));
    const ball = {
      id: 'ballaststoffe', name: 'Ballaststoffe', art: 'empfehlung', mindestens: false, tippbar: false,
      ziel: sicht.ziele.ballaststoffe, plan: sicht.plan.ballaststoffe, stand: sicht.stand?.ballaststoffe,
    };
    return {
      vitamine: liste.filter((x) => x.gruppe === 'vitamine'),
      mineralstoffe: [ball, ...liste.filter((x) => x.gruppe === 'mineralstoffe')],
    };
  }

  function kopfAktualisieren(sicht) {
    if (bereich === 'tag') {
      datumEl.textContent = datumAus(z.datum).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
      return;
    }
    const a = datumAus(sicht.tage[0].datum), b = datumAus(sicht.tage[6].datum);
    datumEl.textContent = a.getMonth() === b.getMonth()
      ? `${a.getDate()}. bis ${b.getDate()}. ${monat(b)}`
      : `${a.getDate()}. ${monat(a)} bis ${b.getDate()}. ${monat(b)}`;
  }

  // ---------- Makro-Karte ----------

  function baueMakro() {
    const bild = baue('span', 'b-makro-bild');
    makroBlume = baueBlume({ blaetter: MAKRO.map((m) => [m.id, m.name, m.farbe]), breit: 50, klein: true, kreis: true, stand: true });
    bild.append(makroBlume.svg);
    const zeilen = baue('div', 'b-zeilen');
    makroZeilen = MAKRO.map((m) => {
      const punkt = baue('span', 'b-punkt'), zahl = baue('strong'), ziel = baue('span', 'b-ziel'), wert = baue('span', 'b-zeile-wert'), pfeil = baue('span', 'b-pfeil', '›'), zeile = baue('button', 'b-zeile');
      punkt.style.background = m.farbe; pfeil.setAttribute('aria-hidden', 'true');
      wert.append(zahl, ' ', ziel);
      zeile.type = 'button'; zeile.dataset.fokus = `m:${m.id}`;
      zeile.append(punkt, baue('span', 'b-zeile-name', m.name), wert, pfeil);
      zeile.addEventListener('click', () => oeffneMakro(z, m.id, bereich));
      zeilen.append(zeile);
      return { ...m, zahl, ziel, zeile };
    });
    const karte = baue('div', 'b-karte bm-grund');
    karte.append(bild, zeilen);
    return karte;
  }

  function aktualisiereMakro(sicht, tag) {
    const gegessen = tag && z.datum <= z.heute && sicht.stand.kcal > 0, quelle = gegessen ? sicht.stand : sicht.plan;
    makroBlume.setze(MAKRO.map((m) => ({ id: m.id, laenge: anteil(sicht.plan[m.id] || 0, sicht.ziele[m.id]), stand: anteil((tag ? sicht.stand[m.id] : sicht.plan[m.id]) || 0, sicht.ziele[m.id]) })));
    for (const m of makroZeilen) {
      const wert = fmt(quelle[m.id] || 0), ziel = mitEinheit(sicht.ziele[m.id] || 0, m.einheit);
      m.zahl.textContent = wert; m.ziel.textContent = `/ ${ziel}`;
      m.zeile.setAttribute('aria-label', `${m.name}, ${wert} von ${ziel}`);
    }
  }

  // ---------- Kacheln ----------

  function baueKachel(n) {
    const svgTeil = svgRing(MINI.vb, 'b-ring-klein');
    svgTeil.svg.setAttribute('aria-hidden', 'true');
    const hell = bogen(svgTeil.g, MINI.vb, MINI.r, MINI.breite, true);
    const voll = bogen(svgTeil.g, MINI.vb, MINI.r, MINI.breite, false);
    const name = baue('span', 'b-name', n.name.replace('thensäure', 'then\u00adsäure'));
    name.lang = 'de';
    const pro = baue('span', 'b-prozent');
    let el;
    if (n.tippbar) {
      el = baue('button', 'b-kachel');
      el.type = 'button';
      el.dataset.fokus = `k:${n.id}`;
      el.addEventListener('click', () => oeffneNaehrstoff(z, n.id, bereich));
    } else {
      el = baue('div', 'b-kachel');
    }
    const oben = baue('span', 'b-kachel-oben');
    oben.append(svgTeil.svg, pro);
    el.append(oben, name);
    kacheln.set(n.id, { el, hell, voll, pro, tippbar: n.tippbar });
    return el;
  }

  function aktualisiereKacheln(sicht, tag) {
    const g = gruppen(sicht);
    for (const n of [...g.vitamine, ...g.mineralstoffe]) {
      const k = kacheln.get(n.id);
      if (!k) continue;
      const pa = anteil(n.plan || 0, n.ziel || 0);
      const sa = anteil(n.stand || 0, n.ziel || 0);
      const farbe = farbeFuer(n.art, pa);
      setzeBogen(k.hell, tag ? pa : null, farbe);
      setzeBogen(k.voll, tag ? sa : pa, farbe);
      k.pro.textContent = (n.mindestens ? '≥ ' : '') + prozent(pa);
      k.pro.style.color = `var(${farbe === '--r-kcal' ? '--t-kcal' : farbe})`; // Schrift dunkler als der Ring
      if (k.tippbar) {
        const teile = tag
          ? `${n.name}, ${n.mindestens ? '≥ ' : ''}${prozent(pa)} geplant, ${prozent(sa)} gegessen`
          : `${n.name}, ${n.mindestens ? '≥ ' : ''}${prozent(pa)}`;
        k.el.setAttribute('aria-label', teile);
      }
    }
  }

  function bluete() {
    const b = baue('button', 'b-bluete');
    b.type = 'button';
    b.dataset.fokus = 'bluete';
    const sym = baue('span', 'b-bluete-sym bm-grund');
    blume = baueBlume({ klein: true });
    blume.svg.dataset.teil = 'mikro';
    sym.append(blume.svg);
    const pfeil = baue('span', 'b-bluete-pfeil', '›');
    pfeil.setAttribute('aria-hidden', 'true');
    b.append(sym, baue('span', 'b-bluete-text', 'Mikronährstoffe'), pfeil);
    b.addEventListener('click', () => oeffneBluete(z, bereich));
    return b;
  }

  // ---------- Aufbau und Aktualisieren ----------

  /** Baut den Inhalt neu. Fokus und Scrollposition bleiben erhalten. */
  function baueInhalt(sicht, leer) {
    const merk = inhalt.contains(document.activeElement) ? document.activeElement.dataset.fokus : null;
    const scroll = window.scrollY;
    kacheln = new Map();
    if (leer) {
      const knopf = baue('button', 'knopf', 'Woche füllen');
      knopf.type = 'button';
      knopf.dataset.fokus = 'fuellen';
      knopf.addEventListener('click', () => werkzeug.geh('einkauf'));
      const leerEl = baue('div', 'b-leer');
      leerEl.append(baue('p', 'b-leer-text', 'Noch keine Tage'), knopf);
      inhalt.replaceChildren(leerEl);
    } else {
      const teile = [baueMakro(), bluete()];
      const g = gruppen(sicht);
      for (const [id, titel] of [['vitamine', 'Vitamine'], ['mineralstoffe', 'Mineralstoffe']]) {
        const raster = baue('div', 'b-raster');
        for (const n of g[id]) raster.append(baueKachel(n));
        teile.push(baue('h2', 'b-h2', titel), raster);
      }
      inhalt.replaceChildren(...teile);
    }
    if (merk) inhalt.querySelector(`[data-fokus="${CSS.escape(merk)}"]`)?.focus({ preventScroll: true });
    if (window.scrollY !== scroll) window.scrollTo(0, scroll);
  }

  function zeichne() {
    if (!aktiv) return;
    const sicht = bereich === 'tag' ? z.bilanz() : z.bilanzWoche();
    const leer = bereich === 'woche' && sicht.zahl === 0;
    kopfAktualisieren(sicht);
    const schluessel = [leer, ...sicht.naehrstoffe.map((x) => x.id)].join('|');
    if (schluessel !== sig) {
      sig = schluessel;
      baueInhalt(sicht, leer);
    }
    if (!leer) {
      const tag = bereich === 'tag';
      aktualisiereMakro(sicht, tag);
      aktualisiereKacheln(sicht, tag);
      blume.setze(mikroWerte(sicht.naehrstoffe));
    }
  }

  zeichne();
  const ab = z.beiAenderung(zeichne);
  return () => {
    aktiv = false;
    ab();
  };
}
