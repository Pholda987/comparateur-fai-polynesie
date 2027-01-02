import React, { Suspense, createContext, lazy, useContext, useEffect, useMemo, useState } from 'react';
import { operators, offers as allOffers, PRICES_CHECKED } from './data';
import { KINDS, prepaidOn, tahitiDay } from './prepaye';

// Carte chargée seulement à l'ouverture de l'onglet
const Antennes = lazy(() => import('./Antennes'));

const TABS = [
  { id: 'fibre', label: 'Fibre' },
  { id: 'adsl', label: 'ADSL' },
  { id: 'box4g', label: 'Box 4G/5G' },
  { id: 'mobile', label: 'Mobile' },
  { id: 'fibrePro', label: 'Fibre PRO' },
  { id: 'mobilePro', label: 'Mobile PRO' },
];

// Onglets affichés : les abonnements, le prépayé (sans prix mensuel, voir prepaye.js), puis la carte des antennes
const NAV = [...TABS.slice(0, 4), { id: 'prepaye', label: 'Prépayé' }, ...TABS.slice(4), { id: 'antennes', label: 'Antennes' }];

// Menu fixe en bas de l'écran sur téléphone : « ADSL » et « Fibre PRO » sont des choix dans Fibre, « Prépayé » et « Mobile PRO » dans Mobile
const BOTTOM_NAV = [
  { id: 'fibre', label: 'Fibre', tabs: ['fibre', 'adsl', 'fibrePro'], icon: <><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></> },
  { id: 'box4g', label: 'Box 4G/5G', tabs: ['box4g'], icon: <><rect x="3" y="13" width="18" height="7" rx="2" /><path d="M7 13V6M17 13V6M7 16.5h.01" /></> },
  { id: 'mobile', label: 'Mobile', tabs: ['mobile', 'prepaye', 'mobilePro'], icon: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></> },
  { id: 'antennes', label: 'Antennes', tabs: ['antennes'], icon: <path d="M12 10v11M8 21h8M8.5 13a5 5 0 010-7M15.5 13a5 5 0 000-7M5.5 15.5a9 9 0 010-12M18.5 15.5a9 9 0 000-12" /> },
];

// Une offre « X + TV » est présentée comme une option de l'offre « X »
const TV_SUFFIX = ' + TV';
const mergeTv = (list) =>
  list
    .filter((o) => !(o.name.endsWith(TV_SUFFIX) && list.some((b) => b.name + TV_SUFFIX === o.name)))
    .map((o) => {
      const tv = list.find((t) => t.name === o.name + TV_SUFFIX);
      return tv ? { ...o, tv } : o;
    });
const offers = Object.fromEntries(Object.entries(allOffers).map(([id, list]) => [id, mergeTv(list)]));

// Lien vers une antenne précise : ?antenne=lat,lon&operateur=vini
const LINK = new URLSearchParams(window.location.search);
const SHARED = /^-?[\d.]+,-?[\d.]+$/.test(LINK.get('antenne') || '') ? LINK.get('antenne') : null;
const SHARED_OPERATOR = operators[LINK.get('operateur')] ? LINK.get('operateur') : null;

const SORTS = [
  { id: 'price', label: 'Prix croissant' },
  { id: 'speed', label: 'Débit le plus rapide' },
  { id: 'ratio', label: 'Meilleur prix par Mb/s' },
];

const PREPAID_SORTS = [
  { id: 'price', label: 'Prix croissant' },
  { id: 'perGo', label: 'Meilleur prix par Go' },
];

// Pages de connexion officielles, ouvertes dans un nouvel onglet
const CLIENT_AREAS = {
  vini: 'https://espace-client.vini.pf/login',
  ora: 'https://espaceclient.ora.pf/',
  vodafone: 'https://mon.vodafone.pf',
};

const PRO_TABS = ['fibrePro', 'mobilePro']; // prix affichés hors taxes
const MOBILE_TABS = ['mobile', 'mobilePro'];
const TVA = 0.13; // TVA appliquée en Polynésie française sur ces offres

const MAX_SPEED = 1000; // échelle logarithmique des barres de débit

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

// Prix servant au calcul du prix par Mb/s : hors TV pour les offres + TV
const ratioPrice = (o, reva) => (reva && o.reva ? o.reva.price : o.internetPrice ?? o.price);

