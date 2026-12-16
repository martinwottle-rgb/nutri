// Welches Foto zu welchem Gericht gehört. Wenige Fotos im selben Stil, jedes für mehrere Gerichte (fotos/, Unsplash).
// Grund: Farbe am unteren Rand des Fotos, darauf steht der Text. weg: so viel Prozent der Breite rückt das Foto hoch, damit der Teller frei liegt.
const F = {
  asia: ['#1f140f', 11], asiafleisch: ['#9a9e98', 36], bowl: ['#d2d8eb', 28], broetchen: ['#b9936c', 28], brot: ['#beb6a7', 32], burger: ['#e0e2e7', 38], chili: ['#a8a199', 13], curry: ['#c9c9cf', 24], ei: ['#f4be6f', 0],
  filet: ['#bbb4b2', 18], fisch: ['#ceccca', 30], fleisch: ['#c5c6c5', 5], garnelen: ['#e1e1e2', 15], griechisch: ['#aaa5a9', 26], gruensmoothie: ['#cacacc', 44], gulasch: ['#b5b3b2', 30], hafer: ['#dcb3ac', 38], huhn: ['#c7dae0', 30], huhncurry: ['#b0b6b1', 22],
  hummus: ['#d9cdca', 23], joghurt: ['#cdccca', 15], kartoffel: ['#a6b2a5', 2], muesli: ['#b8aa9b', 30], nudeln: ['#f0edea', 36], nuesse: ['#e1dfdf', 34], obst: ['#c7ccd1', 22], ofen: ['#b9b8a8', 15], pancakes: ['#c4b9ae', 33], pilzrahm: ['#dedede', 29],
  reis: ['#bcbbac', 33], risotto: ['#0f0f13', 26], salat: ['#8fa5a5', 23], smoothie: ['#ebeae8', 24], suppe: ['#d9d7d5', 40], wrap: ['#bdaa9c', 46],
};
const G = {
  hafer: 'haferporridge_skyr_beeren overnight_oats skyr_bowl_haferflocken chia_pudding_soja porridge_banane_erdnussmus porridge_birne_haselnuesse',
  muesli: 'muesli_apfel_kernen joghurt_nuss_hafer_knusper hirsebrei_apfel_zimt schoko_haferbrei_kakao',
  joghurt: 'quark_obst_nuesse skyr_heidelbeeren_leinsamen quark_orange_mandeln joghurt_heidelbeeren snack_quark_beeren snack_skyr_honig_nuesse',
  ei: 'ruehrei_brot_tomaten omelett_spinat_feta tortilla_ruehrei_paprika kraeuterruehrei_brot_salat spiegelei_spinat_brot kartoffel_gemuese_omelett gekochtes_ei_tomaten ruehrtofu_brot',
  brot: 'avocadobrot_ei brot_frischkaese_gurke hummusbrot_gemuese lachsbrot_quark brot_ei_gurke tofu_aufstrich_paprika_roggen knaeckebrot_huettenkaese_rohkost knaeckebrot_huettenkaese_tomate abend_brotzeit_rohkost snack_reiswaffeln_frischkaese',
  broetchen: 'kaese_schinken_broetchen broetchen_pute_tomate tomaten_mozzarella_brot broetchen_steakstreifen_rucola', burger: 'burger_broetchen_rinderhack',
  pancakes: 'bananen_hafer_pancakes', smoothie: 'beeren_smoothie_skyr_hafer bananen_milch_kakao', gruensmoothie: 'gruener_smoothie_spinat_banane',
  chili: 'shakshuka_brot chili_con_carne chili_sin_carne linseneintopf linseneintopf_pute curry_linsensuppe_karotten minestrone_weisse_bohnen kichererbsen_eintopf_spinat quinoa_topf_kidneybohnen',
  gulasch: 'rindergulasch_kartoffeln weisskohl_eintopf_rinderhack kartoffel_lauch_topf_hack hack_weisskohl_pfanne', suppe: 'kartoffelsuppe_kochschinken suesskartoffel_erdnuss_eintopf miso_suppe_tofu_reisnudeln haehnchen_gemuese_suppe_nudeln fischtopf_kartoffeln_kabeljau',
  fisch: 'fisch_ofenlachs_brokkoli lachs_zucchini_couscous fisch_lachs_bowl_edamame linsensalat_raeucherlachs', filet: 'fisch_seelachs_tomate fisch_forelle_kartoffeln_gurke kabeljau_ofengemuese',
  garnelen: 'fisch_garnelen_reisnudeln tomatenreis_garnelen reisnudelsalat_garnelen garnelen_knoblauch_brot',
  nudeln: 'fisch_thunfischnudeln spaghetti_bolognese linsenbolognese nudelauflauf_brokkoli pasta_getrocknete_tomaten_rucola tomaten_nudeln_haehnchen nudeln_spinat_frischkaese linsen_nudeln_tomate chili_nudeln_hack kaesenudeln_brokkoli gnocchi_pfanne_haehnchen_spinat gnocchi_spinat_feta gnocchi_tomate_mozzarella',
  asia: 'reisnudeln_tofu_erdnuss erdnussnudeln_tofu', asiafleisch: 'asia_hack_reisnudeln rindfleisch_reisnudeln_pakchoi rindfleisch_brokkoli_pfanne teriyaki_haehnchen_reis',
  curry: 'kuerbis_linsen_curry kichererbsen_spinat_curry kokos_reis_tofu tofu_gemuese_pfanne', huhncurry: 'haehnchen_curry_vollkornreis paprika_reis_hack', risotto: 'champignon_risotto',
  reis: 'haehnchen_gemuese_reis reistopf_haehnchen_erbsen gebratener_reis_ei_erbsen couscous_pfanne_haehnchen putenstreifen_paprika_couscous haehnchen_couscous_ofengemuese',
  huhn: 'haehnchen_suesskartoffel_blech haehnchen_ofenkarotten_kartoffeln', pilzrahm: 'putengeschnetzeltes_champignons schweinefilet_champignons_nudeln frikadellen_pueree_karotten kartoffelgratin_pute', fleisch: 'schweinefilet_bohnen_kartoffeln steak_ofenkartoffeln_kraeuterquark',
  kartoffel: 'ofenkartoffel_kraeuterquark kartoffeln_ei_senfsosse kartoffeln_quark_leinoel', ofen: 'feta_ofen_tomaten_brot blumenkohl_blech_kichererbsen ofentofu_suesskartoffel_brokkoli aubergine_hack_ueberbacken zucchini_hackfuellung ofengemuese_feta gefuellte_paprika_bulgur suesskartoffel_kichererbsen_tahin karotten_kraeuterquark',
  griechisch: 'abend_griechischer_salat_brot weisse_bohnen_salat_feta rote_bete_salat_feta_walnuesse abend_bohnensalat_thunfisch', salat: 'abend_salat_haehnchen_parmesan edamame_salz',
  bowl: 'abend_linsensalat_feta abend_couscoussalat_feta kichererbsen_bulgursalat_petersilie bulgur_pfanne_feta couscous_kichererbsen_gurke couscous_thunfisch_tomate kichererbsensalat_avocado mexikanische_quinoa_bowl',
  wrap: 'haehnchen_wraps thunfisch_wrap_mais hummus_wrap_gemuese tofu_gemuese_wrap quesadilla_bohnen_mais', hummus: 'snack_gemuesesticks_hummus',
  obst: 'snack_apfel_erdnussmus snack_obst_nuesse', nuesse: 'birne_mandeln orange_haselnuesse datteln_mandelmus dunkle_schokolade_erdbeeren',
};
const ZU = new Map(Object.entries(G).flatMap(([f, ids]) => ids.split(' ').map((id) => [id, f])));
// Eigene und importierte Gerichte: erst der Name, dann die Hauptzutaten. Fleisch und Fisch zeigt ein Foto nur, wenn sie auch drin sind.
const FLEISCH = /haehnchen|pute|hack|rind|schwein|schinken/, FISCH = /lachs|seelachs|kabeljau|forelle|thunfisch/;
const NAME = [[/smoothie|shake/, 'smoothie'], [/pancake|pfannkuchen|waffel|crepe/, 'pancakes'], [/porridge|haferbrei|oats|milchreis|griessbrei/, 'hafer'], [/muesli|granola/, 'muesli'], [/joghurt|quark|skyr/, 'joghurt'], [/hummus/, 'hummus'], [/risotto/, 'risotto'], [/wrap|taco|burrito|quesadilla|doener|falafel/, 'wrap'],
  [/chili|linsensuppe|linseneintopf|bohneneintopf/, 'chili'], [/suppe/, 'suppe'], [/salat/, 'salat'], [/bowl/, 'bowl'], [/omelett|ruehrei|frittata/, 'ei'], [/toast|brot|stulle/, 'brot'], [/pasta|nudel|spaghetti|penne|lasagne|gnocchi|spaetzle/, 'nudeln']];
