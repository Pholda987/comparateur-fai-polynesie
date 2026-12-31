// « Quelle offre pour moi ? » : questions et classement, sans affichage
import { offers } from './data';

// Ligne fixe ONATi, à payer en plus de l'abonnement fibre chez les trois opérateurs
export const ONATI = 3534;
const ANY = Infinity;

// Besoins minimaux par usage : débit en Mb/s et data par mois en Go
const HOME_USES = [
  { id: 'leger', label: 'Naviguer et discuter', hint: 'Messages, réseaux sociaux, démarches', down: 10, data: 50 },
  { id: 'films', label: 'Regarder des films et séries', hint: 'Streaming régulier, une ou deux personnes', down: 20, data: 200 },
  { id: 'intense', label: 'Tout, à plusieurs', hint: 'Jeux en ligne, télétravail, plusieurs écrans', down: 100, data: ANY },
];
const MOBILE_USES = [
  { id: 'peu', label: 'Un peu', hint: 'Messages, cartes, recherches', data: 5 },
  { id: 'jour', label: 'Tous les jours', hint: 'Réseaux sociaux, musique, quelques vidéos', data: 20 },
  { id: 'beaucoup', label: 'Beaucoup', hint: 'Vidéos en continu, partage de connexion', data: 80 },
];

const budgets = (list) => [
  ...list.map((max) => ({ id: String(max), max })), // libellé écrit dans la devise choisie
  { id: 'libre', label: 'Peu importe', max: ANY },
];

const PLACE = {
  id: 'lieu',
  title: 'C’est pour quoi ?',
  options: [
    { id: 'fibre', label: 'La maison, avec la fibre', hint: 'La fibre arrive chez vous' },
    { id: 'sans', label: 'La maison, sans la fibre', hint: 'Une box 4G/5G, sans raccordement' },
    { id: 'doute', label: 'La maison, je ne sais pas', hint: 'On regarde la fibre et la box 4G/5G' },
    { id: 'mobile', label: 'Mon téléphone', hint: 'Un forfait mobile' },
  ],
};
const HOME = [
  { id: 'usage', title: 'Vous ferez quoi avec ?', options: HOME_USES },
  { id: 'budget', title: 'Quel budget par mois ?', note: 'Pour la fibre, la ligne ONATi est comptée dedans.', options: budgets([5000, 10000, 15000]) },
  {
    id: 'engagement', title: 'Un engagement vous dérange ?',
    options: [
      { id: 'sans', label: 'Oui, je veux rester libre' },
      { id: 'ok', label: 'Non, ça me va', hint: '12 mois le plus souvent' },
    ],
  },
];
// Les forfaits mobiles existent presque tous sans engagement : on demande plutôt les appels
const MOBILE = [
  { id: 'usage', title: 'Vous utilisez internet dehors…', options: MOBILE_USES },
  {
    id: 'appels', title: 'Et les appels ?',
    options: [
      { id: 'peu', label: 'Très peu', hint: 'Surtout WhatsApp ou Messenger' },
      { id: 'local', label: 'Souvent, en Polynésie', hint: 'Appels illimités' },
      { id: 'monde', label: 'Souvent, et aussi à l’étranger', hint: 'Appels illimités et heures vers l’international' },
    ],
  },
  { id: 'budget', title: 'Quel budget par mois ?', options: budgets([1000, 3000, 5000]) },
];

export const questions = (answers) => [PLACE, ...(answers.lieu === 'mobile' ? MOBILE : HOME)];

const go = (data) => (data === 'Illimité' ? ANY : parseFloat(data) / (/Mo$/.test(data) ? 1000 : 1));
const hasUnlimitedCalls = (o) => o.features.includes('Appels illimités');
const hasAbroad = (o) => o.features.some((f) => /internationa(l|ux)/i.test(f));

const byCost = (a, b) => a.gap - b.gap || a.unsure - b.unsure || a.cost - b.cost || b.down - a.down;

// Renvoie au plus trois offres (d'abord celles qui cochent tout, puis les plus proches, missing non vide)
// et, si la fibre est absente du choix, le prix à partir duquel elle suffirait à l'usage
export const advise = (answers) => {
  const isMobile = answers.lieu === 'mobile';
  const steps = questions(answers);
  const picked = (id) => steps.find((q) => q.id === id)?.options.find((o) => o.id === answers[id]);
  const need = picked('usage');
  const { max } = picked('budget');
  const tabs = { mobile: ['mobile'], sans: ['box4g'] }[answers.lieu] || ['fibre', 'box4g'];

  const all = tabs
    .flatMap((tab) => offers[tab].map((offer) => ({ tab, offer })))
    // Ni offres arrêtées, ni offres réservées aux étudiants, ni versions avec TV
    .filter(({ offer }) => !offer.discontinued && !offer.student && !offer.name.endsWith(' + TV'))
    .filter(({ offer }) => isMobile || answers.engagement !== 'sans' || !offer.engagement || offer.engagement.min === 0)
    .map(({ tab, offer }) => {
      const cost = offer.price + (tab === 'fibre' ? ONATI : 0);
      const down = isMobile ? 0 : parseFloat(offer.download) || 0;
      const data = go(offer.data);
      const missing = [];
      let gap = 0; // écart avec la demande, 0 = tout est bon
      if (cost > max) { missing.push('budget'); gap += cost / max - 1; }
      if (data < need.data) { missing.push('data'); gap += need.data === ANY ? 0.5 : 1 - data / need.data; }
      if (!isMobile && down < need.down) { missing.push('debit'); gap += 1 - down / need.down; }
      if (isMobile && answers.appels !== 'peu' && !hasUnlimitedCalls(offer)) { missing.push('appels'); gap += 0.5; }
      if (answers.appels === 'monde' && !hasAbroad(offer)) { missing.push('etranger'); gap += 0.5; }
      // Engagement non publié par l'opérateur : gardé, mais signalé et classé après
      const unsure = !isMobile && answers.engagement === 'sans' && !offer.engagement;
      return { tab, offer, cost, down, missing, gap, unsure, over: Math.max(0, cost - max) };
    })
    .sort(byCost);

  const good = all.filter((r) => !r.missing.length);
  const near = all.filter((r) => r.missing.length);
  let ordered = [...good, ...near];
  if (answers.lieu === 'fibre') {
    // La fibre d'abord ; une box 4G/5G ne sert qu'à compléter
    const fibre = (r) => r.tab === 'fibre';
    ordered = [...good.filter(fibre), ...good.filter((r) => !fibre(r)), ...near];
  }
  const top = ordered.slice(0, 3);
  if (answers.lieu === 'doute' && !top.some((r) => r.tab === 'fibre')) {
    const fibre = good.find((r) => r.tab === 'fibre'); // la piste fibre, si elle entre dans le budget
    if (fibre) top[2] = fibre;
  }
  const enough = all.filter((r) => r.tab === 'fibre' && !r.missing.some((m) => m !== 'budget'));
  const fibreFrom = enough.length && !top.some((r) => r.tab === 'fibre') ? Math.min(...enough.map((r) => r.cost)) : null;
  return { top, fibreFrom };
};
