// Suche nach Zutaten und Gerichten, Scanner für Strichcodes und Produktansicht (SPEC-5, Auftrag D).
import { zeichen } from './bilder.js';
import { bereinige, liesStrichcode } from '../kern/strichcode.js';
import { zeig } from './wachsen.js';
import { baueZuletzt, merkeSuche } from './zuletzt.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { istZahl, parseZahl } from './profil.js';

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

/** Glasfeld zum Eintippen. Zahlen werden mit Komma angezeigt. */
function feld(name, modus, wert, beiEingabe) {
  const label = baue('label', 'feld');
  const input = baue('input');
  input.type = 'text';
  if (!modus) input.maxLength = 120;
  if (modus) input.inputMode = modus;
  input.autocomplete = 'off';
  input.value = typeof wert === 'string' ? wert : istZahl(wert) ? String(wert).replace('.', ',') : '';
  input.addEventListener('input', () => beiEingabe(input.value));
  label.append(baue('span', 'feld-name', name), input);
  return label;
}

/**
 * Treffer von Open Food Facts unter der eigenen Suche. Kommt nach einer Tipppause, alte Anfragen werden abgebrochen.
 * beiTipp(produkt) kommt mit dem Produkt aus der Suche.
 * @returns {{box: HTMLElement, suche: (text: string) => void, stop: () => void}}
 */
export function onlineTreffer(z, beiTipp) {
  const box = baue('div', 'l-online'); box.hidden = true;
  let uhr = 0, ab = null;
  const stop = () => { clearTimeout(uhr); ab?.abort(); ab = null; };
  const suche = (text) => {
    stop(); box.replaceChildren(); box.hidden = true;
    const t = text.trim(); if (t.length < 3) return;
    uhr = setTimeout(async () => {
      const mein = new AbortController(); ab = mein;
      const l = await z.sucheOnline(t, mein.signal);
      if (ab !== mein) return;
      if (!l.length) { if (!navigator.onLine) { box.replaceChildren(baue('p', 'l-online-kopf', 'Produkte: kein Internet')); zeig(box, true); } return; }
      ab = null;
      box.replaceChildren(baue('p', 'l-online-kopf', 'Produkte'), ...l.map((p) => {
        const b = baue('button', 'l-zeile'); b.type = 'button';
        b.append(baue('span', 'l-zeile-name', p.name), baue('span', 'l-zeile-kcal', `${Math.round(p.werte.kcal).toLocaleString('de-DE')} kcal / 100\u00a0g`));
        b.addEventListener('click', () => beiTipp(p));
        return b;
      }));
      zeig(box, true);
      box.parentElement?.querySelector(':scope > .l-leer')?.remove();
    }, 450);
  };
  return { box, suche, stop };
}

/** Produkt aus der Namenssuche prüfen und sichern, dann beiWahl wie beim Scannen. */
export function oeffneProdukt(z, produkt, { beiWahl }) { oeffneScanner(z, { beiWahl, vorab: produkt }); }

/**
 * Suche nach Zutaten (art 'zutat') oder Gerichten (art 'gericht'). Eine Wahl schließt das Blatt,
 * danach kommt beiWahl(treffer) genau einmal. Abbruch ruft nichts.
 * @param {object} z Zustand aus zustand.js
 * @param {{titel: string, art?: string, beiWahl: (treffer: {zutat: string|null, code: string|null, name: string, kcal: number}) => void}} p
 */
export function oeffneSuche(z, { titel, art = 'zutat', start = '', beiWahl }) {
  let offen = true, fertig = false, timer = null, blatt = null;
  const wahl = (t) => {
    if (!offen || fertig) return;
    fertig = true; merkeSuche('lebensmittel', t.name);
    blatt.schliesse();
    beiWahl({ zutat: t.zutat, code: t.code, name: t.name, kcal: t.kcal });
  };

  const label = baue('label', 'feld l-suche');
  const input = baue('input');
  input.type = 'search';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'search';
  input.setAttribute('aria-label', 'Suchen');
  label.append(input);

  const kamera = baue('button', 'rund', zeichen('scannen'));
  kamera.type = 'button';
  kamera.setAttribute('aria-label', 'Scannen');
  kamera.addEventListener('click', () => oeffneScanner(z, { beiWahl: wahl }));

  const liste = baue('div', 'l-treffer');
  const online = onlineTreffer(z, (p) => oeffneProdukt(z, p, { beiWahl: wahl }));
  const zeige = (text) => {
    liste.replaceChildren();
    const s = text.trim();
    online.suche(art === 'zutat' ? s : '');
    if (!s) { liste.append(baueZuletzt('lebensmittel', (t) => { input.value = t; zeige(t); })); return; }
    const treffer = z.suche(s, art);
    if (treffer.length === 0) liste.append(baue('p', 'leise l-leer', 'Nichts gefunden'));
    for (const t of treffer) {
      const b = baue('button', 'l-zeile');
      b.type = 'button';
      b.append(baue('span', 'l-zeile-name', t.name), baue('span', 'l-zeile-kcal', `${t.kcal.toLocaleString('de-DE')} kcal`));
      b.addEventListener('click', () => wahl(t));
      liste.append(b);
    }
    liste.append(online.box);
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => zeige(input.value), 120);
  });

  blatt = oeffneBlatt({
    titel,
    beiZu: () => { offen = false; clearTimeout(timer); online.stop(); },
    fuelle: (inhalt) => {
      const zeile = baue('div', 'l-suchzeile');
      zeile.append(label, kamera);
      inhalt.append(zeile, liste);
      input.value = start; zeige(start);
      setTimeout(() => input.focus());
    },
  });
}