const FREMD = { burger: 'burger', wrap: 'wrap', doener: 'wrap', falafel: 'wrap', salat: 'griechisch', nudeln: 'nudeln', reis: 'risotto', sandwich: 'broetchen', baguette: 'broetchen' };
const flach = (s) => String(s || '').toLocaleLowerCase('de-DE').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
function wahl({ id, titel, hauptzutaten = [], fremd }) {
  if (ZU.has(id)) return ZU.get(id);
  const n = flach(titel); if (fremd) return FREMD[hauptzutaten[0]] || NAME.find(([r]) => r.test(n))?.[1] || null;
  const z = hauptzutaten.join(' '), fleisch = FLEISCH.test(z), fisch = FISCH.test(z);
  if (/burger/.test(n) && fleisch) return 'burger'; if (/curry/.test(n)) return fleisch ? 'huhncurry' : 'curry'; if (/garnele/.test(z)) return 'garnelen'; if (/gulasch|ragout/.test(n) && fleisch) return 'gulasch';
  const t = NAME.find(([r]) => r.test(n)); if (t) return t[1] === 'nudeln' && /reisnudel|asia|soba|ramen|udon/.test(n) ? (fleisch ? 'asiafleisch' : 'asia') : t[1];
  if (fisch) return 'fisch'; if (/reisnudeln/.test(z)) return fleisch ? 'asiafleisch' : 'asia'; if (/nudeln|gnocchi/.test(z)) return 'nudeln'; if (/haehnchen|pute/.test(z)) return /reis|couscous|bulgur/.test(z) ? 'reis' : 'huhn';
  if (fleisch) return /hack|gulasch/.test(z) ? 'gulasch' : 'fleisch'; if (/brot|knaecke/.test(z)) return 'brot'; if (/broetchen/.test(z)) return 'broetchen'; if (/tortilla/.test(z)) return 'wrap'; if (/haferflocken/.test(z)) return 'muesli'; if (/skyr|quark|joghurt/.test(z)) return 'joghurt';
  if (/reis|kokosmilch/.test(z)) return 'curry'; if (/linsen|bohnen/.test(z)) return 'chili'; if (/couscous|bulgur|quinoa|kichererbsen/.test(z)) return 'bowl'; if (/kartoffel/.test(z)) return 'kartoffel'; if (/\bei\b/.test(z)) return 'ei'; if (/banane|apfel|orange|birne/.test(z)) return 'obst'; if (/nuss|nuesse|mandel|cashew/.test(z)) return 'nuesse';
  return 'ofen';
}
export const FOTOS = Object.keys(F);
const ort = (name, klein) => new URL(`fotos/${klein ? 'k/' : ''}${name}.webp`, import.meta.url).href;
/** Schrift auf einer Farbe: dunkel auf hell, weiß auf dunkel */
const aufHell = (hex) => parseInt(hex.slice(1, 3), 16) * 0.299 + parseInt(hex.slice(3, 5), 16) * 0.587 + parseInt(hex.slice(5, 7), 16) * 0.114 > 130;
/** @returns {{name: string|null, grund: string, hell: boolean, weg: number}} Foto einer Karte; name null: nur Farbe */
export function foto(karte) { const name = wahl(karte), [grund, weg] = F[name] || ['#dcd3c4', 0]; return { name, grund, hell: aufHell(grund), weg }; }
/** Großes oder kleines Bild. Trägt keinen Text, also für Vorleser stumm. */
export function bildEl(name, klein = false) { const b = new Image(); b.src = ort(name, klein); b.alt = ''; b.draggable = false; b.decoding = 'sync'; return b; }
// Einmal geladene Fotos bleiben gehalten, damit ein Neuzeichnen nie auf sie wartet
const gehalten = [];
/** Lädt alle Fotos still im Hintergrund, die kleinen zuerst */
export function ladeFotos() { if (gehalten.length) return; for (const n of FOTOS) gehalten.push(bildEl(n, true)); setTimeout(() => { for (const n of FOTOS) { const b = new Image(); b.decoding = 'async'; b.src = ort(n, false); gehalten.push(b); } }, 1200); }
/** Großes Foto, Teller in der Mitte. teil: gemeinsames Bild beim Wachsen */
export function bildFeld(karte, klasse = '') { const d = document.createElement('div'), f = foto(karte); d.className = `foto ${klasse}`.trim(); d.setAttribute('aria-hidden', 'true'); d.dataset.teil = 'foto'; d.dataset.was = f.name; d.style.setProperty('--foto-grund', f.grund); d.style.setProperty('--weg', f.weg); if (f.name) d.append(bildEl(f.name)); return d; }
/** Runder Teller für Listen. Ohne passendes Foto bleibt der Platz leer. */
export function teller(karte, klasse = '') { const s = document.createElement('span'), { name } = foto(karte); s.className = `teller ${klasse}`.trim(); s.setAttribute('aria-hidden', 'true'); if (name) { s.append(bildEl(name, true)); } return s; }
