// Géométrie de la vue en réalité augmentée (angles en degrés, azimuts depuis le nord dans le sens horaire)
const RAD = Math.PI / 180;

// Ramène un écart d'angle entre -180 et 180
export const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

// Direction visée par la caméra arrière, d'après alpha/bêta/gamma (convention W3C, repère est-nord-haut)
export const cameraVector = (alpha, beta, gamma) => {
  const [a, b, g] = [alpha * RAD, beta * RAD, gamma * RAD];
  const x = -Math.sin(g);
  const y = Math.cos(g) * Math.sin(b);
  return [
    x * Math.cos(a) - y * Math.sin(a),
    x * Math.sin(a) + y * Math.cos(a),
    -Math.cos(g) * Math.cos(b),
  ];
};

export const toAngles = ([x, y, z]) => ({
  azimuth: (Math.atan2(x, y) / RAD + 360) % 360,
  elevation: Math.atan2(z, Math.hypot(x, y)) / RAD,
});

// Azimut géographique de a vers b
export const bearing = (a, b) => {
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
};

// Étage les étiquettes dont les directions sont trop proches ; la plus proche antenne reste en bas
export const stackRows = (azimuths, gap) => {
  const rows = [];
  azimuths.forEach((az, i) => {
    let row = 0;
    while (azimuths.some((other, j) => j < i && rows[j] === row && Math.abs(wrap(other - az)) < gap)) row += 1;
    rows.push(row);
  });
  return rows;
};
