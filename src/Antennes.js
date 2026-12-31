import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { operators } from './data';
import { bearing, compassName, arcPoints, covers, sectorArcs, siteAzimuths } from './geo';
import { debitBande, debitStation, fmtDebit } from './debit';

const TAHITI = [-17.65, -149.45];
const NEARBY = 5; // nombre d'antennes listées autour du visiteur
const MAX_KM = 60; // au-delà, aucune antenne ne peut raisonnablement capter

const GEO_ERRORS = {
  1: "La localisation est refusée. Autorisez-la dans les réglages du navigateur, ou touchez la carte à l'endroit où vous êtes.",
  2: "Votre position est introuvable pour le moment. Touchez la carte à l'endroit où vous êtes.",
  3: "La localisation prend trop de temps. Réessayez, ou touchez la carte à l'endroit où vous êtes.",
};

const fmtKm = (m) =>
  m < 995 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km`;

const techs = (supports) => [...new Set(supports.flatMap((s) => s.systemes.map((x) => x.gen)))].sort().join(', ');

const fmtRanges = (ranges) =>
  ranges.map((r) => r.map((v) => v.toLocaleString('fr-FR', { useGrouping: false })).join(' à ')).join(' et ');

const fmtAzimuth = (a) => `${a}° (${compassName(a)})`;

const toward = (deg) => {
  const name = compassName(deg);
  return /^[eo]/.test(name) ? `à l'${name}` : `au ${name}`;
};

const hasTech = (supports, tech) => supports.some((s) => s.systemes.some((x) => x.gen === tech));
const shownOps = (site, operator, tech) =>
  Object.entries(site.ops).filter(([id, supports]) => (!operator || id === operator) && (!tech || hasTech(supports, tech)));

const TECHS = [
  { id: null, label: 'Toutes' },
  { id: '4G', label: '4G' },
  { id: '5G', label: '5G' },
];

// Lien qui rouvre l'onglet sur cette antenne ; App.js lit ces paramètres au chargement
const shareUrl = (site, operator) => {
  const params = new URLSearchParams({ antenne: site.id });
  if (operator) params.set('operateur', operator);
  return `${window.location.origin}/?${params}`;
};

