export const operators = {
    vini: {
      name: 'Vini',
      localLogo: '/logos/vini.png',
      logo: 'https://www.vini.pf/themes/vini/images/logo.svg',
      color: '#dc001c',
      tagline: 'Opérateur historique',
      description: "Filiale de l'OPT, couverture sur tous les archipels",
    },
    ora: {
      name: 'Ora',
      localLogo: '/logos/ora.png',
      logo: 'https://www.ora.pf/wp-content/uploads/svg/ora.svg',
      color: '#005528',
      tagline: "Pionnier de l'internet sans ligne fixe",
      description: 'Premier internet sans ligne téléphonique depuis 2011',
    },
    vodafone: {
      name: 'Vodafone',
      localLogo: '/logos/vodafone.png',
      logo: 'https://www.vodafone.pf/images/logo.png',
      color: '#8C1F28',
      tagline: "La puissance d'un réseau mondial",
      description: 'Entreprise 100% polynésienne avec expertise internationale',
    },
  };

export const offers = {
    fibre: [
      // VINI FIBRE
      { operator: 'vini', name: 'Vinibox POP', engagement: { min: 12, label: '12 mois' }, download: '30', upload: '10', price: 6100, data: 'Illimité', features: ['ViniSPOT 1h', 'Appels illimités entre box', '+ ligne fixe ONATi 3 534 F/mois', 'Frais d\'accès 11 300 F'] },
      { operator: 'vini', name: 'Vinibox POP + TV', engagement: { min: 12, label: '12 mois' }, internetPrice: 6100, download: '30', upload: '10', price: 8600, data: 'Illimité', features: ['ViniSPOT 1h', 'Appels illimités entre box', 'CANAL+ inclus'] },
      { operator: 'vini', name: 'Vinibox UP', engagement: { min: 12, label: '12 mois' }, download: '200', upload: '75', price: 9000, data: 'Illimité', features: ['ViniSPOT 1h', '2h appels internationaux', 'Appels illimités entre box', '+ ligne fixe ONATi 3 534 F/mois', 'Frais d\'accès 11 300 F'] },
      { operator: 'vini', name: 'Vinibox UP + TV', engagement: { min: 12, label: '12 mois' }, internetPrice: 9000, download: '200', upload: '75', price: 9900, data: 'Illimité', features: ['ViniSPOT 1h', '2h appels internationaux', 'CANAL+ inclus'] },
      { operator: 'vini', name: 'Vinibox JET', engagement: { min: 12, label: '12 mois' }, download: '300', upload: '100', price: 12900, data: 'Illimité', features: ['ViniSPOT 1h', '3h appels internationaux', 'Appels illimités entre box', '+ ligne fixe ONATi 3 534 F/mois', 'Frais d\'accès 11 300 F'] },
      { operator: 'vini', name: 'Vinibox JET + TV', engagement: { min: 12, label: '12 mois' }, internetPrice: 12900, download: '300', upload: '100', price: 13800, data: 'Illimité', features: ['ViniSPOT 1h', '3h appels internationaux', 'CANAL+ inclus'] },
      // ORA FIBRE
      { operator: 'ora', name: 'Ora Fibre Essentiel', download: '10', upload: '10', price: 5990, data: 'Illimité', features: ['Illimité 24h/24', '+ ligne ONATi 3 534 F/mois'] },
      { operator: 'ora', name: 'Ora Fibre Power', discontinued: 'N\'apparaît plus sur ora.pf depuis novembre 2026. Vérifiez sa disponibilité auprès d\'Ora.', download: '50', upload: '10', price: 6990, data: 'Illimité', features: ['Modem Wi-Fi 6', 'Aide raccordement 50 000 F'] },
      { operator: 'ora', name: 'Ora Fibre Max', download: '200', upload: '100', price: 9990, data: 'Illimité', features: ['Modem Wi-Fi 6', 'Ultra rapide', 'Aide raccordement 50 000 F', '+ ligne ONATi 3 534 F/mois'] },
      // VODAFONE FIBRE
      { operator: 'vodafone', name: 'VodaFibre', engagement: { min: 12, label: '12 mois' }, download: '100', upload: '50', price: 9900, data: 'Illimité', features: ['Secours 4G inclus', 'Installation simplifiée', '+ ligne ONATi 3 534 F/mois', 'Frais d\'activation 5 485 F'] },
    ],
    box4g: [
      // ORA BOX
      { operator: 'ora', name: 'Ora Box Classik', download: '50', upload: '20', price: 4995, data: '200 Go', features: ['Box 4G+ offerte', 'Illimité 00h-06h'] },
      { operator: 'ora', name: 'Ora Box Confort', download: '50', upload: '20', price: 6995, data: '400 Go', features: ['Box 4G+ offerte', 'Illimité 00h-06h'] },
      { operator: 'ora', name: 'Ora Box No Limit Confort', download: '50', upload: '20', price: 8995, data: 'Illimité', features: ['Box 4G+ offerte', '4G/5G'] },
      { operator: 'ora', name: 'Ora Box No Limit Intense', download: '200', upload: '100', price: 11995, data: 'Illimité', features: ['Box 4G+ offerte', '5G'] },
      { operator: 'ora', name: 'Ora Offre étudiante 100 Go', student: true, engagement: { min: 12, label: '12 ou 24 mois' }, download: null, upload: null, price: 3395, data: '100 Go', features: ['Réservée aux étudiants', 'Illimité 00h-06h', 'Hotspot sur batterie et SIM offerts', 'Forfait mobile Access à 600 F/mois au lieu de 995 F', 'En boutique Ora (centre Vaima) et boutique mobile, selon stocks'] },
      // VINI BOX 4G/5G
      { operator: 'vini', name: 'Vinibox 4G/5G 50 Go', engagement: { min: 0, label: 'Avec ou sans engagement' }, download: '20', upload: '10', price: 1500, data: '50 Go', features: ['Débit débridé en option'] },
      { operator: 'vini', name: 'Vinibox 4G/5G 150 Go', engagement: { min: 0, label: 'Avec ou sans engagement' }, reva: { price: 4500, data: '200 Go', note: '+50 Go offerts' }, download: '20', upload: '10', price: 4500, data: '150 Go', features: ['Débit débridé en option'] },
      { operator: 'vini', name: 'Vinibox 4G/5G Illimité', engagement: { min: 0, label: '24 mois, ou 12 mois, ou sans' }, reva: { price: 8900, note: 'Maintien du débit offert' }, download: '50', upload: '20', price: 8900, data: 'Illimité', features: ['Routeur 4G/5G offert', 'Débit débridé et Maintien du débit en option'] },
      { operator: 'vini', name: 'Vinibox 4G/5G MAX illimité', engagement: { min: 0, label: '24 mois, ou 12 mois, ou sans' }, reva: { price: 9900, note: '−2 000 F par mois' }, download: '200', upload: '100', price: 11900, data: 'Illimité', features: ['Routeur 4G/5G offert', 'Débit débridé et Maintien du débit inclus'] },
      // VODAFONE VODASURF
      { operator: 'vodafone', name: 'Vodasurf Nomad 50 Go', engagement: { min: 12, label: '12 mois' }, download: '50', upload: '10', price: 1900, data: '50 Go', features: ['4G, routeur mobile', 'Mini routeur et SIM offerts', 'Tahiti, Moorea et Bora Bora'] },
      { operator: 'vodafone', name: 'Vodasurf Nomad 100 Go', engagement: { min: 12, label: '12 mois' }, download: '50', upload: '10', price: 4300, data: '100 Go', features: ['4G, routeur mobile', 'Mini routeur et SIM offerts', 'Tahiti, Moorea et Bora Bora'] },
      { operator: 'vodafone', name: 'Vodasurf Master', download: '50', upload: '10', price: 4900, data: '200 Go', features: ['5G', 'Illimité 00h-06h'] },
      { operator: 'vodafone', name: 'Vodasurf Elite', download: '50', upload: '10', price: 6900, data: '400 Go', features: ['5G', 'Illimité 00h-06h'] },
      { operator: 'vodafone', name: 'Vodasurf Supreme', download: '50', upload: '10', price: 8900, data: 'Illimité', features: ['5G', 'Routeur offert'] },
      { operator: 'vodafone', name: 'Vodasurf Ultra', download: '200', upload: '100', price: 10900, data: 'Illimité', features: ['5G', 'Routeur offert', 'Nouveau : disponible sur Moorea', 'Compatible uniquement avec un routeur 4G/5G'] },
    ],
    mobile: [
      // VINI MOBILE
      { operator: 'vini', name: 'Vini Iti', engagement: { min: 0, label: 'Sans, 12 ou 24 mois' }, download: '4G', upload: '-', price: 450, data: '100 Mo', features: ['1h appels', 'SMS illimités', '+10 Go bonus jeune', 'Disponible en eSIM'] },
      { operator: 'vini', name: 'Vini Nui 5 Go', engagement: { min: 0, label: 'Sans, 12 ou 24 mois' }, download: '4G', upload: '-', price: 1200, data: '5 Go', features: ['2h appels', 'Appels illimités vers les fixes', 'SMS illimités', '+10 Go bonus jeune', 'Disponible en eSIM'] },
      { operator: 'vini', name: 'Vini Nui 20 Go', engagement: { min: 0, label: 'Sans, 12 ou 24 mois' }, download: '4G/5G', upload: '-', price: 2700, data: '20 Go', features: ['Appels illimités', 'SMS illimités', '+10 Go bonus jeune', 'Disponible en eSIM'] },
      { operator: 'vini', name: 'Vini Reva 80 Go', engagement: { min: 0, label: 'Sans, 12 ou 24 mois (avantages avec 24 mois)' }, download: '5G', upload: '-', price: 4900, data: '80 Go', features: ['Appels illimités', '6h international', 'eSIM offerte 24 mois', 'Jusqu\'à 17 000 F de remise sur un téléphone'] },
      { operator: 'vini', name: 'Vini Reva 150 Go', engagement: { min: 0, label: 'Sans, 12 ou 24 mois (avantages avec 24 mois)' }, download: '5G', upload: '-', price: 7900, data: '150 Go', features: ['Appels illimités', '12h international', 'eSIM offerte 24 mois', 'Jusqu\'à 30 000 F de remise sur un téléphone'] },
      { operator: 'vini', name: 'Vini Reva 250 Go', engagement: { min: 0, label: 'Sans, 12 ou 24 mois (avantages avec 24 mois)' }, download: '5G', upload: '-', price: 9900, data: '250 Go', features: ['Appels illimités', 'International illimité', 'eSIM offerte 24 mois', 'Jusqu\'à 35 000 F de remise sur un téléphone'] },
      // ORA MOBILE
      { operator: 'ora', name: 'Ora Access', engagement: { min: 0, label: 'Sans engagement' }, download: '4G', upload: '-', price: 995, data: '20 Go', features: ['2h appels locaux', 'SMS illimités', 'Disponible en eSIM'] },
      { operator: 'ora', name: 'Ora Like 5G', engagement: { min: 0, label: 'Sans engagement' }, download: '5G', upload: '-', price: 1995, data: '50 Go', features: ['Appels illimités', '2h international', 'SMS illimités', 'Disponible en eSIM'] },
      { operator: 'ora', name: 'Ora Enjoy 5G', engagement: { min: 0, label: 'Sans engagement' }, download: '5G', upload: '-', price: 2995, data: '80 Go', features: ['Appels illimités', '10h international', 'SMS illimités', 'Disponible en eSIM'] },
      { operator: 'ora', name: 'Ora Smart 5G', engagement: { min: 0, label: 'Sans ou 24 mois' }, download: '5G', upload: '-', price: 4995, data: '120 Go', features: ['Appels illimités', 'International illimité', '2 Go roaming', 'Disponible en eSIM', 'Avec engagement 24 mois : 200 Go, puis 512 Kb/s'] },
      // VODAFONE MOBILE
      { operator: 'vodafone', name: 'Smile x2 Base', engagement: { min: 0, label: 'Sans ou 24 mois' }, download: '4G', upload: '-', price: 500, data: '12 Go', features: ['2h appels internationaux', 'SMS illimités', 'Personnalisable', 'Disponible en eSIM', '450 F/mois avec engagement 24 mois'] },
      { operator: 'vodafone', name: 'Smile x2 25 Go', download: '4G', upload: '-', price: 2200, data: '25 Go', features: ['8h appels', 'SMS illimités', 'Personnalisable', 'Disponible en eSIM'] },
      { operator: 'vodafone', name: 'Prestige x2', engagement: { min: 0, label: 'Sans ou 24 mois' }, download: '5G', upload: '-', price: 4900, data: '120 Go', features: ['Appels illimités', 'International illimité', 'SMS illimités', 'Personnalisable', 'Disponible en eSIM', '4 300 F/mois avec engagement 24 mois'] },
    ],
    fibrePro: [
      // VINI PRO
      { operator: 'vini', name: 'Vinibox PRO', engagement: { min: 12, label: '12 mois' }, download: '400', upload: '150', price: 13000, data: 'Illimité', features: ['2h appels internationaux', 'Appels Vinibox illimités', 'Appels fixes PF illimités', 'Option adresse IP fixe', 'Secours 4G automatique', 'Prix HT'] },
      { operator: 'vini', name: 'Vinibox PRO OPTIMAL', engagement: { min: 12, label: '12 mois' }, download: '800', upload: '200', price: 25000, data: 'Illimité', features: ['3h appels internationaux', 'Appels Vinibox illimités', 'Appels fixes PF illimités', 'Option adresse IP fixe', 'Secours 4G automatique', 'Prix HT'] },
      // ORA BUSINESS
      { operator: 'ora', name: 'Ora Pro Fibre Select', engagement: { min: 24, label: '24 mois' }, download: '400', upload: '300', price: 15000, data: 'Illimité', features: ['Contact dédié', 'SAV priorisé', '+ ligne ONATi 3 127 F HT/mois', 'Frais d\'accès 30 000 F HT', 'IP fixe en option (3 097 F HT/mois)', 'Secours automatique illimité 30/10 Mb/s (frais d\'accès en sus)', 'Prix HT (+13 % TVA)'] },
      { operator: 'ora', name: 'Ora Pro Fibre Signature', engagement: { min: 24, label: '24 mois' }, download: '600', upload: '600', price: 20000, data: 'Illimité', features: ['Contact dédié', 'SAV priorisé', '+ ligne ONATi 3 127 F HT/mois', 'Frais d\'accès 30 000 F HT', 'IP fixe en option (3 097 F HT/mois)', 'Secours automatique illimité 30/10 Mb/s (frais d\'accès en sus)', 'Prix HT (+13 % TVA)'] },
      { operator: 'ora', name: 'Ora Pro Fibre Evolve', engagement: { min: 24, label: '24 mois' }, download: '800', upload: '800', price: 25000, data: 'Illimité', features: ['Contact dédié', 'SAV priorisé', '+ ligne ONATi 3 127 F HT/mois', 'Frais d\'accès 30 000 F HT', 'IP fixe en option (3 097 F HT/mois)', 'Secours automatique illimité 30/10 Mb/s (frais d\'accès en sus)', 'Prix HT (+13 % TVA)'] },
      { operator: 'ora', name: 'Ora Pro Fibre Infinity', engagement: { min: 24, label: '24 mois' }, download: '1000', upload: '1000', price: 40000, data: 'Illimité', features: ['Contact dédié', 'SAV priorisé', '+ ligne ONATi 3 127 F HT/mois', 'Frais d\'accès 30 000 F HT', 'IP fixe incluse (fibre et secours)', 'Secours automatique illimité 30/10 Mb/s (frais d\'accès en sus)', 'Prix HT (+13 % TVA)'] },
    ],
  };
