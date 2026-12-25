// Modul C (SPEC-1): Tagesplan-Optimierer.
// Arbeitet nur mit Objekten. Keine Imports, keine Daten laden, kein DOM.
// Einheiten: Nährwerte in kcal bzw. g, Mengen (gramm) in g.

/** Vorgabe für die Gewichte der Nährstoffe in der Zielfunktion. */
const GEWICHTE_VORGABE = { kcal: 10, eiweiss: 4, fett: 2, kh: 1, ballaststoffe: 1 };
/** Vorgabe: Nährstoffe, bei denen nur eine Unterschreitung bestraft wird. */
const NUR_UNTERGRENZE_VORGABE = ['ballaststoffe'];
/** Vorgabe: Nährstoffe, bei denen nur eine Überschreitung bestraft wird. */
const NUR_OBERGRENZE_VORGABE = ['zucker'];
/** Vorgabe für das Gewicht der Abweichung von der Standardportion. */
const LAMBDA_VORGABE = 0.1; // Claude 14.12.: 0.3 hielt Portionen im Probetag zu stark am Standard; endgültig in Etappe 4 mit echten Gerichten einstellen
/** Gewicht der Abweichung einer Mahlzeit von ihrem Kalorienanteil (nur mit soll). */
const SOLL_GEWICHT = 8;
/** Obergrenze für vollständiges Durchprobieren der Variantenkombinationen. */
const MAX_KOMBINATIONEN = 64;
/** Anzahl Durchgänge beim gierigen Verfahren. */
const GIERIG_DURCHGAENGE = 3;
/** Abstand zum Besten, bis zu dem die Vorauswahl genau nachrechnet. */
const GENAU = 1e-7;
/** Höchstzahl der Runden im Koordinatenabstieg. */
const MAX_RUNDEN = 50;

/**
 * Rundet einen Wert auf das Raster `min + k*schritt` und begrenzt ihn auf [min, max].
 * Ist max kein Rasterwert, wird auf den höchsten Rasterwert <= max begrenzt.
 * @param {{min:number, max:number, schritt:number}} k Komponente (Gramm)
 * @param {number} x Gewünschte Menge in g
 * @returns {number} Rasterwert in g
 */
function rasterWert(k, x) {
  const hoechsterK = Math.floor((k.max - k.min) / k.schritt + 1e-9);
  let n = Math.round((x - k.min) / k.schritt);
  if (n < 0) n = 0;
  if (n > hoechsterK) n = hoechsterK;
  return k.min + n * k.schritt;
}

/**
 * Sammelt alle Nährstoffnamen, die in Eingabe vorkommen (feste Werte, Komponenten, Bewertung).
 * @param {Object} eingabe Eingabe von optimiere()
 * @param {Object} ziele Tagesziele
 * @param {Object} gewichte Gewichte der Nährstoffe
 * @returns {string[]} Nährstoffnamen in fester Reihenfolge
 */
function sammleNamen(eingabe, ziele, gewichte) {
  const namen = [];
  const merke = (k) => { if (!namen.includes(k)) namen.push(k); };
  for (const werte of eingabe.fest || []) Object.keys(werte).forEach(merke);
  for (const m of eingabe.offen || []) {
    for (const v of m.varianten || []) {
      for (const k of v.komponenten || []) Object.keys(k.proGramm || {}).forEach(merke);
    }
  }
  for (const k of Object.keys(gewichte)) if (ziele[k] > 0) merke(k);
  merke('eiweiss');
  return namen;
}

/**
 * Prüft und bereitet die Eingabe vor. Setzt die Vorgaben ein.
 * @param {Object} eingabe Eingabe von optimiere()
 * @returns {Object} Interne Struktur mit Rastern, Startwerten und Nährstoffvektoren
 */
