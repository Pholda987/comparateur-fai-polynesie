// Dessins des supports d'antennes, d'après le type déclaré à l'ANFR, dans le style du site :
// traits clairs sur bleu nuit, nœuds cerclés de blanc à la couleur de l'opérateur, ondes fines.
// Repère 64 × 120, pied au milieu du bas.
import { operators } from './data';

const KINDS = {
  'Pylône autostable': 'treillis',
  'Pylône haubané': 'haubane',
  'Pylône tubulaire': 'tube',
  'Pylône arbre': 'arbre',
  'Mât béton': 'beton',
  'Mât métallique': 'mat',
  Mât: 'mat',
  Bâtiment: 'immeuble',
  Immeuble: 'immeuble',
  "Château d'eau - réservoir": 'reservoir',
  Phare: 'phare',
};

// main : contour ; fine : détails ; solid : formes pleines ; light : fenêtres allumées
const BODIES = {
  treillis: { main: 'M17 118L30 12M47 118L34 12', fine: 'M17 118L44 92L23 68L38 46L28 28M47 118L20 92L41 68L26 46L36 28' },
  haubane: { main: 'M32 118V12', fine: 'M32 34L6 118M32 34L58 118M32 70L19 118M32 70L45 118' },
  tube: { solid: 'M28 118L30 12H34L36 118Z' },
  mat: { main: 'M32 118V12M22 118H42' },
  beton: { solid: 'M24 118L28 12H36L40 118Z', fine: 'M27 84H37M28 58H36' },
  arbre: { main: 'M30 118Q36 78 32 32M32 32Q20 12 5 26M32 32Q44 12 59 26M32 32Q16 26 9 46M32 32Q48 26 55 46M32 32Q27 14 17 7M32 32Q37 14 47 7' },
  immeuble: { main: 'M32 56V12', solid: 'M14 56H50Q55 56 55 61V118H9V61Q9 56 14 56Z', light: 'M18 71H24M29 71H35M40 71H46M18 86H24M29 86H35M40 86H46M18 101H24M29 101H35M40 101H46' },
  reservoir: { main: 'M32 42V12', solid: 'M26 118L28 72H36L38 118ZM9 46Q32 36 55 46V60Q32 80 9 60Z' },
  phare: { main: 'M32 30V12', solid: 'M20 118L26 52H38L44 118ZM25 52V38L32 30L39 38V52Z', light: 'M24.5 74H39.5M22.5 94H41.5' },
};

const shown = (site, operator) => Object.keys(site.ops).filter((id) => !operator || id === operator);
const kindOf = (site, ids) => KINDS[site.ops[ids[0]][0].nature] || 'mat';

const stroke = (d, color, width) => (d ? `<path d="${d}" stroke="${color}" stroke-width="${width}"/>` : '');
// k épaissit les traits quand le dessin est réduit
const body = ({ main, fine, solid, light }, k, ink) =>
  stroke(solid, ink, 2.8 * k).replace('<path', '<path fill="#0a1650" fill-opacity=".92"')
  + stroke(light, '#7ea2ff', 3.4 * k) + stroke(fine, ink, 1.5 * k) + stroke(main, ink, 3 * k);

const cache = {};
const cached = (key, build) => (cache[key] ||= build());

// Vue caméra. Le halo bleu nuit garde le trait clair lisible devant un ciel lumineux.
export const supportSvg = (site, operator) => {
  const ids = shown(site, operator);
  const kind = kindOf(site, ids);
  return cached(`${kind}|${ids.join()}`, () => {
    const b = BODIES[kind];
    const top = kind === 'arbre' ? 50 : 12;
    const nodes = ids.map((id, i) => {
      const y = top + i * 18;
      const bars = `M20 ${y - 6}V${y + 6}M44 ${y - 6}V${y + 6}M20 ${y}H44`;
      return stroke(bars, '#02031a', 6) + stroke(bars, '#fff', 2.4)
        + `<circle cx="32" cy="${y}" r="6.5" fill="${operators[id].color}" stroke="#fff" stroke-width="2.6"/>`;
    }).join('');
    const waves = `M13 ${top - 9}Q8 ${top} 13 ${top + 9}M51 ${top - 9}Q56 ${top} 51 ${top + 9}M6 ${top - 13}Q-2 ${top} 6 ${top + 13}M58 ${top - 13}Q66 ${top} 58 ${top + 13}`;
    return '<svg viewBox="0 0 64 120" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<defs><linearGradient id="trait-support" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="120"><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="#b4c2f5"/></linearGradient></defs>'
      + stroke(b.solid, '#02031a', 7) + stroke(b.fine, '#02031a', 4.5) + stroke(b.main, '#02031a', 7) + stroke(waves, '#02031a', 4.5)
      + body(b, 1, 'url(#trait-support)') + stroke(waves, '#a9c0ff', 1.8) + nodes + '</svg>';
  });
};

// Carte : le même dessin dans une pastille bleu nuit, dont la pointe marque l'emplacement
export const pinSvg = (site, operator) => {
  const ids = shown(site, operator);
  const kind = kindOf(site, ids);
  return cached(`pin|${kind}|${ids.join()}`, () => {
    const dots = ids.map((id, i) =>
      `<circle cx="${24 + (i - (ids.length - 1) / 2) * 11}" cy="43" r="5" fill="${operators[id].color}" stroke="#fff" stroke-width="2"/>`).join('');
    return '<svg viewBox="0 0 48 60" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + '<path d="M24 58L16 41A21 21 0 1 1 32 41Z" fill="#0b1c66" stroke="#fff" stroke-width="2.5"/>'
      + (kind === 'arbre' ? '' : stroke('M19 6.5Q16.5 10 19 13.5M29 6.5Q31.5 10 29 13.5', '#a9c0ff', 1.6))
      + `<g transform="translate(13.8 6.5) scale(.32 .265)">${body(BODIES[kind], 2.2, '#fff')}</g>${dots}</svg>`;
  });
};
