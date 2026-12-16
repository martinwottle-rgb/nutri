// Gemeinsame Bauteile der Onboarding-Seiten. Jede Funktion baut ein Element und liefert es zurück.
// Nutzertext wird nur mit textContent eingesetzt.

import { motiv } from './bilder.js';
import { feder, gummi, rollzahl, tempoMesser } from './bewegung.js';

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

function begrenze(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/** Auf das Raster min + n * schritt runden und in den Bereich zwingen. */
function raste(v, min, max, schritt) {
  const n = Math.round((v - min) / schritt);
  return begrenze(Number((min + n * schritt).toFixed(6)), min, max);
}

/**
 * Breiter Balken wie im Kontrollzentrum. Ziehen ist relativ zum Startwert:
 * Antippen ohne Bewegung ändert nichts.
 * @param {{name: string, wert: number, min: number, max: number, schritt?: number,
 *   einheit?: string, format?: (v: number) => string, beiAenderung?: (v: number) => void}} p
 * @returns {HTMLElement}
 */
export function dickerBalken({ name, wert, min, max, schritt = 1, einheit = '', format, beiAenderung }) {
  const anzeige = (v) => (format ? format(v) : `${v.toLocaleString('de-DE')}${einheit ? ' ' + einheit : ''}`);
  let aktuell = raste(wert ?? min, min, max, schritt);

  const wurzel = baue('div', 'dick');
  wurzel.tabIndex = 0;
  wurzel.setAttribute('role', 'slider');
  wurzel.setAttribute('aria-label', name);
  wurzel.setAttribute('aria-valuemin', String(min));
  wurzel.setAttribute('aria-valuemax', String(max));

  const fuell = baue('div', 'dick-fuell');
  const zeile = baue('div', 'dick-l');
  const wertEl = baue('span', 'dick-wert');
  zeile.append(baue('span', 'dick-name', name), wertEl);
  wurzel.append(fuell, zeile);

  const anteil = (v) => (v - min) / (max - min);
  const schreibe = () => {
    const text = anzeige(aktuell);
    wertEl.textContent = text;
    wurzel.setAttribute('aria-valuenow', String(aktuell));
    wurzel.setAttribute('aria-valuetext', text);
  };

  // lage: Füllstand 0 bis 1, darüber hinaus dehnt sich der ganze Balken. halt: 0 frei, 1 gegriffen.
  let gehalten = 0;
  const zeichne = (a) => {
    const ueber = a < 0 ? a : a > 1 ? a - 1 : 0;
    const g = 1 + gehalten * 0.015;
    fuell.style.transform = `translateX(${(begrenze(a, 0, 1) - 1) * 100}%)`;
    wurzel.style.transformOrigin = ueber < 0 ? '100% 50%' : ueber > 0 ? '0% 50%' : '50% 50%';
    wurzel.style.transform = g === 1 && ueber === 0 ? '' : `scale(${g + Math.abs(ueber)}, ${g - Math.abs(ueber) * 1.4})`;
  };
  const lage = feder(anteil(aktuell), zeichne);
  lage.genau = 0.0004;
  const halt = feder(0, (v) => {
    gehalten = v;
    zeichne(lage.x);
  });
  halt.genau = 0.005;

  const setze = (v) => {
    const neu = raste(v, min, max, schritt);
    if (neu === aktuell) return;
    aktuell = neu;
    schreibe();
    if (!zieh) lage.zu(anteil(aktuell), { antwort: 0.25 });
    if (beiAenderung) beiAenderung(neu);
  };

  let zieh = null;
  const messer = tempoMesser();
  wurzel.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || zieh) return;
    lage.halt();
    zieh = { id: e.pointerId, x: e.clientX, start: lage.x, breite: wurzel.offsetWidth || 1, bewegt: false };
    messer.neu(e.clientX, e.timeStamp);
    wurzel.setPointerCapture(e.pointerId);
    wurzel.focus({ preventScroll: true });
    wurzel.classList.add('fest');
    halt.zu(1, { antwort: 0.2 });
  });
  wurzel.addEventListener('pointermove', (e) => {
    if (!zieh || e.pointerId !== zieh.id) return;
    if (!zieh.bewegt && Math.abs(e.clientX - zieh.x) < 2) return;
    zieh.bewegt = true;
    messer.dazu(e.clientX, e.timeStamp);
    const a = zieh.start + (e.clientX - zieh.x) / zieh.breite;
    lage.setze(a < 0 ? gummi(a, 0.07) : a > 1 ? 1 + gummi(a - 1, 0.07) : a);
    setze(min + begrenze(a, 0, 1) * (max - min));
  });
  const loslassen = (e) => {
    if (!zieh || e.pointerId !== zieh.id) return;
    const tempo = begrenze(messer.wert(e.timeStamp) / zieh.breite, -3, 3);
    zieh = null;
    wurzel.classList.remove('fest');
    halt.zu(0);
    lage.zu(anteil(aktuell), { tempo, daempfung: 0.7, antwort: 0.32 });
  };
  wurzel.addEventListener('pointerup', loslassen);
  wurzel.addEventListener('pointercancel', loslassen);
  wurzel.addEventListener('lostpointercapture', loslassen);

  wurzel.addEventListener('keydown', (e) => {
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        e.preventDefault();
        setze(aktuell + schritt);
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        e.preventDefault();
        setze(aktuell - schritt);
        break;
      case 'Home':
        e.preventDefault();
        setze(min);
        break;
      case 'End':
        e.preventDefault();
        setze(max);
        break;
    }
  });

  schreibe();
  zeichne(lage.x);
  return wurzel;
}

