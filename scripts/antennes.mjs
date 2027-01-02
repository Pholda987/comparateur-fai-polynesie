// Régénère public/antennes.json à partir d'un export CSV ou JSON de l'Observatoire ANFR.
// Accepte l'export complet (virgules), une sélection Polynésie (points-virgules) ou le JSON, à télécharger sur https://data.anfr.fr
// Les fréquences exactes viennent du jeu « installations radioélectriques de plus de 5 watts » (data.gouv.fr) :
// décompresser « export-etalab-data.zip » et « export-etalab-ref.zip » dans un même dossier.
// Usage : node scripts/antennes.mjs chemin/vers/observatoire.csv|json dossier/etalab
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { corriger } from './noms.mjs';

const OPERATORS = { ONATI: 'vini', 'PMT-VODAFONE': 'vodafone', 'VITI SAS': 'ora' };
const ORDER = ['vini', 'ora', 'vodafone'];
// Les projets approuvés mais pas encore construits sont écartés
const ACTIVE = new Set(['En service', 'Techniquement opérationnel']);
// Sauf ceux-ci, que l'opérateur a annoncés comme ouverts alors que l'ANFR en est encore au projet (support ANFR|système).
// Dès que l'ANFR les déclare actifs, son statut et sa date remplacent celui d'ici.
const ANNONCES = {
  '2112575|5G NR 3500': 'Annoncé par Vini (projet approuvé à l\'ANFR)', // Papearii PK53, signalé par Adolphe le 02/01/2027
};
// Codes INSEE 98711 à 98758, dans l'ordre
const COMMUNES = ('Anaa,Arue,Arutua,Bora-Bora,Faaa,Fakarava,Fangatau,Fatu-Hiva,Gambier,Hao,Hikueru,Hitiaa O Te Ra,' +
  'Hiva-Oa,Huahine,Mahina,Makemo,Manihi,Maupiti,Moorea-Maiao,Napuka,Nuku-Hiva,Nukutavake,Paea,Papara,Papeete,Pirae,' +
  'Pukapuka,Punaauia,Raivavae,Rangiroa,Rapa,Reao,Rimatara,Rurutu,Tahaa,Tahuata,Taiarapu-Est,Taiarapu-Ouest,Takaroa,' +
  'Taputapuatea,Tatakoto,Teva I Uta,Tubuai,Tumaraa,Tureia,Ua-Huka,Ua-Pou,Uturoa').split(',');

const FIELDS = {
  ',': /(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g,
  ';': /(?:^|;)(?:"((?:[^"]|"")*)"|([^;]*))/g,
};
let sep = ',';
const parse = (line) =>
  [...line.matchAll(FIELDS[sep])].map((m) => (m[1] ?? m[2] ?? '').replace(/""/g, '"'));

const [, , file, etalab] = process.argv;
if (!file || !etalab) throw new Error('Indiquez le fichier ANFR et le dossier des tables etalab');

const lines = (path) => createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity });
// Lit une table etalab, en ne gardant que les lignes utiles
async function* table(name, keep = () => true) {
  let head;
  for await (const line of lines(`${etalab}/${name}.txt`)) {
    const cols = line.split(';');
    if (!head) head = cols;
    else if (keep(line)) yield Object.fromEntries(head.map((h, i) => [h, cols[i]]));
  }
}
const labels = async (name, id, label) => {
  const out = {};
  for await (const row of table(name)) out[row[id]] = row[label].charAt(0).toUpperCase() + row[label].slice(1);
  return out;
};

// Plages 3GPP par bande, en MHz : [émission de l'antenne, réception]. La 5G 3500 utilise la même plage dans les deux sens.
// Une plage déclarée hors de sa bande est une erreur de saisie : elle est ignorée.
const PLAN = {
  700: [[758, 803], [703, 748]],
  800: [[791, 821], [832, 862]],
  900: [[925, 960], [880, 915]],
  1800: [[1805, 1880], [1710, 1785]],
  2100: [[2110, 2170], [1920, 1980]],
  2600: [[2620, 2690], [2500, 2570]],
  3500: [[3400, 3800], null],
};
const merge = (ranges) => {
  const out = [];
  [...ranges].sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([lo, hi]) => {
    const last = out[out.length - 1];
    if (last && lo <= last[1]) last[1] = Math.max(last[1], hi);
    else out.push([lo, hi]);
  });
  return out;
};

