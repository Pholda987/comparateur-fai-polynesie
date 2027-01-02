// Offres prépayées relevées le 01/01/2027 sur vini.pf, ora.pf et vodafone.pf.
// go : internet inclus en Go (sert au prix par Go) ; days : validité du crédit, null si l'opérateur ne l'indique pas.
// until : dernier jour d'une offre limitée dans le temps (heure de Tahiti), elle disparaît ensuite toute seule.
export const KINDS = [
  { id: 'carte', label: 'Cartes SIM', note: 'Pour commencer : la carte SIM avec un premier crédit.' },
  { id: 'recharge', label: 'Recharges', note: 'Pour remettre du crédit sur une carte que vous avez déjà.' },
  { id: 'sejour', label: 'Séjour', note: 'Pour les visiteurs, avec des appels vers certains pays.' },
];

const SMS = 'SMS locaux illimités';
const VODAFONE_ZONE = 'Internet à Tahiti, Moorea, Bora Bora, Raiatea et Huahine';
const ORA_ZONE = 'Fonctionne à Tahiti et Moorea';
const VINI_CARDS = 'Validité cumulable jusqu\'à 90 jours';

// « x2 Données » relevé dans l'appli Ora le 02/01/2027, sans date de fin annoncée.
// openEnded : aucune date n'est affichée ; until n'est ici qu'une sécurité, à prolonger si la promo dure encore.
const X2_ORA = (go) => ({ go, until: '2027-01-31', openEnded: true });