/**
 * Blatt "Scannen": die Kamera liest einen Strichcode, sonst wird die Nummer von Hand eingetragen.
 * Unbekannte Produkte zeigen die Produktansicht im selben Blatt.
 * @param {object} z Zustand aus zustand.js
 * @param {{beiWahl: (treffer: {zutat: string, code: null, name: string, kcal: number}) => void, vorab?: object}} p vorab: Produkt aus der Namenssuche, dann ohne Kamera
 */
export function oeffneScanner(z, { beiWahl, vorab = null }) {
  let offen = true, fertig = false, strom = null, timer = null, ean = null, blatt = null, inhalt = null;
  const aktiv = () => offen && !fertig;

  const video = baue('video');
  video.setAttribute('playsinline', '');
  video.muted = true;
  video.autoplay = true;
  video.setAttribute('aria-hidden', 'true');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const rahmen = baue('div', 'l-kamera');
  const linie = baue('div', 'l-rahmen');
  linie.setAttribute('aria-hidden', 'true');
  rahmen.append(video, linie);

  const fehler = baue('p', 'ob-fehler');
  fehler.setAttribute('role', 'alert');
  fehler.hidden = true;
  const sage = (text) => { if (text) fehler.textContent = text; zeig(fehler, !!text); };

  const lade = baue('p', 'leise l-leer', 'Lädt…');
  lade.hidden = true;

  const nummerFeld = feld('Nummer', 'numeric', '', () => sage(''));
  const nummer = nummerFeld.querySelector('input');
  const suchen = baue('button', 'knopf zweit', 'Suchen');
  suchen.type = 'button';

  const wahl = (t) => {
    if (!aktiv()) return;
    fertig = true;
    blatt.schliesse();
    beiWahl(t);
  };

  // Kamera immer stoppen: bei Treffer, Schließen, Verbergen der Seite und wenn sie zu spät antwortet
  const stopKamera = () => {
    clearTimeout(timer);
    timer = null;
    if (strom) {
      for (const t of strom.getTracks()) t.stop();
      strom = null;
    }
    video.srcObject = null;
  };
  const beiSicht = () => { if (document.hidden) stopKamera(); };

  /** Mittlerer Ausschnitt (90 % Breite, 50 % Höhe) als Graubild, dann Strichcode suchen. */
  const liesBild = () => {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    const sw = vw * 0.9, sh = vh * 0.5, sx = (vw - sw) / 2, sy = (vh - sh) / 2;
    const cw = Math.min(720, Math.round(sw)), ch = Math.round((sh * cw) / sw);
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, cw, ch);
    const d = ctx.getImageData(0, 0, cw, ch).data, grau = new Uint8Array(cw * ch);
    for (let i = 0, j = 0; i < grau.length; i++, j += 4) grau[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return liesStrichcode(grau, cw, ch);
  };
  // Nacheinander, nie zwei Bilder gleichzeitig
  const tick = () => {
    timer = null;
    if (!strom || !aktiv()) return;
    if (video.readyState >= 2) {
      const code = liesBild();
      if (code) {
        stopKamera();
        nummer.value = code;
        pruefe(code);
        return;
      }
    }
    timer = setTimeout(tick, 120);
  };
  const startKamera = async () => {
    let s = null;
    try {
      s = (await navigator.mediaDevices?.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } })) ?? null;
    } catch {
      s = null;
    }
    if (!aktiv() || document.hidden) {
      for (const t of s?.getTracks() ?? []) t.stop();
      return;
    }
    if (!s) {
      zeig(rahmen, false);
      sage('Keine Kamera. Gib die Nummer ein.');
      return;
    }
    strom = s;
    video.srcObject = s;
    tick();
  };

  const zeigeProdukt = ({ produkt: p, fehler: grund }) => {
    blatt.setzeTitel('Produkt');
    const w = p?.werte ?? {}, base = { ...w }, zahl = (v) => (istZahl(v) ? v : null);
    const m = { name: p?.name ?? '', kcal: zahl(w.kcal), eiweiss: zahl(w.eiweiss), fett: zahl(w.fett), kh: zahl(w.kh), packung: p?.packung ?? null, stueck: p?.stueck ?? null };
    const hinweis = grund === 'unbekannt'
      ? 'Nicht gefunden. Trag die Werte von der Packung ein.'
      : grund === 'netz'
        ? 'Keine Verbindung. Trag die Werte von der Packung ein.'
        : p?.pruefen ? 'Bitte prüfe die Werte auf der Packung.' : '';
    let warnt = false;
    const aendere = () => { warnt = false; sage(''); };

    const sichern = baue('button', 'knopf', 'Sichern');
    sichern.type = 'button';
    sichern.addEventListener('click', () => {
      if (!aktiv()) return;
      const name = m.name.trim();
      if (name === '' || !istZahl(m.kcal) || !istZahl(m.eiweiss) || !istZahl(m.fett) || !istZahl(m.kh)) {
        sage('Bitte fülle Name, kcal, Eiweiß, Fett und Kohlenhydrate aus.');
        return;
      }
      const werte = { ...base, kcal: m.kcal, eiweiss: m.eiweiss, fett: m.fett, kh: m.kh };
      if (!z.stimmig(werte) && !warnt) {
        warnt = true;
        sage('Kalorien und Nährwerte passen nicht zusammen. Trotzdem sichern?');
        return;
      }
      const id = z.speichereProdukt({ ean, name, packung: m.packung, stueck: istZahl(m.stueck) && m.stueck > 0 ? m.stueck : null, werte, tags: p?.tags ?? [] });
      wahl({ zutat: id, code: null, name, kcal: Math.round(m.kcal) });
    });

    const quelle = p ? baue('p', 'leise l-quelle', 'Open Food Facts') : null;
    schritt(inhalt, [
      feld('Name', null, m.name, (v) => { m.name = v; aendere(); }),
      baue('p', 'leise l-je', 'je 100 g'),
      feld('kcal', 'decimal', m.kcal, (v) => { m.kcal = parseZahl(v); aendere(); }),
      feld('Eiweiß (g)', 'decimal', m.eiweiss, (v) => { m.eiweiss = parseZahl(v); aendere(); }),
      feld('Fett (g)', 'decimal', m.fett, (v) => { m.fett = parseZahl(v); aendere(); }),
      feld('Kohlenhydrate (g)', 'decimal', m.kh, (v) => { m.kh = parseZahl(v); aendere(); }),
      feld('Packung (g, optional)', 'decimal', m.packung, (v) => { m.packung = parseZahl(v); aendere(); }),
      feld('Stück (g, optional)', 'decimal', m.stueck, (v) => { m.stueck = parseZahl(v); aendere(); }),
      fehler,
      sichern,
      ...(quelle ? [quelle] : []),
    ]);
    sage(hinweis);
  };

  /** Nummer nachschlagen: bekannt sofort wählen, sonst Produktansicht. */
  const pruefe = async (code) => {
    stopKamera();
    suchen.disabled = true;
    zeig(lade, true);
    sage('');
    let a;
    try {
      a = await z.produkt(code);
    } catch {
      a = { produkt: null, bekannt: false, fehler: 'netz' };
    }
    if (!aktiv()) return;
    suchen.disabled = false;
    zeig(lade, false);
    if (a.bekannt && a.produkt) {
      const p = a.produkt;
      wahl({ zutat: `p_${p.ean}`, code: null, name: p.name, kcal: Math.round(p.werte?.kcal ?? 0) });
      return;
    }
    ean = code;
    zeigeProdukt(a);
  };

  const suche = () => {
    if (suchen.disabled || !aktiv()) return;
    const code = bereinige(nummer.value);
    if (!code) { sage('Die Nummer stimmt nicht.'); return; }
    pruefe(code);
  };
  suchen.addEventListener('click', suche);
  nummer.addEventListener('keydown', (e) => { if (e.key === 'Enter') suche(); });

  blatt = oeffneBlatt({
    titel: vorab ? 'Produkt' : 'Scannen',
    beiZu: () => {
      offen = false;
      stopKamera();
      document.removeEventListener('visibilitychange', beiSicht);
    },
    fuelle: (i) => {
      inhalt = i;
      if (!vorab) inhalt.append(rahmen, fehler, nummerFeld, suchen, lade);
    },
  });
  if (vorab) { ean = vorab.ean; zeigeProdukt({ produkt: vorab, fehler: null }); return; }
  document.addEventListener('visibilitychange', beiSicht);
  startKamera();
}
