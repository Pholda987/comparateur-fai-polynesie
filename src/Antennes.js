import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { operators } from './data';

const TAHITI = [-17.65, -149.45];
const NEARBY = 5; // nombre d'antennes listées autour du visiteur
const MAX_KM = 60; // au-delà, aucune antenne ne peut raisonnablement capter

const GEO_ERRORS = {
  1: "La localisation est refusée. Autorisez-la dans les réglages du navigateur, ou touchez la carte à l'endroit où vous êtes.",
  2: "Votre position est introuvable pour le moment. Touchez la carte à l'endroit où vous êtes.",
  3: "La localisation prend trop de temps. Réessayez, ou touchez la carte à l'endroit où vous êtes.",
};

const fmtKm = (m) =>
  m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;

const fmtDate = (iso) => iso.split('-').reverse().join('/');

// Contenu en nœuds DOM (textContent) : les libellés viennent d'un fichier externe
const popupContent = (site) => {
  const box = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = site.lieu || site.commune;
  box.appendChild(title);
  Object.entries(site.ops).forEach(([id, techs]) => {
    const line = document.createElement('div');
    line.textContent = `${operators[id].name} : ${techs.join(', ')}`;
    box.appendChild(line);
  });
  return box;
};

const Antennes = ({ operator }) => {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [position, setPosition] = useState(null); // { lat, lon, accuracy }
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState(null);
  const [selected, setSelected] = useState(null);

  const mapEl = useRef(null);
  const map = useRef(null);
  const sitesLayer = useRef(null);
  const userLayer = useRef(null);
  const markers = useRef({});

  useEffect(() => {
    let alive = true;
    fetch('/antennes.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((d) => alive && setData(d))
      .catch(() => alive && setLoadError(true));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const m = L.map(mapEl.current, { preferCanvas: true }).setView(TAHITI, 10);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    sitesLayer.current = L.layerGroup().addTo(m);
    userLayer.current = L.layerGroup().addTo(m);
    m.on('click', (e) => {
      const p = e.latlng.wrap();
      setGeoError(null);
      setPosition({ lat: p.lat, lon: p.lng, accuracy: null });
    });
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  const sites = useMemo(
    () => (data ? data.sites.filter((s) => !operator || s.ops[operator]) : []),
    [data, operator]
  );

  const nearby = useMemo(() => {
    if (!position) return [];
    const here = L.latLng(position.lat, position.lon);
    return sites
      .map((site) => ({ site, distance: here.distanceTo([site.lat, site.lon]) }))
      .filter((n) => n.distance <= MAX_KM * 1000)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, NEARBY);
  }, [sites, position]);

  // Toutes les antennes de l'opérateur choisi
  useEffect(() => {
    sitesLayer.current.clearLayers();
    markers.current = {};
    sites.forEach((site) => {
      const ids = Object.keys(site.ops);
      const color = operator || ids.length === 1 ? operators[operator || ids[0]].color : '#1d3fae';
      markers.current[site.id] = L.circleMarker([site.lat, site.lon], {
        radius: 7, color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 1, bubblingMouseEvents: false,
      })
        .bindPopup(popupContent(site))
        .on('click', () => setSelected(site.id))
        .addTo(sitesLayer.current);
    });
  }, [sites, operator]);

  // Nouvelle position ou nouvel opérateur : l'antenne la plus proche est mise en avant
  useEffect(() => {
    setSelected(nearby.length ? nearby[0].site.id : null);
    if (!position) return;
    const here = [position.lat, position.lon];
    if (nearby.length) {
      map.current.fitBounds(
        L.latLngBounds([here, ...nearby.slice(0, 3).map((n) => [n.site.lat, n.site.lon])]),
        { padding: [40, 40], maxZoom: 16 }
      );
    } else {
      map.current.setView(here, 9);
    }
  }, [nearby, position]);

  // Position du visiteur et trait vers l'antenne sélectionnée
  useEffect(() => {
    userLayer.current.clearLayers();
    if (!position) return;
    const here = [position.lat, position.lon];
    const target = nearby.find((n) => n.site.id === selected);
    if (target) {
      L.polyline([here, [target.site.lat, target.site.lon]], { color: '#1d3fae', weight: 3, dashArray: '6 8', interactive: false }).addTo(userLayer.current);
    }
    if (position.accuracy) {
      L.circle(here, { radius: position.accuracy, color: '#3a6be0', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(userLayer.current);
    }
    L.marker(here, {
      icon: L.divIcon({ className: 'me-pin', iconSize: [20, 20] }),
      interactive: false, keyboard: false,
    }).addTo(userLayer.current);
  }, [position, nearby, selected]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError(GEO_ERRORS[2]);
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setPosition({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy });
      },
      (err) => {
        setLocating(false);
        setGeoError(GEO_ERRORS[err.code] || GEO_ERRORS[2]);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, []);

  const show = (site) => {
    setSelected(site.id);
    map.current.panTo([site.lat, site.lon]);
    markers.current[site.id].openPopup();
  };

  return (
    <div className="antennes">
      <div className="antennes-intro">
        <div>
          <h3>Quelles antennes sont près de vous ?</h3>
          <p>
            Choisissez votre opérateur, puis localisez-vous. Un site web ne peut pas lire l&apos;antenne utilisée par
            votre téléphone : la plus proche est la plus probable, mais le relief, la charge du réseau ou la
            fréquence peuvent vous connecter à une autre.
          </p>
        </div>
        <button className="locate" onClick={locate} disabled={locating || !data}>
          {locating ? 'Localisation…' : 'Me localiser'}
        </button>
      </div>

      {geoError && <p className="antennes-alert" role="alert">{geoError}</p>}
      {loadError && <p className="antennes-alert" role="alert">La liste des antennes n&apos;a pas pu être chargée. Rechargez la page.</p>}

      <div className="antennes-body">
        <div ref={mapEl} className="antennes-map" role="region" aria-label="Carte des antennes mobiles" />

        <div className="antennes-side" aria-live="polite">
          {!position && <p className="antennes-hint">Localisez-vous, ou touchez la carte, pour voir les antennes les plus proches.</p>}
          {position && data && nearby.length === 0 && (
            <p className="antennes-hint">Aucune antenne répertoriée à moins de {MAX_KM} km de cette position.</p>
          )}
          {nearby.length > 0 && (
            <ol className="antennes-list">
              {nearby.map(({ site, distance }, i) => (
                <li key={site.id}>
                  <button className={selected === site.id ? 'antenne active' : 'antenne'} aria-pressed={selected === site.id} onClick={() => show(site)}>
                    {i === 0 && <span className="antenne-first">{operator ? 'La plus probable' : 'La plus proche'}</span>}
                    <span className="antenne-head">
                      <strong>{site.lieu || site.commune}</strong>
                      <span className="antenne-km">{fmtKm(distance)}</span>
                    </span>
                    {site.lieu && site.commune && <span className="antenne-commune">{site.commune}</span>}
                    {Object.entries(site.ops)
                      .filter(([id]) => !operator || id === operator)
                      .map(([id, techs]) => (
                        <span key={id} className="antenne-op" style={{ '--op': operators[id].color }}>
                          <span className="dot" />{operators[id].name} : {techs.join(', ')}
                        </span>
                      ))}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <p className="antennes-source">
        {data && `${sites.length} emplacements déclarés en service ou techniquement opérationnels. `}
        Source : ANFR, Observatoire du déploiement mobile (Licence Ouverte 2.0){data && `, données du ${fmtDate(data.date)}`}.
        Votre position reste dans votre navigateur, le comparateur ne l&apos;enregistre pas.
      </p>
    </div>
  );
};

export default Antennes;
