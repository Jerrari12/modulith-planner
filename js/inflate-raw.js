/* A small synchronous raw-DEFLATE decoder (RFC 1951), for packed build links (js/build-link.js, 2026-11-30).

   Why not the browser's DecompressionStream: it is asynchronous, and the page reads the address synchronously while its
   modules first run (the stage, the colour key, the shared look). An asynchronous unpack would have to delay app.js, and in
   Chrome the window's load event does not wait for a module's top-level await (measured 2026-11-30, Chrome 158), so
   main.js's load listener (the analytics flush) would be registered after load had fired. Decoding synchronously keeps the
   boot exactly as it was: a module imported before app.js unpacks the address, and app.js runs as it always has.

   Structure after Mark Adler's puff.c: canonical Huffman codes decoded a bit at a time, stored, fixed and dynamic blocks.
   Every read past the input throws, every table is checked, and the output stops at `max` bytes, so a cut, damaged or
   crafted link throws instead of looping or allocating. Tested against node's zlib at every level and strategy. */
const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/* the canonical code for `num` lengths starting at lengths[start]: count per length and the symbols in code order */
function table(lengths, start, num) {
  const count = new Uint16Array(16), symbol = new Uint16Array(num), offs = new Uint16Array(16);
  for (let i = 0; i < num; i++) count[lengths[start + i]]++;
  if (count[0] === num) return { count, symbol };   // no codes (a distance code may be empty)
  let left = 1;
  for (let len = 1; len < 16; len++) { left <<= 1; left -= count[len]; if (left < 0) throw new Error('inflate: over-subscribed code'); }
  for (let len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len];
  for (let i = 0; i < num; i++) if (lengths[start + i]) symbol[offs[lengths[start + i]]++] = i;
  return { count, symbol };
}

let FIXED = null;
function fixed() {
  if (FIXED) return FIXED;
  const l = new Uint8Array(288 + 30);
  for (let i = 0; i < 144; i++) l[i] = 8;
  for (let i = 144; i < 256; i++) l[i] = 9;
  for (let i = 256; i < 280; i++) l[i] = 7;
  for (let i = 280; i < 288; i++) l[i] = 8;
  for (let i = 288; i < 318; i++) l[i] = 5;
  return (FIXED = { lencode: table(l, 0, 288), distcode: table(l, 288, 30) });
}

/* bytes (Uint8Array of raw deflate) -> Uint8Array. Throws on anything malformed, cut short, or longer than `max` */
export function inflateRaw(src, max = Infinity) {
  let pos = 0, bitbuf = 0, bitcnt = 0;
  let out = new Uint8Array(Math.min(Math.max(src.length * 4, 1024), max === Infinity ? 1 << 20 : Math.max(1, max))), n = 0;
  const need = (k) => {   // room for k more bytes, or throw past max
    if (n + k > max) throw new Error('inflate: output too large');
    if (n + k <= out.length) return;
    let size = out.length * 2; while (size < n + k) size *= 2;
    const o = new Uint8Array(max === Infinity ? size : Math.min(size, max)); o.set(out.subarray(0, n)); out = o;
  };
  const bits = (k) => {
    let v = bitbuf;
    while (bitcnt < k) { if (pos >= src.length) throw new Error('inflate: input ends early'); v |= src[pos++] << bitcnt; bitcnt += 8; }
    bitbuf = v >>> k; bitcnt -= k;
    return v & ((1 << k) - 1);
  };
  const decode = (h) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1);
      const c = h.count[len];
      if (code - c < first) return h.symbol[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('inflate: invalid code');
  };
  const codes = (lencode, distcode) => {
    for (;;) {
      let sym = decode(lencode);
      if (sym < 256) { need(1); out[n++] = sym; continue; }
      if (sym === 256) return;
      sym -= 257;
      if (sym >= 29) throw new Error('inflate: invalid length symbol');
      const len = LBASE[sym] + bits(LEXT[sym]);
      const ds = decode(distcode);
      if (ds >= 30) throw new Error('inflate: invalid distance symbol');
      const dist = DBASE[ds] + bits(DEXT[ds]);
      if (dist > n) throw new Error('inflate: distance too far back');
      need(len);
      for (let i = 0; i < len; i++, n++) out[n] = out[n - dist];
    }
  };
  let last;
  do {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {   // stored
      bitbuf = 0; bitcnt = 0;
      if (pos + 4 > src.length) throw new Error('inflate: input ends early');
      const len = src[pos] | (src[pos + 1] << 8), nlen = src[pos + 2] | (src[pos + 3] << 8); pos += 4;
      if (len !== (~nlen & 0xffff)) throw new Error('inflate: stored length mismatch');
      if (pos + len > src.length) throw new Error('inflate: input ends early');
      need(len); out.set(src.subarray(pos, pos + len), n); n += len; pos += len;
    } else if (type === 1) {
      const f = fixed(); codes(f.lencode, f.distcode);
    } else if (type === 2) {
      const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
      if (nlen > 286 || ndist > 30) throw new Error('inflate: bad counts');
      const lengths = new Uint8Array(320);
      for (let i = 0; i < ncode; i++) lengths[ORDER[i]] = bits(3);
      const lencode0 = table(lengths, 0, 19);
      lengths.fill(0);
      for (let i = 0; i < nlen + ndist;) {
        const sym = decode(lencode0);
        if (sym < 16) { lengths[i++] = sym; continue; }
        let len = 0, rep;
        if (sym === 16) { if (i === 0) throw new Error('inflate: repeat with no length'); len = lengths[i - 1]; rep = 3 + bits(2); }
        else if (sym === 17) rep = 3 + bits(3);
        else rep = 11 + bits(7);
        if (i + rep > nlen + ndist) throw new Error('inflate: too many lengths');
        while (rep--) lengths[i++] = len;
      }
      if (lengths[256] === 0) throw new Error('inflate: no end-of-block code');
      codes(table(lengths, 0, nlen), table(lengths, nlen, ndist));
    } else throw new Error('inflate: invalid block type');
  } while (!last);
  return out.subarray(0, n);
}
