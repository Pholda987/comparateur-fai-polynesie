// Dessins des supports d'antennes, d'après le type déclaré à l'ANFR (repère 64 × 120, pied au milieu du bas)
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

// Chaque trait est doublé d'un liseré, pour rester lisible sur l'image de la caméra comme sur la carte
const line = (d, width = 3) =>
  `<path d="${d}" stroke="var(--lisere)" stroke-width="${width + 3}"/><path d="${d}" stroke="var(--dessin)" stroke-width="${width}"/>`;
const shape = (d) => `<path d="${d}" fill="var(--dessin)" stroke="var(--lisere)" stroke-width="2"/>`;
const windows = (xs, ys) =>
  ys.flatMap((y) => xs.map((x) => `<rect x="${x}" y="${y}" width="7" height="8" fill="var(--lisere)"/>`)).join('');

const BODIES = {
  treillis: line('M18 119L29 8M46 119L35 8') + line('M20 100L43 84L23 68L40 54L25 42L38 30M44 100L21 84L41 68L24 54L39 42L26 30', 1.6),
  haubane: line('M32 40L5 119M32 40L59 119M32 72L14 119M32 72L50 119', 1.4) + line('M32 119V6', 4),
  tube: shape('M27 119L30 6H34L37 119Z'),
  mat: line('M32 119V6', 4) + line('M24 119H40', 3),
  beton: shape('M26 119L28 6H36L38 119Z'),
  arbre: line('M31 119Q36 80 32 34', 5)
    + ['M32 34Q18 14 4 30', 'M32 34Q46 14 60 30', 'M32 34Q14 26 6 50', 'M32 34Q50 26 58 50', 'M32 34Q24 10 14 8', 'M32 34Q40 10 50 8'].map((d) =>
      `<path d="${d}" stroke="var(--lisere)" stroke-width="9"/>`).join('')
    + ['M32 34Q18 14 4 30', 'M32 34Q46 14 60 30', 'M32 34Q14 26 6 50', 'M32 34Q50 26 58 50', 'M32 34Q24 10 14 8', 'M32 34Q40 10 50 8'].map((d) =>
      `<path d="${d}" stroke="#2f9e5b" stroke-width="6"/>`).join(''),
  immeuble: line('M32 58V6', 3) + shape('M8 119V54H56V119Z') + windows([15, 28.5, 42], [62, 78, 94]),
  reservoir: line('M32 40V6', 3) + shape('M25 119L27 68H37L39 119Z') + shape('M8 42Q32 30 56 42V60Q32 78 8 60Z'),
  phare: line('M32 24V6', 3) + shape('M20 119L26 44H38L44 119Z') + shape('M24 44V30L32 22L40 30V44Z')
    + '<path d="M23.4 76H40.6L42 92H22Z" fill="#dc001c"/>',
};
const FIRST_ROW = { arbre: 46 };

// Panneaux d'antennes : une rangée par opérateur, à sa couleur
const panels = (ids, top) =>
  ids.map((id, i) => {
    const y = top + i * 17;
    return line(`M20 ${y + 7}H44`, 1.6) + [16, 29, 42].map((x) =>
      `<rect x="${x}" y="${y}" width="6" height="14" rx="1.5" fill="${operators[id].color}" stroke="#fff" stroke-width="1.4"/>`).join('');
  }).join('');

const cache = {};
// SVG du support d'un emplacement ; ne contient aucun texte venu des données
export const supportSvg = (site, operator) => {
  const ids = Object.keys(site.ops).filter((id) => !operator || id === operator);
  const kind = KINDS[site.ops[ids[0]][0].nature] || 'mat';
  const key = `${kind}|${ids.join()}`;
  if (!cache[key]) {
    cache[key] = `<svg viewBox="0 0 64 120" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${BODIES[kind]}${panels(ids, FIRST_ROW[kind] || 5)}</svg>`;
  }
  return cache[key];
};
