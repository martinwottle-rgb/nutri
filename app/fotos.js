// Welches Foto zu welchem Gericht gehört. Wenige Fotos im selben Stil, jedes für mehrere Gerichte (fotos/, Unsplash).
// Grund: Farbe am unteren Rand des Fotos, darauf steht der Text. weg: so viel Prozent der Breite rückt das Foto hoch, damit der Teller frei liegt.
const F = {
  asia: ['#1f140f', 11], asiafleisch: ['#9a9e98', 36], bowl: ['#d2d8eb', 28], broetchen: ['#b9936c', 28], brot: ['#beb6a7', 32], burger: ['#e0e2e7', 38], chili: ['#a8a199', 13], curry: ['#c9c9cf', 24], ei: ['#f4be6f', 0],
  filet: ['#bbb4b2', 18], fisch: ['#ceccca', 30], fleisch: ['#c5c6c5', 5], garnelen: ['#e1e1e2', 15], griechisch: ['#aaa5a9', 26], gruensmoothie: ['#cacacc', 44], gulasch: ['#b5b3b2', 30], hafer: ['#dcb3ac', 38], huhn: ['#c7dae0', 30], huhncurry: ['#b0b6b1', 22],
  hummus: ['#d9cdca', 23], joghurt: ['#cdccca', 15], kartoffel: ['#a6b2a5', 2], muesli: ['#b8aa9b', 30], nudeln: ['#f0edea', 36], nuesse: ['#e1dfdf', 34], obst: ['#c7ccd1', 22], ofen: ['#b9b8a8', 15], pancakes: ['#c4b9ae', 33], pilzrahm: ['#dedede', 29],
  reis: ['#bcbbac', 33], risotto: ['#0f0f13', 26], salat: ['#8fa5a5', 23], smoothie: ['#ebeae8', 24], suppe: ['#d9d7d5', 40], wrap: ['#bdaa9c', 46],
  apfel: ['#36261c', 26], avocadoei: ['#c9c6b7', 24], bolognese: ['#8a94a8', 46], datteln: ['#f2b396', 16], edamame: ['#1c3916', 24], eibrot: ['#bbcce2', 15], eintopf: ['#d9c0b7', 52], gekochtei: ['#be9009', 21], gemuesesuppe: ['#f3e9e2', 42], gnocchi: ['#d8d9dd', 19], gnocchitomate: ['#727473', 12], gurkenbrot: ['#b6b9c5', 17], huehnersuppe: ['#a4a0a4', 48], karotten: ['#563329', 24], lachsbrokkoli: ['#8aaebd', 20], lachsbrot: ['#b2b6b9', 31], linsentopf: ['#c2b390', 10], orange: ['#d3c7bb', 34], schokobeere: ['#816b52', 45], shakshuka: ['#8a888b', 54], apfelhafer: ['#c7cbcb', 16], auflauf: ['#686f6f', 34], bananenhafer: ['#71472e', 53], bete: ['#e8e8e9', 26], blumenkohl: ['#0d130d', 23], bratreis: ['#575248', 20], brokkolinudeln: ['#9c9c9e', 50], caprese: ['#c2b0a5', 58], chia: ['#baacb1', 40], couscous: ['#9b7242', 3], haehnchensalat: ['#d4d0cc', 8], heidelbeer: ['#d1cac7', 54], huhnwrap: ['#bec5cf', 30], kakao: ['#c5c6d1', 56], lachsbowl: ['#bec5c9', 42], miso: ['#8e806e', 20], omelett: ['#a38168', 34], paprika: ['#8b7053', 26], puree: ['#0f2d2e', 26], schokohafer: ['#2c2b2c', 36], thunfischsalat: ['#d1d0d3', 24], tofureis: ['#d39e6a', 34],
  eiersalat: ['#c0bfc4', 9], enchiladas: ['#e3dfe3', 56], fetasalat: ['#210c08', 30], fritters: ['#eeebee', 16], garnelenpfanne: ['#593e2a', 16], gnocchipesto: ['#969393', 49], granola: ['#473c2e', 34], grilllachs: ['#444b55', 34], kartoffelsalat: ['#b5c39e', 34], krustenfisch: ['#cacfd1', 15], ravioli: ['#5b524f', 24], tortellini: ['#524239', 49], tortellinisalat: ['#a1a2a2', 44], waffelei: ['#ebddd4', 25],
};
const G = {
  hafer: 'haferporridge_skyr_beeren overnight_oats skyr_bowl_haferflocken quark_obst_nuesse', chia: 'chia_pudding_soja', bananenhafer: 'porridge_banane_erdnussmus', apfelhafer: 'hirsebrei_apfel_zimt muesli_apfel_kernen', schokohafer: 'schoko_haferbrei_kakao', muesli: 'porridge_birne_haselnuesse',
  joghurt: 'joghurt_nuss_hafer_knusper snack_quark_beeren', heidelbeer: 'skyr_heidelbeeren_leinsamen joghurt_heidelbeeren', pancakes: 'bananen_hafer_pancakes',
  apfel: 'snack_apfel_erdnussmus', obst: 'snack_obst_nuesse', orange: 'quark_orange_mandeln orange_haselnuesse', nuesse: 'birne_mandeln snack_skyr_honig_nuesse', datteln: 'datteln_mandelmus', schokobeere: 'dunkle_schokolade_erdbeeren', edamame: 'edamame_salz', karotten: 'karotten_kraeuterquark', hummus: 'snack_gemuesesticks_hummus',
  smoothie: 'beeren_smoothie_skyr_hafer', gruensmoothie: 'gruener_smoothie_spinat_banane', kakao: 'bananen_milch_kakao',
  ei: 'ruehrei_brot_tomaten tortilla_ruehrei_paprika ruehrtofu_brot', omelett: 'omelett_spinat_feta kartoffel_gemuese_omelett kraeuterruehrei_brot_salat', eibrot: 'brot_ei_gurke spiegelei_spinat_brot', gekochtei: 'gekochtes_ei_tomaten', avocadoei: 'avocadobrot_ei', shakshuka: 'shakshuka_brot feta_ofen_tomaten_brot',
  gurkenbrot: 'brot_frischkaese_gurke hummusbrot_gemuese tofu_aufstrich_paprika_roggen knaeckebrot_huettenkaese_rohkost knaeckebrot_huettenkaese_tomate abend_brotzeit_rohkost snack_reiswaffeln_frischkaese',
  lachsbrot: 'lachsbrot_quark', caprese: 'tomaten_mozzarella_brot', broetchen: 'kaese_schinken_broetchen broetchen_pute_tomate broetchen_steakstreifen_rucola', burger: 'burger_broetchen_rinderhack',
  chili: 'chili_con_carne chili_sin_carne quinoa_topf_kidneybohnen', linsentopf: 'linseneintopf linseneintopf_pute', gulasch: 'rindergulasch_kartoffeln', eintopf: 'ks_wuerstchengulasch weisskohl_eintopf_rinderhack kartoffel_lauch_topf_hack hack_weisskohl_pfanne',
  suppe: 'kartoffelsuppe_kochschinken suesskartoffel_erdnuss_eintopf curry_linsensuppe_karotten', gemuesesuppe: 'minestrone_weisse_bohnen kichererbsen_eintopf_spinat fischtopf_kartoffeln_kabeljau', huehnersuppe: 'haehnchen_gemuese_suppe_nudeln', miso: 'miso_suppe_tofu_reisnudeln',
  lachsbrokkoli: 'fisch_ofenlachs_brokkoli', fisch: 'lachs_zucchini_couscous linsensalat_raeucherlachs', lachsbowl: 'fisch_lachs_bowl_edamame', filet: 'fisch_seelachs_tomate fisch_forelle_kartoffeln_gurke kabeljau_ofengemuese', garnelen: 'fisch_garnelen_reisnudeln tomatenreis_garnelen reisnudelsalat_garnelen garnelen_knoblauch_brot',
  bolognese: 'spaghetti_bolognese linsenbolognese chili_nudeln_hack', nudeln: 'fisch_thunfischnudeln pasta_getrocknete_tomaten_rucola tomaten_nudeln_haehnchen nudeln_spinat_frischkaese linsen_nudeln_tomate', brokkolinudeln: 'nudelauflauf_brokkoli kaesenudeln_brokkoli', gnocchi: 'gnocchi_pfanne_haehnchen_spinat gnocchi_spinat_feta', gnocchitomate: 'gnocchi_tomate_mozzarella',
  asia: 'reisnudeln_tofu_erdnuss erdnussnudeln_tofu', asiafleisch: 'asia_hack_reisnudeln rindfleisch_reisnudeln_pakchoi rindfleisch_brokkoli_pfanne teriyaki_haehnchen_reis', tofureis: 'tofu_gemuese_pfanne ofentofu_suesskartoffel_brokkoli kokos_reis_tofu',
  curry: 'kuerbis_linsen_curry kichererbsen_spinat_curry', huhncurry: 'haehnchen_curry_vollkornreis', risotto: 'champignon_risotto ks_honigkarottenrisotto', bratreis: 'gebratener_reis_ei_erbsen paprika_reis_hack',
  reis: 'haehnchen_gemuese_reis reistopf_haehnchen_erbsen couscous_pfanne_haehnchen putenstreifen_paprika_couscous haehnchen_couscous_ofengemuese', huhn: 'haehnchen_suesskartoffel_blech haehnchen_ofenkarotten_kartoffeln',
  pilzrahm: 'putengeschnetzeltes_champignons schweinefilet_champignons_nudeln', puree: 'frikadellen_pueree_karotten', fleisch: 'schweinefilet_bohnen_kartoffeln steak_ofenkartoffeln_kraeuterquark', kartoffel: 'ofenkartoffel_kraeuterquark kartoffeln_ei_senfsosse kartoffeln_quark_leinoel kartoffelgratin_pute ks_parmesankartoffeln',
  ofen: 'ofengemuese_feta', blumenkohl: 'blumenkohl_blech_kichererbsen', paprika: 'gefuellte_paprika_bulgur', auflauf: 'aubergine_hack_ueberbacken zucchini_hackfuellung',
  griechisch: 'abend_griechischer_salat_brot weisse_bohnen_salat_feta', bete: 'rote_bete_salat_feta_walnuesse', thunfischsalat: 'abend_bohnensalat_thunfisch', haehnchensalat: 'abend_salat_haehnchen_parmesan',
  couscous: 'abend_linsensalat_feta abend_couscoussalat_feta kichererbsen_bulgursalat_petersilie bulgur_pfanne_feta couscous_kichererbsen_gurke couscous_thunfisch_tomate', bowl: 'kichererbsensalat_avocado mexikanische_quinoa_bowl suesskartoffel_kichererbsen_tahin',
  huhnwrap: 'haehnchen_wraps thunfisch_wrap_mais', wrap: 'hummus_wrap_gemuese tofu_gemuese_wrap quesadilla_bohnen_mais',
  tortellini: 'ks_tortellini_panna', grilllachs: 'ks_grilllachs', krustenfisch: 'ks_schlemmerfilet', waffelei: 'ks_kartoffelwaffeln', ravioli: 'ks_pilzravioli', eiersalat: 'ks_smashed_potato', tortellinisalat: 'ks_tortellinisalat', granola: 'ks_granola',
  fritters: 'ks_erbsenfritters', fetasalat: 'ks_sesamfeta', garnelenpfanne: 'ks_knoblauchgarnelen', enchiladas: 'ks_enchiladas', gnocchipesto: 'ks_gnocchisalat', kartoffelsalat: 'ks_kartoffelsalat',
};
const ZU = new Map(Object.entries(G).flatMap(([f, ids]) => ids.split(' ').map((id) => [id, f])));
// Eigene und importierte Gerichte: erst der Name, dann die Hauptzutaten. Fleisch und Fisch zeigt ein Foto nur, wenn sie auch drin sind.
const FLEISCH = /haehnchen|pute|hack|rind|schwein|schinken/, FISCH = /lachs|seelachs|kabeljau|forelle|thunfisch/;
const NAME = [[/smoothie|shake/, 'smoothie'], [/pancake|pfannkuchen|waffel|crepe/, 'pancakes'], [/porridge|haferbrei|oats|milchreis|griessbrei/, 'hafer'], [/muesli|granola/, 'muesli'], [/joghurt|quark|skyr/, 'joghurt'], [/hummus/, 'hummus'], [/risotto/, 'risotto'], [/kartoffelsalat/, 'kartoffelsalat'], [/enchilada/, 'enchiladas'], [/tortellini|tortelloni/, 'tortellinisalat'], [/ravioli|maultasche/, 'ravioli'], [/gnocchi/, 'gnocchi'], [/miso|ramen/, 'miso'], [/kakao/, 'kakao'], [/wrap|taco|burrito|quesadilla|doener|falafel/, 'wrap'],
  [/chili|linsensuppe|linseneintopf|bohneneintopf/, 'chili'], [/suppe/, 'suppe'], [/salat/, 'salat'], [/bowl/, 'bowl'], [/shakshuka/, 'shakshuka'], [/omelett|frittata/, 'omelett'], [/ruehrei/, 'ei'], [/avocado/, 'brot'], [/toast|brot|stulle/, 'gurkenbrot'], [/pasta|nudel|spaghetti|penne|lasagne|gnocchi|spaetzle/, 'nudeln']];
