// Zustand der App nach dem Onboarding: lädt Daten, hält Tage, Töpfe und Mitesser, rechnet und speichert.
// Die Oberfläche liest über die Sichten, ändert nur über die Aktionen und zeichnet neu, wenn beiAenderung ruft.
import { baueDb } from '../kern/naehrwerte.js';
import { schritte, titel, werteVon, varianten, zutatPasst } from '../kern/gerichte.js';
import { haeufig, letzteMenge, mahlzeiten, passtDazu } from '../kern/kombi.js';
import { alsEntwurf, AUSWAERTS, baueGericht, ergaenzeDb, OFF_FELDER, istLink, produktAusOff, produkteAusSuche, stimmig, suchAdresse, suche, zutatAusBls, zutatAusProdukt } from '../kern/eigenes.js';
import { ablauf, bedarf, buche, fehlt, haltbar, MAERKTE, mengenVon, nameVon, reste, schluessel, zutatVon } from '../kern/einkauf.js';
import { AMINO, baueNaehrstoffe } from '../kern/naehrstoffe.js';
import { baueLernen } from '../kern/lernen.js';
import { baueSicherung, kuerze, pruefe, sicherungFaellig, TEILE } from '../kern/sicherung.js';
import { komponente } from '../kern/naehrwerte.js';
import { alsDatum, erstellePlaner, neuerTag, plaetzeFuer, plusTage, tageZwischen, wochentag } from '../kern/plan.js';
import { KLEINES, sucheTeller, tellerWerte, VORLAGEN } from '../kern/teller.js';
import { beginn, istVorbei } from '../kern/tageszeit.js';
import { planeTempi } from '../kern/bedarf.js';
import { liste, neuerPlan, schaetze, stand, trend } from '../kern/gewicht.js';
import { berechneZiele, kernProfil } from './profil.js';
import { liesRezept, ordneZu, schaetzePortionen } from '../kern/rezepttext.js';
import { FILTER_LEER, GERAETE, GERAETE_START, preisVon, sucheGerichte } from '../kern/alltag.js';
import { lies, schreibe, tausche } from './speicher.js';

