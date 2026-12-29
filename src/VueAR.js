import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import geomagnetism from 'geomagnetism';
import { operators } from './data';
import { bearing } from './geo';
import { supportSvg } from './supports';
import { RAD, cameraBasis, createTracker, heading, pitch, projector, stackRows, wrap } from './arMath';

const COUNT = 5; // au-delà, les légendes se recouvrent
const LONG_SIDE_FOV = 64; // champ usuel d'une caméra arrière sur le grand côté de l'image, en degrés
const ROW = 58; // hauteur d'une rangée de légendes, en px
const EYE = 1.5; // hauteur du téléphone au-dessus du sol, en mètres

const CAMERA_ERRORS = {
  NotAllowedError: "L'accès à la caméra est refusé. Autorisez-la dans les réglages du navigateur, puis rouvrez cette vue.",
  NotFoundError: "Aucune caméra arrière n'a été trouvée sur cet appareil.",
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const screenAngle = () => (window.screen.orientation ? window.screen.orientation.angle : window.orientation || 0);
// Taille du dessin : plus grand si le support est haut ou proche, mais toujours lisible
const drawingHeight = (metres, distance) =>
  clamp(200 * ((metres || 20) / 25) ** 0.4 * (Math.max(distance, 50) / 300) ** -0.3, 84, 230);

const VueAR = ({ nearest, operator, shownOps, techs, fmtKm, start, onOpen, onClose }) => {
  const [here, setHere] = useState(start);
  const [cameraError, setCameraError] = useState(null);
  const [compass, setCompass] = useState('waiting'); // waiting | ok | disturbed | none
  const [geoError, setGeoError] = useState(false);
  const [picked, setPicked] = useState(null);
  const [adjusted, setAdjusted] = useState(false);

  const video = useRef(null);
  const closeButton = useRef(null);
  const tracker = useRef(null);
  if (!tracker.current) tracker.current = createTracker();
  const focal = useRef(600);
  const parts = useRef({});
  const guide = useRef(null);
  const latest = useRef(start);
  latest.current = here;
  const close = useRef(null);
  close.current = () => onClose(latest.current);

  // Caméra arrière : l'image reste sur le téléphone. Coupée quand la page passe en arrière-plan.
  useEffect(() => {
    let stream = null;
    let alive = true;
    let asked = 0;
    const element = video.current;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Ce navigateur ne donne pas accès à la caméra. Ouvrez le site dans Chrome ou Safari.");
      return undefined;
    }
    const stop = () => {
      asked += 1;
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
    };
    const open = () => {
      asked += 1;
      const turn = asked;
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
        .then((s) => {
          if (!alive || turn !== asked) { s.getTracks().forEach((t) => t.stop()); return; }
          stream = s;
          element.srcObject = s;
          element.play().catch(() => {});
          setCameraError(null);
        })
        .catch((err) => alive && turn === asked && setCameraError(CAMERA_ERRORS[err.name] || "La caméra n'a pas pu démarrer. Fermez les autres applications qui l'utilisent, puis réessayez."));
    };
    const onVisibility = () => {
      if (document.hidden) stop();
      else {
        // Le repère du gyroscope a pu changer pendant la pause
        tracker.current.reset();
        setAdjusted(false);
        open();
      }
    };
    open();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisibility);
      stop();
    };
  }, []);

  // Position suivie en continu, actualisée seulement après un vrai déplacement
  useEffect(() => {
    if (!navigator.geolocation) { setGeoError(true); return undefined; }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setGeoError(false);
        const known = coords.altitude !== null && coords.altitudeAccuracy !== null && coords.altitudeAccuracy <= 25;
        const next = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy, altitude: known ? coords.altitude : null };
        setHere((old) => {
          if (!old || !old.accuracy) return next;
          const moved = Math.hypot((next.lat - old.lat) * 111000, (next.lon - old.lon) * 111000 * Math.cos(next.lat * RAD));
          const climbed = known && (typeof old.altitude !== 'number' || Math.abs(next.altitude - old.altitude) > 15);
          return moved > 10 || climbed || next.accuracy < old.accuracy / 2 ? next : old;
        });
      },
      () => setGeoError(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  useEffect(() => {
    const t = tracker.current;
    const onOrientation = (e) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return;
      const basis = cameraBasis(e.alpha, e.beta, e.gamma, screenAngle());
      if (e.absolute || e.type === 'deviceorientationabsolute') t.onCompass(basis);
      else {
        t.onGyro(basis);
        // iPhone : la boussole est lue quand le téléphone est à peu près droit
        if (typeof e.webkitCompassHeading === 'number' && Math.abs(e.gamma) < 40) t.onYaw(wrap(e.webkitCompassHeading + e.alpha));
      }
    };
    window.addEventListener('deviceorientationabsolute', onOrientation);
    window.addEventListener('deviceorientation', onOrientation);
    const started = Date.now();
    const timer = setInterval(() => {
      if (t.view()) setCompass(t.disturbed() ? 'disturbed' : 'ok');
      else if (Date.now() - started > 4000) setCompass('none');
    }, 300);
    return () => {
      clearInterval(timer);
      window.removeEventListener('deviceorientationabsolute', onOrientation);
      window.removeEventListener('deviceorientation', onOrientation);
    };
  }, []);

  // Plein écran : la page derrière ne défile plus, Échap ferme
  useEffect(() => {
    const { overflow } = document.body.style;
    const opener = document.activeElement;
    document.body.style.overflow = 'hidden';
    closeButton.current.focus();
    const onKey = (e) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      if (opener && opener.focus) opener.focus();
    };
  }, []);

  const targets = useMemo(() => {
    if (!here) return [];
    // La boussole donne le nord magnétique, les coordonnées le nord géographique
    const { decl } = geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([here.lat, here.lon]);
    const list = nearest(here, COUNT).map(({ site, distance }) => {
      const support = shownOps(site, operator)[0][1][0];
      const climb = typeof here.altitude === 'number' ? site.alt - here.altitude - EYE : 0;
      return {
        site, distance, support,
        magnetic: bearing(here, site) - decl,
        elevation: clamp(Math.atan2(climb, Math.max(distance, 1)) / RAD, -8, 25),
        size: drawingHeight(support.hauteur, distance),
        close: distance < (here.accuracy || 0) + 40,
      };
    });
    const rows = stackRows(list.map((t) => t.magnetic), 18);
    return list.map((t, i) => ({ ...t, row: rows[i] }));
  }, [here, nearest, operator, shownOps]);

  // Placement à chaque image, sans repasser par React
  useEffect(() => {
    let frame;
    const lowest = Math.min(0, ...targets.map((t) => t.elevation));
    const rows = Math.max(0, ...targets.map((t) => t.row)) + 1;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const view = tracker.current.view();
      if (!view || !video.current) return;
      const { innerWidth: w, innerHeight: h } = window;
      const { videoWidth: vw, videoHeight: vh } = video.current;
      const long = vw && vh ? Math.max(vw, vh) * Math.max(w / vw, h / vh) : Math.max(w, h);
      focal.current = long / 2 / Math.tan((LONG_SIDE_FOV / 2) * RAD);
      const { project, roll } = projector(view.basis, view.yaw, focal.current);

      let visible = 0;
      targets.forEach((t) => {
        const part = parts.current[t.site.id];
        if (!part || !part.drawing || !part.caption || !part.stem) return;
        const foot = project(t.magnetic, t.elevation);
        const shelf = project(t.magnetic, lowest);
        const shown = foot && shelf && Math.abs(foot.x) < w / 2 + 130;
        [part.drawing, part.caption, part.stem].forEach((el) => { el.style.visibility = shown ? 'visible' : 'hidden'; });
        if (!shown) return;
        const x = w / 2 + foot.x;
        const y = h / 2 + foot.y;
        if (x > 0 && x < w && y > 0 && y - t.size < h) visible += 1;
        // Les légendes restent à l'écran quand on lève le téléphone
        const top = Math.min(h / 2 + shelf.y + 10, h - 96 - rows * ROW) + t.row * ROW;
        part.drawing.style.transform = `translate(${x}px, ${y}px) rotate(${roll}deg) translate(-50%, -100%)`;
        part.caption.style.transform = `translate(${x}px, ${top}px) translate(-50%, 0)`;
        part.stem.style.transform = `translate(${x - 1}px, ${y}px) scaleY(${Math.max(0, top - y)})`;
      });
      if (guide.current) {
        const tilt = pitch(view.basis);
        const delta = targets.length ? wrap(targets[0].magnetic - heading(view.basis) - view.yaw) : 0;
        let text = '';
        if (tilt < -35) text = 'Relevez le téléphone vers l\'horizon';
        else if (tilt > 45) text = 'Baissez le téléphone vers l\'horizon';
        else if (targets.length && !visible && Math.abs(delta) < 15) text = targets[0].elevation > tilt ? 'Levez un peu le téléphone' : 'Baissez un peu le téléphone';
        else if (targets.length && !visible) text = `${delta > 0 ? 'Tournez à droite' : 'Tournez à gauche'} : la plus proche est à ${Math.round(Math.abs(delta))}°`;
        if (guide.current.textContent !== text) guide.current.textContent = text;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [targets]);

  // Glisser l'image à l'horizontale recale les antennes, qui suivent le doigt
  const drag = useRef(null);
  const onPointerMove = (e) => {
    if (!drag.current) return;
    if (!drag.current.moving && Math.abs(e.clientX - drag.current.from) < 8) return;
    if (!drag.current.moving) { drag.current.moving = true; drag.current.x = e.clientX; setAdjusted(true); }
    tracker.current.adjust(-Math.atan((e.clientX - drag.current.x) / focal.current) / RAD);
    drag.current.x = e.clientX;
  };

  const active = targets.find((t) => t.site.id === picked);
  const alignOn = (t) => {
    const view = tracker.current.view();
    if (!view) return;
    tracker.current.adjust(wrap(t.magnetic - heading(view.basis) - view.yaw));
    setAdjusted(true);
  };
  const resetCompass = () => { tracker.current.reset(); setAdjusted(false); };

  const ready = compass === 'ok' || compass === 'disturbed';
  const message =
    cameraError
    || (geoError && !here && "Votre position est introuvable. Activez la localisation, puis rouvrez cette vue.")
    || (compass === 'none' && "La boussole de cet appareil n'est pas accessible depuis ce navigateur : les antennes ne peuvent pas être placées. Autorisez les capteurs de mouvement pour ce site, ou essayez avec Chrome sur Android ou Safari sur iPhone.")
    || (!here && 'Recherche de votre position…')
    || (here && !targets.length && 'Aucune antenne répertoriée autour de vous.');

  const part = (id, name) => (el) => {
    parts.current[id] = { ...parts.current[id], [name]: el };
  };

  return createPortal(
    <div className="ar" role="dialog" aria-modal="true" aria-label="Antennes en réalité augmentée">
      <video ref={video} className="ar-video" playsInline muted />
      <div
        className="ar-drag"
        onPointerDown={(e) => { drag.current = { from: e.clientX, moving: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={onPointerMove}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      />

      {active && !message && <span className="ar-aim" aria-hidden="true" />}

      {ready && !message && [...targets].reverse().map((t) => {
        const { id } = t.site;
        const name = t.site.lieu || t.site.commune;
        return (
          <React.Fragment key={id}>
            <span ref={part(id, 'stem')} className="ar-stem" />
            <button
              ref={part(id, 'drawing')}
              className="ar-drawing dessin-clair"
              style={{ height: t.size }}
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => setPicked(id)}
              dangerouslySetInnerHTML={{ __html: supportSvg(t.site, operator) }}
            />
            <button ref={part(id, 'caption')} className={picked === id ? 'ar-label active' : 'ar-label'} onClick={() => setPicked(id)}>
              <strong>{name}</strong>
              <span>{fmtKm(t.distance)} · {shownOps(t.site, operator).map(([op]) => operators[op].name).join(', ')}</span>
            </button>
          </React.Fragment>
        );
      })}

      <button ref={closeButton} className="ar-close" onClick={() => close.current()}>Fermer</button>
      {message && <p className="ar-message" role="alert">{message}</p>}

      <div className="ar-bottom">
        {!message && <p ref={guide} className="ar-guide" />}
        {!message && compass === 'disturbed' && (
          <p className="ar-warning">Boussole perturbée : éloignez-vous du métal et faites un 8 avec le téléphone.</p>
        )}
        {active && !message ? (
          <div className="ar-card">
            <div className="ar-card-head">
              <strong>{active.site.lieu || active.site.commune}</strong>
              <button className="ar-card-close" aria-label="Fermer le détail" onClick={() => setPicked(null)}>×</button>
            </div>
            <span>
              {[active.support.nature, active.support.hauteur && `${active.support.hauteur.toLocaleString('fr-FR')} m de haut`, `à ${fmtKm(active.distance)}`].filter(Boolean).join(' · ')}
            </span>
            {shownOps(active.site, operator).map(([op, supports]) => (
              <span key={op}><b>{operators[op].name}</b> : {techs(supports)}</span>
            ))}
            {active.close && <span className="ar-close-note">Vous êtes tout près : la direction est imprécise.</span>}
            <div className="ar-card-actions">
              <button className="locate" onClick={() => onOpen(active.site, latest.current)}>Voir la fiche</button>
              {!active.close && <button className="locate locate-second" onClick={() => alignOn(active)}>Je la vise : recaler</button>}
            </div>
          </div>
        ) : (
          <p className="ar-note">
            {adjusted
              ? 'Direction recalée à la main. '
              : 'Décalé ? Glissez l\'image pour amener le dessin sur l\'antenne. '}
            {adjusted && <button className="ar-reset" onClick={resetCompass}>Revenir à la boussole</button>}
            {!adjusted && 'Les dessins sont agrandis, et le relief peut cacher l\'antenne.'}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
};

export default VueAR;