const ShareButton = ({ site, operator }) => {
  const [state, setState] = useState(null); // null | copied | manual
  const url = shareUrl(site, operator);
  const share = async () => {
    const name = site.lieu || site.commune;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Antenne ${name}`, text: `Antenne mobile ${name}, ${site.commune}`, url });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return; // partage annulé par le visiteur
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch (err) {
      setState('manual');
    }
  };
  return (
    <div className="share">
      <button className="share-button" onClick={share}>{state === 'copied' ? 'Lien copié' : 'Partager'}</button>
      {state === 'manual' && <input className="share-url" readOnly value={url} aria-label="Lien à copier" onFocus={(e) => e.target.select()} />}
    </div>
  );
};

// L'antenne émet-elle vers le visiteur ? null si aucune orientation n'est publiée
const facing = (site, operator, tech, here) => {
  const azimuths = shownOps(site, operator, tech).flatMap(([, supports]) => siteAzimuths(supports, tech));
  return azimuths.length ? covers(azimuths, bearing(site, here)) : null;
};
const FACING = { true: 'Émet vers vous', false: 'Émet surtout dans d\'autres directions', null: 'Orientation non publiée' };

const fmtDate = (iso) => iso.split('-').reverse().join('/');

// Contenu en nœuds DOM (textContent) : les libellés viennent d'un fichier externe
const popupContent = (site) => {
  const box = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = site.lieu || site.commune;
  box.appendChild(title);
  Object.entries(site.ops).forEach(([id, supports]) => {
    const line = document.createElement('div');
    line.textContent = `${operators[id].name} : ${techs(supports)}`;
    box.appendChild(line);
  });
  return box;
};

const bandName = (x) => `${x.gen} ${x.systeme.split(' ').pop()} MHz`;

const Debit = ({ systemes }) => {
  const [help, setHelp] = useState(false);
  const d = debitStation(systemes);
  if (!d) return null;
  return (
    <div className="debit">
      <div className="debit-titre">
        <h6>Débit maximum théorique</h6>
        <button className="aide" aria-expanded={help} aria-label="Comprendre le débit théorique" onClick={() => setHelp(!help)}>?</button>
      </div>
      <dl>
        {d.nombre > 1 && (
          <div><dt>{d.nombre} bandes combinées</dt><dd>{d.incomplet && 'au moins '}{fmtDebit(d.total)}</dd></div>
        )}
        <div><dt>{d.nombre > 1 ? 'Une seule bande' : 'Une bande'} <span className="debit-nom">({bandName(d.meilleure.systeme)})</span></dt><dd>{fmtDebit(d.meilleure.debit)}</dd></div>
      </dl>
      {d.incomplet && <p>Certaines fréquences ne sont pas publiées : elles ne sont pas comptées.</p>}
      {help && (
        <div className="debit-aide">
          <p>En vrai, vous aurez souvent beaucoup moins : ce débit est partagé entre les personnes connectées et dépend du signal et de votre téléphone.</p>
          <p><strong>Une seule bande</strong> : la plus rapide de cette antenne, utilisée seule.</p>
          <p><strong>Bandes combinées</strong> : toutes les bandes 4G et 5G additionnées. C&apos;est un plafond : peu de téléphones les combinent toutes, et l&apos;opérateur ne l&apos;active pas forcément. La 2G et la 3G ne sont pas comptées.</p>
          <p>Estimation du comparateur d&apos;après les fréquences publiées par l&apos;ANFR, avec les mêmes réglages courants pour toutes les antennes. Les réglages réels ne sont pas publics : le vrai maximum peut être un peu plus haut ou plus bas.</p>
        </div>
      )}
    </div>
  );
};

const Fiche = ({ site, operator }) => (
  <section className="fiche" aria-label="Fiche de l'antenne">
    <header>
      <h4>{site.lieu || site.commune}</h4>
      <ShareButton key={site.id} site={site} operator={operator} />
      <p>{site.commune} · {site.lat.toLocaleString('fr-FR', { maximumFractionDigits: 5 })} ; {site.lon.toLocaleString('fr-FR', { maximumFractionDigits: 5 })}</p>
    </header>
    {Object.entries(site.ops)
      .filter(([id]) => !operator || id === operator)
      .flatMap(([id, supports]) => supports.map((s) => (
        <div key={`${id}-${s.station}-${s.adresse}`} className="fiche-op">
          <h5 style={{ '--op': operators[id].color }}><span className="dot" />{operators[id].name}</h5>
          <dl className="fiche-support">
            {s.nature && <div><dt>Support</dt><dd>{s.nature}</dd></div>}
            {s.hauteur && <div><dt>Hauteur</dt><dd>{s.hauteur.toLocaleString('fr-FR')} m</dd></div>}
            {s.proprietaire && <div><dt>Propriétaire du support</dt><dd>{s.proprietaire}</dd></div>}
            <div><dt>N° de station ANFR</dt><dd>{s.station}</dd></div>
            {s.adresse && <div className="wide"><dt>Adresse déclarée</dt><dd>{s.adresse}</dd></div>}
          </dl>
          <Debit key={site.id} systemes={s.systemes} />
          <ul className="fiche-systemes">
            {s.systemes.map((x) => (
              <li key={`${site.id}-${x.systeme}`}>
                {/* Replié sur téléphone, pour garder la liste des antennes proches à portée */}
                <details open={window.innerWidth > 760}>
                <summary><strong>{x.gen}</strong> {x.systeme.split(' ').pop()} MHz
                  {debitBande(x, s.systemes) && <span className="debit-bande">{fmtDebit(debitBande(x, s.systemes))}</span>}
                </summary>
                <dl>
                  {x.emission.length === 0 && x.reception.length === 0 && <div><dt>Fréquences exactes</dt><dd>Non publiées</dd></div>}
                  {x.emission.length > 0 && <div><dt>{x.gen === '5G' ? 'Émission et réception' : 'Émission'}</dt><dd>{fmtRanges(x.emission)} MHz</dd></div>}
                  {x.reception.length > 0 && <div><dt>Réception</dt><dd>{fmtRanges(x.reception)} MHz</dd></div>}
                  <div><dt>Orientation</dt><dd>{x.azimuts.length ? x.azimuts.map(fmtAzimuth).join(', ') : 'Non renseignée'}</dd></div>
                  <div><dt>Mise en service</dt><dd>{x.date ? fmtDate(x.date) : 'Non renseignée'}</dd></div>
                  <div><dt>Statut</dt><dd>{x.statut}</dd></div>
                </dl>
                </details>
              </li>
            ))}
          </ul>
        </div>
      )))}
  </section>
);

const Antennes = ({ operator, shared }) => {
  const [tech, setTech] = useState(null); // null = toutes les technologies
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [position, setPosition] = useState(null); // { lat, lon, accuracy }
  const [locating, setLocating] = useState(false);
  const [tracking, setTracking] = useState(false); // position suivie en direct
  const [following, setFollowing] = useState(true); // la carte accompagne le point
  const [geoError, setGeoError] = useState(null);
  const [selected, setSelected] = useState(null);

  const rootEl = useRef(null);
  const mapEl = useRef(null);
  const map = useRef(null);
  const sitesLayer = useRef(null);
  const userLayer = useRef(null);
  const sectorLayer = useRef(null);
  const markers = useRef({});
  const watch = useRef(null);
  const pinned = useRef(shared); // antenne choisie par le visiteur, gardée pendant le déplacement
  const refit = useRef(true); // recadrer la carte au prochain changement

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
    sectorLayer.current = L.layerGroup().addTo(m);
    sitesLayer.current = L.layerGroup().addTo(m);
    userLayer.current = L.layerGroup().addTo(m);
    m.on('dragstart', () => setFollowing(false));
    m.on('click', (e) => {
      if (watch.current !== null) return; // suivi en cours : un appui sur la carte ne déplace pas le point
      pinned.current = null;
      refit.current = true;
      const p = e.latlng.wrap();
      setGeoError(null);
      setPosition({ lat: p.lat, lon: p.lng, accuracy: null });
    });
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  const sites = useMemo(
    () => (data ? data.sites.filter((s) => shownOps(s, operator, tech).length) : []),
    [data, operator, tech]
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

  const selectedSite = sites.find((s) => s.id === selected);

  // Toutes les antennes de l'opérateur choisi
  useEffect(() => {
    sitesLayer.current.clearLayers();
    markers.current = {};
    sites.forEach((site) => {
      const ids = shownOps(site, operator, tech).map(([id]) => id);
      const color = ids.length === 1 ? operators[ids[0]].color : '#1d3fae';
      markers.current[site.id] = L.circleMarker([site.lat, site.lon], {
        radius: 7, color: '#ffffff', weight: 2, fillColor: color, fillOpacity: 1, bubblingMouseEvents: false,
      })
        .bindPopup(popupContent(site))
        .on('click', () => { pinned.current = site.id; setSelected(site.id); })
        .addTo(sitesLayer.current);
    });
  }, [sites, operator, tech]);

  // Lien partagé : la carte s'ouvre sur l'antenne
  const sharedSite = data && shared ? data.sites.find((s) => s.id === shared) : null;
  useEffect(() => {
    if (!sharedSite) return;
    map.current.setView([sharedSite.lat, sharedSite.lon], 16);
    rootEl.current.scrollIntoView();
  }, [sharedSite]);

  // Un changement de filtre recadre la carte sur les antennes concernées
  useEffect(() => { refit.current = true; }, [operator, tech]);

  // Nouvelle position ou nouvel opérateur : l'antenne la plus proche est mise en avant, sauf choix du visiteur
  useEffect(() => {
    if (!data) return;
    if (pinned.current && !sites.some((s) => s.id === pinned.current)) pinned.current = null;
    setSelected(pinned.current || (nearby.length ? nearby[0].site.id : null));
    if (!position) return;
    const here = [position.lat, position.lon];
    if (!refit.current) {
      if (following) map.current.panInside(here, { padding: [70, 70] });
      return;
    }
    refit.current = false;
    if (nearby.length) {
      map.current.fitBounds(
        L.latLngBounds([here, ...nearby.map((n) => [n.site.lat, n.site.lon])]),
        { padding: [40, 40], maxZoom: 16 }
      );
    } else {
      map.current.setView(here, 9);
    }
  }, [nearby, position, sites, following, data]);

  // Position du visiteur, reliée à chaque antenne proche et à l'antenne sélectionnée
  useEffect(() => {
    userLayer.current.clearLayers();
    if (!position) return;
    const here = L.latLng(position.lat, position.lon);
    const linked = nearby.map((n) => n.site);
    if (selectedSite && !linked.includes(selectedSite)) linked.push(selectedSite);
    linked.forEach((site) => {
      const active = site.id === selected;
      const there = [site.lat, site.lon];
      L.polyline([here, there], {
        color: '#0e2c86', weight: active ? 4 : 2, opacity: active ? 1 : 0.55, dashArray: active ? null : '5 7', interactive: false,
      }).addTo(userLayer.current);
    });
    if (position.accuracy) {
      L.circle(here, { radius: position.accuracy, color: '#3a6be0', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(userLayer.current);
    }
    L.marker(here, {
      icon: L.divIcon({ className: 'me-pin', iconSize: [20, 20] }),
      interactive: false, keyboard: false,
    }).addTo(userLayer.current);
  }, [position, nearby, selected, selectedSite]);

  // Zones d'émission : taille fixe à l'écran, pour ne pas laisser croire à une portée.
  // Les distances qui se recouvriraient sont omises : elles restent dans la liste.
  useEffect(() => {
    const m = map.current;
    const draw = () => {
      sectorLayer.current.clearLayers();
      const list = nearby.map((n) => n.site).filter((s) => s.id !== selected);
      if (selectedSite) list.push(selectedSite);
      list.forEach((site) => {
        const active = site.id === selected;
        const center = m.latLngToLayerPoint([site.lat, site.lon]);
        shownOps(site, operator, tech).forEach(([id, supports]) =>
          sectorArcs(siteAzimuths(supports, tech)).forEach((arc) => {
            L.polygon(arcPoints(center, arc, active ? 78 : 40).map((p) => m.layerPointToLatLng(p)), {
              color: operators[id].color, weight: active ? 1.5 : 0.5, fillColor: operators[id].color,
              fillOpacity: active ? 0.28 : 0.14, interactive: false,
            }).addTo(sectorLayer.current).bringToBack();
          })
        );
      });
      if (!position) return;
      const placed = [];
      [selectedSite, ...list].filter((site, i) => site && (i === 0 || site !== selectedSite)).forEach((site) => {
        const right = site.lon >= position.lon;
        const { x, y } = m.latLngToLayerPoint([site.lat, site.lon]);
        const left = right ? x + 9 : x - 73;
        if (placed.some((p) => Math.abs(p.y - y) < 26 && Math.abs(p.left - left) < 66)) return;
        placed.push({ left, y });
        L.tooltip({
          permanent: true, direction: right ? 'right' : 'left', offset: [right ? 9 : -9, 0],
          className: site.id === selected ? 'km-tag active' : 'km-tag',
        })
          .setLatLng([site.lat, site.lon])
          .setContent(fmtKm(m.distance([position.lat, position.lon], [site.lat, site.lon])))
          .addTo(sectorLayer.current);
      });
    };
    draw();
    m.on('zoomend', draw);
    return () => { m.off('zoomend', draw); };
  }, [nearby, selected, selectedSite, operator, tech, position]);

  const stop = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    setTracking(false);
    setLocating(false);
  }, []);
  useEffect(() => stop, [stop]);

  const locate = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError(GEO_ERRORS[2]);
      return;
    }
    setLocating(true);
    setGeoError(null);
    setFollowing(true);
    pinned.current = null;
    refit.current = true;
    let last = null;
    watch.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const next = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy };
        setLocating(false);
        setTracking(true);
        // Les petits sauts du GPS à l'arrêt sont ignorés
        const moved = last ? L.latLng(last.lat, last.lon).distanceTo([next.lat, next.lon]) : Infinity;
        if (moved < Math.max(5, Math.min(next.accuracy / 4, 25)) && next.accuracy > last.accuracy * 0.7) return;
        last = next;
        setPosition(next);
      },
      (err) => {
        if (last && err.code !== 1) return; // signal perdu un instant : on garde la dernière position
        stop();
        setGeoError(GEO_ERRORS[err.code] || GEO_ERRORS[2]);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 }
    );
  }, [stop]);

  const recenter = () => {
    refit.current = true;
    setFollowing(true);
  };

  const show = (site) => {
    pinned.current = site.id;
    setSelected(site.id);
    setFollowing(false);
    map.current.panTo([site.lat, site.lon]);
    markers.current[site.id].openPopup();
  };

  return (
    <div className="antennes" ref={rootEl}>
      <div className="antennes-intro">
        <div>
          <h3>Quelles antennes sont près de vous ?</h3>
          <p>
            Choisissez votre opérateur, puis localisez-vous. Un site web ne peut pas lire l&apos;antenne utilisée par
            votre téléphone : la plus proche est la plus probable, mais le relief, la charge du réseau ou la
            fréquence peuvent vous connecter à une autre.
          </p>
        </div>
        <div className="antennes-actions">
          <button className="locate" onClick={tracking ? stop : locate} disabled={locating || !data}>
            {locating ? 'Localisation…' : tracking ? 'Arrêter le suivi' : 'Me localiser'}
          </button>
          {tracking && !following && <button className="locate locate-second" onClick={recenter}>Recentrer la carte</button>}
        </div>
      </div>

      <div className="tech-filter" role="group" aria-label="Technologie">
        <span>Réseau</span>
        {TECHS.map((t) => (
          <button key={t.label} className={tech === t.id ? 'chip active' : 'chip'} aria-pressed={tech === t.id} onClick={() => setTech(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      {data && shared && !sharedSite && <p className="antennes-alert" role="alert">L&apos;antenne de ce lien n&apos;est plus répertoriée.</p>}
      {tracking && <p className="antennes-live"><span className="live-dot" />Suivi en direct : le point et les distances se mettent à jour quand vous bougez.</p>}
      {geoError && <p className="antennes-alert" role="alert">{geoError}</p>}
      {loadError && <p className="antennes-alert" role="alert">La liste des antennes n&apos;a pas pu être chargée. Rechargez la page.</p>}

      <div className="antennes-body">
        <div ref={mapEl} className="antennes-map" role="region" aria-label="Carte des antennes mobiles" />

        {selectedSite && <Fiche site={selectedSite} operator={operator} />}

        <div className="antennes-side" aria-live={tracking ? 'off' : 'polite'}>
          {!position && <p className="antennes-hint">Localisez-vous, ou touchez la carte, pour voir les antennes les plus proches. Touchez une antenne pour ouvrir sa fiche détaillée.</p>}
          {position && data && nearby.length === 0 && (
            <p className="antennes-hint">Aucune antenne{tech && ` ${tech}`} répertoriée à moins de {MAX_KM} km de cette position.</p>
          )}
          {nearby.length > 0 && (
            <ol className="antennes-list">
              {nearby.map(({ site, distance }, i) => (
                <li key={site.id}>
                  <button className={selected === site.id ? 'antenne active' : 'antenne'} aria-pressed={selected === site.id} onClick={() => show(site)}>
                    {i === 0 && <span className="antenne-first">{tech ? `La plus proche en ${tech}` : operator ? 'La plus probable' : 'La plus proche'}</span>}
                    <span className="antenne-head">
                      <strong>{site.lieu || site.commune}</strong>
                      <span className="antenne-km">{fmtKm(distance)}</span>
                    </span>
                    <span className="antenne-commune">
                      {site.lieu && site.commune ? `${site.commune}, ${toward(bearing(position, site))}` : `Direction : ${compassName(bearing(position, site))}`}
                    </span>
                    {shownOps(site, operator, tech)
                      .map(([id, supports]) => (
                        <span key={id} className="antenne-op" style={{ '--op': operators[id].color }}>
                          <span className="dot" />{operators[id].name} : {techs(supports)}
                        </span>
                      ))}
                    <span className="antenne-commune">{FACING[facing(site, operator, tech, position)]}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      {(nearby.length > 0 || selectedSite) && (
        <p className="antennes-source">
          Sur la carte, les traits relient votre position aux antennes proches et les éventails montrent les directions
          d&apos;émission déclarées à l&apos;ANFR. Leur ouverture (65°) est une valeur courante et leur taille n&apos;indique pas la portée.
        </p>
      )}

      <p className="antennes-source">
        {data && `${sites.length} emplacements ${tech ? `${tech} ` : ''}déclarés en service ou techniquement opérationnels. `}
        Sources : ANFR, Observatoire du déploiement mobile et installations de plus de 5 watts (Licence Ouverte 2.0){data && `, données du ${fmtDate(data.date)}`}.
        Votre position reste dans votre navigateur. Votre adresse IP sert à reconnaître votre opérateur. Le comparateur n&apos;enregistre ni l&apos;une ni l&apos;autre.
      </p>
    </div>
  );
};

export default Antennes;