const fmt = (n) => n.toLocaleString('fr-FR').replace(/ /g, ' ');

// Parité fixe du franc Pacifique : 1 000 F = 8,38 €, soit 1 € = 119,33 F
const EURO = 0.00838;
const CURRENCY_KEY = 'devise';
const inFrancs = (n) => `${fmt(Math.round(n))} F`;
const inEuros = (n) => `${(n * EURO).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
// Montants écrits dans les textes des offres : « 3 534 F/mois », « −2 000 F par mois »
const TEXT_AMOUNT = /(\d{1,3}(?:[\s\u00a0\u202f]\d{3})+|\d+) F(?![\wÀ-ÿ])/g;
const textInEuros = (text) => text.replace(TEXT_AMOUNT, (_, n) => inEuros(Number(n.replace(/\D/g, ''))));

const Currency = createContext(false); // true = prix en euros
const useMoney = () => {
  const euro = useContext(Currency);
  return { money: euro ? inEuros : inFrancs, text: euro ? textInEuros : (t) => t };
};

// Débits sous 1 Mb/s (ADSL des îles) écrits en Kb/s
const speed = (v) => (num(v) < 1 ? `${Math.round(num(v) * 1000)} Kb/s` : `${v} Mb/s`);

const barWidth = (v) => {
  const n = num(v);
  if (!n) return 0;
  return Math.max(6, Math.min(100, (Math.log10(n) / Math.log10(MAX_SPEED)) * 100));
};

// Logo : copie locale (public/logos), sinon logo du site de l'opérateur, sinon son nom
const OpLogo = ({ op, alt }) => {
  const sources = [op.localLogo, op.logo].filter(Boolean);
  const [i, setI] = useState(0);
  if (i >= sources.length) return <span className="logo-fallback">{op.name}</span>;
  return <img src={sources[i]} alt={alt} onError={() => setI(i + 1)} />;
};

// Chiffres factuels tirés des offres du comparateur (hors offres plus commercialisées)
const operatorFacts = (id) =>
  TABS.map((t) => {
    const list = offers[t.id].filter((o) => o.operator === id && !o.discontinued && !o.student);
    if (!list.length) return null;
    const min = Math.min(...list.map((o) => o.price));
    return { label: t.label, count: list.length, min, ht: PRO_TABS.includes(t.id) };
  }).filter(Boolean);

const SignalTrace = () => (
  <svg className="trace" viewBox="0 0 560 300" aria-hidden="true">
    <path className="trace-faint" d="M40 220 Q 220 250 420 150 M40 220 Q 200 180 360 230 M150 236 Q 300 120 520 90" />
    <path className="trace-main" d="M40 220 C 180 214 330 150 420 112 C 452 98 476 92 510 88" />
    <circle className="node" cx="40" cy="220" r="8" />
    <circle className="node" cx="510" cy="88" r="8" />
    <text className="node-label" x="40" y="256" textAnchor="middle">Votre box</text>
    <text className="node-label" x="510" y="64" textAnchor="middle">Internet</text>
  </svg>
);

const EngagementSpec = ({ offer }) => (
  <div className="spec-engagement">
    <dt>Engagement</dt>
    <dd className={offer.engagement ? '' : 'unknown'}>{offer.engagement ? offer.engagement.label : 'Non renseigné'}</dd>
  </div>
);

const OfferCard = ({ offer, tab, reva, best }) => {
  const { money, text } = useMoney();
  const [open, setOpen] = useState(false); // sur téléphone, le détail est replié
  const op = operators[offer.operator];
  const isMobile = MOBILE_TABS.includes(tab);
  const isPro = PRO_TABS.includes(tab);
  const promo = offer.promo && tahitiDay() <= offer.promo.until ? offer.promo : null;
  const hasTV = offer.name.includes('+ TV');
  const revaActive = reva && offer.reva;
  const price = revaActive ? offer.reva.price : offer.price;
  const data = revaActive && offer.reva.data ? offer.reva.data : offer.data;
  const down = num(offer.download);
  const ratio = !isMobile && down ? ratioPrice(offer, revaActive) / down : null;

  return (
    <article className={`offer${offer.discontinued ? ' offer-retired' : ''}${open ? ' open' : ''}`} style={{ '--op': op.color }}>
      <header className="offer-head">
        <span className="op-chip">
          <OpLogo op={op} alt="" />
          {op.name}
        </span>
        <div className="tags">
          {offer.discontinued && <span className="tag tag-retired">N&apos;est plus commercialisé</span>}
          {best && <span className="tag tag-best">Meilleur prix par Mb/s en illimité</span>}
          {hasTV && <span className="tag">CANAL+</span>}
          {offer.student && <span className="tag">Étudiants</span>}
          {isPro && <span className="tag">Prix HT</span>}
          {promo && <span className="tag tag-promo">Promo jusqu&apos;au {dayText(promo.until)}</span>}
        </div>
      </header>

      <h3 className="offer-name">{offer.name}</h3>

      <div className="price-row">
        <p className="price">
          {money(price).slice(0, -2)}
          <span className="unit"> {money(price).slice(-1)}/mois</span>
        </p>
        {revaActive && offer.reva.price !== offer.price && (
          <p className="old-price">au lieu de {money(offer.price)}</p>
        )}
      </div>
      {isPro && <p className="ttc-note">soit {money(price * (1 + TVA))} TTC (TVA 13 %)</p>}
      {revaActive && <p className="reva-note">Avec Vini Reva : {text(offer.reva.note)}</p>}
      {offer.discontinued && <p className="retired-note">{offer.discontinued}</p>}

      <p className="offer-line">
        {isMobile ? `${offer.download}, ${data}` : !down ? `Débit non précisé   ${data}` : `↓ ${speed(offer.download)}   ↑ ${speed(offer.upload)}   ${data}`}
      </p>
      {promo && <p className="tv-line">Promotion : {text(promo.text)}</p>}
      {offer.tv && (
        <p className="tv-line">Avec CANAL+ : {money(offer.tv.price)}/mois (+ {money(offer.tv.price - offer.price)})</p>
      )}
      <button
        className="offer-toggle"
        aria-expanded={open}
        aria-label={`${open ? 'Réduire' : 'Détails'} : ${offer.name}`}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Réduire' : 'Détails'}
        <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" /></svg>
      </button>

      <div className="offer-more">
      {isMobile ? (
        <dl className="specs">
          <div><dt>Réseau</dt><dd>{offer.download}</dd></div>
          <EngagementSpec offer={offer} />
          <div><dt>Data</dt><dd>{data}</dd></div>
        </dl>
      ) : (
        <>
          {!!down && <div className="meter">
            <div className="meter-row">
              <span className="meter-label">Réception</span>
              <span className="meter-track">
                <span className="meter-bar down" style={{ width: `${barWidth(offer.download)}%` }} />
              </span>
              <span className="meter-value">{speed(offer.download)}</span>
            </div>
            <div className="meter-row">
              <span className="meter-label">Envoi</span>
              <span className="meter-track">
                <span className="meter-bar up" style={{ width: `${barWidth(offer.upload)}%` }} />
              </span>
              <span className="meter-value">{speed(offer.upload)}</span>
            </div>
          </div>}
          <dl className="specs">
            {!down && <div><dt>Débit</dt><dd className="unknown">Non précisé par {op.name}</dd></div>}
            <div><dt>Data</dt><dd>{data}</dd></div>
            {ratio !== null && <div><dt>{offer.internetPrice ? 'Prix par Mb/s, hors TV' : 'Prix par Mb/s'}</dt><dd>{money(ratio)}</dd></div>}
            <EngagementSpec offer={offer} />
          </dl>
        </>
      )}

      <ul className="features">
        {offer.features.map((f) => <li key={f}>{text(f)}</li>)}
        {offer.tv && <li>Version avec TV : {text(offer.tv.features.join(', '))}</li>}
      </ul>
      </div>
    </article>
  );
};

const goText = (go) => (go < 1 ? `${go * 1000} Mo` : `${go} Go`);
const dayText = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const CHECKED = `${dayText(PRICES_CHECKED).replace(/^1 /, '1er ')} ${PRICES_CHECKED.slice(0, 4)}`;
const callsText = (calls) => (calls === 'Illimités' ? 'appels illimités' : `${calls} d'appels`);