function normiere(eingabe) {
  const ziele = eingabe.ziele || {};
  const gewichte = eingabe.gewichte ?? GEWICHTE_VORGABE;
  const festListe = eingabe.fest || [];
  const offen = eingabe.offen || [];

  const namen = sammleNamen(eingabe, ziele, gewichte);
  const n = namen.length;
  const vektor = (werte) => {
    const v = new Float64Array(n);
    for (const k of Object.keys(werte)) v[namen.indexOf(k)] = werte[k];
    return v;
  };

  const festVektor = new Float64Array(n);
  for (const werte of festListe) {
    const v = vektor(werte);
    for (let x = 0; x < n; x++) festVektor[x] += v[x];
  }
  const festSchluessel = new Set();
  for (const werte of festListe) Object.keys(werte).forEach((k) => festSchluessel.add(k));

  const normOffen = offen.map((m) => {
    if (!m.varianten || m.varianten.length === 0) {
      throw new Error(`Mahlzeit ${m.id} hat keine Variante`);
    }
    return {
      id: m.id,
      hauptmahlzeit: !!m.hauptmahlzeit,
      soll: m.soll > 0 ? m.soll : null,
      varianten: m.varianten.map((v) => {
        const schluessel = new Set();
        const komponenten = v.komponenten.map((k) => {
          if (!(k.schritt > 0) || !(k.max >= k.min)) {
            throw new Error(`Komponente ${k.id}: ungültiges Raster (min, max, schritt)`);
          }
          Object.keys(k.proGramm || {}).forEach((x) => schluessel.add(x));
          const raster = [];
          const hoechsterK = Math.floor((k.max - k.min) / k.schritt + 1e-9);
          for (let i = 0; i <= hoechsterK; i++) raster.push(k.min + i * k.schritt);
          const standard = typeof k.standard === 'number' ? k.standard : k.min;
          return {
            id: k.id,
            pg: vektor(k.proGramm || {}),
            standard,
            lambdaAktiv: standard > 0,
            raster,
            start: rasterWert(k, standard),
          };
        });
        return { id: v.id, komponenten, schluessel: [...schluessel] };
      }),
    };
  });

  const bewertet = Object.keys(gewichte)
    .filter((k) => ziele[k] > 0)
    .map((k) => ({
      idx: namen.indexOf(k),
      ziel: ziele[k],
      gewicht: gewichte[k],
      untergrenze: new Set(eingabe.nurUntergrenze ?? NUR_UNTERGRENZE_VORGABE).has(k),
      obergrenze: new Set(eingabe.nurObergrenze ?? NUR_OBERGRENZE_VORGABE).has(k),
    }));

  // Nur diese Nährstoffe gehen in J ein
  const kcalIdx = namen.indexOf('kcal'), eiweissIdx = namen.indexOf('eiweiss');
  const relevant = [...new Set([...bewertet.map((b) => b.idx), kcalIdx, eiweissIdx])].filter((x) => x >= 0);
  for (const b of bewertet) b.stelle = relevant.indexOf(b.idx);

  return {
    relevant,
    kcalStelle: relevant.indexOf(kcalIdx),
    eiweissStelle: relevant.indexOf(eiweissIdx),
    ziele,
    namen,
    festVektor,
    festSchluessel: [...festSchluessel],
    bewertet,
    lambda: eingabe.lambda ?? LAMBDA_VORGABE,
    eiweissIdx: namen.indexOf('eiweiss'),
    kcalIdx: namen.indexOf('kcal'),
    eiweissZiel: eingabe.eiweissProHauptmahlzeit ?? null,
    mu: eingabe.mu ?? 1,
    offen: normOffen,
  };
}

/**
 * Berechnet J für eine konkrete Auswahl (Variante und Gramm je Komponente).
 * Reihenfolge der Summen wie in der Spezifikation: Fest, dann Mahlzeit für Mahlzeit.
 * @param {Object} o normierte Eingabe (aus normiere)
 * @param {Array<{v:number, g:number[]}>} sel je offene Mahlzeit: Variantenindex und Gramm je Komponente
 * @returns {{j:number, ist:Float64Array, mahlzeitTot:Float64Array[]}} Zielfunktion, Tageswerte (kcal, g) und Werte je Mahlzeit
 */