const DATEIEN = ['fruehstueck', 'fleisch', 'vegetarisch', 'fisch_kalt_snacks', 'fruehstueck2', 'schnell', 'onepot', 'ofen_und_klassiker', 'kitchen_stories', 'klassiker', 'italien', 'asien', 'indien', 'griechenland', 'mexiko_orient_usa', 'fruehstueck3', 'snacks2'];
let quelle = null;
const json = async (pfad) => {
  const a = await fetch(new URL(pfad, import.meta.url));
  if (!a.ok) throw new Error(`${pfad}: ${a.status}`);
  return a.json();
};
function ladeQuelle() {
  quelle ??= Promise.all([json('../daten/lebensmittel.json'), json('../daten/garfaktoren.json'), json('../gerichte/zutaten.json'), json('../daten/referenzwerte.json'), json('../daten/synergien.json'), ...DATEIEN.map((d) => json(`../gerichte/${d}.json`))])
    .then(([l, g, vorrat, referenz, synergien, ...listen]) => ({ db: baueDb(l, g), vorrat, referenz, synergien, gerichte: listen.flat() }))
    .catch((f) => { quelle = null; throw f; });
  return quelle;
}
const SCHLUESSEL = ['tage', 'toepfe', 'mitesser', 'geschmack', 'protokoll', 'zuhause', 'einkauf', 'eigene', 'lernen', 'filter', 'wuensche', 'gewicht', 'gemerkt'];
const kopie = (x) => JSON.parse(JSON.stringify(x));
const neueId = (vor) => `${vor}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

/** Zutaten eines Gerichts für die Wahl des Fotos */
const haupt = (g) => varianten(g)[0].komponenten.filter((x) => x.standard > 0).map((x) => x.zutat);
/** Prüft eine Datei gegen die mitgelieferten Daten. */
export async function pruefeDatei(inhalt) { const q = await ladeQuelle(); return pruefe(inhalt, { gerichte: q.gerichte, vorrat: q.vorrat, hatCode: (c) => q.db.index.has(c) }); }
/** Schreibt eine geprüfte Sicherung in einem Zug: ganz oder gar nicht. */
export const ersetzeAlles = ({ profil, daten }) => tausche({ profil, ...Object.fromEntries(Object.keys(TEILE).map((k) => [k, daten[k]])) }, ['profilEntwurf']);

/** Lädt alles und liefert das Zustandsobjekt. profil ist das fertige Profil mit ziele. */
export async function ladeZustand(profil) {
  const q = await ladeQuelle();
  const [tage, toepfe, mitesser, geschmack, protokoll, zuhause, einkauf, eigene, lernen, filter, wuensche, gewicht, gemerkt] = await Promise.all(SCHLUESSEL.map(lies));
  const s = {
    tage: tage || {}, toepfe: toepfe || [], mitesser: mitesser || [], geschmack: geschmack || {}, protokoll: protokoll || [],
    zuhause: zuhause || {}, einkauf: { tage: 3, gekauft: {}, eintraege: [], ...einkauf }, eigene: { gerichte: [], zutaten: {}, produkte: {}, ...eigene }, lernen: { aus: [], seit: null, anpassung: null, gesichert: null, ...lernen }, filter: filter || {}, wuensche: wuensche || [], gemerkt: gemerkt || [],
    gewicht: { eintraege: {}, plan: null, spaeter: null, ...gewicht },
  };
  // Eigene Zutaten und Gerichte liegen neben den mitgelieferten
  let vorrat, gerichte;
  const mischeEigenes = () => {
    ergaenzeDb(q.db, Object.values(s.eigene.produkte));
    vorrat = { ...q.vorrat, zutaten: { ...q.vorrat.zutaten, ...s.eigene.zutaten } };
    gerichte = [...q.gerichte, ...s.eigene.gerichte];
  };
  mischeEigenes();
  const hoerer = new Set();
  let heute = alsDatum(new Date()), datum = heute, platzId = null, stapelMerker = null, rueck = null, uhr = 0, gelernt = null, zu = false, basis = null;
  s.protokoll = kuerze(s.protokoll, heute);
  /** Gelerntes; nach jedem neuen Eintrag im Protokoll frisch */
  const lerne = () => (gelernt ??= baueLernen({ protokoll: s.protokoll, gerichte, vorrat, heute, seit: s.lernen.seit, aus: s.lernen.aus, regeln: s.lernen.anpassung?.regeln || [] }));
  const neuerPlaner = () => erstellePlaner({ db: q.db, vorrat, gerichte, profil, mitesser: s.mitesser, naehrstoffe: baueNaehrstoffe({ db: q.db, vorrat, referenz: q.referenz, synergien: q.synergien }) });
  let planer = neuerPlaner();

  const tag = (d = datum) => (s.tage[d] ??= neuerTag(profil, d));
  const platz = (id = platzId, d = datum) => tag(d).plaetze.find((p) => p.id === id);
  const istSnack = (id) => /^snack\d*$/.test(id || '');
  /** 'snacks' steht für die Liste aller Snacks. Wird dort etwas eingetragen, nimmt es den ersten freien Platz oder einen neuen. */
  const SNACKS = 'snacks';
  const freierSnack = (d) => tag(d).plaetze.find((p) => istSnack(p.id) && (p.status === 'offen' || p.karte?.fremd?.art === 'aus'))?.id ?? planer.snackDazu(tag(d));
  const echterPlatz = (id, d = datum) => (id === SNACKS ? freierSnack(d) : id);
  /** Zutaten, die zu Hause oder in gewählten Mahlzeiten ab heute vorkommen */
  const daSet = () => new Set([...Object.keys(s.zuhause).map(zutatVon), ...Object.values(s.tage).filter((t) => t.datum >= heute).flatMap((t) => t.plaetze.filter((p) => p.status === 'gewaehlt' && p.karte?.gramm).flatMap((p) => Object.keys(p.karte.gramm).filter((x) => p.karte.gramm[x] > 0)))]);
  const k = (d = datum) => ({
    reste: reste(s.zuhause, vorrat, heute), da: daSet(), kauftag: heute, haltbar: (id) => haltbar(id, vorrat.zutaten[id]),
    toepfe: s.toepfe, tage: s.tage, geschmack: s.geschmack, vorliebe: lerne().vorliebe,
    filter: filterAm, zuHause: (id) => [id, `${id}|lf`].reduce((m, x) => m + (s.zuhause[x] ? s.zuhause[x].gramm ?? Infinity : 0), 0), budget: profil.budget || null, preis,
    verlauf: Object.values(s.tage).filter((t) => Math.abs(tageZwischen(t.datum, d)) <= 4).flatMap((t) => t.plaetze.filter((p) => p.karte?.gericht && p.status !== 'offen').map((p) => ({ datum: t.datum, gericht: p.karte.gericht }))),
  });
  /** Filter eines Tages: das Übliche aus dem Profil, für den Tag geändert */
  const filterAm = (d) => ({ ...FILTER_LEER, onepot: !!profil.onepot, ...s.filter[d] });
  const preis = (id) => preisVon(id, vorrat.zutaten[id], s.einkauf.preise);
  const sichere = () => {
    clearTimeout(uhr); if (zu) return; // nach dem Laden einer Sicherung nichts mehr überschreiben
    uhr = setTimeout(speichere, 150);
  };
  /** Schreibt den ganzen Stand in einem Zug, damit nie halbe Stände liegen bleiben. Klappt es nicht, erfährt es die Oberfläche. */
  const nichtGespeichert = (f) => { console.error('Nicht gespeichert', f); window.dispatchEvent(new CustomEvent('nutri-nicht-gespeichert', { detail: () => { sichereProfil(); sichere(); } })); };
  const speichere = () => { clearTimeout(uhr); uhr = 0; if (!zu) tausche(Object.fromEntries(SCHLUESSEL.map((n) => [n, s[n]]))).catch(nichtGespeichert); };
  // iOS hält Zeitgeber an, sobald die App in den Hintergrund geht: Ausstehendes sofort schreiben
  const sofort = () => { if (uhr) speichere(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) sofort(); }); window.addEventListener('pagehide', sofort);
  const merke = (art, mehr = {}) => { s.protokoll.push({ zeit: new Date().toISOString(), art, datum, platz: platzId, ...mehr }); gelernt = null; };
  const schmeckt = (gericht, n) => { s.geschmack[gericht] = Math.max(-5, Math.min(5, (s.geschmack[gericht] || 0) + n)); };
  const merkeRueck = () => { rueck = kopie({ tage: s.tage, toepfe: s.toepfe, geschmack: s.geschmack, gemerkt: s.gemerkt, datum, platzId }); };

  const melde = (grund, stapelBleibt = null) => {
    stapelMerker = stapelBleibt; sichere(); for (const h of hoerer) h(grund); };
  /** Rechnet den Tag neu. ohne: Platz, dessen Vorschlag stehen bleibt. */
  const rechne = (ohne = null) => { if (datum >= heute) planer.schlageVor(tag(), k(), ohne); else tag(); }; // Vergangenes bekommt keine Vorschläge
  const vorbei = (id) => datum === heute && istVorbei(id, new Date().getHours());
  const istAus = (p) => p.karte?.fremd?.art === 'aus';
  /** Nächste Mahlzeit, die noch zu planen ist. Was heute schon vorbei ist, zählt nicht. */
  const naechster = () => tag().plaetze.find((p) => p.status === 'offen' && !vorbei(p.id));
  const ersterOffener = () => (naechster() || tag().plaetze.find((p) => p.status === 'gewaehlt' && !istAus(p) && !vorbei(p.id)) || tag().plaetze.find((p) => p.status === 'gewaehlt' && !istAus(p)) || tag().plaetze[0]).id;

  // ---------- Wunschessen ----------
  const wunschKarte = (w) => ({ ...kopie(w.karte), wunsch: w.id, fest: true });
  /** Trägt Wiederkehrendes in die nächsten 14 Tage ein. Jeder Platz wird höchstens einmal belegt (p.ohne), damit Freigegebenes frei bleibt. */
  const tragEin = () => {
    for (const w of s.wuensche) for (let i = 0; i < 14; i++) {
      const d = plusTage(heute, i); if (wochentag(d) !== w.wochentag || d < w.seit) continue;
      if (!s.tage[d] && !istSnack(w.platz) && !plaetzeFuer(profil).some((p) => p.id === w.platz)) continue;
      // Ein Snack bekommt irgendeinen freien Platz, aber je Tag nur einmal und nicht wieder, wenn er gelöscht wurde
      const frei = istSnack(w.platz) && w.karte.fremd?.art !== 'aus';
      if (frei && (tag(d).ohne?.includes(w.id) || tag(d).plaetze.some((x) => x.ohne === w.id))) continue;
      const p = tag(d).plaetze.find((x) => x.id === (frei ? freierSnack(d) : w.platz)); if (!p || p.status !== 'offen' || p.ohne === w.id) continue;
      Object.assign(p, { status: 'gewaehlt', karte: wunschKarte(w), ohne: w.id, topf: null, gast: null, hand: null, gebucht: null });
      planer.saeubere(tag(d), k(d)); if (p.karte) tagMitMengen(d);
    }
  };
  const bereite = () => {
    mischeEigenes(); gelernt = null;
    planer = neuerPlaner();
    for (const t of Object.values(s.tage)) if (tageZwischen(heute, t.datum) >= 0) planer.saeubere(t, k());
    for (const d of Object.keys(s.filter)) if (d < heute) delete s.filter[d];
    tragEin(); rechne();
    if (platzId !== SNACKS && !tag().plaetze.some((p) => p.id === platzId)) platzId = ersterOffener();
  };

  // ---------- Gewicht ----------
  const sichereProfil = () => { if (!zu) schreibe('profil', profil).catch(nichtGespeichert); };
  const planWochen = () => { if (profil.ziel !== 'abnehmen') return null; try { return planeTempi({ profil: kernProfil(profil), zielgewicht: profil.zielgewicht }).find((x) => x.id === profil.tempoId)?.wochen ?? null; } catch { return null; } };
  /** Neuer Plan nach dem Anlegen oder Ändern des Profils. Was über den Verbrauch schon bekannt ist, bleibt. */
  const richtePlan = () => {
    const g = s.gewicht; if (g.plan && g.plan.von === (profil.angelegt ?? null)) return;
    const seit = profil.angelegt ? [alsDatum(new Date(profil.angelegt)), heute].sort()[0] : heute, versatz = g.plan ? Math.max(-600, Math.min(600, schaetze(g.plan, g.eintraege, heute).versatz)) : 0, bisher = trend(g.eintraege, seit);
    if (bisher === null || Math.abs(bisher - profil.gewicht) > 0.15) g.eintraege[seit] = profil.gewicht;
    g.plan = { ...neuerPlan({ profil: kernProfil(profil), datum: seit, wochen: planWochen(), versatz }), von: profil.angelegt ?? null }; g.spaeter = null;
  };
  let gewichtMerker = null; const gewichtStand = () => (gewichtMerker ??= stand({ plan: s.gewicht.plan, eintraege: s.gewicht.eintraege, heute, spaeter: s.gewicht.spaeter }));

  // ---------- Vorrat beim Kochen ----------
  /** Zieht ab, was gekocht wurde, und merkt sich den Abzug zum Zurücknehmen. Ein Topf wird nur einmal abgezogen. */
  const ziehAb = (p) => {
    const t = p.topf ? s.toepfe.find((x) => x.id === p.topf) : null, ort = t || p;
    if (p.karte.fremd || ort.gebucht) return;
    const ab = {};
    for (const [key, g] of Object.entries(mengenVon(planer, p, p.id, k()))) { const d = buche(s.zuhause, key, -g, heute); if (d) ab[key] = -d; }
    ort.gebucht = ab;
  };
  const gibZurueck = (p) => {
    const t = p.topf ? s.toepfe.find((x) => x.id === p.topf) : null, ort = t || p;
    if (!ort.gebucht || (t && Object.values(s.tage).some((x) => x.plaetze.some((y) => y !== p && y.topf === t.id && y.status === 'gegessen')))) return;
    for (const [key, g] of Object.entries(ort.gebucht)) buche(s.zuhause, key, g, heute);
    ort.gebucht = null;
  };

  // ---------- Einkauf ----------
  const tagMitMengen = (d) => { const t = s.tage[d]; if (t && t.plaetze.some((p) => p.status === 'gewaehlt' && !p.karte.fremd)) planer.rechneMengen(t, k(d)); };
  const zeitraum = () => Array.from({ length: s.einkauf.tage }, (_, i) => plusTage(heute, i));
  const raeumeEinkauf = () => {
    for (const [key, g] of Object.entries(s.einkauf.gekauft)) if (g.datum !== heute) delete s.einkauf.gekauft[key];
    s.einkauf.eintraege = s.einkauf.eintraege.filter((e) => !e.fertig || e.fertig === heute);
  };
  const einkaufsPosten = () => {
    for (const d of zeitraum().slice(1)) tagMitMengen(d);
    return fehlt(bedarf(planer, k(), heute, s.einkauf.tage), s.zuhause, vorrat);
  };

  // ---------- Eigenes ----------
  const nimmZutat = ({ id, zutat }) => { if (!vorrat.zutaten[id]) { s.eigene.zutaten[id] = zutat; mischeEigenes(); } return id; };
  const werteFuer = (zutat, gramm, garart) => komponente(q.db, { code: vorrat.zutaten[zutat].code, gramm, garart }).werte;

  /** Auswärtiges auf der Karte: ein Teller aus Teilen oder ein einzelnes Lebensmittel {code|zutat, gramm} */
  const fremdVon = ({ titel, symbol = 'teller', gramm, code, zutat, teile, frei }) => {
    const l = (teile || [{ gruppe: 'haupt', name: titel, ...(zutat ? { zutat } : { code }), gramm }]).map((t) => ({ ...kopie(t), gramm: Math.round(t.gramm) }));
    return { art: !teile && zutat ? 'produkt' : 'auswaerts', titel, symbol, ...(frei ? { frei: true } : {}), gramm: l.reduce((n, t) => n + t.gramm, 0), werte: tellerWerte(q.db, l, 1, (id) => vorrat.zutaten[id]?.code), teile: l };
  };
  /** Dasselbe Lebensmittel, ob als Zutat oder aus der Tabelle gewählt */
  const teilKey = (t) => t.code || vorrat.zutaten[t.zutat]?.code || null;
  const gegessenes = () => mahlzeiten(s.tage, teilKey);
  const AUS = { art: 'aus', titel: 'Ausgelassen', symbol: '', gramm: 0, werte: { kcal: 0, eiweiss: 0, fett: 0, kh: 0, ballaststoffe: 0 } };
  /** Nach einer Änderung an einem anderen Tag: dort neu rechnen und hier auch */
  const rechneNach = (d) => { if (d !== datum && d >= heute) tagMitMengen(d); rechne(); };
  /** Nach dem Eintragen: bei den Snacks bleiben, sonst weiter zur nächsten Mahlzeit. Andere Tage ändern die Ansicht nicht. */
  const weiterNach = (id, d) => { if (d === datum) platzId = istSnack(id) ? SNACKS : ersterOffener(); };

  // ---------- Gemerktes und Ansehen ----------
  const schluesselVon = (c) => c.topf || c.gericht;
  /** Karten der angegebenen Schlüssel für diesen Platz, auch wenn sie hier weggelegt sind */
  const kartenVon = (schluessel) => { const p = platz(), weg = p?.weg; if (!schluessel.length || p?.status !== 'offen') return []; p.weg = []; try { const l = planer.stapel(tag(), platzId, k(), new Set(schluessel)); return schluessel.map((x) => l.find((c) => schluesselVon(c) === x)).filter(Boolean); } finally { p.weg = weg; } };
  const vergiss = (schluessel) => { s.gemerkt = s.gemerkt.filter((x) => x !== schluessel); };
  /** Wer nur geblättert hat, bekommt seine Wahl zurück (p.alt) */
  const stelleZurueck = () => { let n = 0; for (const t of Object.values(s.tage)) for (const p of t.plaetze) if (p.alt) { if (p.status === 'offen') { Object.assign(p, { status: 'gewaehlt' }, p.alt); n++; } delete p.alt; } return n; };
  const legeOben = (c, rest) => { planer.legeVor(platz(), c); planer.rechneMengen(tag(), k()); return [c, ...rest]; };

  const stapel = () => (stapelMerker ??= datum >= heute && platz()?.status === 'offen' ? planer.stapel(tag(), platzId, k()) : []);
  // ---------- Bilanz ----------
  /** Ein Tag zum Ansehen. Vergangenes ohne Vorschläge, die nie gegessen wurden, Kommendes mit frischen Vorschlägen. */
  const sichtTag = (d) => {
    if (d < heute) { const t = s.tage[d]; return t ? { ...t, plaetze: t.plaetze.map((p) => (p.status === 'offen' ? { ...p, karte: null, topf: null } : p)) } : neuerTag(profil, d); }
    const t = tag(d); if (d !== datum && t.plaetze.some((p) => !p.karte)) planer.schlageVor(t, k(d)); return t;
  };
  /** Woraus die Zahlen bestehen: bis heute das Gegessene, solange noch nichts gegessen ist und an kommenden Tagen das Geplante */
  const grundTag = (d) => { const t = sichtTag(d); return d <= heute && t.plaetze.some((p) => p.status === 'gegessen') ? { ...t, ohnePuffer: true, plaetze: t.plaetze.filter((p) => p.status === 'gegessen') } : t; };
  const mitWert = (l, d) => l.map((x) => ({ ...x, wert: d <= heute ? x.stand : x.plan }));
  /** Montag bis Sonntag der Woche, in der d liegt */
  const wocheVon = (d) => { const mo = plusTage(d, -((wochentag(d) + 6) % 7)); return [0, 1, 2, 3, 4, 5, 6].map((n) => plusTage(mo, n)); };
  const eiweissInfo = (e) => ({ score: e.score, limitierend: e.limitierend ? AMINO[e.limitierend] : null, aminos: Object.entries(e.quoten).map(([id, wert]) => ({ id, name: AMINO[id], wert })).sort((a, b) => a.wert - b.wert) });
  const karteInfo = (karte, { gast, topf }) => ({ ...planer.beschreibe(karte, { gast, topf }, k()), topf: topf || null, gegart: karte.gegart ?? null, anders: topf ? [] : planer.unterschied(karte, gast) });

  const z = {
    // ---------- Sichten (nur lesen) ----------
    get datum() { return datum; },
    get heute() { return heute; },
    /** Gewählter Platz. 'snacks' ist die Liste; ein einzelner Snack steht nur vorn, solange dafür gewischt wird. */
    get platzId() { return istSnack(platzId) && platz()?.status !== 'offen' ? SNACKS : platzId; },
    get profil() { return profil; },
    get mitesser() { return s.mitesser; },
    get kannZurueck() { return rueck !== null; },
    /** Plätze des Tages: [{id, name, status, titel|null, gast, topf}] */
    plaetze: (d = datum) => (s.tage[d] ? s.tage[d].plaetze.map((p) => ({ id: p.id, name: planer.plaetze.get(p.id).name, status: p.status, gast: p.gast, topf: p.topf, fest: !!p.karte?.fest && p.status !== 'offen', titel: p.karte && p.status !== 'offen' ? karteInfo(p.karte, p).titel : null, bild: p.karte && p.status !== 'offen' ? karteInfo(p.karte, p) : null })) : plaetzeFuer(profil).map((p) => ({ id: p.id, name: p.name, status: 'offen', gast: null, topf: null, fest: false, titel: null, bild: null }))),
    /** Alle Snacks eines Tages ohne Ausgelassenes: [{id, status, fremd, titel, kcal, bild}] */
    snacks: (d = datum) => (s.tage[d]?.plaetze || []).filter((p) => istSnack(p.id) && p.karte && p.karte.fremd?.art !== 'aus' && (d >= heute || p.status !== 'offen')).map((p) => { const i = karteInfo(p.karte, p); return { id: p.id, status: p.status, fremd: !!p.karte.fremd, titel: i.titel, kcal: i.werte.kcal, bild: i }; }),
    /** Nimmt einen Snack heraus, der Rest des Tages gleicht aus */
    loescheSnack(id, d = datum) {
      const t = tag(d), p = platz(id, d); if (!p) return; merkeRueck();
      if (p.status === 'gegessen') gibZurueck(p); if (p.ohne) t.ohne = [...(t.ohne || []), p.ohne];
      if (p.status === 'offen' && !t.dazu?.includes(id)) { z.lassAus(id, d); platzId = SNACKS; melde('snack'); return; } // Vorschlag aus dem Plan: heute keinen
      planer.snackWeg(t, id); merke('snack_weg', { datum: d, platz: id }); rechneNach(d); if (d === datum) platzId = SNACKS; melde('snack');
    },
    /** Vergangene Tage, neueste zuerst: [{datum, kcal, ziel, plaetze}]. Offenes steht mit drin, damit man es nachtragen kann. */
    vergangen: (n) => Array.from({ length: n }, (_, i) => plusTage(heute, -1 - i)).filter((d) => d >= z.fruehester).map((d) => ({ datum: d, kcal: z.bilanzKcal(d), ziel: profil.ziele.kcal, plaetze: z.plaetze(d) })),
    bilanzKcal: (d) => planer.uebersicht(sichtTag(d), k(d)).stand.kcal,
    /** Erster Tag mit Einträgen, mindestens eine Woche zurück */
    get fruehester() { return [plusTage(heute, -7), ...Object.values(s.tage).filter((t) => t.plaetze.some((p) => p.status !== 'offen')).map((t) => t.datum)].sort()[0]; },
    /** {ziele, plan, stand, puffer, imRahmen}; plan enthält Vorschläge und Puffer, stand nur Gegessenes */
    uebersicht: () => planer.uebersicht(datum < heute ? sichtTag(datum) : tag(), k()),
    /** Oberste n Karten des offenen Platzes, fertig beschrieben */
    karten: (n = 3) => stapel().slice(0, n).map((c) => ({ ...karteInfo(c, { gast: platz().gast, topf: c.topf }), schluessel: c.topf || c.gericht, gewaehlt: !!platz().alt && schluesselVon(platz().alt.topf ? platz().alt : platz().alt.karte) === schluesselVon(c) })),
    /** Gemerkte Gerichte, die auf diesen Platz passen, zuletzt gemerkte zuerst */
    gemerkte: () => { if (datum < heute) return []; const oben = stapel()[0]; return kartenVon(s.gemerkt).filter((c) => !oben || schluesselVon(c) !== schluesselVon(oben)).slice(0, 4).map((c) => ({ ...karteInfo(c, { gast: platz().gast, topf: c.topf }), schluessel: schluesselVon(c) })); },
    /** Belegter Platz oder oberste Karte mit allem fürs Rezept */
    rezept: (id = platzId, d = datum) => {
      const p = platz(id, d);
      if (!p?.karte) return null;
      const info = karteInfo(p.karte, p), t = p.topf ? s.toepfe.find((x) => x.id === p.topf) : null, gastId = t ? t.gast : p.gast;
      if (p.karte.fremd) return { ...info, platz: id, status: p.status, gast: null, gastName: null, hand: {}, varianteId: null, zutaten: [], gewuerze: [], schritte: [], vorkochen: false, topfInfo: null };
      const da = new Set([...info.vorhanden]);
      return {
        ...info, portion: t ? null : Math.round(planer.portion(p.karte, p.gast)), kosten: profil.budget ? planer.kosten(p, k(d)) : null, kombinationen: planer.kombinationen(p, k(d)).map((x) => ({ ...x, mehr: planer.erklaere(x) })), platz: id, status: p.status, gast: gastId, gastName: gastId ? (s.mitesser.find((m) => m.id === gastId)?.name ?? 'Gast') : null, hand: p.hand || {}, varianteId: p.karte.variante,
        gastTeller: planer.gastTeller(p, id, k(d)), zutaten: planer.zutaten(p, id, k(d)), gewuerze: planer.gewuerze(p.karte.gericht, gastId), schritte: schritte(planer.gericht(p.karte.gericht), da), quelle: planer.gericht(p.karte.gericht).quelle || null,
        vorkochen: info.mealprep.tage > 0, topfInfo: t ? { ...planer.topfStand(t, s.tage), id: t.id, portionen: t.portionen, gekocht: t.gekocht, gewogen: t.gewogen, geschaetzt: Math.round(t.schaetz.ich + t.schaetz.gast), kochtag: t.gekocht === d, mindestens: Object.values(s.tage).flatMap((x) => x.plaetze).filter((x) => x.topf === t.id && x.status !== 'offen').length } : null,
      };
    },
    /** Töpfe mit freien Portionen: [{id, titel, frei, portion g, bis, einfrieren, bild}] */
    boxen: () => s.toepfe.map((t) => ({ t, st: planer.topfStand(t, s.tage) })).filter((x) => x.st.frei > 0 && planer.topfGeht(x.t, heute) !== 'nein' || (x.st.frei > 0 && tageZwischen(heute, x.t.gekocht) > 0)).map(({ t, st }) => {
      const i = planer.beschreibe({ gericht: t.gericht, variante: t.variante, gegart: st.portion }, { topf: t.id }, k());
      return { id: t.id, titel: i.titel, frei: st.frei, portion: Math.round(st.portion), bis: st.bis, einfrieren: t.einfrieren, bild: i };
    }),
    /** 'ja' | 'frost' | 'nein' für eine Box an einem Tag */
    boxGeht: (topfId, d) => { const t = s.toepfe.find((x) => x.id === topfId); return t ? planer.topfGeht(t, d) : 'nein'; },

    // ---------- Aktionen ----------
    beiAenderung(f) { hoerer.add(f); return () => hoerer.delete(f); },
    waehleTag(d) { stelleZurueck(); datum = d; platzId = null; stapelMerker = null; tag(); rechne(); platzId = ersterOffener(); melde('tag'); },
    waehlePlatz(id) { if (stelleZurueck()) rechne(); platzId = id; stapelMerker = null; melde('platz'); },
    /** Womit die App beginnt: die nächste Mahlzeit von heute oder, wenn heute nichts mehr kommt, morgen */
    beginne() {
      stelleZurueck(); const id = beginn(tag(heute).plaetze.filter((p) => !istAus(p)), new Date().getHours());
      datum = id ? heute : plusTage(heute, 1); stapelMerker = null; tag(); rechne(); platzId = id || ersterOffener(); melde('tag');
    },
    /** Öffnet den Kartenstapel eines Platzes. Das Gewählte liegt oben und bleibt gewählt, bis etwas anderes genommen wird. */
    blaettere(id) {
      stelleZurueck(); platzId = id; stapelMerker = null; const p = platz();
      if (p.status !== 'gewaehlt' || p.karte.fremd) { rechne(); melde('platz'); return; }
      rueck = null; p.alt = { karte: p.karte, topf: p.topf, gast: p.gast, hand: p.hand }; const war = p.topf || p.karte.gericht;
      Object.assign(p, { status: 'offen', karte: null, hand: null, gast: p.topf ? null : p.gast, topf: null }); rechne();
      const [c] = kartenVon([war]), oben = c && { ...c, ...p.alt.karte }; if (c) planer.legeVor(p, oben); // die Mengen bleiben, wie sie gewählt waren
      melde('platz', c ? [oben, ...stapel().filter((x) => schluesselVon(x) !== war)] : null);
    },
    /** Seite verlassen, ohne zu wählen */
    beendeBlaettern() { if (stelleZurueck()) { rechne(); stapelMerker = null; sichere(); } },
    /** Gemerktes wieder nach oben holen */
    hole(schluessel) {
      const [c] = kartenVon([schluessel]); if (!c) return; merkeRueck(); vergiss(schluessel); const p = platz(); p.weg = p.weg.filter((x) => x !== schluessel);
      melde('weg', legeOben(c, stapel().filter((x) => schluesselVon(x) !== schluessel)));
    },
    /** Karte nehmen; sie wird gewählt, der Rest des Tages rechnet neu, weiter geht es beim nächsten offenen Platz. */
    nimm(schluessel) {
      const c = stapel().find((x) => (x.topf || x.gericht) === schluessel); if (!c) return;
      merkeRueck(); const p = platz(), t = c.topf ? s.toepfe.find((x) => x.id === c.topf) : null;
      planer.legeVor(p, c); p.status = 'gewaehlt'; p.hand = null; if (t) p.gast = t.gast;
      if (p.alt && (p.alt.topf || p.alt.karte.gericht) === schluessel) Object.assign(p, p.alt); delete p.alt; vergiss(schluessel);
      merke('genommen', { gericht: c.gericht, variante: c.variante, topf: c.topf || null }); if (!t) schmeckt(c.gericht, 1);
      rechne(); const weiter = naechster(); if (weiter) platzId = weiter.id;
      melde('genommen');
    },
    /** Karte weglegen. art 'nein' = mag ich nicht, 'gemerkt' = beiseite, jederzeit zurückzuholen. */
    lege(schluessel, art) {
      const c = stapel().find((x) => (x.topf || x.gericht) === schluessel); if (!c) return;
      merkeRueck(); const p = platz(); p.weg.push(schluessel); vergiss(schluessel); if (art === 'gemerkt') s.gemerkt = [schluessel, ...s.gemerkt].slice(0, 12); else if (!c.topf) schmeckt(c.gericht, -1);
      if (p.alt && (p.alt.topf || p.alt.karte.gericht) === schluessel) delete p.alt;
      merke(art, { gericht: c.gericht, topf: c.topf || null });
      const rest = stapel().filter((x) => x !== c); // Reihenfolge bleibt, damit wirklich die Karte kommt, die darunter lag
      planer.legeVor(platz(), rest[0] || null); planer.rechneMengen(tag(), k()); melde('weg', rest);
    },
    /** Alle weggelegten Karten dieses Platzes wieder zeigen */
    vonVorn() { platz().weg = []; rechne(); melde('platz'); },
    /** Letzte Wahl oder letztes Weglegen rückgängig */
    zurueck() {
      if (!rueck) return;
      s.tage = rueck.tage; s.toepfe.splice(0, Infinity, ...rueck.toepfe); s.geschmack = rueck.geschmack; s.gemerkt = rueck.gemerkt; datum = rueck.datum; platzId = rueck.platzId; rueck = null;
      merke('rueckgaengig'); melde('zurueck');
    },
    /** Gewählte Mahlzeit wieder freigeben. Eine Box wandert zurück in den Vorrat. */
    oeffne(id = platzId) { merkeRueck(); Object.assign(platz(id), { status: 'offen', karte: null, topf: null, gast: null, hand: null }); platzId = id; merke('geoeffnet'); rechne(); melde('platz'); },
    gegessen(id, ja, d = datum) { rueck = null; const p = platz(id, d); if (ja) ziehAb(p); else gibZurueck(p); p.status = ja ? 'gegessen' : 'gewaehlt'; merke(ja ? 'gegessen' : 'nicht_gegessen', { datum: d, platz: id, gericht: p.karte.gericht }); rechneNach(d); if (ja) weiterNach(id, d); melde('gegessen'); },
    setzeVariante(id, variante) { rueck = null; const p = platz(id); p.karte = { ...p.karte, variante, gramm: {} }; p.hand = null; rechne(); melde('rezept'); },
    /** Menge einer Zutat von Hand (g roh, eigene Portion); der Rest des Tages gleicht aus. */
    setzeMenge(id, zutat, gramm) { rueck = null; const p = platz(id); p.hand = { ...p.hand, [zutat]: gramm }; rechne(); melde('menge'); },
    /** Ganze Mahlzeit im gleichen Verhältnis, in % der üblichen Portion. Gerechnet wird immer von den Mengen vor dem ersten Ziehen. */
    setzePortion(id, prozent) {
      rueck = null; const p = platz(id); if (!p.karte?.gramm) return;
      if (!basis || basis.hand !== p.hand) basis = { gramm: { ...p.karte.gramm }, portion: planer.portion(p.karte, p.gast) };
      p.hand = basis.hand = { ...Object.fromEntries(Object.keys(basis.gramm).map((x) => [x, 0])), ...planer.skaliere(p.karte, p.gast, basis.gramm, prozent / basis.portion) }; rechne(); melde('portion');
    },
    /** Teller des Gasts in g fertig. Gilt für dieses Gericht, beim Topf für den ganzen Topf. */
    setzeGast(id, gramm) {
      rueck = null; const p = platz(id), info = planer.gastTeller(p, id, k()); if (!info || !(info.basis > 0)) return;
      const faktor = Math.min(3, Math.max(0.3, gramm / info.basis)), t = p.topf ? s.toepfe.find((x) => x.id === p.topf) : null;
      if (t) planer.setzeGastTopf(t, faktor, id); else p.gastMenge = { gericht: p.karte.gericht, faktor };
      rechne(); melde('menge');
    },
    /** Mitesser setzen oder mit null entfernen. Passt das Gericht nicht für beide, wird der Platz wieder offen. @returns {boolean} true, wenn das Gericht bleibt */
    mitkochen(id, gastId) {
      rueck = null; const p = platz(id); p.gast = gastId; delete p.gastMenge; merke('mitkochen', { platz: id, an: !!gastId }); planer.saeubere(tag(), k());
      const bleibt = !!platz(id).karte; rechne(); if (!bleibt) platzId = id; melde('rezept'); return bleibt;
    },
    /** Für n Portionen kochen, heute eingeschlossen. n = 1 löst den Topf auf. */
    vorkochen(id, n) { rueck = null; planer.kocheVor(tag(), id, n, k(), neueId('t')); merke('vorkochen', { platz: id, portionen: n }); rechne(); melde('rezept'); },
    /** Gewicht des ganzen fertigen Gerichts in g, null = wieder schätzen */
    wiege(topfId, gramm) { rueck = null; s.toepfe.find((t) => t.id === topfId).gewogen = gramm; merke('gewogen', { topf: topfId, gramm }); rechne(); melde('rezept'); },
    /** Gerichte, die sich mindestens zwei Tage halten, passendste zuerst: [{gericht, titel, bild, tage, einfrieren}] */
    vorkochWahl() {
      const gesehen = new Set(), l = [];
      for (const art of ['mittag', 'abend', 'fruehstueck']) {
        if (!tag().plaetze.some((p) => p.id === art)) continue; const t = { ...tag(), plaetze: tag().plaetze.map((p) => (p.id === art ? { ...p, status: 'offen', karte: null, topf: null, gast: null, weg: [] } : p)) };
        for (const c of planer.stapel(t, art, k())) { const g = planer.gericht(c.gericht); if (c.topf || gesehen.has(g.id) || !(g.mealprep.tage >= 2)) continue; gesehen.add(g.id); const bild = karteInfo(c, {}); l.push({ gericht: g.id, titel: bild.titel, bild, tage: g.mealprep.tage, einfrieren: !!g.mealprep.einfrieren }); }
      }
      return l;
    },
    /** Offene Mahlzeiten der nächsten sieben Tage, auf die ein Gericht passt: [{datum, plaetze: [{id, name}]}] */
    vorkochPlaetze(gericht) {
      const g = planer.gericht(gericht), stunde = new Date().getHours();
      return Array.from({ length: 7 }, (_, i) => plusTage(heute, i)).map((d) => ({ datum: d, plaetze: z.plaetze(d).filter((p) => p.status === 'offen' && g.mahlzeit.includes(planer.plaetze.get(p.id).art) && !(d === heute && istVorbei(p.id, stunde))).map((p) => ({ id: p.id, name: p.name })) })).filter((x) => x.plaetze.length);
    },
    /** Einmal kochen, mehrmals essen. ziele: [{datum, id}], das erste ist der Kochtag; extra: Portionen ohne festen Tag. @returns {boolean} */
    planeVor(gericht, ziele, extra = 0) {
      const [a, ...rest] = [...ziele].sort((x, y) => (x.datum < y.datum ? -1 : x.datum > y.datum ? 1 : tag(x.datum).plaetze.findIndex((p) => p.id === x.id) - tag(y.datum).plaetze.findIndex((p) => p.id === y.id))); if (!a) return false;
      stelleZurueck(); merkeRueck(); const t = tag(a.datum), p = platz(a.id, a.datum), weg = p.weg; p.weg = [];
      const c = planer.stapel(t, a.id, k(a.datum), new Set([gericht])).find((x) => !x.topf && x.gericht === gericht); p.weg = weg; if (!c) { rueck = null; return false; }
      planer.legeVor(p, c); p.status = 'gewaehlt'; p.hand = null; planer.rechneMengen(t, k(a.datum));
      const n = 1 + rest.length + extra, topf = n > 1 ? planer.kocheVor(t, a.id, n, k(a.datum), neueId('t')) : null;
      for (const x of rest) planer.legeBox(tag(x.datum), x.id, topf.id, k(x.datum));
      merke('vorkochen', { datum: a.datum, platz: a.id, gericht, portionen: n }); vergiss(gericht); rechne(); melde('box'); return true;
    },
    /** Box auf Tag und Platz legen. @returns {boolean} */
    legeBox(topfId, d, id) { rueck = null; const ok = planer.legeBox(tag(d), id, topfId, k()); if (ok) { merke('box', { datum: d, platz: id, topf: topfId }); rechne(); melde('box'); } return ok; },
    /** Portion vom Tag zurück in den Vorrat */
    nimmBoxZurueck(d, id) { merkeRueck(); Object.assign(platz(id, d), { status: 'offen', karte: null, topf: null, gast: null, hand: null }); rechne(); melde('box'); },
    /** Freie Portionen wegwerfen, Verplantes bleibt */
    leereTopf(topfId) { rueck = null; s.toepfe.find((t) => t.id === topfId).leer = true; merke('weggeworfen', { topf: topfId }); rechne(); melde('box'); },
    /** Mitesser anlegen oder ändern: {id?, name, geschlecht, alter, groesse, gewicht, pal, form, nichtVertragen, nichtMag} @returns {string} id */
    speichereMitesser(m) { const id = m.id || neueId('m'), i = s.mitesser.findIndex((x) => x.id === id); if (i < 0) s.mitesser.push({ ...m, id }); else s.mitesser[i] = { ...m, id }; bereite(); melde('mitesser'); return id; },
    loescheMitesser(id) { const i = s.mitesser.findIndex((x) => x.id === id); if (i < 0) return; s.mitesser.splice(i, 1); for (const t of Object.values(s.tage)) for (const p of t.plaetze) if (p.gast === id && !p.topf && p.status !== 'gegessen') p.gast = null; bereite(); melde('mitesser'); },
    /** Nach Mitternacht oder Rückkehr in die App: stellt auf den neuen Tag */
    pruefeDatum(lange = false) { const n = alsDatum(new Date()); if (n === heute) { if (lange) z.beginne(); return; } const war = datum === heute; heute = n; gewichtMerker = null; tragEin(); if (war || lange) z.beginne(); else melde('tag'); },

    // ---------- Auswärts, Ersatz, Verschieben ----------
    /** [{name, symbol, code, portionen: [klein, mittel, groß] g, kcal: je 100 g}] */
    get auswaerts() { return AUSWAERTS.map((a) => ({ ...a, kcal: Math.round(q.db.index.get(a.code).werte[0]) })); },
    /** Nährwerte einer Menge, für die Vorschau: code (BLS) oder zutat (Id). */
    werteVon: ({ code, zutat, gramm, garart }) => (zutat ? werteFuer(zutat, gramm, garart) : komponente(q.db, { code, gramm }).werte),
    /** Nährwerte eines Tellers, f: Faktor der ganzen Portion */
    tellerWerte: (teile, f = 1) => tellerWerte(q.db, teile, f, (id) => vorrat.zutaten[id]?.code),
    // ---------- Selbst zusammenstellen ----------
    /** Was zu den Teilen passt, gelernt aus den eingetragenen Tagen: [{name, zutat|code, gramm}] */
    passtDazu(teile, platzId2) {
      const start = (id) => { if (!zutatPasst(id, profil, vorrat)) return null; const x = vorrat.zutaten[id]; return { name: x.name, zutat: id, gramm: x.stueck ?? 100, key: x.code }; };
      return passtDazu(gegessenes(), teile.map((t) => ({ ...t, key: teilKey(t) })), { platz: platzId2, heute, start }).filter((t) => !t.zutat || zutatPasst(t.zutat, profil, vorrat)).map(({ key, ...t }) => t);
    },
    /** Häufige eigene Mahlzeiten für diese Tageszeit: [{titel, teile, kcal}] */
    haeufig: (platzId2) => haeufig(gegessenes(), { platz: platzId2, heute }).filter((m) => m.teile.every((t) => !t.zutat || vorrat.zutaten[t.zutat])).map((m) => ({ ...m, kcal: Math.round(z.tellerWerte(m.teile).kcal) })),
    /** Menge vom letzten Mal in g oder null */
    letzteMenge: (teil) => letzteMenge(gegessenes(), teilKey(teil)),
    /** Kleinigkeiten, gleiche Form wie auswaerts */
    get kleines() { return KLEINES.map((a) => ({ ...a, kcal: Math.round(q.db.index.get(a.code).werte[0]) })); },
    /** Gespeicherte Teller, zuletzt gemerkte zuerst, dann die Vorlagen: [{id?, name, symbol, teile}] */
    get teller() { return [...(s.eigene.teller || []).map(kopie), ...kopie(VORLAGEN)]; },
    /** Merkt einen Teller unter seinem Namen; gleicher Name wird ersetzt */
    merkeTeller({ name, symbol = 'teller', teile }) { s.eigene.teller = [{ id: neueId('a'), name, symbol, teile: kopie(teile) }, ...(s.eigene.teller || []).filter((t) => t.name !== name)].slice(0, 200); melde('eigene'); },
    loescheTeller(id) { s.eigene.teller = (s.eigene.teller || []).filter((t) => t.id !== id); melde('eigene'); },
    /** Andere Menge oder andere Teile für schon eingetragenes Auswärtiges */
    aendereFremd(id, was, d = datum) { rueck = null; const p = platz(id, d); if (!p?.karte?.fremd) return; p.karte = { ...p.karte, fremd: fremdVon(was) }; merke('ersetzt', { datum: d, platz: id, titel: was.titel }); rechneNach(d); melde('ersetzt'); },
    /** Belegt einen Platz mit Auswärtigem oder einem Produkt. {titel, symbol, gramm, code|zutat} oder {titel, symbol, teile}. Heute gilt es als gegessen. */
    ersetze(wo, was, d = datum) {
      merkeRueck(); const id = echterPlatz(wo, d), p = platz(id, d), { titel, gramm, code, zutat } = was; if (!p) { rueck = null; return; }
      if (p.status === 'gegessen') gibZurueck(p);
      Object.assign(p, { status: d <= heute ? 'gegessen' : 'gewaehlt', topf: null, gast: null, hand: null, gebucht: null, karte: { gericht: null, variante: null, fremd: fremdVon(was) } });
      merke('ersetzt', { platz: id, titel, gramm, code: code || null, zutat: zutat || null }); rechneNach(d); weiterNach(id, d); melde('ersetzt');
    },
    /** Mahlzeit fällt aus, der Rest des Tages gleicht aus. */
    lassAus(id, d = datum) {
      const t = tag(d), p = platz(id, d); if (!p) return; merkeRueck();
      if (t.dazu?.includes(id)) { t.dazu = t.dazu.filter((x) => x !== id); Object.assign(p, { status: 'offen', karte: null, topf: null, gast: null, hand: null }); planer.saeubere(t, k(d)); } // ein dazugelegter Snack verschwindet wieder
      else Object.assign(p, { status: d > heute ? 'gewaehlt' : 'gegessen', topf: null, gast: null, hand: null, gebucht: null, karte: { gericht: null, variante: null, fremd: kopie(AUS) } });
      merke('ausgelassen', { platz: id, datum: d }); if (!platz()) platzId = t.plaetze[0].id; rechneNach(d); if (d === datum) platzId = ersterOffener(); melde('ersetzt');
    },
    /** Wochentage (0 = Sonntag), an denen diese Mahlzeit immer ausfällt */
    ausTage: (id) => s.wuensche.filter((w) => w.platz === id && w.karte.fremd?.art === 'aus').map((w) => w.wochentag),
    setzeAusTage(id, tage) {
      for (const w of s.wuensche.filter((x) => x.platz === id && (x.karte.fremd?.art === 'aus' ? !tage.includes(x.wochentag) : tage.includes(x.wochentag)))) z.loescheWunsch(w.id);
      const neu = tage.filter((x) => !z.ausTage(id).includes(x)); if (!neu.length) return;
      for (const x of neu) s.wuensche.push({ id: neueId('w'), wochentag: x, platz: id, seit: heute, karte: { gericht: null, variante: null, fremd: kopie(AUS) } });
      merke('ausgelassen', { platz: id, tage }); tragEin(); rechne(); if (!platz() || istAus(platz())) platzId = ersterOffener(); melde('wunsch');
    },
    /** Fehlen trotz größerer Portionen Kalorien, weil etwas ausfällt? Dann lohnt ein weiterer Snack. @returns {number} kcal oder 0 */
    luecke: (d = datum) => (s.tage[d] && d >= heute ? planer.luecke(s.tage[d], k(d)) : 0),
    /** Legt einen weiteren Snack an und öffnet ihn */
    snackDazu(d = datum) {
      rueck = null; const id = planer.snackDazu(tag(d));
      stelleZurueck(); datum = d; platzId = id; merke('snack_dazu', { datum: d, platz: id }); rechne(); melde('platz');
    },
    /** Verschiebt eine gewählte Mahlzeit auf denselben Platz am Folgetag. Liegt dort schon etwas Gewähltes, tauschen beide. @returns {boolean} */
    verschiebe(id) {
      const nach = plusTage(datum, 1), a = platz(id), b = platz(id, nach);
      if (!b || a.status !== 'gewaehlt' || b.status === 'gegessen' || (a.topf && planer.topfGeht(s.toepfe.find((t) => t.id === a.topf), nach) === 'nein')) return false;
      // Ein noch nicht gekochter Topf oder eine Box von heute lässt sich nicht zurücktauschen
      const tausch = b.status === 'gewaehlt'; if (tausch && b.topf) return false;
      merkeRueck(); const inhalt = (p) => ({ status: p.status, karte: p.karte, topf: p.topf, gast: p.gast, hand: p.hand }), x = inhalt(a), y = inhalt(b);
      const topf = a.topf && s.toepfe.find((t) => t.id === a.topf); if (topf && topf.gekocht === datum && !topf.gebucht) topf.gekocht = nach; // noch nicht gekocht: der Kochtag wandert mit
      Object.assign(b, x); Object.assign(a, tausch ? y : { status: 'offen', karte: null, topf: null, gast: null, hand: null });
      merke('verschoben', { platz: id }); rechne(); platzId = id; melde('ersetzt'); return true;
    },
    /** Eigenes Gericht auf einen Platz legen */
    nimmGericht(wo, gericht, d = datum, variante = null) {
      const g = planer.gericht(gericht); if (!g) return; merkeRueck(); const id = echterPlatz(wo, d), v = varianten(g).find((x) => x.id === variante) || varianten(g)[0];
      if (platz(id, d).status === 'gegessen') gibZurueck(platz(id, d));
      Object.assign(platz(id, d), { status: d < heute ? 'gegessen' : 'gewaehlt', topf: null, gast: null, hand: null, gebucht: null, karte: { gericht, variante: v.id, gramm: Object.fromEntries(v.komponenten.map((x) => [x.zutat, x.standard])) } });
      planer.saeubere(tag(d), k(d)); const ok = !!platz(id, d).karte; if (!ok) { z.zurueck(); return false; } merke('genommen', { datum: d, gericht, platz: id }); rechneNach(d); weiterNach(id, d); melde('genommen'); return true;
    },

    // ---------- Alltag: Filter, Küche, Schneller ----------
    /** Filter des gewählten Tages: {zeit: null|20|10, onepot, nurDa} */
    get filter() { return filterAm(datum); },
    /** Ändert den Filter nur für den gewählten Tag */
    setzeFilter(teil) { rueck = null; s.filter[datum] = { ...filterAm(datum), ...teil }; rechne(); merke('filter', teil); melde('platz'); },
    filterAus() { z.setzeFilter(FILTER_LEER); },
    /** [{id, name, an}] */
    get geraete() { return GERAETE.map(([id, name]) => ({ id, name, an: (profil.geraete || GERAETE_START).includes(id) })); },
    /** Dauerhaftes: {geraete: [id], onepot, kochzeit, budget: € je Woche|null} */
    setzeKueche(teil) { rueck = null; Object.assign(profil, teil); sichereProfil(); rechne(); melde('kueche'); },
    /** Schnellere Gerichte für eine gewählte Mahlzeit: [{gericht, name, zeit}] */
    schneller(id) { const p = platz(id); return planer.schneller(tag(), id, k()).map((c) => ({ gericht: c.gericht, name: karteInfo(c, p).titel, zeit: c.zeit, karte: c })); },
    nimmSchneller(id, karte) { merkeRueck(); const p = platz(id); planer.legeVor(p, karte); p.hand = null; merke('schneller', { platz: id, gericht: karte.gericht }); rechne(); melde('rezept'); },

    // ---------- Wunschessen ----------
    /** Suche über alles: [{art: 'gericht'|'auswaerts'|'lebensmittel', name, zahl, ...}], Gerichte zuerst. */
    sucheWunsch(text, id) {
      const art = planer.plaetze.get(id === SNACKS ? 'snack' : id).art, w = text.toLocaleLowerCase('de-DE').trim();
      const g = sucheGerichte(gerichte, vorrat, profil, text, titel).map((x) => ({ art: 'gericht', ...x, haupt: haupt(planer.gericht(x.gericht)), kcal: Math.round(werteVon(q.db, vorrat, varianten(planer.gericht(x.gericht)).find((v) => v.id === x.variante)).kcal), passt: planer.gericht(x.gericht).mahlzeit.includes(art) }));
      const teller = sucheTeller(text, s.eigene.teller).map((x) => ({ art: 'teller', name: x.name, symbol: x.symbol, teile: kopie(x.teile), kcal: Math.round(z.tellerWerte(x.teile).kcal) })), schon = new Set(teller.map((x) => x.name));
      const a = w.length < 2 ? [] : [...z.kleines, ...z.auswaerts].filter((x) => x.name.toLocaleLowerCase('de-DE').includes(w) && !schon.has(x.name)).map((x) => ({ art: 'auswaerts', name: x.name, kcal: Math.round((x.kcal * x.portionen[1]) / 100), ort: x }));
      return [...teller, ...a, ...g.sort((x, y) => y.passt - x.passt).slice(0, 20), ...z.suche(text, 'gericht', 15).map((x) => ({ art: 'lebensmittel', ...x }))];
    },
    /**
     * Legt ein Wunschessen fest auf einen Platz. was: {gericht, variante} oder {titel, symbol, gramm, code|zutat}. jedeWoche wiederholt es.
     * @returns {boolean} false, wenn das Gericht nicht zu den Ausschlüssen passt
     */
    wuensche(d, wo, was, jedeWoche = false) {
      const id = echterPlatz(wo, d), p = platz(id, d); if (!p || (p.status === 'gegessen' && d >= heute)) return false;
      rueck = null; if (p.status === 'gegessen') gibZurueck(p);
      const karte = was.gericht ? { gericht: was.gericht, variante: was.variante, gramm: Object.fromEntries(varianten(planer.gericht(was.gericht)).find((v) => v.id === was.variante).komponenten.map((x) => [x.zutat, x.standard])) }
        : { gericht: null, variante: null, fremd: fremdVon(was) };
      let w = null; if (jedeWoche) { for (const x of s.wuensche.filter((y) => y.platz === id && y.wochentag === wochentag(d))) z.loescheWunsch(x.id); w = { id: neueId('w'), wochentag: wochentag(d), platz: id, seit: d, karte }; s.wuensche.push(w); }
      Object.assign(p, { status: d < heute ? 'gegessen' : 'gewaehlt', topf: null, gast: null, hand: null, gebucht: null, ...(w ? { ohne: w.id } : {}), karte: { ...kopie(karte), fest: true, ...(w ? { wunsch: w.id } : {}) } });
      planer.saeubere(tag(d), k(d)); const ok = !!p.karte; if (ok && d >= heute) planer.rechneMengen(tag(d), k(d)); else if (!ok && w) s.wuensche.pop();
      tragEin(); rechne(); if (ok && d === datum && wo === SNACKS) platzId = SNACKS; merke('wunsch', { datum: d, platz: id, gericht: was.gericht || null, titel: was.titel || null, woechentlich: jedeWoche }); melde('wunsch'); return ok;
    },
    /** Wiederkehrendes: [{id, wochentag, platz (Name), name}] */
    get wuenscheListe() { return s.wuensche.filter((w) => planer.plaetze.has(w.platz) && (w.karte.fremd || planer.gericht(w.karte.gericht))).map((w) => ({ id: w.id, wochentag: w.wochentag, platz: planer.plaetze.get(w.platz).name, name: karteInfo(w.karte, {}).titel })).sort((a, b) => ((a.wochentag + 6) % 7) - ((b.wochentag + 6) % 7)); },
    /** Beendet die Wiederholung. Künftige Einträge verschwinden, heute und Gegessenes bleibt. */
    loescheWunsch(id) {
      s.wuensche = s.wuensche.filter((w) => w.id !== id);
      for (const t of Object.values(s.tage)) for (const p of t.plaetze) if (p.karte?.wunsch === id) { if (t.datum > heute && p.status === 'gewaehlt' && !p.topf) Object.assign(p, { status: 'offen', karte: null, hand: null, gast: null }); else delete p.karte.wunsch; }
      for (const d of Object.keys(s.tage)) if (d > heute) tagMitMengen(d);
      rechne(); melde('wunsch');
    },

    // ---------- Kosten ----------
    /** Geschätzte Kosten der nächsten sieben Tage, nur Gewähltes: {summe, budget|null} */
    kosten() { const l = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => { const d = plusTage(heute, i), t = s.tage[d]; return t ? t.plaetze.filter((p) => p.status !== 'offen').map((p) => planer.kosten(p, k(d)) || 0) : []; }); return { summe: l.reduce((a, b) => a + b, 0), budget: profil.budget || null }; },
    /** [{id, name, preis: € je kg, eigen}] */
    preise: () => Object.entries(vorrat.zutaten).map(([id, x]) => ({ id, name: x.name, preis: preis(id), eigen: s.einkauf.preise?.[id] !== undefined })).sort((a, b) => a.name.localeCompare(b.name, 'de')),
    /** € je kg, null = wieder Richtpreis */
    setzePreis(id, wert) { s.einkauf.preise = { ...s.einkauf.preise }; if (wert === null) delete s.einkauf.preise[id]; else s.einkauf.preise[id] = wert; melde('preis'); },

    // ---------- Suche, Produkte, eigene Gerichte ----------
    /** art 'zutat' oder 'gericht'. [{zutat|null, code, name, kcal}] */
    suche: (text, art = 'zutat', n = 30) => suche(q.db, vorrat, text, { art, n }),
    /** Macht aus einem Suchtreffer eine Zutat mit Id. @returns {string} */
    zutatId: (treffer) => treffer.zutat || nimmZutat(zutatAusBls(q.db.index.get(treffer.code))),
    /** Zutat mit Stückgewicht zu einem Treffer (Zutat oder BLS-Code), sonst null */
    stueckInfo(t) { if (!t) return null; if (t.zutat) return z.zutat(t.zutat); if (!t.code) return null; const id = Object.keys(vorrat.zutaten).find((k) => vorrat.zutaten[k].code === t.code && vorrat.zutaten[k].stueck); return id ? z.zutat(id) : null; },
    zutat: (id) => { const x = vorrat.zutaten[id]; return x ? { id, name: x.name, packung: x.packung, stueck: x.stueck ?? null, ganz: !!x.ganz, produkt: id.startsWith('p_') } : null; },
    /**
     * Produkt zum Strichcode: zuerst gespeicherte, dann Open Food Facts (nur die Nummer geht ins Netz).
     * @returns {Promise<{produkt: object|null, bekannt: boolean, fehler: null|'unbekannt'|'netz'}>}
     */
    async produkt(ean) {
      const da = s.eigene.produkte[ean]; if (da) return { produkt: kopie(da), bekannt: true, fehler: null };
      const ab = new AbortController(), uhr2 = setTimeout(() => ab.abort(), 10000);
      try {
        const a = await fetch(`https://world.openfoodfacts.org/api/v2/product/${ean}.json?fields=${OFF_FELDER}`, { signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (a.status === 404) return { produkt: null, bekannt: false, fehler: 'unbekannt' };
        if (!a.ok) return { produkt: null, bekannt: false, fehler: 'netz' };
        const p = produktAusOff(await a.json(), ean); return { produkt: p, bekannt: false, fehler: p ? null : 'unbekannt' };
      } catch { return { produkt: null, bekannt: false, fehler: 'netz' }; } finally { clearTimeout(uhr2); }
    },
    /**
     * Produkte bei Open Food Facts nach Namen, ohne schon gespeicherte. Nur der Suchtext geht ins Netz. Ohne Netz leer.
     * @returns {Promise<object[]|null>} Produkte wie bei produkt(), null ohne Antwort
     */
    async sucheOnline(text, signal) {
      const url = suchAdresse(text); if (!url || String(text).trim().length < 3) return [];
      try {
        const a = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
        return a.ok ? produkteAusSuche(await a.json()).filter((p) => !s.eigene.produkte[p.ean]).slice(0, 8) : null;
      } catch { return null; } // keine Verbindung oder Dienst gestört
    },
    stimmig,
    /** Speichert ein geprüftes Produkt {ean, name, packung, werte, tags}. @returns {string} Zutat-Id */
    speichereProdukt(p) {
      const x = { ean: p.ean, name: p.name.trim(), packung: p.packung || null, stueck: p.stueck || null, werte: { ...p.werte }, tags: p.tags?.length ? [...p.tags] : ['ungeprueft'] };
      s.eigene.produkte[p.ean] = x; const { id, zutat } = zutatAusProdukt(x); s.eigene.zutaten[id] = zutat; merke('produkt', { ean: p.ean }); bereite(); melde('eigene'); return id;
    },
    /** [{id, name, mahlzeit, kcal}] */
    get eigeneGerichte() { return s.eigene.gerichte.filter((g) => !g.weg).map((g) => ({ id: g.id, name: g.name, haupt: haupt(g), mahlzeit: g.mahlzeit, kcal: Math.round(werteVon(q.db, vorrat, varianten(g)[0]).kcal) })); },
    /** Leerer Entwurf oder der eines Gerichts: {id|null, name, mahlzeit, zeit, tage, einfrieren, anpassen, zutaten: [{zutat, gramm, garart}], text} */
    gerichtEntwurf: (id = null) => { const g = id && s.eigene.gerichte.find((x) => x.id === id); return g ? alsEntwurf(g) : { id: null, name: '', mahlzeit: [], zeit: 20, tage: 0, einfrieren: false, anpassen: true, zutaten: [], text: '', gewuerze: [], quelle: '' }; },
    /**
     * Liest ein eingefügtes Rezept. null, wenn keine Zutaten zu finden sind. ganz = Gramm im ganzen Rezept, offen = bitte prüfen.
     * @returns {{name, mahlzeit, zeit, text, gewuerze, quelle, portionen: number, portionenOffen: boolean, zutaten: {zutat: string|null, name, ganz, gramm, garart, roh, offen}[]}|null}
     */
    liesRezeptText(text) {
      const r = liesRezept(text.slice(0, 20000)), o = ordneZu(r, (t) => suche(q.db, vorrat, t, { n: 1 })), l = []; if (!o.zutaten.some((x) => !x.salz)) return null;
      for (const x of o.zutaten.slice(0, 60)) {
        const zutat = x.treffer ? z.zutatId(x.treffer) : null, da = zutat && l.find((y) => y.zutat === zutat), ganz = Math.min(20000, x.gramm);
        if (da) { da.ganz += x.salz ? 0 : ganz; da.offen ||= !x.sicher; if (!x.sicher) da.roh += `, ${x.roh}`; } else l.push({ zutat, name: x.name, ganz, garart: x.garart, roh: x.roh, offen: !x.sicher });
      }
      const kcal = l.reduce((sum, x) => sum + (x.zutat ? werteFuer(x.zutat, x.ganz, x.garart).kcal || 0 : 0), 0), portionen = r.portionen ?? schaetzePortionen(kcal, r.mahlzeit[0] === 'snack');
      return { name: r.name, mahlzeit: [...r.mahlzeit], zeit: r.zeit, text: [...(o.dazuText.length ? [`Dazu: ${o.dazuText.join(', ')}`] : []), ...r.schritte].join('\n'), gewuerze: o.gewuerze, quelle: istLink(r.link) ? r.link : '', portionen, portionenOffen: r.portionen === null, zutaten: l.map((x) => ({ ...x, gramm: Math.max(1, Math.round(x.ganz / portionen)) })) };
    },
    istLink,
    /** Nährwerte eines Entwurfs für die Vorschau */
    entwurfWerte: (e) => e.zutaten.filter((x) => x.zutat).reduce((sum, x) => { const w = werteFuer(x.zutat, x.gramm || 0, x.garart); for (const n of ['kcal', 'eiweiss', 'fett', 'kh']) sum[n] += w[n] || 0; return sum; }, { kcal: 0, eiweiss: 0, fett: 0, kh: 0 }),
    /** Speichert als neues Gericht. Beim Ändern bleibt die alte Fassung für schon Gegessenes erhalten. @returns {string} id */
    speichereGericht(e) {
      const id = neueId('e'), alt = e.id && s.eigene.gerichte.find((g) => g.id === e.id);
      if (alt) { alt.weg = true; if (s.geschmack[alt.id]) s.geschmack[id] = s.geschmack[alt.id]; }
      s.eigene.gerichte.push(baueGericht({ ...e, id }, vorrat)); merke('eigenes_gericht', { gericht: id }); bereite(); melde('eigene'); return id;
    },
    loescheGericht(id) { const g = s.eigene.gerichte.find((x) => x.id === id); if (!g) return; g.weg = true; bereite(); melde('eigene'); },

    // ---------- Bilanz ----------
    /**
     * Bilanz des gewählten Tages: {ziele, plan, stand (Makros), naehrstoffe, eiweiss, kombinationen: [{platz, name, liste: [{id, art, ziel, a, b}]}]}.
     * naehrstoffe: [{id, name, einheit, gruppe: 'vitamine'|'mineralstoffe', art: 'empfehlung'|'obergrenze'|'hinweis', ziel, stand, plan, mindestens}]
     * eiweiss: {score: Zahl|null (1 = Muster erfüllt), limitierend: Name|null, aminos: [{id, name, wert}] schwächste zuerst}
     */
    bilanz(d = datum) { const t = sichtTag(d), u = planer.uebersicht(t, k(d)), b = planer.bilanzTag(t, k(d)); return { ziele: u.ziele, plan: u.plan, stand: u.stand, wert: d <= heute ? u.stand : u.plan, naehrstoffe: mitWert(b.naehrstoffe, d), eiweiss: eiweissInfo(b.eiweiss), kombinationen: b.kombinationen.map((m) => ({ ...m, liste: m.liste.map((x) => ({ ...x, mehr: planer.erklaere(x) })) })) }; },
    /** Mittel je Tag über Montag bis Sonntag, nur Tage mit genug Gewähltem. {zahl, tage: [{datum, gilt}], ziele, plan (Makros), naehrstoffe, eiweiss} */
    bilanzWoche(d = datum) { const w = planer.bilanzWoche(wocheVon(d), k(d)); return { zahl: w.zahl, tage: w.tage.map((t) => ({ datum: t.datum, gilt: !!t.werte })), ziele: profil.ziele, plan: w.makros, naehrstoffe: w.naehrstoffe, eiweiss: eiweissInfo(w.eiweiss) }; },
    /**
     * Ein Nährstoff genauer. bereich 'tag' oder 'woche'.
     * {...Zeile aus naehrstoffe, quellen: [{name, wert, anteil}] bis fünf, reich: [{name, gramm, wert}] bis fünf, tage: [{datum, wert|null}], ergaenzen: boolean (vegan und B12)}
     */
    naehrstoff(id, bereich = 'tag', d = datum) {
      const w = planer.bilanzWoche(wocheVon(d), k(d)), b = bereich === 'woche' ? w : planer.bilanzTag(sichtTag(d), k(d)), teile = bereich === 'woche' ? w.teile : planer.bilanzTag(grundTag(d), k(d)).teile;
      return { ...(bereich === 'woche' ? b.naehrstoffe : mitWert(b.naehrstoffe, d)).find((x) => x.id === id), quellen: planer.quellen(teile, id).slice(0, 5), reich: planer.reich(id), tage: w.tage.map((t) => ({ datum: t.datum, wert: t.werte ? t.werte.find((x) => x.id === id).plan : null })), ergaenzen: id === 'vit_b12' && profil.form === 'vegan' };
    },

    /**
     * Kalorien oder ein Makro genauer. id 'kcal' | 'eiweiss' | 'kh' | 'fett'.
     * {id, name, einheit, ziel, plan, stand, tage: [{datum, wert|null}], quellen: wie oben,
     *  blaetter: [{id, name, laenge: 1 = Ziel, text, zuViel}], kreis: boolean (100-%-Linie), zeilen: [{name, text, zuViel}]}
     */
    makro(id, bereich = 'tag', am = datum) {
      const woche = bereich === 'woche', tage = wocheVon(am), w = woche ? planer.bilanzWoche(tage, k(am)) : null, u = woche ? null : planer.uebersicht(sichtTag(am), k(am));
      const ziele = woche ? profil.ziele : u.ziele, d = planer.makroDetail(woche ? tage : [am], woche ? k(am) : { ...k(am), tage: { ...s.tage, [am]: grundTag(am) } }, !woche), v = d.werte;
      const g = (x, n) => `${x < 10 ? x.toLocaleString('de-DE', { maximumFractionDigits: 1 }) : Math.round(x).toLocaleString('de-DE')}\u00a0${n}`, ab = (n) => (d.mindestens[n] ? '≥\u00a0' : '');
      const blatt = (n, name, ziel, grenze = false) => ({ id: n, name, laenge: v[n] / ziel, text: `${ab(n)}${Math.round(100 * v[n] / ziel)}\u00a0%`, zuViel: grenze && v[n] > ziel });
      const zeile = (n, name, ziel, grenze = false) => ({ name, text: `${ab(n)}${g(v[n], 'g')}${ziel ? ` / ${grenze ? 'max. ' : ''}${g(ziel, 'g')}` : ''}`, zuViel: grenze && v[n] > ziel });
      let blaetter, zeilen, kreis = true;
      if (id === 'kcal') {
        const energie = [['Eiweiß', v.eiweiss * 4], ['Kohlenhydrate', v.kh * 4], ['Fett', v.fett * 9], ['Ballaststoffe', v.ballaststoffe * 2], ['Alkohol', v.alkohol * 7]].filter(([, x]) => x >= v.kcal * 0.01), summe = energie.reduce((s, x) => s + x[1], 0);
        const groesste = Math.max(1, ...d.mahlzeiten.map((m) => m.kcal)); kreis = false;
        blaetter = d.mahlzeiten.map((m) => ({ id: m.id, name: m.name, laenge: m.kcal / groesste, text: g(m.kcal, 'kcal'), zuViel: false }));
        zeilen = energie.map(([name, x]) => ({ name, text: `${g(x, 'kcal')} · ${Math.round(100 * x / summe)}\u00a0%`, zuViel: false }));
      } else if (id === 'fett') {
        // Richtwerte der DGE in % der Energie: gesättigt höchstens 10, mehrfach 7, Linolsäure 2,5, alpha-Linolensäure 0,5; einfach ungesättigt ist der Rest des Fettziels
        const e = (p) => (ziele.kcal * p) / 900, liste = [['fs_einf', 'Einfach ungesättigt', Math.max(e(10), ziele.fett - e(17))], ['omega3', 'Omega 3', e(0.5)], ['fs_mehrf', 'Mehrfach ungesättigt', e(7)], ['fs_ges', 'Gesättigt', e(10), true], ['omega6', 'Omega 6', e(2.5)]];
        blaetter = liste.map((x) => blatt(...x)); zeilen = [3, 0, 2, 1, 4].map((i) => zeile(...liste[i])); zeilen.push({ name: 'Cholesterin', text: ab('cholesterin') + g(v.cholesterin, 'mg'), zuViel: false });
      } else if (id === 'kh') {
        const rest = Math.max(1, ziele.kh - ziele.zuckerMax);
        blaetter = [blatt('ballaststoffe', 'Ballaststoffe', ziele.ballaststoffe), blatt('staerke', 'Stärke', rest), blatt('zugesetzt', 'Zugesetzter Zucker', ziele.zuckerMax, true)];
        zeilen = [zeile('staerke', 'Stärke'), zeile('zucker', 'Zucker gesamt'), zeile('zugesetzt', 'Zugesetzter Zucker', ziele.zuckerMax, true), zeile('ballaststoffe', 'Ballaststoffe', ziele.ballaststoffe)];
      } else {
        const a = eiweissInfo(woche ? w.eiweiss : planer.bilanzTag(grundTag(am), k(am)).eiweiss).aminos, reihe = ['phetyr', 'trp', 'val', 'thr', 'ile', 'metcys', 'his', 'lys', 'leu'];
        blaetter = reihe.map((x) => a.find((y) => y.id === x)).filter(Boolean).map((x) => ({ id: x.id, name: x.name, laenge: x.wert, text: `${Math.round(100 * x.wert)}\u00a0%`, zuViel: false })); zeilen = [];
      }
      return {
        id, name: { kcal: 'Kalorien', eiweiss: 'Eiweiß', kh: 'Kohlenhydrate', fett: 'Fett' }[id], einheit: id === 'kcal' ? 'kcal' : 'g', ziel: ziele[id], plan: woche ? w.makros[id] : u.plan[id], stand: woche ? w.makros[id] : u.stand[id], wert: woche ? w.makros[id] : (am <= heute ? u.stand : u.plan)[id],
        tage: tage.map((x) => ({ datum: x, wert: planer.makrosVon(x, k(am))?.[id] ?? null })), quellen: d.quellen(id).slice(0, 5), blaetter, kreis, zeilen,
      };
    },

    // ---------- Einkauf und Vorrat ----------
    /** {tage, offen: Zahl offener Mahlzeiten im Zeitraum, gruppen: [{id, name, posten: [{key, name, text}]}], eigene: [{id, text, fertig}], erledigt: [{key, name, text}]} */
    einkauf() {
      raeumeEinkauf(); const posten = einkaufsPosten();
      return {
        tage: s.einkauf.tage, offen: zeitraum().reduce((n, d) => n + (s.tage[d] ? s.tage[d].plaetze.filter((p) => p.status === 'offen').length : plaetzeFuer(profil).length), 0),
        gruppen: MAERKTE.map(([id, name]) => ({ id, name, posten: posten.filter((x) => x.markt === id).sort((a, b) => a.name.localeCompare(b.name, 'de')) })).filter((g) => g.posten.length),
        eigene: s.einkauf.eintraege.map((e) => ({ id: e.id, text: e.text, fertig: !!e.fertig })),
        erledigt: Object.entries(s.einkauf.gekauft).map(([key, g]) => ({ key, name: g.name, text: g.text })),
      };
    },
    setzeZeitraum(n) { s.einkauf.tage = n; merke('zeitraum', { tage: n }); melde('einkauf'); },
    /** Füllt alle offenen Mahlzeiten im Zeitraum mit den besten Vorschlägen. */
    async fuelle() {
      const tage = zeitraum(); rueck = null;
      for (const d of tage) {
        const t = tag(d); if (!t.plaetze.some((p) => p.status === 'offen')) continue;
        planer.schlageVor(t, k(d));
        for (const p of t.plaetze) if (p.status === 'offen' && p.karte) { p.status = 'gewaehlt'; if (p.topf) p.gast = s.toepfe.find((x) => x.id === p.topf).gast; }
        await new Promise((r) => setTimeout(r)); // Anzeige nicht blockieren
      }
      merke('gefuellt', { tage: tage.length }); rechne(); platzId = ersterOffener(); melde('einkauf');
    },
    /** Posten abhaken: wandert in den Vorrat. Nochmals: zurück auf die Liste. */
    kaufe(key, an) {
      if (an) {
        const x = einkaufsPosten().find((p) => p.key === key); if (!x) return;
        const alt = s.einkauf.gekauft[key]; buche(s.zuhause, key, x.gramm, heute);
        s.einkauf.gekauft[key] = { gramm: x.gramm === null ? null : x.gramm + (alt?.gramm || 0), text: alt ? `${alt.text} + ${x.text}` : x.text, name: x.name, datum: heute }; merke('gekauft', { zutat: key, gramm: x.gramm });
      } else {
        const g = s.einkauf.gekauft[key]; if (!g) return; delete s.einkauf.gekauft[key];
        if (g.gramm === null) delete s.zuhause[key]; else buche(s.zuhause, key, -g.gramm, heute);
      }
      melde('einkauf');
    },
    neuerEintrag(text) { const t = text.trim(); if (t) { s.einkauf.eintraege.push({ id: neueId('l'), text: t, fertig: null }); melde('einkauf'); } },
    hakeEintrag(id, an) { const e = s.einkauf.eintraege.find((x) => x.id === id); if (e) { e.fertig = an ? heute : null; melde('einkauf'); } },
    loescheEintrag(id) { s.einkauf.eintraege = s.einkauf.eintraege.filter((x) => x.id !== id); melde('einkauf'); },
    /** Offene Liste als Text zum Teilen */
    einkaufsText() { const e = z.einkauf(); return [...e.gruppen.flatMap((g) => g.posten.map((p) => (p.text ? `${p.name}: ${p.text}` : p.name))), ...e.eigene.filter((x) => !x.fertig).map((x) => x.text)].join('\n'); },
    /** [{id, name, posten: [{key, name, gramm: Zahl|null, bis: Datum|null, alt: boolean}]}] gramm null = Gewürz ohne Menge */
    vorrat() {
      const l = Object.entries(s.zuhause).filter(([key]) => key.startsWith('g:') || vorrat.zutaten[zutatVon(key)]).map(([key, e]) => { const bis = ablauf(vorrat, key, e); return { key, name: nameVon(vorrat, key), markt: key.startsWith('g:') ? 'gewuerz' : vorrat.zutaten[zutatVon(key)].markt, gramm: e.gramm === null ? null : Math.round(e.gramm), bis, alt: bis !== null && bis < heute }; });
      return MAERKTE.map(([id, name]) => ({ id, name, posten: l.filter((x) => x.markt === id).sort((a, b) => a.name.localeCompare(b.name, 'de')) })).filter((g) => g.posten.length);
    },
    /** Schlüssel im Vorrat: wer keine Laktose verträgt, hat die laktosefreie Ausführung zu Hause. */
    vorratKey: (id) => schluessel(id, (profil.nichtVertragen || []).includes('laktose') && !!vorrat.zutaten[id].laktosefrei),
    /** Menge zu Hause festlegen, 0 = aufgebraucht. key ist eine Zutat-Id oder ein Schlüssel aus vorrat(). */
    setzeVorrat(key, gramm) { if (gramm > 0) s.zuhause[key] = { gramm, seit: s.zuhause[key] ? s.zuhause[key].seit : heute }; else delete s.zuhause[key]; melde('vorrat'); },
    /** Alle mitgelieferten Zutaten nach Bereich zum schnellen Abhaken: [{id, name, posten: [{id, name, da}]}] */
    vorratWahl() {
      const alle = Object.entries(vorrat.zutaten).map(([id, x]) => ({ id, name: x.name, markt: x.markt, da: !!s.zuhause[z.vorratKey(id)] }));
      return MAERKTE.map(([id, name]) => ({ id, name, posten: alle.filter((x) => x.markt === id).map(({ markt, ...x }) => x).sort((a, b) => a.name.localeCompare(b.name, 'de')) })).filter((g) => g.posten.length);
    },
    /** Zutat mit einer üblichen Packung in den Vorrat oder heraus */
    hakeVorrat(id, an) { z.setzeVorrat(z.vorratKey(id), an ? vorrat.zutaten[id].packung || 200 : 0); },
    // ---------- Gelerntes ----------
    /** {liste: [{schluessel, name, wert: -1 bis 1}], regeln: [{text, wert}], vom: Datum der Anpassung|null} */
    vorlieben: () => ({ liste: lerne().gelernt(), regeln: (s.lernen.anpassung?.regeln || []).map((r) => ({ text: r.text, wert: r.wert })), vom: s.lernen.anpassung?.erstellt || null }),
    /** Eine gelernte Vorliebe nicht mehr beachten */
    vergiss(schluessel) { if (!s.lernen.aus.includes(schluessel)) s.lernen.aus.push(schluessel); gelernt = null; rechne(); melde('lernen'); },
    /** Alles Gelernte vergessen, auch die Vorlieben je Gericht. Das Protokoll bleibt. */
    vergissAlles() { rueck = null; Object.assign(s.lernen, { aus: [], seit: new Date().toISOString() }); s.geschmack = {}; gelernt = null; rechne(); melde('lernen'); },
    entferneAnpassung() { s.lernen.anpassung = null; gelernt = null; rechne(); melde('lernen'); },

    // ---------- Gewicht ----------
    /** {jetzt, ende, ziel, kcal, vorschlag, alle, punkte, linie, von} für die letzten 90 Tage */
    gewicht() {
      const g = s.gewicht, st = gewichtStand(), alle = liste(g.eintraege), ab = plusTage(heute, -90), punkte = alle.filter((e) => e.datum >= ab && e.datum <= heute), von = punkte[0]?.datum ?? heute, n = Math.max(1, tageZwischen(von, heute)), schritt = Math.max(1, Math.round(n / 45)), tage = [];
      for (let i = 0; i < n; i += schritt) tage.push(plusTage(von, i)); tage.push(heute);
      return { ...st, ziel: g.plan.zielgewicht, kcal: profil.ziele.kcal, alle, punkte, von, linie: tage.map((d) => ({ datum: d, kg: trend(g.eintraege, d) })).filter((x) => x.kg !== null) };
    },
    /** Trägt ein oder löscht mit null */
    setzeGewicht(d, kg) { if (kg === null) delete s.gewicht.eintraege[d]; else s.gewicht.eintraege[d] = kg; gewichtMerker = null; melde('gewicht'); },
    spaeterKcal() { s.gewicht.spaeter = heute; gewichtMerker = null; melde('gewicht'); },
    /** Übernimmt die vorgeschlagenen Kalorien; offene und geplante Mahlzeiten ab heute rechnen neu */
    nimmKcal() {
      const v = gewichtStand().vorschlag, g = s.gewicht; if (!v) return;
      Object.assign(profil, { kcal: v.kcal, gewicht: v.gewicht }, v.art === 'erreicht' ? { ziel: 'halten', zielgewicht: null, tempoId: null } : {}); profil.ziele = berechneZiele(profil);
      if (v.art === 'erreicht') g.plan = { ...neuerPlan({ profil: kernProfil(profil), datum: heute, versatz: v.versatz }), von: g.plan.von };
      else { g.plan.stufen = [...g.plan.stufen.filter((x) => x.ab !== heute), { ab: heute, kcal: v.kcal }]; }
      g.spaeter = null; gewichtMerker = null; rueck = null; sichereProfil(); merke('kcal', { kcal: v.kcal }); bereite();
      for (const d of Object.keys(s.tage)) if (d >= heute) tagMitMengen(d);
      melde('kueche');
    },

    // ---------- Sicherung ----------
    get gesichert() { return s.lernen.gesichert; },
    get sicherungFaellig() { return sicherungFaellig(s.lernen.gesichert, Object.values(s.tage).filter((t) => t.plaetze.some((p) => p.status !== 'offen')).map((t) => t.datum).sort()[0], heute); },
    /** {name, text} der Sicherungsdatei */
    sicherung() { const jetzt = new Date().toISOString(); return { name: `nutri-${heute}.json`, text: JSON.stringify(baueSicherung(profil, { ...s, lernen: { ...s.lernen, gesichert: jetzt } }, jetzt)) }; },
    merkeSicherung() { s.lernen.gesichert = new Date().toISOString(); melde('lernen'); },
    /** Dateiinhalt prüfen, siehe kern/sicherung.js */
    pruefeDatei: (inhalt) => pruefeDatei(inhalt),
    nimmAnpassung({ erstellt, regeln }) { s.lernen.anpassung = { erstellt, regeln }; merke('anpassung', { regeln: regeln.length }); rechne(); melde('lernen'); },
    /** Ersetzt alles durch die geprüfte Sicherung. Danach muss die Seite neu laden. */
    async ladeSicherung(x) { clearTimeout(uhr); uhr = 0; zu = true; try { await ersetzeAlles(x); } catch (f) { zu = false; sichere(); throw f; } },
    plusTage, tageZwischen,
  };
  stelleZurueck(); richtePlan(); bereite(); z.beginne(); sichere();
  return z;
}
