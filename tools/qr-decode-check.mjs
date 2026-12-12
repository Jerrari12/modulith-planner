/* Writes QR codes made by js/rules/qr.js for tools/qr-decode-check.py to decode with OpenCV: every level, versions across
   1-40 (each filled near its capacity), plus build-link-shaped texts.
   usage: node tools/qr-decode-check.mjs <out.json> */
import { writeFileSync } from 'node:fs';
import { qrEncode, byteCapacity } from '../js/rules/qr.js';

const out = process.argv[2] || 'qr-codes.json';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_.~/?#=&';
let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const text = (n) => Array.from({ length: n }, () => ABC[Math.floor(rnd() * ABC.length)]).join('');
const codes = [];
for (const ecc of ['L', 'M', 'Q', 'H']) {
  for (const ver of [1, 2, 3, 5, 6, 7, 9, 10, 12, 14, 17, 20, 22, 25, 27, 30, 32, 33, 35, 38, 40]) {
    const cap = byteCapacity(ver, ecc);
    for (const n of [cap, Math.max(1, cap - 3)]) {
      const t = text(n), c = qrEncode(t, { ecc, minVersion: ver });
      if (c.version !== ver) throw new Error(`${ecc} v${ver}: ${n} bytes went to v${c.version}`);
      codes.push({ text: t, size: c.size, version: c.version, ecc, modules: Array.from(c.modules) });
    }
  }
}
// a planner link with a packed build, and a word with non-ASCII bytes
for (const t of ['https://planner.modulith.systems/?ws=assemble&at=12.3#build=z2.' + text(640), 'Größe 185 · Ünit']) {
  const c = qrEncode(t, { ecc: 'Q' });
  codes.push({ text: t, size: c.size, version: c.version, ecc: 'Q', modules: Array.from(c.modules) });
}
writeFileSync(out, JSON.stringify(codes));
console.log(`${codes.length} codes written to ${out}`);