function bewerteIntern(o, sel) {
  const n = o.namen.length;
  const ist = Float64Array.from(o.festVektor);
  const mahlzeitTot = [];
  let lambdaSumme = 0;

  for (let i = 0; i < o.offen.length; i++) {
    const komponenten = o.offen[i].varianten[sel[i].v].komponenten;
    const tot = new Float64Array(n);
    for (let c = 0; c < komponenten.length; c++) {
      const k = komponenten[c];
      const menge = sel[i].g[c];
      const pg = k.pg;
      for (let x = 0; x < n; x++) tot[x] += menge * pg[x];
      if (k.lambdaAktiv) {
        lambdaSumme += ((menge - k.standard) / k.standard) ** 2;
      }
    }
    mahlzeitTot.push(tot);
    for (let x = 0; x < n; x++) ist[x] += tot[x];
  }

  let j = 0;
  for (const b of o.bewertet) {
    let a = (ist[b.idx] - b.ziel) / b.ziel;
    if (b.untergrenze) a = a < 0 ? a : 0;
    if (b.obergrenze) a = a > 0 ? a : 0;
    j += b.gewicht * a * a;
  }
  j += o.lambda * lambdaSumme;

  if (o.eiweissZiel !== null && o.eiweissZiel > 0) {
    const z = o.eiweissZiel;
    o.offen.forEach((m, i) => {
      if (!m.hauptmahlzeit) return;
      const e = o.eiweissIdx >= 0 ? mahlzeitTot[i][o.eiweissIdx] : 0;
      if (e < z) j += o.mu * ((z - e) / z) ** 2;
    });
  }

  // soll: Kalorien, die eine Mahlzeit nach ihrem Anteil am Tag haben soll
  if (o.kcalIdx >= 0) o.offen.forEach((m, i) => { if (m.soll) j += SOLL_GEWICHT * (mahlzeitTot[i][o.kcalIdx] / m.soll - 1) ** 2; });

  return { j, ist, mahlzeitTot };
}

/**
 * Koordinatenabstieg für eine feste Variantenkombination.
 * @param {Object} o normierte Eingabe
 * @param {number[]} vs Variantenindex je offene Mahlzeit
 * @returns {{j:number, sel:Array}} bestes J und Auswahl dieser Kombination
 */
