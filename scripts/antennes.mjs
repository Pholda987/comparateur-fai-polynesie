// Régénère public/antennes.json à partir de l'export CSV de l'Observatoire ANFR.
// Accepte l'export complet (virgules) ou une sélection Polynésie (points-virgules), à télécharger sur https://data.anfr.fr
// Usage : node scripts/antennes.mjs chemin/vers/observatoireod.csv
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const OPERATORS = { ONATI: 'vini', 'PMT-VODAFONE': 'vodafone', 'VITI SAS': 'ora' };
const ORDER = ['vini', 'ora', 'vodafone'];
// Les projets approuvés mais pas encore construits sont écartés
const ACTIVE = new Set(['En service', 'Techniquement opérationnel']);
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

const file = process.argv[2];
if (!file) throw new Error('Indiquez le chemin du CSV ANFR');

let header;
let date = '';
const sites = new Map();
for await (const line of createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) {
  if (!header) {
    if (line.includes(';')) sep = ';';
    header = parse(line.replace(/^\uFEFF/, ''));
    continue;
  }
  if (!line.includes(`${sep}987`)) continue;
  const values = parse(line);
  const row = Object.fromEntries(header.map((h, i) => [h, values[i]]));
  if (!/^987\d\d$/.test(row.code_insee) || !ACTIVE.has(row.statut)) continue;
  const op = OPERATORS[row.adm_lb_nom];
  if (!op) throw new Error(`Opérateur inconnu : ${row.adm_lb_nom}`);
  const [lat, lon] = row.coordonnees.split(',').map((v) => Number(Number(v).toFixed(5)));
  const id = `${lat},${lon}`;
  if (!sites.has(id)) {
    sites.set(id, {
      id, lat, lon,
      lieu: (row.adr_lb_lieu || row.adr_lb_add1 || row.adr_lb_add2).trim(),
      commune: COMMUNES[Number(row.code_insee) - 98711] || '',
      ops: {},
    });
  }
  const { ops } = sites.get(id);
  (ops[op] ||= new Set()).add(row.generation);
  if (row.date_maj > date) date = row.date_maj;
}

const out = [...sites.values()].map((s) => ({
  ...s,
  ops: Object.fromEntries(ORDER.filter((o) => s.ops[o]).map((o) => [o, [...s.ops[o]].sort()])),
}));
writeFileSync(new URL('../public/antennes.json', import.meta.url), JSON.stringify({ date: date.slice(0, 10), sites: out }));
console.log(`${out.length} emplacements`, Object.fromEntries(ORDER.map((o) => [o, out.filter((s) => s.ops[o]).length])));