const ADM = { 227: 'vini', 246: 'ora', 267: 'vodafone' };
const natures = await labels('SUP_NATURE', 'NAT_ID', 'NAT_LB_NOM');
const owners = await labels('SUP_PROPRIETAIRE', 'TPO_ID', 'TPO_LB');
const isPF = (line) => line.startsWith('987');
// Une station partagée n'a qu'un titulaire : ses fréquences ne sont attribuées qu'à lui
const stationOwner = {};
for await (const row of table('SUP_STATION', isPF)) stationOwner[row.STA_NM_ANFR] = ADM[row.ADM_ID];
const emitters = {};
for await (const row of table('SUP_EMETTEUR', (l) => l.includes(';987'))) emitters[row.EMR_ID] = row.EMR_LB_SYSTEME;
const bands = {};
for await (const row of table('SUP_BANDE', isPF)) {
  if (row.BAN_FG_UNITE !== 'M' || !emitters[row.EMR_ID]) continue;
  (bands[`${row.STA_NM_ANFR}|${emitters[row.EMR_ID]}`] ||= []).push(
    [row.BAN_NB_F_DEB, row.BAN_NB_F_FIN].map((v) => Number(v.replace(',', '.')))
  );
}
const frequencies = (station, systeme, op) => {
  const plan = PLAN[systeme.split(' ').pop()];
  if (!plan) throw new Error(`Bande inconnue : ${systeme}`);
  if (stationOwner[station] !== op) return [[], []];
  const found = bands[`${station}|${systeme}`] || [];
  return plan.map((w) => (w ? merge(found.filter(([lo, hi]) => lo >= w[0] && hi <= w[1] && lo < hi)) : []));
};

// Les mentions de propriétaires particuliers (« propriété de M. … ») ne sont pas republiées
const PRIVATE = /(^|\s)(m\.|(mr|mme|mlle|monsieur|madame|prop)(?=[\s.]))|propri[eé]t[eé](?!.*\bopt\b)|^pothier /i;
const address = (row) =>
  [...new Set([row.adr_lb_lieu, row.adr_lb_add1, row.adr_lb_add2, row.adr_lb_add3].map(corriger))].filter((v) => v && !PRIVATE.test(v));

// Lignes de l'export, sous la forme du CSV : que du texte, coordonnées « lat,lon »
async function* observatoire() {
  if (/\.json$/i.test(file)) {
    for (const { fields } of JSON.parse(readFileSync(file, 'utf8'))) {
      const row = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v ?? '')]));
      // Le JSON donne les coordonnées dans l'ordre [lon, lat]
      yield { ...row, coordonnees: [...fields.coordonnees].reverse().join(',') };
    }
    return;
  }
  let header;
  for await (const line of lines(file)) {
    if (!header) {
      if (line.includes(';')) sep = ';';
      header = parse(line.replace(/^\uFEFF/, ''));
    } else if (line.includes(`${sep}987`)) {
      const values = parse(line);
      yield Object.fromEntries(header.map((h, i) => [h, values[i]]));
    }
  }
}

let date = '';
const sites = new Map();
for await (const row of observatoire()) {
  const annonce = row.statut === 'Projet approuvé' && ANNONCES[`${row.sup_id}|${row.emr_lb_systeme}`];
  if (!/^987\d\d$/.test(row.code_insee) || !(annonce || ACTIVE.has(row.statut))) continue;
  const op = OPERATORS[row.adm_lb_nom];
  if (!op) throw new Error(`Opérateur inconnu : ${row.adm_lb_nom}`);
  const [lat, lon] = row.coordonnees.split(',').map((v) => Number(Number(v).toFixed(5)));
  const id = `${lat},${lon}`;
  if (!sites.has(id)) {
    sites.set(id, {
      id, lat, lon,
      lieu: address(row)[0] || '',
      commune: COMMUNES[Number(row.code_insee) - 98711] || '',
      ops: {},
    });
  }
  const { ops } = sites.get(id);
  const supports = (ops[op] ||= {});
  const support = (supports[row.sup_id] ||= {
    station: row.sta_nm_anfr,
    hauteur: Number(row.sup_nm_haut.replace(',', '.')) || null,
    nature: natures[row.nat_id] || '',
    proprietaire: owners[Number(row.tpo_id)] || '',
    adresse: address(row).join(', '),
    systemes: [],
  });
  const [emission, reception] = frequencies(row.sta_nm_anfr, row.emr_lb_systeme, op);
  support.systemes.push({
    gen: row.generation,
    systeme: row.emr_lb_systeme,
    emission,
    reception,
    // L'ANFR répète parfois une direction
    azimuts: [...new Set(row.list_azimut.split('|').filter((a) => /^\d+$/.test(a)).map(Number))],
    date: row.emr_dt,
    statut: annonce || row.statut,
  });
  if (row.date_maj > date) date = row.date_maj;
}

const out = [...sites.values()].map((s) => ({
  ...s,
  ops: Object.fromEntries(ORDER.filter((o) => s.ops[o]).map((o) => [o, Object.values(s.ops[o]).map((x) => ({
    ...x,
    systemes: x.systemes.sort((a, b) => b.gen.localeCompare(a.gen) || parseInt(a.systeme.split(' ').pop(), 10) - parseInt(b.systeme.split(' ').pop(), 10)),
  }))])),
}));
writeFileSync(new URL('../public/antennes.json', import.meta.url), JSON.stringify({ date: date.slice(0, 10), sites: out }));
console.log(`${out.length} emplacements`, Object.fromEntries(ORDER.map((o) => [o, out.filter((s) => s.ops[o]).length])));
const systems = out.flatMap((s) => Object.values(s.ops).flat().flatMap((x) => x.systemes));
console.log(`${systems.length} systèmes, dont ${systems.filter((x) => !x.emission.length).length} sans plage de fréquences`);
