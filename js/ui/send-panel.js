/* SENDING A BUILD ON (F4 of the full pass, 2026-12-13): the pieces Assemble's "Continue on your phone" and the build menu's
   "Send this build to myself" share - the link with the build packed, the code a phone's camera reads, and the code's size.

   THE LINK is the page's own address, the build packed into it as the address bar packs it (the address may still hold the
   plain form while the store's pack runs), with any parameters the caller sets (Assemble: ws=assemble and its page).

   THE CODE has no logo and starts at level M (the chat's re-test N8): a logo needs the spare correction of level H, which made
   every code denser - a one-drawer build's 324-character link was 93 modules at 3 px in 300 px, and at M it is 69 at 4.7 px
   in 360 px. Joey's phone read all twelve codes of the 2026-12-11 scan test, up to version 39 at H at 300 px; other phones,
   further from a laptop screen, get the margin. Past version 40 at L there is no code: the panel sends the link another way.

   THE SIZE: drawn at up to 360 px, and smaller only as far as a short window needs to keep the panel on screen. */
import { qrEncode, qrPath } from '../rules/qr.js';
import { packJson, isPacked, unpackValue } from '../build-link.js';

export const CODE_LEVELS = ['M', 'L'];
export const CODE_MAX_PX = 360, CODE_MIN_PX = 240;
export const MAILTO_LINK_MAX = 1800;   // past it a mail app may cut the body: the panel offers no Email button

export async function packedLink(href, set = {}) {
  const u = new URL(href);
  for (const [k, v] of Object.entries(set)) u.searchParams.set(k, v);
  const m = /(^#|&)build=([^&]*)/.exec(u.hash);
  if (m && m[2] && !isPacked(m[2])) { try { const v = await packJson(unpackValue(m[2])); if (isPacked(v)) u.hash = u.hash.replace(m[0], m[1] + 'build=' + v); } catch { /* the plain link still opens */ } }
  return u.toString();
}

/* the code for a link, at the first level it fits; null past version 40 at L */
export function codeFor(link) {
  for (const ecc of CODE_LEVELS) { const c = qrEncode(link, { ecc }); if (c) return c; }
  return null;
}

/* the code drawn: black modules on white with its four-module quiet zone */
export function codeSvg(code, label) {
  const B = 4, W = code.size + 2 * B;
  const esc = String(label).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<svg class="qr" width="${CODE_MAX_PX}" height="${CODE_MAX_PX}" viewBox="0 0 ${W} ${W}" shape-rendering="crispEdges" role="img" aria-label="${esc}"><rect width="${W}" height="${W}" fill="#fff"/><path fill="#000" d="${qrPath(code, B)}"/></svg>`;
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
