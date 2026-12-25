// Sicherung, Laden und Gelerntes. Alles bleibt auf dem Gerät, bis du die Datei selbst teilst.
import { zeichen } from './bilder.js';
import { umbau, zeig } from './wachsen.js';
import { wischbar } from './wisch.js';
import { oeffneBlatt } from './blatt.js';
import { lies } from './speicher.js';
import { baueSicherung, TEILE } from '../kern/sicherung.js';

const FEHLER = { format: 'Das ist keine Nutri-Datei.', neuer: 'Die Datei ist aus einer neueren App.', kaputt: 'Die Datei ist beschädigt.', lesen: 'Die Datei lässt sich nicht lesen.', schreiben: 'Nicht geladen. Deine Daten sind unverändert.' };
const MAX = 60e6; // größer ist keine Sicherung

function el(tag, klasse, text) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (text != null) e.append(text);
  return e;
}
function knopf(klasse, text, beiKlick) { const b = el('button', klasse, text); b.type = 'button'; b.addEventListener('click', beiKlick); return b; }
const tagText = (iso, jahr = false) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', ...(jahr ? { year: 'numeric' } : {}) });

/** Sicherung direkt aus dem Speicher, wenn die App nicht startet */
export async function sichereRoh() {
  const daten = Object.fromEntries(await Promise.all(Object.keys(TEILE).map(async (k) => [k, await lies(k)]))), jetzt = new Date().toISOString(), profil = await lies('profil');
  await sichere({ sicherung: () => ({ name: `nutri-${jetzt.slice(0, 10)}.json`, text: JSON.stringify(baueSicherung(profil, daten, jetzt)) }), merkeSicherung() {} });
}

/** Teilt oder speichert die Sicherung. @returns {Promise<boolean>} false, wenn abgebrochen */
async function sichere(z) {
  const { name, text } = z.sicherung(), datei = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); z.merkeSicherung(); return true; } catch (f) { if (f?.name === 'AbortError') return false; }
  }
  const a = el('a'), url = URL.createObjectURL(datei); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); z.merkeSicherung(); return true;
}

/** Knopf, der eine Datei wählen lässt. beiDatei bekommt den Inhalt, beiFehler einen Schlüssel aus FEHLER. */
function dateiKnopf(klasse, text, beiDatei, beiFehler) {
  const feld = el('input'); feld.type = 'file'; feld.accept = 'application/json,.json'; feld.hidden = true;
  feld.addEventListener('change', async () => {
    const d = feld.files[0]; feld.value = ''; if (!d) return;
    let inhalt; try { if (d.size > MAX) throw new Error('zu groß'); inhalt = await d.text(); } catch { beiFehler('lesen'); return; }
    await beiDatei(inhalt);
  });
  const b = knopf(klasse, text, () => feld.click()), huelle = el('div', 'd-datei'); huelle.append(b, feld); return { huelle, knopf: b };
}

const pfeil = (wert) => { const p = el('span', wert > 0 ? 'd-auf' : 'd-ab', zeichen(wert > 0 ? 'auf' : 'ab')); p.setAttribute('role', 'img'); p.setAttribute('aria-label', wert > 0 ? 'lieber' : 'seltener'); return p; };
function regelListe(regeln) {
  const l = el('ul', 'd-liste'); for (const r of regeln) { const x = el('li', 'd-zeile'); x.append(el('span', 'd-name', r.text), pfeil(r.wert)); l.append(x); } return l;
}

function fragSicherung(z, x) {
  oeffneBlatt({ titel: 'Sicherung laden', fuelle: (box) => {
    const fehler = el('p', 'ob-fehler'); fehler.hidden = true; fehler.setAttribute('role', 'alert');
    const b = knopf('knopf', 'Alles ersetzen', async () => {
      b.disabled = true; try { await z.ladeSicherung(x); location.reload(); } catch (f) { console.error(f); b.disabled = false; fehler.textContent = FEHLER.schreiben; zeig(fehler, true); }
    });
    box.append(el('p', 'd-gross', tagText(x.erstellt, true)), el('p', 'leise d-text', `${x.tage.toLocaleString('de-DE')} ${x.tage === 1 ? 'Tag' : 'Tage'}. Ersetzt alles auf diesem Gerät.`), fehler, b);
  } });
}
function fragAnpassung(z, x) {
  oeffneBlatt({ titel: 'Anpassung', fuelle: (box, zu) => { box.append(regelListe(x.regeln), knopf('knopf', 'Übernehmen', () => { z.nimmAnpassung(x); zu(); })); } });
}