export const prepaid = [
  // CARTES SIM
  { kind: 'carte', operator: 'vini', name: 'Vinicard', price: 990, go: 5, calls: '30 min', days: 30, features: ['SMS illimités', '4G', 'Disponible en eSIM', 'Carte active 3 mois après la fin du crédit'] },
  { kind: 'carte', operator: 'vini', name: 'Vinicard Max', price: 2500, go: 20, calls: 'Illimités', days: 30, features: ['SMS illimités', '4G/5G', 'Disponible en eSIM', 'Carte active 3 mois après la fin du crédit'] },
  { kind: 'carte', operator: 'ora', name: 'Ora Card mini', price: 500, go: 2, calls: '30 min', days: null, features: [SMS, 'SIM ou eSIM', ORA_ZONE] },
  { kind: 'carte', operator: 'ora', name: 'Ora Card', price: 3000, go: 40, calls: 'Illimités', days: 30, features: [SMS, '1 000 F de crédit en plus', 'SIM ou eSIM', ORA_ZONE] },
  { kind: 'carte', operator: 'ora', name: 'Pack Ora 4G', netOnly: true, price: 7000, go: 30, days: null, features: ['Hotspot Wi-Fi 4G sur batterie et carte SIM inclus', 'Sans engagement'] },
  { kind: 'carte', operator: 'vodafone', name: 'Vodacard 500', price: 500, go: 2, calls: '30 min', days: 30, features: ['SMS illimités', VODAFONE_ZONE] },
  { kind: 'carte', operator: 'vodafone', name: 'Vodacard Internet', netOnly: true, price: 1800, go: 10, days: 30, promo: { go: 30, until: '2027-01-31' }, features: ['Pour téléphone, tablette ou routeur', VODAFONE_ZONE] },
  { kind: 'carte', operator: 'vodafone', name: 'Vodasurf Pocket', netOnly: true, price: 9900, go: 30, days: null, features: ['Routeur Wi-Fi de poche et carte SIM inclus', 'Jusqu\'à 8 Mb/s en réception, 2 Mb/s en envoi', VODAFONE_ZONE] },

  // RECHARGES
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 200 F', price: 200, go: 0.5, calls: '10 min', days: 7, features: ['SMS illimités', VINI_CARDS] },
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 500 F', price: 500, go: 2, calls: '30 min', days: 10, features: ['SMS illimités', 'Ou 4 Go en 100 % internet, sans appels', VINI_CARDS] },
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 1 000 F', price: 1000, go: 5, calls: '60 min', days: 21, features: ['SMS illimités', 'Ou 8 Go en 100 % internet, sans appels', VINI_CARDS] },
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 2 000 F', price: 2000, go: 12, calls: '140 min', days: 21, features: ['SMS illimités', 'Ou 16 Go en 100 % internet, sans appels', VINI_CARDS] },
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 3 000 F', price: 3000, go: 15, calls: 'Illimités', days: 30, features: ['SMS illimités', 'Ou 25 Go en 100 % internet, sans appels', '1 000 F de crédit en plus pour l\'international', VINI_CARDS] },
  { kind: 'recharge', operator: 'vini', name: 'Recharge Vini 5 000 F', price: 5000, go: 30, calls: 'Illimités', days: 30, features: ['SMS illimités', 'Ou 40 Go en 100 % internet, sans appels', '1 500 F de crédit en plus pour l\'international', VINI_CARDS] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge Ora 500 F', price: 500, go: 5, calls: '30 min', days: 14, promo: X2_ORA(10), features: [SMS, 'Numéro valable 6 mois'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge Ora 1 000 F', price: 1000, go: 10, calls: '60 min', days: 21, promo: X2_ORA(20), features: [SMS, 'Numéro valable 6 mois'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge Ora 2 000 F', price: 2000, go: 20, calls: 'Illimités', days: 21, promo: X2_ORA(40), features: [SMS, '650 F de crédit en plus', 'Numéro valable 6 mois'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge Ora 3 000 F', price: 3000, go: 30, calls: 'Illimités', days: 30, promo: X2_ORA(60), features: [SMS, '1 000 F de crédit en plus', 'Numéro valable 6 mois'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge internet Ora 10 Go', netOnly: true, price: 1000, go: 10, days: null, features: ['Achat dans l\'espace client Ora'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge internet Ora 20 Go', netOnly: true, price: 2000, go: 20, days: null, features: ['Achat dans l\'espace client Ora'] },
  { kind: 'recharge', operator: 'ora', name: 'Recharge internet Ora 50 Go', netOnly: true, price: 5000, go: 50, days: null, features: ['Achat dans l\'espace client Ora'] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard 200 F', price: 200, go: 0.5, calls: '10 min', days: 7, features: ['SMS illimités', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard 500 F', price: 500, go: 4, calls: '30 min', days: 14, features: ['SMS illimités', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard 1 000 F', price: 1000, go: 8, calls: '60 min', days: 21, features: ['SMS illimités', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard 2 000 F', price: 2000, go: 16, calls: '120 min', days: 30, features: ['SMS illimités', 'Appels illimités vers les numéros Vodafone le soir et le week-end', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard 5 000 F', price: 5000, go: 32, calls: '240 min', days: 30, features: ['SMS illimités', 'Appels illimités vers les numéros Vodafone le soir et le week-end', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard Internet 1 Go', netOnly: true, price: 200, go: 1, days: 7, features: ['Pour la carte Vodacard Internet', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard Internet 5 Go', netOnly: true, price: 500, go: 5, days: 14, features: ['Pour la carte Vodacard Internet', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard Internet 10 Go', netOnly: true, price: 1000, go: 10, days: 21, features: ['Pour la carte Vodacard Internet', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard Internet 20 Go', netOnly: true, price: 2000, go: 20, days: 30, features: ['Pour la carte Vodacard Internet', VODAFONE_ZONE] },
  { kind: 'recharge', operator: 'vodafone', name: 'Recharge Vodacard Internet 50 Go', netOnly: true, price: 5000, go: 50, days: 30, features: ['Pour la carte Vodacard Internet', VODAFONE_ZONE] },

  // SÉJOUR
  { kind: 'sejour', operator: 'vini', name: 'Vini Travel Card 30 Go', price: 4000, go: 30, calls: '60 min', days: 30, features: ['Appels locaux ou vers la zone Premium (France, États-Unis, Canada, Japon…)', 'Ou 174 SMS à la place des appels', 'Disponible en eSIM'] },
  { kind: 'sejour', operator: 'vini', name: 'Vini Travel Card 50 Go', price: 5900, go: 50, calls: '120 min', days: 30, from: '2026-12-15', until: '2027-01-15', features: ['45 Go + 5 Go offerts', 'Appels locaux ou vers la zone Premium (France, États-Unis, Canada, Japon…)', 'Ou 348 SMS à la place des appels', 'Disponible en eSIM'] },
  { kind: 'sejour', operator: 'vini', name: 'Vini Travel Card 70 Go', price: 7000, go: 70, calls: '120 min', days: 30, features: ['Appels locaux ou vers la zone Premium (France, États-Unis, Canada, Japon…)', 'Ou 348 SMS à la place des appels', 'Disponible en eSIM'] },
  { kind: 'sejour', operator: 'ora', name: 'Ora Fly 20 Go', price: 4000, go: 20, calls: '30 min', days: 30, features: ['Appels locaux et vers la France, les États-Unis, le Canada, la Nouvelle-Zélande et l\'Australie', SMS] },
  { kind: 'sejour', operator: 'ora', name: 'Ora Fly 60 Go', price: 6000, go: 60, calls: 'Illimités', days: 30, features: ['Appels locaux et vers la France, les États-Unis, le Canada, la Nouvelle-Zélande et l\'Australie', SMS] },
  { kind: 'sejour', operator: 'ora', name: 'Recharge Ora Fly', price: 2000, go: 20, calls: 'Illimités', days: 30, features: ['Pour une carte Ora Fly déjà active', 'Appels locaux et vers la France, les États-Unis, le Canada, la Nouvelle-Zélande et l\'Australie'] },
  { kind: 'sejour', operator: 'vodafone', name: 'Travel SIM', price: 3800, go: 40, calls: '30 min', days: 30, features: ['30 min locales, ou 18 min vers la France, les États-Unis, le Japon et la Chine', SMS, 'En vente à l\'aéroport', VODAFONE_ZONE] },
];

// Date du jour à Tahiti (UTC−10), au format AAAA-MM-JJ
export const tahitiDay = (now = Date.now()) => new Date(now - 10 * 3600 * 1000).toISOString().slice(0, 10);

// Offres valables ce jour-là, avec la promotion en cours si elle existe
export const prepaidOn = (day) =>
  prepaid
    .filter((o) => (!o.from || day >= o.from) && (!o.until || day <= o.until))
    .map((o) => (o.promo && day <= o.promo.until ? { ...o, go: o.promo.go, usualGo: o.go, until: o.promo.until, openEnded: o.promo.openEnded } : o));