function optimiereKombination(o, vs) {
  const sel = o.offen.map((m, i) => ({
    v: vs[i],
    g: m.varianten[vs[i]].komponenten.map((k) => k.start),
  }));

  // Schnelle Bewertung: Je Probe ändert sich nur eine Komponente. Alles davor steht als Zwischensumme bereit,
  // alles danach wird in derselben Reihenfolge wie in bewerteIntern addiert, damit J auf das Bit gleich bleibt.
  const { relevant, bewertet } = o, r = relevant.length, anzahl = o.offen.length;
  const listen = o.offen.map((m, i) => m.varianten[vs[i]].komponenten);
  const strafe = (k, menge) => ((menge - k.standard) / k.standard) ** 2;
  const produkt = listen.map((l, i) => l.map((k, c) => Float64Array.from(relevant, (x) => sel[i].g[c] * k.pg[x])));
  const summen = listen.map((l, i) => { const t = new Float64Array(r); for (const v of produkt[i]) for (let x = 0; x < r; x++) t[x] += v[x]; return t; });
  const davorTag = new Float64Array(r), davor = new Float64Array(r), tot = new Float64Array(r), ist = new Float64Array(r);
  const probe = (i, c, g, davorStrafe) => {
    const l = listen[i], pg = l[c].pg;
    for (let x = 0; x < r; x++) {
      let t = davor[x] + g * pg[relevant[x]];
      for (let d = c + 1; d < l.length; d++) t += produkt[i][d][x];
      tot[x] = t;
      let s = davorTag[x] + t;
      for (let m = i + 1; m < anzahl; m++) s += summen[m][x];
      ist[x] = s;
    }
    let lambdaSumme = davorStrafe;
    if (l[c].lambdaAktiv) lambdaSumme += strafe(l[c], g);
    for (let m = i; m < anzahl; m++) for (let d = m === i ? c + 1 : 0; d < listen[m].length; d++) if (listen[m][d].lambdaAktiv) lambdaSumme += strafe(listen[m][d], sel[m].g[d]);
    let j = 0;
    for (const w of bewertet) {
      let a = (ist[w.stelle] - w.ziel) / w.ziel;
      if (w.untergrenze) a = a < 0 ? a : 0;
      if (w.obergrenze) a = a > 0 ? a : 0;
      j += w.gewicht * a * a;
    }
    j += o.lambda * lambdaSumme;
    if (o.eiweissZiel !== null && o.eiweissZiel > 0) {
      for (let m = 0; m < anzahl; m++) {
        if (!o.offen[m].hauptmahlzeit) continue;
        const e = o.eiweissStelle >= 0 ? (m === i ? tot : summen[m])[o.eiweissStelle] : 0;
        if (e < o.eiweissZiel) j += o.mu * ((o.eiweissZiel - e) / o.eiweissZiel) ** 2;
      }
    }
    if (o.kcalStelle >= 0) for (let m = 0; m < anzahl; m++) if (o.offen[m].soll) j += SOLL_GEWICHT * ((m === i ? tot : summen[m])[o.kcalStelle] / o.offen[m].soll - 1) ** 2;
    return j;
  };

  // Vorauswahl: J bis auf einen festen Rest und Rundung. Genau gerechnet wird nur, was dem Besten bis auf GENAU nahekommt.
  const rest = new Float64Array(r), eigen = new Float64Array(r); let grob = new Float64Array(64);
  const vorauswahl = (i, c) => {
    const l = listen[i], k = l[c], pg = k.pg, raster = k.raster, mahl = o.offen[i];
    if (grob.length < raster.length) grob = new Float64Array(raster.length);
    for (let x = 0; x < r; x++) {
      let t = davor[x]; for (let d = c + 1; d < l.length; d++) t += produkt[i][d][x];
      eigen[x] = t; t += davorTag[x]; for (let m = i + 1; m < anzahl; m++) t += summen[m][x];
      rest[x] = t;
    }
    const e = o.eiweissStelle, q = o.kcalStelle, mitEiweiss = o.eiweissZiel > 0 && mahl.hauptmahlzeit;
    let min = Infinity;
    for (let n = 0; n < raster.length; n++) {
      const g = raster[n]; let j = k.lambdaAktiv ? o.lambda * strafe(k, g) : 0;
      for (const w of bewertet) {
        let a = (rest[w.stelle] + g * pg[w.idx] - w.ziel) / w.ziel;
        if ((w.untergrenze && a > 0) || (w.obergrenze && a < 0)) a = 0;
        j += w.gewicht * a * a;
      }
      if (mitEiweiss) { const f = o.eiweissZiel - (e >= 0 ? eigen[e] + g * pg[relevant[e]] : 0); if (f > 0) j += o.mu * (f / o.eiweissZiel) ** 2; }
      if (q >= 0 && mahl.soll) j += SOLL_GEWICHT * ((eigen[q] + g * pg[relevant[q]]) / mahl.soll - 1) ** 2;
      grob[n] = j; if (j < min) min = j;
    }
    return min + GENAU * (1 + min);
  };

  let geaendert = true;
  let runde = 0;
  while (geaendert && runde < MAX_RUNDEN) {
    geaendert = false;
    runde++;
    for (let x = 0; x < r; x++) davorTag[x] = o.festVektor[relevant[x]];
    let davorStrafe = 0;
    for (let i = 0; i < anzahl; i++) {
      const komponenten = listen[i];
      davor.fill(0);
      for (let c = 0; c < komponenten.length; c++) {
        const k = komponenten[c], alt = sel[i].g[c];
        let besteJ = Infinity;
        let besteG = alt;
        const grenze = vorauswahl(i, c);
        for (let n = 0; n < k.raster.length; n++) {
          if (grob[n] > grenze) continue;
          const g = k.raster[n], j = probe(i, c, g, davorStrafe);
          if (j < besteJ || (j === besteJ && g < besteG)) {
            besteJ = j;
            besteG = g;
          }
        }
        if (besteG !== alt) {
          geaendert = true; sel[i].g[c] = besteG;
          for (let x = 0; x < r; x++) produkt[i][c][x] = besteG * k.pg[relevant[x]];
        }
        for (let x = 0; x < r; x++) davor[x] += produkt[i][c][x];
        if (k.lambdaAktiv) davorStrafe += strafe(k, besteG);
      }
      for (let x = 0; x < r; x++) { summen[i][x] = davor[x]; davorTag[x] += davor[x]; }
    }
  }

  return { j: bewerteIntern(o, sel).j, sel };
}