// Prépayé : prix payé une fois, durée de validité à la place de l'engagement
const PrepaidCard = ({ offer }) => {
  const { money, text } = useMoney();
  const [open, setOpen] = useState(false);
  const op = operators[offer.operator];
  const price = money(offer.price);
  // Promotion « x2 Données » : le volume habituel est barré à côté du nouveau
  const internet = offer.openEnded ? <><strong>{goText(offer.go)}</strong> <s className="usual-go">{goText(offer.usualGo)}</s></> : goText(offer.go);

  return (
    <article className={`offer${open ? ' open' : ''}`} style={{ '--op': op.color }}>
      <header className="offer-head">
        <span className="op-chip">
          <OpLogo op={op} alt="" />
          {op.name}
        </span>
        <div className="tags">
          {offer.netOnly && <span className="tag">Internet seul</span>}
          {offer.until && <span className="tag tag-promo">{offer.openEnded ? 'x2 Données' : `Jusqu'au ${dayText(offer.until)}`}</span>}
        </div>
      </header>

      <h3 className="offer-name">{offer.name}</h3>
      <div className="price-row">
        <p className="price">
          {price.slice(0, -2)}
          <span className="unit"> {price.slice(-1)}</span>
        </p>
      </div>

      <p className="offer-line">
        {internet}
        {[offer.calls && callsText(offer.calls), offer.days && `${offer.days} jours`].filter(Boolean).map((t) => `, ${t}`).join('')}
      </p>
      {offer.usualGo && !offer.openEnded && <p className="tv-line">Promotion : {goText(offer.go)} au lieu de {goText(offer.usualGo)}</p>}
      <button
        className="offer-toggle"
        aria-expanded={open}
        aria-label={`${open ? 'Réduire' : 'Détails'} : ${offer.name}`}
        onClick={() => setOpen(!open)}
      >
        {open ? 'Réduire' : 'Détails'}
        <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" /></svg>
      </button>

      <div className="offer-more">
        <dl className="specs">
          <div><dt>Internet</dt><dd>{internet}</dd></div>
          {offer.calls && <div><dt>Appels</dt><dd>{offer.calls}</dd></div>}
          <div><dt>Crédit valable</dt><dd className={offer.days ? '' : 'unknown'}>{offer.days ? `${offer.days} jours` : 'Non précisé'}</dd></div>
          <div><dt>Prix par Go</dt><dd>{money(offer.price / offer.go)}</dd></div>
        </dl>
        <ul className="features">
          {offer.openEnded && <li>Promotion de l&apos;appli {op.name}, date de fin non annoncée</li>}
          {offer.features.map((f) => <li key={f}>{text(f)}</li>)}
        </ul>
      </div>
    </article>
  );
};