const FREMD = { burger: 'burger', wrap: 'wrap', doener: 'wrap', falafel: 'wrap', salat: 'griechisch', nudeln: 'nudeln', reis: 'risotto', sandwich: 'broetchen', baguette: 'broetchen', steak: 'fleisch', huhn: 'huhn', gulasch: 'gulasch', fisch: 'krustenfisch', apfel: 'apfel', banane: 'obst', joghurt: 'joghurt', nuesse: 'nuesse', ei: 'gekochtei' };
const flach = (s) => String(s || '').toLocaleLowerCase('de-DE').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
function wahl({ id, titel, hauptzutaten = [], fremd }) {
  if (ZU.has(id)) return ZU.get(id);
  const n = flach(titel); if (fremd) return FREMD[hauptzutaten[0]] || NAME.find(([r]) => r.test(n))?.[1] || null;
  const z = hauptzutaten.join(' '), fleisch = FLEISCH.test(z), fisch = FISCH.test(z);
  if (/burger/.test(n) && fleisch) return 'burger'; if (/curry/.test(n)) return fleisch ? 'huhncurry' : 'curry'; if (/garnele/.test(z)) return 'garnelen'; if (/gulasch|ragout/.test(n) && fleisch) return 'gulasch';
  if (/salat/.test(n) && /haehnchen|pute/.test(z)) return 'haehnchensalat'; if (/bolognese|hackfleischsosse/.test(n)) return 'bolognese'; if (/lachs/.test(z) && /brot|toast|bagel/.test(n)) return 'lachsbrot';
  const t = NAME.find(([r]) => r.test(n)); if (t) return t[1] === 'nudeln' && /reisnudel|asia|soba|ramen|udon/.test(n) ? (fleisch ? 'asiafleisch' : 'asia') : t[1];
  if (fisch) return 'fisch'; if (/reisnudeln/.test(z)) return fleisch ? 'asiafleisch' : 'asia'; if (/nudeln|gnocchi/.test(z)) return 'nudeln'; if (/haehnchen|pute/.test(z)) return /reis|couscous|bulgur/.test(z) ? 'reis' : 'huhn';
  if (fleisch) return /hack|gulasch/.test(z) ? 'gulasch' : 'fleisch'; if (/brot|knaecke/.test(z)) return 'gurkenbrot'; if (/broetchen/.test(z)) return 'broetchen'; if (/tortilla/.test(z)) return 'wrap'; if (/haferflocken/.test(z)) return 'muesli'; if (/skyr|quark|joghurt/.test(z)) return 'joghurt';
  if (/reis|kokosmilch/.test(z)) return 'curry'; if (/linsen|bohnen/.test(z)) return 'chili'; if (/couscous|bulgur|quinoa|kichererbsen/.test(z)) return 'bowl'; if (/kartoffel/.test(z)) return 'kartoffel'; if (/\bei\b/.test(z)) return 'ei'; for (const [r, o] of [[/banane/, 'obst'], [/apfel/, 'apfel'], [/orange|mandarine/, 'orange'], [/birne/, 'nuesse']]) if (r.test(z)) return o; if (/nuss|nuesse|mandel|cashew/.test(z)) return 'nuesse';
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
// Die kleinen Fotos bleiben gehalten, damit ein Neuzeichnen nie auf sie wartet
const gehalten = [];
/** Lädt die Fotos still im Hintergrund: die kleinen gleich, die großen einzeln nacheinander, damit nichts stockt */
export function ladeFotos() {
  if (gehalten.length) return; for (const n of FOTOS) gehalten.push(bildEl(n, true));
  const rest = [...FOTOS], naechstes = () => { const n = rest.shift(); if (!n) return; const b = new Image(); b.decoding = 'async'; b.fetchPriority = 'low'; b.onload = b.onerror = () => setTimeout(naechstes, 120); b.src = ort(n, false); };
  setTimeout(naechstes, 2500);
}
/** Großes Foto, Teller in der Mitte. teil: gemeinsames Bild beim Wachsen */
export function bildFeld(karte, klasse = '') { const d = document.createElement('div'), f = foto(karte); d.className = `foto ${klasse}`.trim(); d.setAttribute('aria-hidden', 'true'); d.dataset.teil = 'foto'; d.dataset.was = f.name; d.style.setProperty('--foto-grund', f.grund); d.style.setProperty('--weg', f.weg); if (f.name) d.append(bildEl(f.name)); return d; }
/** Runder Teller für Listen. Ohne passendes Foto bleibt der Platz leer. */
export function teller(karte, klasse = '') { const s = document.createElement('span'), { name } = foto(karte); s.className = `teller ${klasse}`.trim(); s.setAttribute('aria-hidden', 'true'); if (name) { s.append(bildEl(name, true)); } return s; }