/**
 * Erhöht einen Varianten-Zähler wie eine Mehrstellen-Zahl.
 * @param {number[]} vs Zähler (wird verändert)
 * @param {number[]} grenzen Anzahl Varianten je Mahlzeit
 * @returns {boolean} false, wenn alle Kombinationen durch sind
 */
function naechsteKombination(vs, grenzen) {
  for (let i = vs.length - 1; i >= 0; i--) {
    vs[i]++;
    if (vs[i] < grenzen[i]) return true;
    vs[i] = 0;
  }
  return false;
}

/**
 * Wählt Varianten und Mengen: alle Kombinationen (bis 64), sonst gierig.
 * @param {Object} o normierte Eingabe
 * @returns {{j:number, sel:Array}} bestes Ergebnis
 */
function waehleBeste(o) {
  const grenzen = o.offen.map((m) => m.varianten.length);
  const produkt = grenzen.reduce((a, b) => a * b, 1);

  if (produkt <= MAX_KOMBINATIONEN) {
    const vs = grenzen.map(() => 0);
    let beste = null;
    do {
      const erg = optimiereKombination(o, vs.slice());
      if (beste === null || erg.j < beste.j) beste = erg;
    } while (naechsteKombination(vs, grenzen));
    return beste;
  }

  // Gierig: Start mit Variante 0, dann je Mahlzeit die beste Variante bei festen anderen.
  const vs = grenzen.map(() => 0);
  let beste = optimiereKombination(o, vs.slice());
  for (let d = 0; d < GIERIG_DURCHGAENGE; d++) {
    for (let i = 0; i < vs.length; i++) {
      let bestV = vs[i];
      let bestErg = null;
      for (let v = 0; v < grenzen[i]; v++) {
        const probe = vs.slice();
        probe[i] = v;
        const erg = optimiereKombination(o, probe);
        if (bestErg === null || erg.j < bestErg.j) {
          bestErg = erg;
          bestV = v;
        }
      }
      vs[i] = bestV;
      if (bestErg.j < beste.j) beste = bestErg;
    }
  }
  return beste;
}

/**
 * Wandelt einen Nährstoffvektor in ein Objekt Kurzname -> Wert, nur für die gewünschten Schlüssel.
 * @param {Object} o normierte Eingabe
 * @param {Float64Array} vektor Werte je Nährstoff (kcal bzw. g)
 * @param {number[]} indizes Positionen in o.namen
 * @returns {Object} Kurzname -> Wert
 */
function alsObjekt(o, vektor, indizes) {
  const ergebnis = {};
  for (const x of indizes) ergebnis[o.namen[x]] = vektor[x];
  return ergebnis;
}

