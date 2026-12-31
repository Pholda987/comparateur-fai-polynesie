// Débit descendant théorique d'une antenne, estimé d'après les fréquences publiées par l'ANFR.
// L'ANFR ne publie pas les réglages (MIMO, modulation) : on suppose une configuration courante,
// la même pour toutes les antennes, afin de pouvoir les comparer.

// 4G : Mb/s par largeur de porteuse (MHz), MIMO 2x2 et 64QAM (3GPP TS 36.213 : 75 376 bits x 2 par ms à 20 MHz)
const PORTEUSES_4G = [[20, 150], [15, 110], [10, 75], [5, 35]];
// 5G : formule 3GPP TS 38.306, 4 flux, 256QAM, soit 2 340 Mb/s pour 100 MHz ; environ 3/4 du temps en descente
const DEBIT_5G_PAR_MHZ = 17;
const TOLERANCE = 0.7; // MHz : 29,4 MHz déclarés contiennent une porteuse de 20 et une de 10

const debit4G = (largeur) => {
  let reste = largeur + TOLERANCE;
  let total = 0;
  PORTEUSES_4G.forEach(([mhz, debit]) => {
    while (reste >= mhz) { total += debit; reste -= mhz; }
  });
  return total;
};

// Mb/s d'une bande ; null si elle n'est pas comptée (2G, 3G) ou si ses fréquences ne sont pas publiées.
// `autres` : systèmes de la même station. Une plage déclarée aussi en 3G est retirée de la 4G.
export const debitBande = (systeme, autres = []) => {
  if (!['4G', '5G'].includes(systeme.gen) || !systeme.emission.length) return null;
  const occupees = autres.filter((x) => x.gen === '3G').flatMap((x) => x.emission);
  const debit = systeme.emission.reduce((somme, [bas, haut]) => {
    if (systeme.gen === '5G') return somme + (haut - bas) * DEBIT_5G_PAR_MHZ;
    const pris = occupees.reduce((s, [b, h]) => s + Math.max(0, Math.min(haut, h) - Math.max(bas, b)), 0);
    return somme + debit4G(haut - bas - pris);
  }, 0);
  return debit || null;
};

// Résumé d'une station ; null si aucune bande 4G ou 5G n'est calculable
export const debitStation = (systemes) => {
  const bandes = systemes
    .filter((x) => x.gen === '4G' || x.gen === '5G')
    .map((systeme) => ({ systeme, debit: debitBande(systeme, systemes) }));
  const connues = bandes.filter((b) => b.debit !== null);
  if (!connues.length) return null;
  return {
    total: connues.reduce((s, b) => s + b.debit, 0),
    meilleure: connues.reduce((a, b) => (b.debit > a.debit ? b : a)),
    nombre: connues.length,
    incomplet: connues.length < bandes.length,
  };
};

export const fmtDebit = (mbs) =>
  mbs < 1000 ? `${mbs} Mb/s` : `${(mbs / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Gb/s`;
