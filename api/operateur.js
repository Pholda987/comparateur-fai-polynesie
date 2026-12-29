// Reconnaît l'opérateur d'après l'adresse IP du visiteur. L'adresse n'est ni enregistrée ni renvoyée.
const { BlockList, isIP } = require('node:net');
const reseaux = require('./_reseaux.json');

const lists = Object.entries(reseaux).map(([operateur, prefixes]) => {
  const list = new BlockList();
  prefixes.forEach((prefix) => {
    const [address, bits] = prefix.split('/');
    list.addSubnet(address, Number(bits), isIP(address) === 6 ? 'ipv6' : 'ipv4');
  });
  return [operateur, list];
});

module.exports = (req, res) => {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim().replace(/^::ffff:(?=\d+\.)/i, '');
  const version = isIP(ip);
  const found = version && lists.find(([, list]) => list.check(ip, version === 6 ? 'ipv6' : 'ipv4'));
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json({ operateur: found ? found[0] : null });
};