/** Blatt „Gelernt“: Vorlieben aus dem Wischen und die Anpassung. */
export function oeffneGelernt(z) {
  let ab = null, sicher = false;
  oeffneBlatt({ titel: 'Gelernt', beiZu: () => ab?.(), fuelle: (box) => {
    const zeichne = () => {
      const v = z.vorlieben(), teile = [];
      if (v.liste.length) {
        const l = el('ul', 'd-liste');
        for (const x of v.liste) { const punkt = el('li'), zeile = el('div', 'd-zeile'), weg = knopf('rund d-weg', zeichen('kreuz'), () => z.vergiss(x.schluessel)); weg.setAttribute('aria-label', `${x.name} vergessen`); zeile.append(el('span', 'd-name', x.name), pfeil(x.wert), weg); punkt.append(wischbar(zeile, () => z.vergiss(x.schluessel), x.name)); l.append(punkt); }
        teile.push(l);
      }
      if (v.regeln.length) teile.push(el('h3', 'd-titel', `Anpassung vom ${tagText(v.vom)}`), regelListe(v.regeln), knopf('knopf zweit', 'Anpassung entfernen', () => z.entferneAnpassung()));
      if (!teile.length) teile.push(el('p', 'leise d-leer', 'Noch nichts'));
      if (v.liste.length) teile.push(knopf('knopf zweit', sicher ? 'Wirklich alles vergessen?' : 'Alles vergessen', () => { if (sicher) { sicher = false; z.vergissAlles(); } else { sicher = true; zeichne(); box.querySelector('.d-sicher')?.focus(); } }));
      if (v.liste.length) teile.at(-1).classList.add('d-sicher');
      const fokusWeg = box.contains(document.activeElement); umbau(box, () => box.replaceChildren(...teile));
      if (fokusWeg && !box.contains(document.activeElement)) box.closest('.blatt')?.querySelector('.blatt-zu')?.focus({ preventScroll: true });
    };
    zeichne(); ab = z.beiAenderung(zeichne);
  } });
}

const QUELLEN = [
  ['Fotos', 'Unsplash: Alex Bayev, alishefi, Amirali Mirhashemian, Andrea Niebuhr, Anh Nguyen, Anna Przepiorka, Anshu A, Artem Beliaikin, Abdelrahman Sarayreh, Bakd&Raw by Karolin Baitinger, Brooke Lark, cala, Caroline Green, Cosmin Ursea, Dima Solomin, Dose Juice, Filipp Romanovski, gabbiistudios, Heather Barnes, imad 786, Jennifer Pallian, Jordon Kaplan, Lindsay Moe, Lukasz Rawa, LyfeFuel, Mads Eneqvist, Margarita Zueva, Marios Gkortsilas, Max Griss, Nathan Dumlao, Nick Kimel, Samuel Charris, Sheri Silver, Sophie Popplewell, Stephanie Monfette, Tatiana, William Wallace, American Heritage Chocolate, Ana Achim, Brigitta Baranyi, Daniela Crucez, Denisa Zamfir, Dilara, Dillon Lobo, Elena Leya, Faris Mohammed, Fernando Lavin, Fiona Murray Degraaff, Ilaria Matarazzo, Karolina Kolodziejczak, Leanna Myers, Leo_visions, Luke Madziwa, Maja Vujic, Markus Spiske, Maryam Sicard, Micheile Henderson, Miu Sua, Monika Grabkowska, Oleh Aleinyk, Rasa Dibalik Lensa, Sebastian Coman Photography, Toa Heftiba, Vd Photography, Vicky Ng, Victoria V, Zhang Liven, Zoshua Colah, Christine Isakzhanova, Yoav Aziz, Tyrone Sanders, Ira G, Joe Boshra, Alexandra Golovac, Stephanie Sarlos, Davey Gravy, Tommaso Ubezio, Dmitriy Frantsev, Phillip Goldsberry, Minyeong Jeong, Mark Konig, Jana Ohajdova, Liv Hema, Sophie Lee Tin Yien, Salm Dans, Tommao Wang, Andy Hay, Eiliv Aceron, Chris Reyem, Luke Tokaryk, Joseph Gonzalez, Rohith Murali, Sunorwind, Lee Milo, Gabriella Clare Marino, Jordi Pujadas, Anbinh Pho, Pixzolo Photography, Nerfee Mirandilla, David Foodphototasty, Emily Webster, Dmitry Pavlovsky, John Aledia, Green And Great, Mahadev Ittina, Jezebel Rose, K Azwan, Israel Albornoz, Ryan Kwok, Markus Winkler, Susann Schuster, Kalyani Akella, Charlesdeluvio, Mohammad Fahim, Dr Muhammad Amer, Andreas Andreas Conrad, Matthias Oberholzer, Madeline Liu, Nicholas Ng, Lili Liu, Diego Arenas De Rodrigo, Joshua Kettle, Andrey Camara, Vinitha V, Avni, Vk Bro, Esperanza Doronila, Sarabjeet Singh, Pranjall Kumar, Thomas Wavid Johns, Abdullah Guc, Alexandra Tran, Federico Ramirez, Arne Buss, Jackson Kondili, Vitor Monthay, Robby Mccullough, Frankie Lopez, Snappr, Nadine Primeau, Christopher Chung, Orkun Orcan, Yoad Shejtman, Caroline Attwood, Yasin Onus, Llio Angharad, Frames For Your Heart, Lefteris Kallergis, Kalisha Ocheni, Christina Rumpf, Ophelie Pgt, Babette Landmesser, Jonathan Pielmayer, Redd Francisco, Luke Scarpino, Le Buzz Studio, David B Townsend, Julia Zyablova, Dimitri Photography, Mike Van Den Bos, Benjamin Brunner, Lama Roscu, Isaiah Kaskar, Tahirah Walker, Kelsey Todd, Patrick Langwallner, Gennady Zakharin, Ali Robins, Tatiana Zhukova, Alicia Christin Gerald, Carolyn Delacorte, Moira Nazzari, Aboodi Vesakaran, Louis Hansel, Alexander Schimmeck, Courtney Cook, Takuya Nagaoka, Cindy Bartillon, Rodrigo Rodrigues Wolf R T, Laura Adai, Marie Dehayes, Montatip Lilitsanong, The Lore, Deepansh Khurana', 'https://unsplash.com/license'],
  ['Nährwerte', 'Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0. CC BY 4.0, für Nutri umgerechnet.', 'https://doi.org/10.25826/Data20251217-134202-0'],
  ['Produkte', 'Open Food Facts, Open Database License (ODbL).', 'https://world.openfoodfacts.org'],
  ['Referenzwerte', 'Deutsche Gesellschaft für Ernährung, 2025.', 'https://www.dge.de/wissenschaft/referenzwerte/'],
  ['Gewichtsmodell', 'Hall et al. (2011), The Lancet 378.', 'https://doi.org/10.1016/S0140-6736(11)60812-X'],
];
/** Herkunft der Daten, vom BLS und von Open Food Facts verlangt */
export function oeffneQuellen() {
  oeffneBlatt({ titel: 'Quellen', fuelle: (box) => {
    for (const [name, text, ort] of QUELLEN) { const s = el('section', 'd-quelle'), a = el('a', 'd-link', new URL(ort).hostname.replace('www.', '')); a.href = ort; a.target = '_blank'; a.rel = 'noopener noreferrer'; s.append(el('h3', 'd-titel', name), el('p', undefined, text), a); box.append(s); }
  } });
}

