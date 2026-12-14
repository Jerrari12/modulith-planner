/* SENDING A BUILD ON (F4 of the full pass, 2026-12-13): the pieces Assemble's "Continue on your phone" and the build menu's
   "Send this build to myself" share - the link with the build packed, the code a phone's camera reads, and the code's size.

   THE LINK is the page's own address, the build packed into it as the address bar packs it (the address may still hold the
   plain form while the store's pack runs), with any parameters the caller sets (Assemble: ws=assemble and its page).

   THE CODE wears the MODULITH logo in its middle, on every build (Joey 2026-12-14; the chat's re-test N8 had taken it off).
   The logo hides what it covers, so it is paid for twice:
   - the code's own copy of the link writes the build in the QR alphabet (js/build-link.js q2): a fifth fewer bits than
     base64url, two to four versions fewer at the same level. The link copied, shared and mailed stays z2; the q2 text is
     only in the code (code.text);
   - the code keeps level M and checks its own margin: the logo box (LOGO_W of the code's width, with its white margin) must
     leave at least LOGO_MIN_FREE of every block's codewords free for the camera's own misreads (the old code, M with no
     logo, left 18-19 %). Where a version's blocks fall so that it would not (versions 12, 14, 16 and 36), the code goes
     one version up, where it does.
   WHY M AND NOT Q (measured 2026-12-14, tools/qr-logo-check.py: ZXing reading the drawn codes turned, tilted, shrunk,
   blurred and noisy, with and without a glare spot). Q with a 20 % logo kept the old margin and read worse than the old
   code at every build size (a denser code); M with this logo read as well as the old code or better (one unit 0.60
   against 0.62 of the conditions, 20 units 0.48 against 0.41, 120 units 0.15 against 0.12): on a screen the module size
   counts for more than the spare correction. A white square over the middle read in none.
   Past version 40 at M (about 200 labelled units) the code goes to L WITHOUT the logo (Sol 01a276c5 asked): at L a 16 %
   logo leaves about 6 % of a block, and the 240-unit code read in none of the conditions with it, 0.08 without. Builds that
   big had no code at all before 2026-12-14. Past version 40 at L there is no code: the panel sends the link another way.

   THE SIZE: drawn at up to 360 px, and smaller only as far as a short window needs to keep the panel on screen. */
import { qrEncode, qrPath, wordBlocks } from '../rules/qr.js';
import { packJson, isPacked, unpackValue, codeValue } from '../build-link.js';

export const LOGO_W = 0.16, LOGO_PAD = 0.02;   // the logo's width and its white margin, shares of the code's width with its quiet zone
export const LOGO_MIN_FREE = 0.10, LOGO_STEPS = 2;   // of each block's codewords; versions up to find it
const LOGO_RATIO = 357.75 / 1648.55;   // img/modulith-logo.svg, height over width
export const CODE_MAX_PX = 360, CODE_MIN_PX = 240;
export const MAILTO_LINK_MAX = 1800;   // past it a mail app may cut the body: the panel offers no Email button