/**
 * Einfachauswahl als radiogroup. Pfeiltasten wählen und bewegen den Fokus.
 * klasse wird an den Container gehängt.
 * @param {{name: string, optionen: Array<{id: string, text: string, symbol?: string, rechts?: string}>,
 *   wert: string|null, beiAenderung?: (id: string) => void, klasse?: string}} p
 * @returns {HTMLElement}
 */
export function auswahl({ name, optionen, wert, beiAenderung, klasse = '' }) {
  const gruppe = baue('div', `auswahl ${klasse}`.trim());
  gruppe.setAttribute('role', 'radiogroup');
  gruppe.setAttribute('aria-label', name);
  let aktuell = wert ?? null;
  const n = optionen.length;

  const knoepfe = optionen.map((o) => {
    const b = baue('button', 'auswahl-opt');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    if (o.symbol) {
      const s = baue('span', 'auswahl-symbol', motiv(o.symbol));
      s.setAttribute('aria-hidden', 'true');
      b.append(s);
    }
    b.append(baue('span', 'auswahl-text', o.text));
    if (o.rechts) b.append(baue('span', 'auswahl-rechts', o.rechts));
    return b;
  });

  // Nebeneinander liegende Optionen: Die weiße Fläche wandert zur gewählten
  const flaeche = /\b(seg|vl-form|at-wahl)\b/.test(klasse) ? baue('span', 'auswahl-flaeche') : null;
  const ruecke = (mitWeg) => {
    const ziel = knoepfe[optionen.findIndex((o) => o.id === aktuell)];
    flaeche.hidden = !ziel;
    if (!ziel) return;
    if (!mitWeg) flaeche.style.transition = 'none';
    flaeche.style.width = `${ziel.offsetWidth}px`;
    flaeche.style.transform = `translateX(${ziel.offsetLeft}px)`;
    if (!mitWeg) {
      void flaeche.offsetWidth;
      flaeche.style.transition = '';
    }
  };
  if (flaeche) {
    gruppe.classList.add('gleitend');
    gruppe.append(flaeche);
    new ResizeObserver(() => ruecke(false)).observe(gruppe);
  }

  const markiere = () => {
    let idx = optionen.findIndex((o) => o.id === aktuell);
    if (idx < 0) idx = 0;
    knoepfe.forEach((b, i) => {
      const an = optionen[i].id === aktuell;
      b.setAttribute('aria-checked', String(an));
      b.classList.toggle('an', an);
      b.tabIndex = i === idx ? 0 : -1;
    });
  };

  const waehle = (i, mitFokus) => {
    const id = optionen[i].id;
    if (id !== aktuell) {
      const vorher = aktuell;
      aktuell = id;
      markiere();
      if (flaeche) ruecke(vorher !== null);
      if (beiAenderung) beiAenderung(id);
    }
    if (mitFokus) knoepfe[i].focus();
  };

  knoepfe.forEach((b, i) => {
    b.addEventListener('click', () => waehle(i, false));
    b.addEventListener('keydown', (e) => {
      let ziel;
      switch (e.key) {
        case 'ArrowRight':
        case 'ArrowDown':
          ziel = (i + 1) % n;
          break;
        case 'ArrowLeft':
        case 'ArrowUp':
          ziel = (i - 1 + n) % n;
          break;
        case 'Home':
          ziel = 0;
          break;
        case 'End':
          ziel = n - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      waehle(ziel, true);
    });
    gruppe.append(b);
  });

  markiere();
  return gruppe;
}

/**
 * Zähler mit Minus, Wert und Plus. Knöpfe 44 px hoch.
 * @param {{name: string, wert: number, min: number, max: number, beiAenderung?: (v: number) => void}} p
 * @returns {HTMLElement}
 */
export function zaehler({ name, wert, min, max, beiAenderung }) {
  let aktuell = begrenze(wert ?? min, min, max);

  const wurzel = baue('div', 'zaehler');
  wurzel.setAttribute('role', 'group');
  wurzel.setAttribute('aria-label', name);

  const minus = baue('button', 'zaehler-knopf', '−');
  minus.type = 'button';
  minus.setAttribute('aria-label', `${name} verringern`);

  const anzeige = baue('span', 'zaehler-wert');
  anzeige.setAttribute('aria-live', 'polite');

  const plus = baue('button', 'zaehler-knopf', '+');
  plus.type = 'button';
  plus.setAttribute('aria-label', `${name} erhöhen`);

  const rolle = rollzahl(anzeige, aktuell);
  // An der Grenze stößt die Zahl kurz an
  const stoss = feder(0, (x) => {
    anzeige.style.transform = x ? `translateX(${x}px)` : '';
  });

  const zeige = () => {
    rolle(aktuell);
    // aria-disabled statt disabled, damit der Fokus am Knopf bleibt
    minus.setAttribute('aria-disabled', String(aktuell <= min));
    plus.setAttribute('aria-disabled', String(aktuell >= max));
  };

  const setze = (v) => {
    const neu = begrenze(v, min, max);
    if (neu === aktuell) {
      stoss.zu(0, { tempo: Math.sign(v - aktuell) * 260, daempfung: 0.45, antwort: 0.28 });
      return;
    }
    aktuell = neu;
    zeige();
    if (beiAenderung) beiAenderung(neu);
  };

  minus.addEventListener('click', () => setze(aktuell - 1));
  plus.addEventListener('click', () => setze(aktuell + 1));

  wurzel.append(minus, anzeige, plus);
  zeige();
  return wurzel;
}

/**
 * iOS-Schalter.
 * @param {{name: string, wert: boolean, beiAenderung?: (an: boolean) => void}} p
 * @returns {HTMLElement}
 */
export function schalter({ name, wert, beiAenderung }) {
  let an = Boolean(wert);

  const b = baue('button', 'schalter');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(an));

  const bahn = baue('span', 'schalter-bahn');
  bahn.setAttribute('aria-hidden', 'true');
  bahn.append(baue('span', 'schalter-regler'));

  b.append(baue('span', 'schalter-name', name), bahn);

  b.addEventListener('click', () => {
    an = !an;
    b.setAttribute('aria-checked', String(an));
    if (beiAenderung) beiAenderung(an);
  });
  return b;
}