/** Abschnitt auf der Seite Ich */
export function baueDaten(z) {
  const box = el('section', 'd-abschnitt'), kopf = el('div', 'd-kopf'), fehler = el('p', 'ob-fehler'); fehler.hidden = true; fehler.setAttribute('role', 'alert');
  kopf.append(el('h2', 'w-abschnitt', 'Sicherung')); const alt = z.sicherungFaellig; if (z.gesichert || alt) kopf.append(el('span', alt ? 'd-alt' : 'leise', z.gesichert ? tagText(z.gesichert) : 'Noch nie'));
  const zeige = (f) => { fehler.textContent = FEHLER[f]; zeig(fehler, true); };
  const sichern = knopf(alt ? 'knopf' : 'knopf zweit', 'Sichern', () => { zeig(fehler, false); sichere(z).catch((f) => { console.error(f); zeige('lesen'); }); }); sichern.dataset.fokus = 'sichern';
  const laden = dateiKnopf('knopf zweit', 'Laden', async (inhalt) => { zeig(fehler, false); const x = await z.pruefeDatei(inhalt); if (x.fehler) zeige(x.fehler); else if (x.art === 'anpassung') fragAnpassung(z, x); else fragSicherung(z, x); }, zeige); laden.knopf.dataset.fokus = 'laden';
  const reihe = el('div', 'd-reihe'); reihe.append(sichern, laden.huelle); box.append(kopf, reihe, fehler); return box;
}

/** Knopf für den ersten Start: Auf einem leeren Gerät wird ohne Rückfrage geladen. vorher stoppt das Onboarding. */
export function baueErstLaden(vorher) {
  const box = el('div', 'd-erst'), fehler = el('p', 'ob-fehler'); fehler.hidden = true; fehler.setAttribute('role', 'alert');
  const zeige = (f) => { fehler.textContent = FEHLER[f]; zeig(fehler, true); };
  const b = dateiKnopf('d-laden', 'Sicherung laden', async (inhalt) => {
    zeig(fehler, false);
    try {
      const { ersetzeAlles, pruefeDatei } = await import('./zustand.js'), x = await pruefeDatei(inhalt);
      if (x.fehler || x.art !== 'sicherung') { zeige(x.fehler || 'format'); return; }
      const weiter = vorher(); try { await ersetzeAlles(x); location.reload(); } catch (f) { weiter(); throw f; }
    } catch (f) { console.error(f); zeige('schreiben'); }
  }, zeige);
  box.append(b.huelle, fehler); return box;
}
