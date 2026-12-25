// Blatt „Neues Gericht“ und Liste der eigenen Gerichte (SPEC-5, Auftrag C).
// Gezeichnet wird nur mit document.createElement und textContent.
import { teller } from './fotos.js';
import { zeichen } from './bilder.js';
import { dickerBalken, schalter, zaehler } from './bauteile.js';
import { umbau, zeig } from './wachsen.js';
import { wischbar } from './wisch.js';
import { oeffneBlatt, schritt } from './blatt.js';
import { gewuerzName } from '../kern/gerichte.js';
import { oeffneSuche } from './lebensmittel.js';
import { istZahl, parseZahl } from './profil.js';
import { startGramm, stueckText } from '../kern/stueck.js';

const MAHLZEITEN = [['fruehstueck', 'Frühstück'], ['mittag', 'Mittag'], ['abend', 'Abend'], ['snack', 'Snacks']];
const GARARTEN = [
  ['roh', 'Roh'], ['kochen', 'Gekocht'], ['duensten', 'Gedünstet'], ['pfanne', 'Pfanne'],
  ['ofen', 'Ofen'], ['grillen', 'Gegrillt'], ['schmoren', 'Geschmort'], ['frittieren', 'Frittiert'],
];
const WERTE = [['kcal', 'kcal', ''], ['eiweiss', 'Eiweiß', 'g'], ['fett', 'Fett', 'g'], ['kh', 'KH', 'g']];
const NBSP = ' ';

function baue(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}

const zahl = (v) => Math.round(v).toLocaleString('de-DE');

/** Erster Fehler beim Sichern oder null. */
function fehlerVon(e, z) {
  if (e.name.trim() === '') return 'Bitte gib einen Namen ein.';
  if (e.mahlzeit.length === 0) return 'Bitte wähle eine Mahlzeit.';
  if (e.zutaten.length === 0) return 'Bitte füge eine Zutat hinzu.';
  const offen = e.zutaten.find((x) => x.offen || !x.zutat);
  if (offen) return `Bitte prüfe ${z.zutat(offen.zutat)?.name ?? offen.name}.`;
  if (e.portionenOffen) return 'Bitte prüfe die Portionen.';
  if (e.quelle && !z.istLink(e.quelle)) return 'Bitte prüfe den Link.';
  for (const x of e.zutaten) {
    if (!istZahl(x.gramm) || x.gramm < 1 || x.gramm > 2000) {
      return `Bitte gib bei ${z.zutat(x.zutat)?.name ?? 'dieser Zutat'} eine Menge bis 2.000 g ein.`;
    }
  }
  return null;
}

/**
 * Blatt zum Anlegen (id null) oder Ändern eines eigenen Gerichts. Vor „Sichern“ wird nichts gespeichert.
 * @param {object} z Zustand aus zustand.js
 * @param {string|null} [id]
 * @param {{beiFertig?: (id: string) => void}} [optionen]
 */
