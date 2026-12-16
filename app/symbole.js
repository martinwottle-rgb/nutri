// Welches Bild zu welcher Zutat gehört. Fehlt eine Zutat, gibt es kein Bild.
import { BILDER } from './bilder.js';
const S = {
  hafer: 'haferflocken hirse couscous bulgur quinoa', reis: 'reis risottoreis reis_vollkorn', nudeln: 'nudeln nudeln_vollkorn', reisnudeln: 'reisnudeln', gnocchi: 'gnocchi', aehre: 'mehl', reiswaffel: 'reiswaffel',
  milch: 'milch haferdrink sojadrink sahne joghurt joghurt_mager sojajoghurt skyr magerquark saure_sahne', bohne: 'linsen linsen_rot linsen_dose kidneybohnen weisse_bohnen sojaschnetzel', kichererbse: 'kichererbsen hummus tahin',
  nuss: 'walnuesse mandeln haselnuesse cashews mandelmus', erdnuss: 'erdnussmus erdnuesse', kerne: 'sonnenblumenkerne kuerbiskerne leinsamen chia sesam', honig: 'honig ahornsirup', schoko: 'kakao bitterschokolade',
  schinken: 'kochschinken putenaufschnitt', fisch: 'lachs seelachs kabeljau forelle raeucherlachs thunfisch', garnele: 'garnelen', ei: 'ei', kaese: 'huettenkaese feta mozzarella mozzarella_light parmesan gouda bergkaese', butter: 'butter',
  tofu: 'tofu', brot: 'brot_roggen brot_misch brot_eiweiss', broetchen: 'broetchen', wrap: 'tortilla', knaecke: 'knaeckebrot', gefluegel: 'haehnchen pute', fleisch: 'hack_rind hack_gemischt rindersteak rindergulasch schweinefilet',
  tomate: 'tomate tomaten_dose tomaten_passiert tomatenmark tomaten_getrocknet', mais: 'mais', olive: 'oliven', kokos: 'kokosmilch', schote: 'edamame gruene_bohnen erbsen', beeren: 'beeren heidelbeeren', erdbeere: 'erdbeeren',
  blatt: 'spinat romana feldsalat rucola weisskohl pak_choi lauch', brokkoli: 'brokkoli blumenkohl', karotte: 'karotte', paprika: 'paprika', gurke: 'zucchini gurke', aubergine: 'aubergine', zwiebel: 'zwiebel fruehlingszwiebel', knoblauch: 'knoblauch', pilz: 'champignons',
  ruebe: 'rote_bete knollensellerie', suesskartoffel: 'suesskartoffel kuerbis', kartoffel: 'kartoffel', avocado: 'avocado', ingwer: 'ingwer', kraut: 'petersilie schnittlauch basilikum', apfel: 'apfel', banane: 'banane', orange: 'orange', birne: 'birne', kiwi: 'kiwi', zitrone: 'zitronensaft limettensaft', dattel: 'dattel',
};
const ZU = new Map(Object.entries(S).flatMap(([b, ids]) => ids.split(' ').map((id) => [id, b])));
/** Bild einer Zutat oder ''. Auswärtiges bringt den Namen seines Bildes selbst mit. */
export const symbol = (zutat) => ZU.get(zutat) || (BILDER.includes(zutat) ? zutat : /^[a-z]/.test(zutat) && !/^(bls|p)_/.test(zutat) ? '' : 'teller');
/** Bis zu n verschiedene Bilder für eine Zutatenliste. */
export const symbole = (zutaten, n = 3) => [...new Set(zutaten.filter(Boolean).map(symbol).filter(Boolean))].slice(0, n);
