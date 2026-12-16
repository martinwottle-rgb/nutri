// Linienzeichen für Bedienung. Gerichte zeigen immer Fotos (fotos.js), nie gezeichnete Bilder.
const NS = 'http://www.w3.org/2000/svg';
const Z = {
  muell: 'M4 7h16M9.500 7V5a1.500 1.500 0 0 1 1.500-1.500h2A1.500 1.500 0 0 1 14.500 5v2M6 7l1 12a2 2 0 0 0 2 1.800h6a2 2 0 0 0 2-1.800L18 7M10.500 11v5.500M13.500 11v5.500',
  kreuz: 'M6 6l12 12M18 6L6 18', haken: 'M5 12.500l4.500 4.500L19 7.500', plus: 'M12 5v14M5 12h14', auf: 'M12 19V5M6 11l6-6 6 6', ab: 'M12 5v14M6 13l6 6 6-6', teilen: 'M12 15V4M8 7.500L12 3.500l4 4M6 12v6a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-6',
  links: 'M15 5l-7 7 7 7', rechts: 'M9 5l7 7-7 7', hoch: 'M5 15l7-7 7 7', klapp: 'M6 9.500l6 6 6-6', merken: 'M7.500 4h9A1.500 1.500 0 0 1 18 5.500V20l-6-4.500L6 20V5.500A1.500 1.500 0 0 1 7.500 4z', filter: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  zurueck: 'M4 10h10a5 5 0 0 1 0 10H8M8 6l-4 4 4 4', mehr: 'M4.8 12a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0zM11.3 12a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0zM17.8 12a.7.7 0 1 0 1.4 0a.7.7 0 1 0-1.4 0z', herz: 'M12 20C5 15 3 11.500 3 8.500 3 4 9 3 12 7.500 15 3 21 4 21 8.500c0 3-2 6.500-9 11.500z', lupe: 'M10.500 4a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM15.500 15.500L20 20',
  scannen: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9v6M12 9v6M16 9v6', pfanne: 'M9.500 7a6.500 6.500 0 1 1 0 13 6.500 6.500 0 0 1 0-13zM14.500 9L21 3', auslassen: 'M5 6l7 6-7 6zM13 6l6 6-6 6',
  foto: 'M4 8.500A1.500 1.500 0 0 1 5.500 7H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500zM12 9.500a3.300 3.300 0 1 1 0 6.600 3.300 3.300 0 0 1 0-6.600z', teller: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  box: 'M4 9h16l-1 9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM3 6.500A1.500 1.500 0 0 1 4.500 5h15A1.500 1.500 0 0 1 21 6.500V9H3zM10 13h4', frost: 'M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500L12 7l2.500-2.500M9.500 19.500L12 17l2.500 2.500', nadel: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7',
};
const svgEl = (tag, attr) => { const n = document.createElementNS(NS, tag); for (const [a, w] of Object.entries(attr)) n.setAttribute(a, w); return n; };
/** Linienzeichen in der Schriftfarbe. @returns {SVGElement} */
export function zeichen(name, klasse = '') { const s = svgEl('svg', { viewBox: '0 0 24 24', class: `zeichen ${klasse}`.trim(), 'aria-hidden': 'true' }); s.append(svgEl('path', { d: Z[name] })); return s; }
