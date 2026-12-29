// Ajoute à public/antennes.json l'altitude du sol sous chaque antenne (champ « alt », en mètres), pour la réalité augmentée.
// Relief SRTM (NASA / USGS), tuiles publiques « Terrain Tiles » sur AWS. À relancer après scripts/antennes.mjs.
// Usage : node scripts/altitudes.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const file = new URL('../public/antennes.json', import.meta.url);
const data = JSON.parse(readFileSync(file, 'utf8'));
const SIZE = 3601; // points par côté d'une tuile d'un degré
const VOID = -32768;

const pad = (v, n) => String(Math.abs(v)).padStart(n, '0');
const tileName = (lat, lon) => `${lat < 0 ? 'S' : 'N'}${pad(lat, 2)}${lon < 0 ? 'W' : 'E'}${pad(lon, 3)}`;
const tiles = {};
const load = async (lat, lon) => {
  const name = tileName(lat, lon);
  const res = await fetch(`https://elevation-tiles-prod.s3.amazonaws.com/skadi/${name.slice(0, 3)}/${name}.hgt.gz`);
  if (!res.ok) throw new Error(`Tuile ${name} : ${res.status}`);
  const buffer = gunzipSync(Buffer.from(await res.arrayBuffer()));
  if (buffer.length !== SIZE * SIZE * 2) throw new Error(`Tuile ${name} : taille inattendue`);
  return buffer;
};

for (const site of data.sites) {
  const [south, west] = [Math.floor(site.lat), Math.floor(site.lon)];
  const tile = await (tiles[`${south},${west}`] ||= load(south, west));
  const row = Math.round((south + 1 - site.lat) * (SIZE - 1));
  const col = Math.round((site.lon - west) * (SIZE - 1));
  const alt = tile.readInt16BE((row * SIZE + col) * 2);
  site.alt = alt === VOID ? 0 : Math.max(0, alt);
}
writeFileSync(file, JSON.stringify(data));
const alts = data.sites.map((s) => s.alt).sort((a, b) => a - b);
console.log(`${alts.length} altitudes, médiane ${alts[alts.length >> 1]} m, maximum ${alts[alts.length - 1]} m`);