export function oeffneGericht(z, id = null, { beiFertig } = {}) {
  const e = z.gerichtEntwurf(id);
  const dds = {};
  const zeilen = new Map(), feldVon = new Map();

  const aktualisiereWerte = () => {
    const w = z.entwurfWerte(e);
    for (const [s, , einheit] of WERTE) dds[s].textContent = zahl(w[s]) + (einheit ? NBSP + einheit : '');
  };

  const titel = e.id ? 'Gericht' : 'Neues Gericht';
  const blatt = oeffneBlatt({
    titel,
    fuelle: (inhalt, schliesse) => {
     const formular = () => {
      const fehler = baue('p', 'ob-fehler');
      fehler.setAttribute('role', 'alert');
      fehler.hidden = true;

      // Name
      const nameIn = baue('input');
      nameIn.type = 'text'; nameIn.maxLength = 120;
      nameIn.autocomplete = 'off';
      nameIn.value = e.name;
      nameIn.addEventListener('input', () => { e.name = nameIn.value; });
      const name = baue('label', 'feld g-name');
      name.append(baue('span', 'feld-name', 'Name'), nameIn);

      // Mahlzeit, mehrfach wählbar
      const kacheln = baue('div', 'g-kacheln');
      kacheln.setAttribute('role', 'group');
      kacheln.setAttribute('aria-label', 'Mahlzeit');
      for (const [mid, text] of MAHLZEITEN) {
        const b = baue('button', 'kachel g-kachel', text);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(e.mahlzeit.includes(mid)));
        b.addEventListener('click', () => {
          const an = e.mahlzeit.includes(mid);
          e.mahlzeit = an ? e.mahlzeit.filter((x) => x !== mid) : [...e.mahlzeit, mid];
          b.setAttribute('aria-pressed', String(!an));
        });
        kacheln.append(b);
      }

      // Zutaten: nur Zeilen neu bauen, wenn eine dazukommt oder geht. Beim Tippen bleibt alles stehen.
      const abschnitt = baue('h3', 'g-abschnitt', 'Zutaten (g roh)');
      const zutatListe = baue('div', 'g-zutaten');
      const zeile = (x) => {
        const info = z.zutat(x.zutat);
        const pruefen = x.offen || !x.zutat, reihe = baue('div', pruefen ? 'g-zeile g-offen' : 'g-zeile');
        reihe.dataset.schluessel = `${x.zutat ?? x.roh}:${pruefen}`;

        // Der Name tauscht die Zutat aus
        const name = baue('button', 'g-zname g-tausch', info?.name ?? x.name ?? '');
        name.type = 'button';
        name.setAttribute('aria-label', `${info?.name ?? x.name} tauschen`);
        name.addEventListener('click', () => oeffneSuche(z, {
          titel: 'Zutat',
          start: pruefen ? x.name : '',
          beiWahl: (treffer) => {
            const zid = z.zutatId(treffer);
            if (e.zutaten.some((y) => y !== x && y.zutat === zid)) { zeilen.get(zid)?.focus(); return; }
            x.zutat = zid; x.name = treffer.name; x.offen = false;
            if (z.zutat(zid)?.produkt) x.garart = 'roh';
            zeichneZutaten();
            aktualisiereWerte();
          },
        }));
        reihe.append(name);
        if (pruefen) {
          reihe.append(baue('span', 'g-roh leise', x.roh));
          if (x.zutat) {
            const passt = baue('button', 'rund g-passt', zeichen('haken'));
            passt.type = 'button';
            passt.setAttribute('aria-label', `${info?.name} stimmt`);
            passt.addEventListener('click', () => { x.offen = false; zeichneZutaten(); });
            reihe.append(passt);
          }
        }

        const gramm = baue('input');
        gramm.type = 'text';
        gramm.inputMode = 'decimal';
        gramm.autocomplete = 'off';
        gramm.value = istZahl(x.gramm) ? String(x.gramm).replace('.', ',') : '';
        gramm.setAttribute('aria-label', `Gramm ${info?.name ?? ''}`);
        gramm.addEventListener('input', () => {
          x.gramm = parseZahl(gramm.value);
          if (e.portionen && istZahl(x.gramm)) x.ganz = x.gramm * e.portionen;
          aktualisiereWerte(); zeigeStueck();
        });
        const einheit = baue('span', 'g-einheit', 'g'), zeigeStueck = () => { const t = istZahl(x.gramm) ? stueckText(info, x.gramm) : null; einheit.textContent = t ? `g (${t})` : 'g'; };
        zeigeStueck();
        zeilen.set(x.zutat, gramm);
        feldVon.set(x, gramm);
        const gFeld = baue('label', 'feld g-gramm');
        gFeld.append(gramm, einheit);
        reihe.append(gFeld);

        if (!info?.produkt) {
          const sel = baue('select', 'g-garart');
          sel.setAttribute('aria-label', `Garart ${info?.name ?? ''}`);
          for (const [wert, text] of GARARTEN) {
            const o = baue('option', undefined, text);
            o.value = wert;
            sel.append(o);
          }
          sel.value = x.garart || 'roh';
          sel.addEventListener('change', () => { x.garart = sel.value; aktualisiereWerte(); });
          reihe.append(sel);
        }

        const weg = baue('button', 'rund g-weg', zeichen('kreuz'));
        weg.type = 'button';
        weg.setAttribute('aria-label', 'Entfernen');
        weg.addEventListener('click', () => {
          e.zutaten.splice(e.zutaten.indexOf(x), 1);
          zeichneZutaten();
          aktualisiereWerte();
        });
        reihe.append(weg);
        return wischbar(reihe, () => weg.click(), info?.name ?? 'Zutat');
      };
      const zeichneZutaten = () => {
        zeilen.clear();
        umbau(zutatListe, () => zutatListe.replaceChildren(...e.zutaten.map((x) => zeile(x))));
      };

      const hinzu = baue('button', 'knopf zweit', 'Zutat');
      hinzu.type = 'button';
      hinzu.addEventListener('click', () => {
        oeffneSuche(z, {
          titel: 'Zutat',
          beiWahl: (treffer) => {
            const zid = z.zutatId(treffer);
            if (e.zutaten.some((x) => x.zutat === zid)) {
              zeilen.get(zid)?.focus();
              return;
            }
            const g0 = startGramm(z.zutat(zid));
            e.zutaten.push({ zutat: zid, gramm: g0, garart: 'roh', ...(e.portionen ? { ganz: g0 * e.portionen } : {}) });
            zeichneZutaten();
            aktualisiereWerte();
          },
        });
      });

      // Nährwerte, live
      const werte = baue('dl', 'werte4');
      for (const [s, text] of WERTE) {
        const dd = baue('dd');
        dds[s] = dd;
        const paar = baue('div');
        paar.append(baue('dt', undefined, text), dd);
        werte.append(paar);
      }

      const anp = schalter({
        name: 'Mengen anpassen',
        wert: e.anpassen,
        beiAenderung: (v) => { e.anpassen = v; },
      });

      const zeit = dickerBalken({
        name: 'Minuten',
        wert: e.zeit,
        min: 5,
        max: 120,
        schritt: 5,
        einheit: 'min',
        beiAenderung: (v) => { e.zeit = v; },
      });

      const haltbar = baue('div', 'g-reihe');
      haltbar.append(
        baue('span', 'g-reihe-name', 'Haltbar (Tage)'),
        zaehler({ name: 'Haltbar (Tage)', wert: e.tage, min: 0, max: 5, beiAenderung: (v) => { e.tage = v; } }),
      );

      const frier = schalter({
        name: 'Einfrieren',
        wert: e.einfrieren,
        beiAenderung: (v) => { e.einfrieren = v; },
      });

      const zub = baue('label', 'feld g-zub');
      const ta = baue('textarea');
      ta.rows = 5;
      ta.value = e.text ?? '';
      ta.addEventListener('input', () => { e.text = ta.value; });
      zub.append(baue('span', 'feld-name', 'Zubereitung'), ta);

      // Knöpfe
      const sichern = baue('button', 'knopf', 'Sichern');
      sichern.type = 'button';
      sichern.addEventListener('click', () => {
        const f = fehlerVon(e, z);
        fehler.textContent = f ?? '';
        zeig(fehler, f !== null);
        if (f !== null) { const o = inhalt.querySelector('.g-offen'); if (o && /prüfe/.test(f)) o.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); return; }
        const neueId = z.speichereGericht({
          ...e,
          name: e.name.trim(),
          mahlzeit: [...e.mahlzeit],
          zutaten: e.zutaten.map(({ zutat, gramm, garart }) => ({ zutat, gramm, garart })),
          text: e.text ?? '',
        });
        schliesse();
        beiFertig?.(neueId);
      });

      const knoepfe = baue('div', 'g-knoepfe');
      knoepfe.append(sichern);
      if (e.id) {
        const loeschen = baue('button', 'knopf zweit', 'Löschen');
        loeschen.type = 'button';
        let sicher = false;
        loeschen.addEventListener('click', () => {
          if (!sicher) {
            sicher = true;
            loeschen.textContent = 'Wirklich löschen?';
            return;
          }
          z.loescheGericht(e.id);
          schliesse();
        });
        knoepfe.append(loeschen);
      }

      // Eine alte Meldung verschwindet, sobald sich etwas ändert
      verberge = () => zeig(fehler, false);
      zeichneZutaten();
      aktualisiereWerte();
      // Nur nach dem Einfügen: auf eine Portion umrechnen
      const teilen = [];
      if (e.portionen) {
        const r = baue('div', e.portionenOffen ? 'g-reihe g-offen' : 'g-reihe');
        const fertig = () => { e.portionenOffen = false; r.classList.remove('g-offen'); if (passt) zeig(passt, false); };
        const passt = e.portionenOffen ? baue('button', 'rund g-passt', zeichen('haken')) : null;
        if (passt) { passt.type = 'button'; passt.setAttribute('aria-label', 'Portionen stimmen'); passt.addEventListener('click', fertig); }
        r.append(baue('span', 'g-reihe-name', 'Portionen'), ...(passt ? [passt] : []), zaehler({ name: 'Portionen', wert: e.portionen, min: 1, max: 30, beiAenderung: (v) => {
          e.portionen = v;
          for (const x of e.zutaten) {
            if (!istZahl(x.ganz)) continue;
            x.gramm = Math.max(1, Math.round(x.ganz / v));
            const f = feldVon.get(x); if (f) f.value = String(x.gramm);
          }
          fertig();
          aktualisiereWerte();
        } }));
        teilen.push(r);
      }

      const wuerze = baue('div', 'a-chips g-wuerze');
      for (const g of e.gewuerze ?? []) {
        const b = baue('button', 'a-chip', gewuerzName(g));
        b.type = 'button';
        b.setAttribute('aria-label', `${gewuerzName(g)} entfernen`);
        b.append(zeichen('kreuz'));
        b.addEventListener('click', () => { e.gewuerze = e.gewuerze.filter((x) => x !== g); umbau(wuerze, () => b.remove()); });
        wuerze.append(b);
      }

      const link = baue('label', 'feld g-name');
      const linkIn = baue('input');
      linkIn.type = 'url';
      linkIn.autocomplete = 'off';
      linkIn.value = e.quelle ?? '';
      linkIn.addEventListener('input', () => { e.quelle = linkIn.value.trim(); });
      link.append(baue('span', 'feld-name', 'Link'), linkIn);

      const einfuegen = baue('button', 'knopf zweit', 'Rezept einfügen');
      einfuegen.type = 'button';
      einfuegen.dataset.f = 'einfuegen';
      einfuegen.addEventListener('click', () => { blatt.setzeTitel('Rezept einfügen'); schritt(inhalt, eingabe()); });

      return [...(e.id || e.portionen ? [] : [einfuegen]), name, kacheln, ...teilen, abschnitt, zutatListe, hinzu, ...(e.gewuerze?.length ? [wuerze] : []), werte, anp, zeit, haltbar, frier, zub, ...(e.portionen || e.quelle ? [link] : []), fehler, knoepfe];
     };

     /** Schritt „Rezept einfügen“: Text aus der Zwischenablage oder von Hand */
     const eingabe = () => {
      const fehler = baue('p', 'ob-fehler');
      fehler.setAttribute('role', 'alert');
      fehler.hidden = true;
      verberge = () => zeig(fehler, false);
      const sage = (t) => { fehler.textContent = t; zeig(fehler, true); };
      const ta = baue('textarea');
      ta.rows = 9;
      ta.setAttribute('aria-label', 'Rezepttext');
      const feld = baue('label', 'feld g-zub g-text');
      feld.append(ta);
      const zurueck = () => { blatt.setzeTitel(titel); schritt(inhalt, formular(), true); };
      const lies = () => {
        const text = ta.value.trim();
        if (!text) { sage('Bitte füge einen Text ein.'); return; }
        if (/^https?:\/\/\S+$/.test(text)) { sage('Das ist nur der Link. Bitte kopiere den Text.'); return; }
        const r = z.liesRezeptText(text);
        if (!r) { sage('Keine Zutaten gefunden.'); return; }
        Object.assign(e, r);
        blatt.setzeTitel(titel);
        schritt(inhalt, formular());
      };
      const holen = baue('button', 'knopf zweit', 'Aus Zwischenablage');
      holen.type = 'button';
      holen.addEventListener('click', async () => {
        let t = '';
        try { t = await navigator.clipboard.readText(); } catch { ta.focus(); return; }
        if (!ta.isConnected) return;
        if (!t.trim()) { sage('Die Zwischenablage ist leer.'); return; }
        const leer = !ta.value.trim();
        ta.value = leer ? t : `${ta.value.trimEnd()}\n${t}`;
        if (leer) lies();
      });
      const weiter = baue('button', 'knopf', 'Weiter');
      weiter.type = 'button';
      weiter.addEventListener('click', lies);
      const ab = baue('button', 'knopf zweit', 'Zurück');
      ab.type = 'button';
      ab.addEventListener('click', zurueck);
      const knoepfe = baue('div', 'g-knoepfe');
      knoepfe.append(weiter, ab);
      return [holen, feld, fehler, knoepfe];
     };

     let verberge = () => {};
     for (const n of ['input', 'click']) inhalt.addEventListener(n, (ev) => { if (!ev.target.closest('.g-knoepfe, [data-f]')) verberge(); });
     inhalt.append(...formular());
    },
  });
}

/**
 * Liste der eigenen Gerichte: eine Zeile je Gericht, Tippen öffnet es. Die Seite zeichnet sie bei Änderungen neu.
 * @param {object} z Zustand aus zustand.js
 * @returns {HTMLElement}
 */
export function baueGerichteListe(z) {
  const liste = baue('div', 'g-liste');
  liste.append(...z.eigeneGerichte.map((g) => {
    const b = baue('button', 'w-person g-eintrag');
    b.type = 'button';
    b.dataset.fokus = `gericht:${g.id}`;
    b.append(teller({ id: g.id, titel: g.name, hauptzutaten: g.haupt }), baue('span', 'g-zname', g.name), baue('span', 'g-kcal leise', `${zahl(g.kcal)}${NBSP}kcal`));
    b.addEventListener('click', () => oeffneGericht(z, g.id));
    return b;
  }));
  return liste;
}
