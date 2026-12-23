// Teller von auswärts zusammenstellen oder ändern und Essen über ein Foto erfassen (Frage an die Claude-App, Antwort zurück). Präfix t-.
import { zeichen } from './bilder.js';
import { bildFeld, foto } from './fotos.js';
import { dickerBalken, schalter } from './bauteile.js';
import { zeig } from './wachsen.js';
import { oeffneBlatt } from './blatt.js';
import { oeffneSuche } from './lebensmittel.js';
import { mitStueck, startGramm, stueckRegler } from '../kern/stueck.js';
import { BAUSTEINE, frage, GRUPPEN, liesAntwort, nameAus, teileAus, teilVon } from '../kern/teller.js';

const WERTE = [['kcal', 'kcal', ''], ['eiweiss', 'Eiweiß', ' g'], ['fett', 'Fett', ' g'], ['kh', 'KH', ' g']];
const zahl = (v) => Math.round(v).toLocaleString('de-DE');
const runde = (g) => Math.max(1, g >= 50 ? Math.round(g / 5) * 5 : Math.round(g));
function el(tag, klasse, text) { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.append(text); return e; }
function knopf(klasse, text, beiKlick) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', beiKlick); return b; }

/**
 * Teller zusammenstellen. Jede Gruppe klappt auf: Bausteine antippen, Mengen ziehen.
 * @param {object} z Zustand
 * @param {{titel?: string, symbol?: string, teile?: object[], name?: boolean, merken?: boolean, woche?: string, knopfText?: string, beiFertig: (was: {titel, symbol, teile}, jede: boolean) => boolean|void}} p
 *   name: Namensfeld zeigen; woche: Text des Schalters für die Wiederholung; beiFertig liefert false, wenn es nicht geht
 */
export function oeffneTeller(z, { titel = '', symbol = 'teller', teile: start = [], name = false, merken = false, woche = '', knopfText = 'Eintragen', beiFertig }) {
  // Genau Eingetipptes bleibt genau, gerundet wird nur, wenn die ganze Portion gezogen wurde
  const glatt = (g) => (f === 1 ? Math.max(1, Math.round(g)) : runde(g));
  let teile = structuredClone(start), f = 1, merke = merken, jede = false, eigen = titel, blatt = null;
  const heisst = () => eigen.trim() || nameAus(teile) || 'Teller';
  oeffnen();

  function oeffnen() {
    blatt = oeffneBlatt({ titel: titel || 'Teller', fuelle: (box, zu) => {
      const karte = { titel, hauptzutaten: [symbol], fremd: true }, dds = {}, werte = el('dl', 'werte4'), ganz = el('div'), gruppen = el('div', 't-gruppen');
      for (const [s, n] of WERTE) { const d = el('div'); dds[s] = el('dd'); d.append(el('dt', null, n), dds[s]); werte.append(d); }
      const feld = el('label', 'feld t-name'), input = el('input'); input.type = 'text'; input.autocomplete = 'off'; input.maxLength = 80; input.value = eigen; feld.append(el('span', 'feld-name', 'Name'), input);
      input.addEventListener('input', () => { eigen = input.value; blatt?.setzeTitel(heisst()); });
      const ja = knopf('knopf', knopfText, () => {
        const was = { titel: heisst(), symbol, teile: teile.map((t) => ({ ...t, gramm: glatt(t.gramm * f) })) };
        if (beiFertig(was, jede) === false) return; if (merke) z.merkeTeller({ name: was.titel, symbol, teile: was.teile }); zu();
      });

      const rechne = () => {
        const w = z.tellerWerte(teile, f); for (const [s, , e] of WERTE) dds[s].textContent = `${zahl(w[s])}${e}`;
        ja.disabled = !teile.length; input.placeholder = nameAus(teile); blatt?.setzeTitel(heisst());
      };
      const baueGanz = () => ganz.replaceChildren(dickerBalken({ name: 'Ganze Portion', wert: Math.round(f * 100), min: 25, max: 200, schritt: 5, einheit: '%', beiAenderung: (v) => { f = v / 100; for (const g of alle) g.mengen(); rechne(); } }));

      const alle = GRUPPEN.map(([id, text], i) => {
        const g = el('section', 't-gruppe'), gewaehlt = el('span', 't-wahl'), kopf = knopf('t-kopf', undefined, () => { const an = innen.hidden; kopf.setAttribute('aria-expanded', String(an)); zeig(innen, an); }), innen = el('div', 't-innen'), chips = el('div', 'a-chips'), balken = el('div', 't-mengen');
        kopf.append(el('span', null, text), gewaehlt, zeichen('klapp')); innen.hidden = !(i === 0 && !start.length); kopf.setAttribute('aria-expanded', String(!innen.hidden)); innen.append(balken, chips); g.append(kopf, innen);
        const hier = () => teile.filter((t) => t.gruppe === id);
        const mengen = () => balken.replaceChildren(...hier().map((t) => { const wert = glatt(t.gramm * f), max = Math.max(id === 'sosse' || id === 'extra' ? 200 : 500, Math.ceil((t.gramm * f) / 50) * 50), info = z.stueckInfo(t), st = stueckRegler(info, { wert, min: 5, max }); if (st) t.gramm = st.wert / f; return dickerBalken({ name: t.name, wert, min: 5, max, ab: 1, bis: 2000, schritt: 5, einheit: 'g', format: (v) => mitStueck(info, v), ...(st || {}), beiAenderung: (v) => { t.gramm = v / f; rechne(); } }); }));
        const sage = () => { gewaehlt.textContent = hier().map((t) => t.name).join(', '); balken.hidden = !hier().length; };
        const nimm = (t) => {
          const da = teile.findIndex((x) => x.gruppe === id && x.name === t.name);
          const vorher = teile.map((x) => x.name);
          // Es gibt einen Hauptteil: Antippen tauscht ihn. Beilagen, Soßen und Extras kommen dazu oder fallen weg.
          if (da >= 0) teile.splice(da, 1); else { if (id === 'haupt') teile = teile.filter((x) => x.gruppe !== 'haupt'); teile.push({ ...t, gruppe: id, gramm: t.gramm / f }); }
          // Steht etwas im Namen, das nicht mehr auf dem Teller liegt, heißt der Teller nach seinen Teilen
          if (!name && vorher.some((n) => eigen.includes(n) && !teile.some((x) => x.name === n))) { eigen = ''; input.value = ''; }
          if (da < 0 && id === 'haupt') symbol = 'teller';
          mengen(); sage(); zeichneChips(); rechne();
        };
        const zeichneChips = () => {
          const bekannt = Object.values(BAUSTEINE).filter((b) => b.gruppe === id), fremd = hier().filter((t) => !bekannt.some((b) => b.name === t.name));
          chips.replaceChildren(...[...fremd, ...bekannt.map((b) => teilVon(b.id))].map((t) => { const b = knopf('a-chip', t.name, () => nimm(t)); b.setAttribute('aria-pressed', String(hier().some((x) => x.name === t.name))); return b; }),
            (() => { const b = knopf('a-chip t-suche', zeichen('lupe'), () => oeffneSuche(z, { titel: text, art: 'gericht', beiWahl: (t) => nimm({ gruppe: id, name: t.name, ...(t.zutat ? { zutat: t.zutat } : { code: t.code }), gramm: startGramm(z.stueckInfo(t)) }) })); b.setAttribute('aria-label', `${text} suchen`); return b; })());
        };
        mengen(); sage(); zeichneChips(); return { g, mengen };
      });
      gruppen.append(...alle.map((x) => x.g)); baueGanz(); rechne();
      const bild = foto(karte).name ? [bildFeld(karte, 'x-bild')] : [];
      box.append(...bild, ...(name ? [feld] : []), werte, ganz, gruppen, schalter({ name: 'Mahlzeit speichern', wert: merke, beiAenderung: (an) => { merke = an; } }), ...(woche ? [schalter({ name: woche, wert: false, beiAenderung: (an) => { jede = an; } })] : []), ja);
    } });
  }
}

