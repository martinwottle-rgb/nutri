// Dein Alltag: Bewegung und Sport.
import { PAL_STUFEN } from '../../kern/bedarf.js';
import { schalter } from '../bauteile.js';
import { klapp, rad, raeder, reihe, spalte } from '../rad.js';
export const KURZ = { kaum: 'Fast nur sitzen', sitzend: 'Büro, wenig Bewegung', leicht: 'Büro, viel zu Fuß', aktiv: 'Viel auf den Beinen', sehr_aktiv: 'Schwere Arbeit' }, HART = { leicht: 'Leicht', mittel: 'Mittel', intensiv: 'Hart' };
export default {
  id: 'bewegung', titel: 'Dein Alltag', grund: '#c9ab90', foto: 'sand',
  baue(p, geaendert) {
    const s = p.sport, stufe = (id) => { p.palId = id; p.pal = PAL_STUFEN.find((x) => x.id === id).pal; }; if (!p.palId) stufe('sitzend');
    const minuten = spalte('Minuten', rad({ name: 'Minuten je Einheit', werte: reihe(15, 180, 15), wert: s.minuten, beiWahl: (x) => { s.minuten = x; geaendert(); } }));
    const hart = spalte('Intensität', rad({ name: 'Intensität', werte: Object.keys(HART), wert: s.intensitaet, zeige: (x) => HART[x], text: true, beiWahl: (x) => { s.intensitaet = x; geaendert(); } }));
    const kraft = klapp(schalter({ name: 'Krafttraining dabei', wert: s.kraft, beiAenderung: (an) => { s.kraft = an; geaendert(); } }));
    const zeige = () => { for (const x of [minuten, hart]) { x.classList.toggle('matt', !s.proWoche); x.inert = !s.proWoche; } kraft.zeig(s.proWoche > 0); }; zeige();
    return [
      raeder(false, spalte(null, rad({ name: 'Alltag', werte: PAL_STUFEN.map((x) => x.id), wert: p.palId, zeige: (x) => KURZ[x], text: true, beiWahl: (x) => { stufe(x); geaendert(); } }))),
      raeder(true, spalte('Sport je Woche', rad({ name: 'Sport je Woche', werte: reihe(0, 14), wert: s.proWoche, zeige: (x) => `${x}×`, beiWahl: (x) => { s.proWoche = x; zeige(); geaendert(); } })), minuten, hart), kraft,
    ];
  },
  fehler: () => null,
};
