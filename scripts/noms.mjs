// Fautes sûres relevées dans les lieux et adresses déclarés à l'ANFR, corrigées à chaque génération.
// Les graphies incertaines sont laissées telles que déclarées. Mots entiers, casse respectée.
const FIXES = [
  // Noms propres
  ['Saint-Amélie', 'Sainte-Amélie'], ['vallee de ste amelie', 'Vallée de Sainte-Amélie'],
  ['Leontief', 'Leontieff'], ['Tuamoto', 'Tuamotu'], ['Huahiné', 'Huahine'],
  ['Afareiatu', 'Afareaitu'], ['Tevararo', 'Teavaro'], ['Taihoae', 'Taiohae'],
  ['Vaiau', 'Vaiaau'], ['Papearii', 'Papeari'], ['VAIROA', 'VAIRAO'], ['Hitia', 'Hitiaa'],
  ['Avaturu', 'Avatoru'], ['HOA - AMANU', 'HAO - AMANU'],
  ['Geoges Clemenceau', 'Georges Clemenceau'], ['George Clémenceau', 'Georges Clemenceau'],
  ['Paul Bermlère', 'Paul Bernière'], ['commune d Avera', "commune d'Avera"],
  // Mots courants
  ['muncipal', 'municipal'], ['Marché municipale', 'Marché municipal'], ['comunale', 'communale'],
  ['Terrain domaniale', 'Terrain domanial'], ['Terre Domanial', 'Terre Domaniale'],
  ['Centre Médicale', 'Centre Médical'], ['Avenu', 'Avenue'], ['Giratoir', 'Giratoire'],
  ['revervoir', 'réservoir'], ['reservoir', 'réservoir'], ['Starte OPT', 'Starter OPT'],
  ['terrionne', 'terrienne'], ['VALLE DE', 'VALLEE DE'], ['Relai', 'Relais'], ['A côtés de', 'A côté de'],
  ['côté montage', 'côté montagne'], ['CÔTE MONTAGNE', 'CÔTÉ MONTAGNE'], ['des Métier', 'des Métiers'],
  ['West', 'Ouest'],
  // Accents
  ['chateau', 'château'], ['patisserie', 'pâtisserie'], ['Supermarche', 'Supermarché'], ['Batiment', 'Bâtiment'],
  ['Pylone', 'Pylône'], ['Carenage', 'Carénage'], ['economie', 'économie'], ['Aeroport', 'Aéroport'],
  ['Hotel', 'Hôtel'], ['hotel', 'hôtel'], ['ile', 'île'], ['Ile', 'Île'], ['Iles', 'Îles'],
  ['coté', 'côté'], ['Coté', 'Côté'], ['cote mer', 'côté mer'], ['Cote mer', 'Côté mer'], ['cote montagne', 'côté montagne'],
].map(([from, to]) => [new RegExp(`(?<!\\p{L})${from}(?!\\p{L})`, 'gu'), to]);

export const corriger = (text) => FIXES.reduce((t, [from, to]) => t.replace(from, to), text.trim().replace(/\s+/g, ' '));