export async function packedLink(href, set = {}) {
  const u = new URL(href);
  for (const [k, v] of Object.entries(set)) u.searchParams.set(k, v);
  const m = /(^#|&)build=([^&]*)/.exec(u.hash);
  if (m && m[2] && !isPacked(m[2])) { try { const v = await packJson(unpackValue(m[2])); if (isPacked(v)) u.hash = u.hash.replace(m[0], m[1] + 'build=' + v); } catch { /* the plain link still opens */ } }
  return u.toString();
}

/* the code's own text for a link: the build, when packed, written in the QR alphabet (q1/q2) as a segment of its own */
export function codeText(link) {
  const m = /([#&]build=)(z[12]\.[A-Za-z0-9_-]+)/.exec(link), q = m && codeValue(m[2]);
  if (!q) return { text: link, segments: [{ mode: 'byte', text: link }] };
  const head = link.slice(0, m.index + m[1].length) + q.slice(0, 3), body = q.slice(3), tail = link.slice(m.index + m[0].length);
  return { text: head + body + tail, segments: [{ mode: 'byte', text: head }, { mode: 'alnum', text: body }, ...(tail ? [{ mode: 'byte', text: tail }] : [])] };
}

/* the logo's box on a code, in modules of the code (its quiet zone of 4 left out), at a width share w */
export function logoBox(code, w) {
  const W = code.size + 8, lw = W * w, lh = lw * LOGO_RATIO, pad = W * LOGO_PAD;
  return { x0: (W - lw) / 2 - pad - 4, x1: (W + lw) / 2 + pad - 4, y0: (W - lh) / 2 - pad - 4, y1: (W + lh) / 2 + pad - 4, w };
}
/* the share of its codewords the worst block still has free to correct once the box covers what it covers */
export function logoFree(code, box) {
  const { of, lengths, correct } = wordBlocks(code.version, code.ecc), hit = new Set();
  for (let y = Math.max(0, Math.floor(box.y0)); y < Math.min(code.size, Math.ceil(box.y1)); y++)
    for (let x = Math.max(0, Math.floor(box.x0)); x < Math.min(code.size, Math.ceil(box.x1)); x++) { const k = code.word(x, y); if (k >= 0) hit.add(k); }
  const per = lengths.map(() => 0);
  for (const k of hit) per[of[k]]++;
  return Math.min(...per.map((n, j) => (correct - n) / lengths[j]));
}

/* the code for a link: level M with the logo, at the first version (up to LOGO_STEPS past the smallest) where its margin
   holds; else M, then L, without it; null past version 40 at L. The code carries its text (code.text) and its logo box
   (code.logo, or null) */
export function codeFor(link) {
  const { text, segments } = codeText(link);
  const first = qrEncode(segments, { ecc: 'M' });
  if (first) {
    for (let v = first.version; v <= Math.min(40, first.version + LOGO_STEPS); v++) {
      const c = v === first.version ? first : qrEncode(segments, { ecc: 'M', minVersion: v });
      const box = logoBox(c, LOGO_W);
      if (logoFree(c, box) >= LOGO_MIN_FREE) return Object.assign(c, { text, logo: box });
    }
  }
  for (const ecc of ['M', 'L']) { const c = qrEncode(segments, { ecc }); if (c) return Object.assign(c, { text, logo: null }); }
  return null;
}

/* the code drawn: black modules on white with its four-module quiet zone, and its logo */
export function codeSvg(code, label) {
  const B = 4, W = code.size + 2 * B;
  const esc = String(label).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  let logo = '';
  if (code.logo) {   // the white box the margin was reckoned for, the logo inside it
    const lw = W * code.logo.w, lh = lw * LOGO_RATIO, pad = W * LOGO_PAD, f = (v) => +v.toFixed(3);
    logo = `<rect x="${f((W - lw) / 2 - pad)}" y="${f((W - lh) / 2 - pad)}" width="${f(lw + 2 * pad)}" height="${f(lh + 2 * pad)}" rx="${f(pad)}" fill="#fff"/><image href="img/modulith-logo.svg" x="${f((W - lw) / 2)}" y="${f((W - lh) / 2)}" width="${f(lw)}" height="${f(lh)}"/>`;
  }
  return `<svg class="qr" width="${CODE_MAX_PX}" height="${CODE_MAX_PX}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" role="img" aria-label="${esc}"><rect width="${W}" height="${W}" fill="#fff"/><path fill="#000" d="${qrPath(code, B)}"/>${logo}</svg>`;
}

/* once the panel shows: the code gives up size until the whole panel is on screen (12 px clear at the top and the bottom),
   from the size it is DRAWN at (a narrow window's CSS may already have scaled it below 360 px; Sol 01a271c8), never below
   CODE_MIN_PX */
export function fitCode(panel) {
  const svg = panel.querySelector('svg.qr');
  if (!svg) return;
  const r = panel.getBoundingClientRect();
  const over = Math.max(12 - r.top, r.bottom - (innerHeight - 12));
  if (over > 0) { const px = Math.max(CODE_MIN_PX, Math.floor(svg.getBoundingClientRect().width - over)); svg.setAttribute('width', String(px)); svg.setAttribute('height', String(px)); }
}
