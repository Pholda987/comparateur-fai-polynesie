// Régénère api/_reseaux.json : plages d'adresses IP annoncées par chaque opérateur polynésien.
// Source : https://github.com/ipverse/as-ip-blocks. Usage : node scripts/reseaux.mjs
import { writeFileSync } from 'node:fs';

const ASNS = { vini: [9471, 55943], ora: [56017], vodafone: [138179] };

const out = {};
for (const [op, asns] of Object.entries(ASNS)) {
  out[op] = [];
  for (const asn of asns) {
    const res = await fetch(`https://raw.githubusercontent.com/ipverse/as-ip-blocks/master/as/${asn}/aggregated.json`);
    if (!res.ok) throw new Error(`AS${asn} : HTTP ${res.status}`);
    const { prefixes } = await res.json();
    out[op].push(...prefixes.ipv4, ...prefixes.ipv6);
  }
  if (!out[op].length) throw new Error(`Aucune plage pour ${op}`);
}
writeFileSync(new URL('../api/_reseaux.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
