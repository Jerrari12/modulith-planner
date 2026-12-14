/* QR CODES (stage 9 of the Assemble redesign, 2026-12-11: "Continue on your phone" - a QR code that carries the build and
   the step). A QR Code Model 2 encoder, byte and alphanumeric segments (below), error correction L / M / Q / H, versions 1 to 40, with the mask chosen
   by the standard's penalty rules (ISO/IEC 18004). No dependencies, no DOM: it runs under plain node for the unit tests (the
   deploy's unit job has no node_modules) and in the page. Every code it makes was checked by decoding it with OpenCV's
   QRCodeDetector across versions and levels (test/qr.test.mjs keeps the structure honest; the decode check is the tool in
   tools/qr-decode-check.mjs + .py, run by hand).

   qrEncode(text, { ecc, minVersion, maxVersion }) -> { version, size, ecc, mask, dark(x, y) } or null when the text does not
   fit in maxVersion (40 at most). text is a string, or a list of segments [{ mode: 'byte' | 'alnum', text }]. Byte mode with no ECI: made for ASCII (a planner link is a URL with the build in base64url);
   other text goes in as UTF-8 bytes, which most readers guess right but none are told (Sol 01a26819). qrPath(code, border) -> an SVG path of the dark modules, one subpath per horizontal run. */

const LEVELS = ['L', 'M', 'Q', 'H'];
const FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };   // the two error-correction bits in the format information
// error-correction codewords per block, and blocks, per level and version (index 0 unused)
const ECC_PER_BLOCK = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
};
const BLOCKS = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
};

/* the modules a version leaves for data and error correction, once the function patterns are drawn */
export function rawModules(ver) {
  let n = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const a = Math.floor(ver / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (ver >= 7) n -= 36;
  }
  return n;
}
export const dataCodewords = (ver, ecc) => Math.floor(rawModules(ver) / 8) - ECC_PER_BLOCK[ecc][ver] * BLOCKS[ecc][ver];
/* how many bytes a version holds at a level, in byte mode: mode (4 bits), count (8 bits to version 9, 16 from 10), the data */
export const byteCapacity = (ver, ecc) => Math.floor((dataCodewords(ver, ecc) * 8 - 4 - (ver < 10 ? 8 : 16)) / 8);

/* the centres of the alignment patterns along each axis */
export function alignment(ver) {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2, step = Math.floor((ver * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, out = [6];
  for (let pos = ver * 4 + 10; out.length < n; pos -= step) out.splice(1, 0, pos);
  return out;
}

/* Reed-Solomon over GF(256), polynomial 0x11D */
function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function rsDivisor(degree) {
  const r = new Array(degree).fill(0); r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) { r[j] = gfMul(r[j], root); if (j + 1 < degree) r[j] ^= r[j + 1]; }
    root = gfMul(root, 0x02);
  }
  return r;
}
function rsRemainder(data, div) {
  const r = div.map(() => 0);
  for (const b of data) {
    const f = b ^ r.shift(); r.push(0);
    div.forEach((c, i) => { r[i] ^= gfMul(c, f); });
  }
  return r;
}

/* where each interleaved codeword comes from (interleave's order): its block, each block's length, and the codewords a block
   can correct (half its error-correction codewords, positions unknown). What covers part of a code (a logo) costs every
   codeword it touches; js/ui/send-panel.js reads what that leaves free */
export function wordBlocks(ver, ecc) {
  const nb = BLOCKS[ecc][ver], el = ECC_PER_BLOCK[ecc][ver], raw = Math.floor(rawModules(ver) / 8);
  const short = nb - raw % nb, shortLen = Math.floor(raw / nb), of = new Int16Array(raw);
  let o = 0;
  for (let i = 0; i <= shortLen; i++) for (let j = 0; j < nb; j++) if (i !== shortLen - el || j >= short) of[o++] = j;
  return { of, lengths: Array.from({ length: nb }, (_, j) => (j < short ? shortLen : shortLen + 1)), correct: Math.floor(el / 2) };
}