/** Nicht gefunden: aus Teilen bauen. Was im Namen zu erkennen ist, liegt schon auf dem Teller. */
export const baueSelbst = (z, text, mehr) => oeffneTeller(z, { titel: text ? text[0].toLocaleUpperCase('de-DE') + text.slice(1) : '', teile: teileAus(text), name: true, merken: !!text, ...mehr });

/**
 * Foto über die Claude-App: Frage kopieren, dort mit dem Foto senden, Antwort einfügen. Danach geht der Teller zum Prüfen auf.
 * @param {{text?: string}} p text: wonach gesucht wurde; alles andere wie oeffneTeller
 */
export function oeffneFoto(z, { text = '', ...mehr }) {
  oeffneBlatt({ titel: 'Foto', fuelle: (box, zu) => {
    const fehler = el('p', 'ob-fehler'); fehler.setAttribute('role', 'alert'); fehler.hidden = true;
    const sage = (t) => { fehler.textContent = t; zeig(fehler, true); };
    const ta = el('textarea'), feld = el('label', 'feld g-zub t-antwort'); ta.rows = 4; ta.setAttribute('aria-label', 'Antwort von Claude'); ta.placeholder = 'Antwort'; feld.append(ta);
    const lies = (t) => {
      const r = liesAntwort(t); if (!r) { sage('Das ist keine lesbare Antwort. Bitte kopiere sie ganz.'); return; }
      zeig(fehler, false); zu(); oeffneTeller(z, { titel: text || r.name, teile: r.teile, name: true, merken: true, ...mehr });
    };
    ta.addEventListener('input', () => { if (ta.value.includes('}')) lies(ta.value); });
    const schritt = (n, e) => { const r = el('div', 't-schritt'); r.append(el('span', 't-nr', String(n)), e); return r; };
    const kopiere = knopf('knopf', 'Frage kopieren', async () => {
      try { await navigator.clipboard.writeText(frage(text)); } catch { sage('Kopieren hat nicht geklappt.'); return; }
      zeig(fehler, false); kopiere.replaceChildren(zeichen('haken'), ' Kopiert'); kopiere.classList.add('zweit');
    });
    const claude = el('a', 'knopf zweit r-original', 'Claude öffnen'); claude.href = 'https://claude.ai/new'; claude.target = '_blank'; claude.rel = 'noopener noreferrer';
    const einfuegen = knopf('knopf zweit', 'Antwort einfügen', async () => { let t = ''; try { t = await navigator.clipboard.readText(); } catch { ta.focus(); return; } if (!t.trim()) { sage('Die Zwischenablage ist leer.'); return; } lies(t); });
    box.append(schritt(1, kopiere), schritt(2, claude), schritt(3, einfuegen), feld, fehler);
  } });
}
