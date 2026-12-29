import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import geomagnetism from 'geomagnetism';
import { operators } from './data';
import { bearing, cameraVector, stackRows, toAngles, wrap } from './arMath';

const COUNT = 6; // au-delà, les étiquettes se recouvrent
const LONG_SIDE_FOV = 63; // champ usuel d'une caméra arrière sur le grand côté de l'image, en degrés
const ROW = 62; // hauteur d'une étiquette empilée, en px
const RAD = Math.PI / 180;

const CAMERA_ERRORS = {
  NotAllowedError: "L'accès à la caméra est refusé. Autorisez-la dans les réglages du navigateur, puis rouvrez cette vue.",
  NotFoundError: "Aucune caméra arrière n'a été trouvée sur cet appareil.",
};

// Direction de la caméra par rapport au nord magnétique, ou null si l'événement ne donne pas le nord
const readVector = (e, memo) => {
  if (e.alpha === null || e.beta === null || e.gamma === null) return null;
  if (typeof e.webkitCompassHeading === 'number') {
    // iPhone : alpha part d'une direction quelconque, la boussole le recale quand le téléphone est droit
    if (Math.abs(e.gamma) < 40) {
      const target = wrap(360 - e.webkitCompassHeading - e.alpha);
      memo.offset = memo.offset === null ? target : memo.offset + 0.1 * wrap(target - memo.offset);
    }
    return memo.offset === null ? null : cameraVector(e.alpha + memo.offset, e.beta, e.gamma);
  }
  if (!e.absolute && e.type !== 'deviceorientationabsolute') return null;
  return cameraVector(e.alpha, e.beta, e.gamma);
};