/* the data codewords with their error correction, split into blocks and interleaved */
function interleave(data, ver, ecc) {
  const nb = BLOCKS[ecc][ver], el = ECC_PER_BLOCK[ecc][ver], raw = Math.floor(rawModules(ver) / 8);
  const short = nb - raw % nb, shortLen = Math.floor(raw / nb), div = rsDivisor(el), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - el + (i < short ? 0 : 1));
    k += dat.length;
    const e = rsRemainder(dat, div);
    if (i < short) dat.push(0);
    blocks.push(dat.concat(e));
  }
  const out = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - el || j >= short) out.push(b[i]); });
  return out;
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => (x * y) % 2 + (x * y) % 3 === 0,
  (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
  (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];

/* the standard's penalty: runs of five or more (N1), 2x2 blocks (N2), finder-like patterns (N3), dark balance (N4) */
function penalty(m, size) {
  let p = 0;
  const at = (x, y) => m[y * size + x];
  for (let pass = 0; pass < 2; pass++) {
    for (let a = 0; a < size; a++) {
      let run = 1;
      for (let b = 1; b <= size; b++) {
        const same = b < size && (pass ? at(a, b) === at(a, b - 1) : at(b, a) === at(b - 1, a));
        if (same) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      // N3: dark-light-dark-dark-dark-light-dark with four light on one side
      for (let b = 0; b + 11 <= size; b++) {
        const v = (k) => (pass ? at(a, b + k) : at(b + k, a));
        const core = v(0) && !v(1) && v(2) && v(3) && v(4) && !v(5) && v(6);
        const core2 = v(4) && !v(5) && v(6) && v(7) && v(8) && !v(9) && v(10);
        if (core && !v(7) && !v(8) && !v(9) && !v(10)) p += 40;
        if (core2 && !v(0) && !v(1) && !v(2) && !v(3)) p += 40;
      }
    }
  }
  for (let y = 0; y + 1 < size; y++) for (let x = 0; x + 1 < size; x++) {
    const c = at(x, y);
    if (c === at(x + 1, y) && c === at(x, y + 1) && c === at(x + 1, y + 1)) p += 3;
  }
  let dark = 0; for (let i = 0; i < m.length; i++) dark += m[i];
  p += (Math.ceil(Math.abs(dark * 20 - m.length * 10) / m.length) - 1) * 10;
  return p;
}

/* ALPHANUMERIC SEGMENTS (2026-12-14, the logo on every code): 45 characters at 11 bits a pair, where a byte costs 8. A
   planner link packs its build as base64url, 6 bits in 8; the code's own copy of the link writes the same bytes in this
   alphabet instead (js/build-link.js, q1./q2.: 16 bits in 16.5), which is what pays for the logo (js/ui/send-panel.js). Those
   codes, logo and all, were read by ZXing after a camera's blur, tilt, noise and glare: tools/qr-logo-check.py. */
export const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const countBits = (mode, ver) => (mode === 'alnum' ? (ver < 10 ? 9 : ver < 27 ? 11 : 13) : (ver < 10 ? 8 : 16));
function segmentsOf(input) {
  const list = Array.isArray(input) ? input : [{ mode: 'byte', text: input }];
  return list.map((s) => {
    const text = String(s.text);
    if (s.mode === 'alnum') {
      for (const ch of text) if (!ALNUM.includes(ch)) throw new Error(`qr: ${JSON.stringify(ch)} is not alphanumeric`);
      return { mode: 'alnum', text, n: text.length };
    }
    if (s.mode !== 'byte') throw new Error(`qr: unknown mode ${s.mode}`);
    const bytes = Array.from(new TextEncoder().encode(text));
    return { mode: 'byte', bytes, n: bytes.length };
  });
}
/* the bits the segments take at a version, or Infinity when a segment's count does not fit its count field there */
function segmentBits(segs, ver) {
  let n = 0;
  for (const s of segs) {
    const cc = countBits(s.mode, ver);
    if (s.n >= 2 ** cc) return Infinity;
    n += 4 + cc + (s.mode === 'alnum' ? 11 * Math.floor(s.n / 2) + 6 * (s.n % 2) : 8 * s.n);
  }
  return n;
}

/* the data codewords for the input at a version and level, before the error correction: each segment's mode, count and
   data, then the terminator and the padding. Null when it does not fit */
export function codewordsFor(input, ver, ecc) {
  const segs = segmentsOf(input), cap = dataCodewords(ver, ecc) * 8;
  if (segmentBits(segs, ver) > cap) return null;
  const bits = [];
  const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  for (const s of segs) {
    if (s.mode === 'alnum') {
      put(2, 4); put(s.n, countBits('alnum', ver));
      for (let i = 0; i + 1 < s.n; i += 2) put(45 * ALNUM.indexOf(s.text[i]) + ALNUM.indexOf(s.text[i + 1]), 11);
      if (s.n % 2) put(ALNUM.indexOf(s.text[s.n - 1]), 6);
    } else {
      put(4, 4); put(s.n, countBits('byte', ver));
      for (const b of s.bytes) put(b, 8);
    }
  }
  put(0, Math.min(4, cap - bits.length));
  put(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((v, b) => (v << 1) | b, 0));
  return data;
}

/* text: a string (byte mode, as before) or a list of segments [{ mode: 'byte' | 'alnum', text }] */
export function qrEncode(text, { ecc = 'M', minVersion = 1, maxVersion = 40 } = {}) {
  if (!LEVELS.includes(ecc)) throw new Error(`qr: unknown level ${ecc}`);
  const segs = segmentsOf(text);
  const top = Math.min(40, maxVersion | 0);   // the standard stops at 40 (Sol 01a26819)
  let ver = Math.max(1, minVersion | 0);
  while (ver <= top && segmentBits(segs, ver) > dataCodewords(ver, ecc) * 8) ver++;
  if (ver > top) return null;
  const words = interleave(codewordsFor(text, ver, ecc), ver, ecc);

  const size = ver * 4 + 17, mod = new Uint8Array(size * size), fn = new Uint8Array(size * size);
  const set = (x, y, d) => { mod[y * size + x] = d ? 1 : 0; fn[y * size + x] = 1; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }   // timing
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {                       // finders with their separators
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
    }
  }
  const al = alignment(ver), last = al.length - 1;
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const format = (mask) => {
    const d = (FORMAT_BITS[ecc] << 3) | mask;
    let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, bit = (i) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);   // the dark module
  };
  format(0);   // reserve the format areas
  if (ver >= 7) {
    let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, d); set(c, a, d); }
  }

  // the codewords, in the zigzag from the bottom right, skipping the vertical timing column
  let k = 0;
  const word = new Int32Array(size * size).fill(-1);   // which interleaved codeword each module carries (-1: none)
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
      if (!fn[y * size + x] && k < words.length * 8) { mod[y * size + x] = (words[k >>> 3] >>> (7 - (k & 7))) & 1; word[y * size + x] = k >>> 3; k++; }
    }
  }

  // the mask with the lowest penalty
  const base = mod.slice();   // unmasked, every try starts from it
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    mod.set(base);
    const f = MASKS[mask];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fn[y * size + x] && f(x, y)) mod[y * size + x] ^= 1;
    format(mask);
    const score = penalty(mod, size);
    if (!best || score < best.score) best = { mask, score, m: mod.slice() };
  }
  const final = best.m;
  return { version: ver, size, ecc, mask: best.mask, dark: (x, y) => x >= 0 && y >= 0 && x < size && y < size && final[y * size + x] === 1, modules: final, word: (x, y) => word[y * size + x] };
}

/* an SVG path for the dark modules, one subpath per horizontal run, offset by a quiet-zone border (in modules) */
export function qrPath(code, border = 4) {
  let d = '';
  for (let y = 0; y < code.size; y++) {
    for (let x = 0; x < code.size; x++) {
      if (!code.dark(x, y)) continue;
      let n = 1; while (code.dark(x + n, y)) n++;
      d += `M${x + border} ${y + border}h${n}v1h-${n}z`;
      x += n - 1;
    }
  }
  return d;
}
