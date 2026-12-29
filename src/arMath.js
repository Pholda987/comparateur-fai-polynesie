// Géométrie de la vue en réalité augmentée (degrés ; azimuts depuis le nord, sens horaire ; repère est-nord-haut)
export const RAD = Math.PI / 180;

// Ramène un écart d'angle entre -180 et 180
export const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const n = Math.hypot(...a); return a.map((c) => c / n); };

// Orientation de la caméra arrière et du haut de l'écran, d'après alpha/bêta/gamma (convention W3C)
export const cameraBasis = (alpha, beta, gamma, screenAngle = 0) => {
  const [ca, sa] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)];
  const [cb, sb] = [Math.cos(beta * RAD), Math.sin(beta * RAD)];
  const [cg, sg] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  const x = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg];
  const y = [-sa * cb, ca * cb, sb];
  const [ct, st] = [Math.cos(screenAngle * RAD), Math.sin(screenAngle * RAD)];
  return {
    forward: [-ca * sg - sa * sb * cg, -sa * sg + ca * sb * cg, -cb * cg],
    up: x.map((c, i) => st * c + ct * y[i]),
  };
};

// Lisse les tremblements entre deux orientations
export const blend = (old, next, k) => {
  if (!old) return next;
  const mix = (a, b) => unit(a.map((c, i) => c + k * (b[i] - c)));
  return { forward: mix(old.forward, next.forward), up: mix(old.up, next.up) };
};

export const heading = ({ forward: [x, y] }) => (Math.atan2(x, y) / RAD + 360) % 360;
export const pitch = ({ forward }) => Math.asin(Math.max(-1, Math.min(1, forward[2]))) / RAD;

// Prépare la projection : (azimut, hauteur angulaire) vers des pixels depuis le centre, ou null derrière la caméra
export const projector = ({ forward, up }, yaw, focal) => {
  const right = unit(cross(forward, up));
  const top = cross(right, forward);
  const project = (azimuth, elevation) => {
    const a = (azimuth - yaw) * RAD;
    const e = elevation * RAD;
    const d = [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)];
    const depth = dot(d, forward);
    return depth > 0.17 ? { x: (focal * dot(d, right)) / depth, y: (-focal * dot(d, top)) / depth } : null;
  };
  // Inclinaison de l'horizon à l'écran, en degrés dans le sens horaire
  return { project, roll: Math.atan2(right[2], top[2]) / RAD };
};

// Le gyroscope donne des mouvements fluides, la boussole seulement le nord : on apprend l'écart entre les deux,
// lentement, pour que les perturbations magnétiques ne fassent pas sauter les antennes.
export const createTracker = () => {
  let gyro = null;
  let compass = null;
  let yaw = null; // nord magnétique moins repère du gyroscope
  let count = 0;
  let spread = 0;
  let locked = false; // recalé à la main : la boussole n'y touche plus
  let manual = 0; // recalage quand il n'y a pas de gyroscope

  const learn = (target) => {
    if (locked) return;
    count += 1;
    if (yaw === null) yaw = target;
    const gap = wrap(target - yaw);
    yaw += Math.max(1 / count, 0.004) * gap;
    spread += 0.02 * (Math.abs(gap) - spread);
  };

  return {
    onGyro(basis) { gyro = blend(gyro, basis, 0.5); },
    onCompass(basis) {
      compass = blend(compass, basis, 0.12);
      if (gyro && Math.abs(pitch(basis)) < 65) learn(wrap(heading(basis) - heading(gyro)));
    },
    // iPhone : cap déjà calculé par le système, en écart avec le gyroscope
    onYaw(target) { learn(target); },
    // Orientation à afficher, avec la rotation qui l'aligne sur le nord magnétique
    view() {
      if (gyro && yaw !== null) return { basis: gyro, yaw };
      return compass ? { basis: compass, yaw: manual } : null;
    },
    adjust(delta) {
      locked = true;
      spread = 0;
      if (gyro && yaw !== null) yaw += delta;
      else manual += delta;
    },
    reset() { gyro = null; compass = null; yaw = null; count = 0; spread = 0; locked = false; manual = 0; },
    disturbed: () => !locked && count > 90 && spread > 9,
  };
};

// Rangée de chaque légende : deux légendes de directions voisines ne partagent pas la même
export const stackRows = (azimuths, gap) => {
  const rows = [];
  azimuths.forEach((az, i) => {
    let row = 0;
    while (azimuths.some((other, j) => j < i && rows[j] === row && Math.abs(wrap(other - az)) < gap)) row += 1;
    rows.push(row);
  });
  return rows;
};