// Un seul bouton : un appui n'importe où passe à l'autre devise
const CurrencySwitch = ({ euro, onChange }) => (
  <button type="button" className="currency" role="switch" aria-checked={euro} aria-label="Prix en euros" onClick={() => onChange(!euro)}>
    <span className={euro ? undefined : 'on'}>F</span>
    <span className={euro ? 'on' : undefined}>€</span>
  </button>
);

// Le choix est gardé d'une visite à l'autre, quand le navigateur le permet
const savedEuro = () => {
  try { return window.localStorage.getItem(CURRENCY_KEY) === 'EUR'; } catch (e) { return false; }
};

const App = () => {
  const [euro, setEuro] = useState(savedEuro);
  const [tab, setTab] = useState(SHARED ? 'antennes' : 'fibre');
  const [operator, setOperator] = useState(null);
  const [sort, setSort] = useState('price');
  const [reva, setReva] = useState(false);
  const [noCommit, setNoCommit] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false); // panneau « Trier et filtrer » sur téléphone
  const [kind, setKind] = useState('carte'); // cartes SIM, recharges ou séjour, dans Prépayé
  const [mapChoice, setMapChoice] = useState(SHARED ? SHARED_OPERATOR : undefined); // choix manuel dans l'onglet Antennes (null = tous)
  const [detected, setDetected] = useState(null); // opérateur reconnu d'après la connexion

  const isMobile = MOBILE_TABS.includes(tab);
  const isMap = tab === 'antennes';
  const isPrepaid = tab === 'prepaye';
  // Le choix manuel passe toujours avant l'opérateur reconnu, qui ne sert que dans l'onglet Antennes
  const mapOperator = mapChoice !== undefined ? mapChoice : operator || detected;
  const shownOperator = isMap ? mapOperator : operator;
  const pickOperator = isMap ? setMapChoice : setOperator;
  const autoPicked = isMap && mapChoice === undefined && !operator && detected;

  useEffect(() => {
    if (!isMap) return undefined;
    // En Wi-Fi, la connexion est celle de la box, pas celle de la carte SIM (info absente sur iPhone)
    const type = navigator.connection && navigator.connection.type;
    if (type === 'wifi' || type === 'ethernet') return undefined;
    let alive = true;
    fetch('/api/operateur')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => alive && d && operators[d.operateur] && setDetected(d.operateur))
      .catch(() => {}); // sans détection, le choix reste manuel
    return () => { alive = false; };
  }, [isMap]);

  const revaAvailable = !isMap && !isPrepaid && offers[tab].some((o) => o.reva);
  const revaOn = reva && revaAvailable;

  const list = useMemo(() => {
    const eff = (o) => (revaOn && o.reva ? o.reva.price : o.price);
    const byOperator = (offers[tab] || []).filter((o) => !operator || o.operator === operator);
    const items = noCommit ? byOperator.filter((o) => o.engagement && o.engagement.min === 0) : byOperator;
    const hiddenUnknown = noCommit ? byOperator.filter((o) => !o.engagement).length : 0;
    const sorted = [...items];
    if (sort === 'speed' && !isMobile) {
      sorted.sort((a, b) => (num(b.download) || 0) - (num(a.download) || 0) || eff(a) - eff(b));
    } else if (sort === 'ratio' && !isMobile) {
      sorted.sort((a, b) => ratioPrice(a, revaOn) / (num(a.download) || 1) - ratioPrice(b, revaOn) / (num(b.download) || 1));
    } else {
      sorted.sort((a, b) => eff(a) - eff(b));
    }
    // Les offres arrêtées passent toujours en dernier
    sorted.sort((a, b) => Boolean(a.discontinued) - Boolean(b.discontinued));
    let bestName = null;
    const unlimited = items.filter((o) => o.data === 'Illimité' && num(o.download) && !o.discontinued);
    if (!isMobile && unlimited.length > 1) {
      bestName = unlimited.reduce((best, o) =>
        ratioPrice(o, revaOn) / num(o.download) < ratioPrice(best, revaOn) / num(best.download) ? o : best
      ).name;
    }
    return { sorted, bestName, hiddenUnknown };
  }, [tab, operator, sort, revaOn, isMobile, noCommit]);

  const prepaidList = useMemo(() => {
    const score = (o) => (sort === 'perGo' ? o.price / o.go : o.price);
    return prepaidOn(tahitiDay())
      .filter((o) => o.kind === kind && (!operator || o.operator === operator))
      .sort((a, b) => score(a) - score(b) || b.go - a.go);
  }, [kind, operator, sort]);
  const shownCount = isPrepaid ? prepaidList.length : list.sorted.length;

  const pickCurrency = (value) => {
    setEuro(value);
    try { window.localStorage.setItem(CURRENCY_KEY, value ? 'EUR' : 'XPF'); } catch (e) { /* choix gardé pour cette visite */ }
  };

  const openTab = (id) => {
    setTab(id);
    // Ces onglets n'ont pas tous les mêmes tris
    if (MOBILE_TABS.includes(id) || id === 'prepaye' || isPrepaid) setSort('price');
  };

  const sortOptions = isPrepaid ? PREPAID_SORTS : isMobile ? SORTS.slice(0, 1) : SORTS;
  const activeCount = [sort !== 'price', noCommit && !isPrepaid, revaOn].filter(Boolean).length;

  // Affichés dans la barre du haut sur ordinateur, derrière « Trier et filtrer » sur téléphone
  const sortControls = (
    <>
      <label className="sort">
        <span>Trier par</span>
        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          {sortOptions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>

      {!isPrepaid && (
        <label className="switch">
          <input type="checkbox" checked={noCommit} onChange={(e) => setNoCommit(e.target.checked)} />
          <span className="switch-ui" aria-hidden="true" />
          <span>Sans engagement possible</span>
        </label>
      )}

      {revaAvailable && (
        <label className="switch">
          <input type="checkbox" checked={reva} onChange={(e) => setReva(e.target.checked)} />
          <span className="switch-ui" aria-hidden="true" />
          <span>J&apos;ai un forfait Vini Reva</span>
        </label>
      )}
    </>
  );

  return (
    <Currency.Provider value={euro}>
    <div className="page">
      <header className="hero">
        <div className="arc" aria-hidden="true" />
        <div className="hero-text">
          <p className="kicker">Vini, Ora et Vodafone en Polynésie française</p>
          <h1>
            <span className="h1-main">Comparez</span>
            <span className="h1-sub">les offres internet du Fenua</span>
          </h1>
          <p className="lede">
            Fibre, box 4G/5G et forfaits mobiles : prix, débits réels annoncés et options,
            réunis sur une seule page.
          </p>
        </div>
        <SignalTrace />
      </header>

      <main>
        <section className="offers" aria-labelledby="offres-titre">
          <h2 id="offres-titre" className="visually-hidden">Toutes les offres</h2>

          <div className="controls">
            <div className="tabs" role="tablist" aria-label="Type d'offre">
              {NAV.map((t) => (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={tab === t.id}
                  className={tab === t.id ? 'tab active' : 'tab'}
                  onClick={() => openTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {(tab === 'fibre' || tab === 'adsl' || tab === 'fibrePro') && (
              <div className="segment" role="group" aria-label="Type d'offre fixe">
                <button aria-pressed={tab === 'fibre'} onClick={() => openTab('fibre')}>Fibre</button>
                <button aria-pressed={tab === 'adsl'} onClick={() => openTab('adsl')}>ADSL</button>
                <button aria-pressed={tab === 'fibrePro'} onClick={() => openTab('fibrePro')}>Fibre PRO</button>
              </div>
            )}

            {(isMobile || isPrepaid) && (
              <div className="segment" role="group" aria-label="Type d'offre mobile">
                <button aria-pressed={tab === 'mobile'} onClick={() => openTab('mobile')}>Forfaits</button>
                <button aria-pressed={isPrepaid} onClick={() => openTab('prepaye')}>Prépayé</button>
                <button aria-pressed={tab === 'mobilePro'} onClick={() => openTab('mobilePro')}>Pro</button>
              </div>
            )}

            {isPrepaid && (
              <div className="kinds" role="group" aria-label="Type de prépayé">
                {KINDS.map((k) => (
                  <button key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>
                ))}
              </div>
            )}

            <div className="filters">
              <div className="chips" role="group" aria-label="Opérateur">
                <button className={!shownOperator ? 'chip active' : 'chip'} onClick={() => pickOperator(null)}>
                  Tous
                </button>
                {Object.entries(operators).map(([id, op]) => (
                  <button
                    key={id}
                    style={{ '--op': op.color }}
                    className={shownOperator === id ? 'chip active' : 'chip'}
                    aria-pressed={shownOperator === id}
                    onClick={() => pickOperator(shownOperator === id ? null : id)}
                  >
                    <span className="dot" />
                    {op.name}
                  </button>
                ))}
              </div>

              {!isMap && <div className="sort-options">{sortControls}</div>}
            </div>
          </div>

          {isMap ? (
            <Suspense fallback={<p className="count">Chargement de la carte…</p>}>
              {autoPicked && (
                <p className="count" role="status">
                  {operators[detected].name} est présélectionné d&apos;après votre connexion internet. En Wi-Fi, c&apos;est
                  l&apos;opérateur de la box, pas forcément celui de votre carte SIM : changez-le ci-dessus si besoin.
                </p>
              )}
              <Antennes operator={mapOperator} shared={SHARED} />
            </Suspense>
          ) : (<>
          <div className="list-bar">
          <p className="count">
            {shownCount} offre{shownCount > 1 ? 's' : ''}
            {operator ? ` chez ${operators[operator].name}` : ''}
            {revaOn && ', tarifs Vini Reva appliqués (engagement 24 mois)'}
            {!isPrepaid && list.hiddenUnknown > 0 &&
              `. ${list.hiddenUnknown} offre${list.hiddenUnknown > 1 ? 's' : ''} masquée${list.hiddenUnknown > 1 ? 's' : ''} faute d'information sur l'engagement`}
          </p>
          <CurrencySwitch euro={euro} onChange={pickCurrency} />
          <button className="filters-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(!filtersOpen)}>
            Trier et filtrer{activeCount > 0 && ` (${activeCount})`}
            <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5L6 6l4.5-4.5" /></svg>
          </button>
          </div>
          {filtersOpen && <div className="filters-panel">{sortControls}</div>}
          {tab !== 'mobilePro' && <p className="checked-note">Prix vérifiés le {CHECKED}</p>}
          {euro && <p className="rate-note">Convertis au taux fixe : 1 € = 119,33 F. Les opérateurs facturent en francs Pacifique.</p>}

          {isPrepaid && (
            <p className="kind-note">
              {KINDS.find((k) => k.id === kind).note}
              {kind === 'recharge' && (!operator || operator === 'vodafone') && (
                <> Vodafone n&apos;affiche que sa recharge à 500 F : les autres montants sont dans{' '}
                  <a href="https://www.vodafone.pf/simulateurs-recharges/" target="_blank" rel="noopener noreferrer">son simulateur</a>.</>
              )}
            </p>
          )}

          {tab === 'adsl' && (
            <p className="kind-note">
              Par la ligne téléphonique, là où la fibre n&apos;arrive pas. Seul Vini en propose, et tout dépend de votre ligne.
            </p>
          )}
          {tab === 'mobilePro' && (
            <p className="kind-note">Prix Vini tirés de son catalogue pro de juin 2026. Vodafone a aussi des offres pour les entreprises : prix à lui demander.</p>
          )}

          <div className="grid">
            {isPrepaid && prepaidList.map((o) => <PrepaidCard key={o.name} offer={o} />)}
            {!isPrepaid && list.sorted.map((o) => (
              <OfferCard key={o.name} offer={o} tab={tab} reva={revaOn} best={o.name === list.bestName} />
            ))}
          </div>
          </>)}
        </section>

        <section className="operators" aria-labelledby="op-titre">
          <h2 id="op-titre">Les trois opérateurs</h2>
          <p className="note">Nombre d'offres répertoriées dans le comparateur et prix mensuel le plus bas par catégorie.</p>
          <div className="op-list">
            {Object.entries(operators).map(([id, op]) => (
              <article key={id} className="op" style={{ '--op': op.color }}>
                <div className="op-top">
                  <span className="op-logo"><OpLogo op={op} alt={op.name} /></span>
                  <div>
                    <h3>{op.name}</h3>
                    <p className="op-tag">{op.tagline}</p>
                  </div>
                </div>
                <p className="op-desc">{op.description}</p>
                <dl className="facts">
                  {operatorFacts(id).map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>
                        {f.count} offre{f.count > 1 ? 's' : ''}
                        <span className="facts-min">dès {(euro ? inEuros : inFrancs)(f.min)}{f.ht ? ' HT' : ''}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="op-actions">
                  <a className="op-link op-link-primary" href={CLIENT_AREAS[id]} target="_blank" rel="noopener noreferrer">
                    Mon espace client {op.name}
                  </a>
                  <a className="op-link" href={`https://www.${id}.pf`} target="_blank" rel="noopener noreferrer">
                    Voir le site {op.name}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <p className="mauruuru">Mauruuru roa</p>
        <p>Prix et promotions vérifiés le {CHECKED}. Mobile PRO Vini d&apos;après son catalogue de juin 2026.</p>
        <p>Sources : vini.pf, ora.pf, vodafone.pf. Vérifiez toujours l'éligibilité de votre adresse auprès de l'opérateur.</p>
        <p className="disclaimer">Comparateur indépendant, non affilié à Vini, Ora ou Vodafone. Les noms et logos des opérateurs appartiennent à leurs détenteurs respectifs. Les prix sont donnés à titre indicatif : seules les conditions affichées par l'opérateur font foi.</p>
      </footer>

      <nav className="bottom-nav" aria-label="Menu principal">
        {BOTTOM_NAV.map((n) => (
          <button
            key={n.id}
            aria-current={n.tabs.includes(tab) ? 'page' : undefined}
            onClick={() => {
              if (!n.tabs.includes(tab)) openTab(n.id);
              window.scrollTo(0, 0);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">{n.icon}</svg>
            {n.label}
          </button>
        ))}
      </nav>
    </div>
    </Currency.Provider>
  );
};

export default App;