const VueAR = ({ nearest, techs, fmtKm, start, onPosition, onOpen, onClose }) => {
  const [here, setHere] = useState(start);
  const [cameraError, setCameraError] = useState(null);
  const [compass, setCompass] = useState('waiting'); // waiting | ok | none
  const [geoError, setGeoError] = useState(false);
  const [picked, setPicked] = useState(null);

  const video = useRef(null);
  const closeButton = useRef(null);
  const vector = useRef(null);
  const correction = useRef(0); // recalage manuel, en degrés
  const labels = useRef({});
  const guide = useRef(null);

  // Caméra arrière : l'image reste sur le téléphone
  useEffect(() => {
    let stream = null;
    let alive = true;
    const element = video.current;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Ce navigateur ne donne pas accès à la caméra. Ouvrez le site dans Chrome ou Safari.");
      return undefined;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((s) => {
        if (!alive) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
        element.srcObject = s;
        element.play().catch(() => {});
      })
      .catch((err) => alive && setCameraError(CAMERA_ERRORS[err.name] || "La caméra n'a pas pu démarrer. Fermez les autres applications qui l'utilisent, puis réessayez."));
    return () => {
      alive = false;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  // Position suivie en continu, actualisée seulement après un vrai déplacement
  useEffect(() => {
    if (!navigator.geolocation) { setGeoError(true); return undefined; }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setGeoError(false);
        const next = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy };
        setHere((old) => {
          if (!old || !old.accuracy) return next;
          const moved = Math.hypot((next.lat - old.lat) * 111000, (next.lon - old.lon) * 111000 * Math.cos(next.lat * RAD));
          return moved > 10 || next.accuracy < old.accuracy / 2 ? next : old;
        });
      },
      () => setGeoError(true),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  useEffect(() => {
    const memo = { offset: null };
    const onOrientation = (e) => {
      const v = readVector(e, memo);
      if (!v) return;
      const old = vector.current;
      vector.current = old ? old.map((c, i) => c + 0.18 * (v[i] - c)) : v; // lissage des tremblements
      setCompass('ok');
    };
    window.addEventListener('deviceorientationabsolute', onOrientation);
    window.addEventListener('deviceorientation', onOrientation);
    const timer = setTimeout(() => setCompass((c) => (c === 'waiting' ? 'none' : c)), 4000);
    return () => {
      clearTimeout(timer);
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
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', onKey);
      if (opener && opener.focus) opener.focus();
    };
  }, [onClose]);

  useEffect(() => { if (here && here.accuracy) onPosition(here); }, [here, onPosition]);

  const targets = useMemo(() => {
    if (!here) return [];
    // La boussole donne le nord magnétique : environ 13° d'écart avec le nord des cartes à Tahiti
    const { decl } = geomagnetism.model(new Date(), { allowOutOfBoundsModel: true }).point([here.lat, here.lon]);
    const list = nearest(here, COUNT).map((n) => ({ ...n, magnetic: bearing(here, n.site) - decl }));
    const rows = stackRows(list.map((t) => t.magnetic), 16);
    return list.map((t, i) => ({ ...t, row: rows[i], close: t.distance < (here.accuracy || 0) + 40 }));
  }, [here, nearest]);

  // Placement des étiquettes à chaque image, sans repasser par React
  useEffect(() => {
    let frame;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      if (!vector.current) return;
      const { innerWidth: w, innerHeight: h } = window;
      const { videoWidth: vw, videoHeight: vh } = video.current;
      const long = vw && vh ? Math.max(vw, vh) * Math.max(w / vw, h / vh) : Math.max(w, h);
      const focal = long / 2 / Math.tan((LONG_SIDE_FOV / 2) * RAD);
      const { azimuth, elevation } = toAngles(vector.current);
      const heading = azimuth + correction.current;
      const horizon = Math.min(h * 0.66, Math.max(h * 0.5, h / 2 + focal * Math.tan(Math.max(-60, Math.min(60, elevation)) * RAD)));

      let visible = 0;
      targets.forEach((t) => {
        const el = labels.current[t.site.id];
        if (!el) return;
        const delta = wrap(t.magnetic - heading);
        const x = Math.abs(delta) < 80 ? w / 2 + focal * Math.tan(delta * RAD) : -9999;
        const shown = x > -90 && x < w + 90;
        if (x > 0 && x < w) visible += 1;
        el.style.visibility = shown ? 'visible' : 'hidden';
        el.style.transform = `translate(${x}px, ${horizon - t.row * ROW}px) translate(-50%, -100%)`;
      });
      if (guide.current) {
        const delta = targets.length ? wrap(targets[0].magnetic - heading) : 0;
        const text = Math.abs(elevation) > 55
          ? "Tenez le téléphone droit devant vous"
          : targets.length && !visible
            ? `${delta > 0 ? 'Tournez à droite' : 'Tournez à gauche'} : la plus proche est à ${Math.round(Math.abs(delta))}°`
            : '';
        if (guide.current.textContent !== text) guide.current.textContent = text;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [targets]);

  // Glisser l'image à l'horizontale recale les étiquettes
  const drag = useRef(null);
  const onPointerMove = (e) => {
    if (drag.current === null) return;
    correction.current -= ((e.clientX - drag.current) / window.innerWidth) * 35;
    drag.current = e.clientX;
  };

  const active = targets.find((t) => t.site.id === picked);
  const message =
    cameraError
    || (geoError && !here && "Votre position est introuvable. Activez la localisation, puis rouvrez cette vue.")
    || (compass === 'none' && "La boussole de cet appareil n'est pas accessible depuis ce navigateur : les antennes ne peuvent pas être placées. Autorisez les capteurs de mouvement pour ce site, ou essayez avec Chrome sur Android ou Safari sur iPhone.")
    || (!here && 'Recherche de votre position…')
    || (here && !targets.length && 'Aucune antenne répertoriée autour de vous.');

  return createPortal(
    <div className="ar" role="dialog" aria-modal="true" aria-label="Antennes en réalité augmentée">
      <video ref={video} className="ar-video" playsInline muted />
      <div
        className="ar-drag"
        onPointerDown={(e) => { drag.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={onPointerMove}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      />

      {compass === 'ok' && targets.map((t) => {
        const ids = Object.keys(t.site.ops);
        return (
          <button
            key={t.site.id}
            ref={(el) => { labels.current[t.site.id] = el; }}
            className={picked === t.site.id ? 'ar-label active' : 'ar-label'}
            onClick={() => setPicked(t.site.id)}
          >
            <span className="ar-name">
              {ids.map((id) => <span key={id} className="dot" style={{ '--op': operators[id].color }} />)}
              <strong>{t.site.lieu || t.site.commune}</strong>
            </span>
            <span>{fmtKm(t.distance)}{t.close && ' · direction imprécise'}</span>
          </button>
        );
      })}

      <button ref={closeButton} className="ar-close" onClick={onClose}>Fermer</button>
      {message && <p className="ar-message" role="alert">{message}</p>}

      <div className="ar-bottom">
        {!message && <p ref={guide} className="ar-guide" />}
        {active && (
          <div className="ar-card">
            <strong>{active.site.lieu || active.site.commune}</strong>
            <span>{active.site.commune} · {fmtKm(active.distance)}</span>
            {Object.entries(active.site.ops).map(([id, supports]) => (
              <span key={id}>{operators[id].name} : {techs(supports)}</span>
            ))}
            <button className="locate" onClick={() => onOpen(active.site)}>Voir la fiche</button>
          </div>
        )}
        <p className="ar-note">
          Direction indicative : une antenne peut être cachée par le relief ou un bâtiment. Décalage ? Faites un 8 avec
          le téléphone, ou glissez l&apos;image pour recaler. L&apos;image de la caméra reste sur votre téléphone.
        </p>
      </div>
    </div>,
    document.body
  );
};

export default VueAR;
