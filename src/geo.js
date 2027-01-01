// Calculs de direction (angles en degrés, azimuts depuis le nord dans le sens horaire)
const RAD = Math.PI / 180;

// Un secteur mobile couvre en général environ 65° ; l'ANFR ne publie que son axe
export const SECTOR = 65;

const COMPASS = ['nord', 'nord-est', 'est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest'];
export const compassName = (deg) => COMPASS[Math.round(deg / 45) % 8];

// Azimut géographique de a vers b
export const bearing = (a, b) => {
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
};

const gap = (a, b) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180);
export const covers = (azimuths, deg) => azimuths.some((a) => gap(a, deg) <= SECTOR / 2);

// Azimuts déclarés par un opérateur sur un site, sans doublon, pour une technologie ou toutes
export const siteAzimuths = (supports, tech) =>
  [...new Set(supports.flatMap((s) => s.systemes.filter((x) => !tech || x.gen === tech).flatMap((x) => x.azimuts)))];

// Réunit les secteurs qui se chevauchent en arcs [début, fin], fin pouvant dépasser 360
export const sectorArcs = (azimuths) => {
  const starts = azimuths.map((a) => (a - SECTOR / 2 + 360) % 360).sort((a, b) => a - b);
  const arcs = [];
  starts.forEach((start) => {
    const last = arcs[arcs.length - 1];
    if (last && start <= last[1]) last[1] = start + SECTOR;
    else arcs.push([start, start + SECTOR]);
  });
  // Raccord au passage du nord
  if (arcs.length > 1 && arcs[arcs.length - 1][1] >= arcs[0][0] + 360) {
    arcs[0][0] = arcs.pop()[0] - 360;
  }
  return arcs.length === 1 && arcs[0][1] - arcs[0][0] >= 360 ? [[0, 360]] : arcs;
};

// Contour d'un arc en pixels d'écran autour d'un point
export const arcPoints = ({ x, y }, [start, end], radius) => {
  const points = end - start >= 360 ? [] : [[x, y]];
  const steps = Math.ceil((end - start) / 6);
  for (let i = 0; i <= steps; i += 1) {
    const a = (start + ((end - start) * i) / steps) * RAD;
    points.push([x + radius * Math.sin(a), y - radius * Math.cos(a)]);
  }
  return points;
};

// Taille d'un éventail en pixels : pleine à partir du zoom 13, puis divisée par deux à chaque
// cran de dézoom pour garder la même emprise sur la carte. 0 quand le point de l'antenne le cacherait.
const FULL_ZOOM = 13;
const HIDDEN_UNDER = 9;
export const sectorRadius = (size, zoom) => {
  const radius = size * Math.min(1, 2 ** (zoom - FULL_ZOOM));
  return radius > HIDDEN_UNDER ? radius : 0;
};