/**
 * Optimiert die Mengen der offenen Mahlzeiten (Varianten und Gramm) auf die Tagesziele.
 * Ziele in kcal bzw. g je Tag, Mengen in g, lambda und mu dimensionslos.
 * @param {Object} eingabe {ziele, fest, offen, gewichte?, nurUntergrenze?, nurObergrenze?, lambda?, eiweissProHauptmahlzeit?, mu?}
 * @returns {{mahlzeiten:Object[], tag:Object, j:number, abweichung:Object, imRahmen:boolean}}
 *   mahlzeiten: [{id, variante, gramm:{komponentenId: g}, werte}] (werte in kcal bzw. g),
 *   tag: Tageswerte (kcal, g), j: Zielfunktion (dimensionslos),
 *   abweichung: Prozent (1 Nachkommastelle) je Ziel > 0, imRahmen: Prüfergebnis
 */
export function optimiere(eingabe) {
  const o = normiere(eingabe);
  const beste = waehleBeste(o);
  const { j, ist, mahlzeitTot } = bewerteIntern(o, beste.sel);

  const mahlzeiten = o.offen.map((m, i) => {
    const variante = m.varianten[beste.sel[i].v];
    const gramm = {};
    variante.komponenten.forEach((k, c) => {
      gramm[k.id] = beste.sel[i].g[c];
    });
    const werte = alsObjekt(o, mahlzeitTot[i], variante.schluessel.map((k) => o.namen.indexOf(k)));
    return { id: m.id, variante: variante.id, gramm, werte };
  });

  const tagIndizes = [];
  const tagSchluessel = new Set(o.festSchluessel);
  for (const m of mahlzeiten) Object.keys(m.werte).forEach((k) => tagSchluessel.add(k));
  for (const k of tagSchluessel) tagIndizes.push(o.namen.indexOf(k));
  const tag = alsObjekt(o, ist, tagIndizes);

  // Abweichung in Prozent: unrundet für die Prüfung, gerundet für die Ausgabe.
  const abweichungRoh = {};
  for (const k of Object.keys(o.ziele)) {
    const ziel = o.ziele[k];
    if (!(ziel > 0)) continue;
    const x = o.namen.indexOf(k);
    if (x < 0) continue; // Schlüssel wie zuckerMax oder eiweissProHauptmahlzeit sind keine Nährstoffe (Claude, 14.12.)
    const istWert = ist[x];
    abweichungRoh[k] = ((istWert - ziel) / ziel) * 100;
  }
  const abweichung = {};
  for (const k of Object.keys(abweichungRoh)) {
    abweichung[k] = Math.round(abweichungRoh[k] * 10) / 10;
  }

  const imGrenzen = (k, grenze) => abweichungRoh[k] === undefined || Math.abs(abweichungRoh[k]) <= grenze;
  const imRahmen = imGrenzen('kcal', 5) && imGrenzen('eiweiss', 10) && imGrenzen('fett', 10) && imGrenzen('kh', 10);

  return { mahlzeiten, tag, j, abweichung, imRahmen };
}

/**
 * Zielfunktion J für eine konkrete Auswahl (kleiner ist besser).
 * @param {Object} eingabe gleiche Eingabe wie optimiere()
 * @param {Array<{id:string, variante?:string, gramm?:Object}>} auswahl Liste wie mahlzeiten aus optimiere();
 *   fehlende Variante = erste Variante, fehlendes Gramm = Startwert (Standard auf Raster)
 * @returns {number} J (dimensionslos)
 */
export function bewerte(eingabe, auswahl) {
  const o = normiere(eingabe);
  const sel = o.offen.map((m) => {
    const wahl = (auswahl || []).find((w) => w.id === m.id) || {};
    let v = 0;
    if (wahl.variante !== undefined) {
      const gefunden = m.varianten.findIndex((vr) => vr.id === wahl.variante);
      if (gefunden < 0) throw new Error(`Mahlzeit ${m.id}: Variante ${wahl.variante} unbekannt`);
      v = gefunden;
    }
    const g = m.varianten[v].komponenten.map((k) => {
      const menge = wahl.gramm ? wahl.gramm[k.id] : undefined;
      return menge !== undefined ? menge : k.start;
    });
    return { v, g };
  });
  return bewerteIntern(o, sel).j;
}
