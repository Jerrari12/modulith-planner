/* Renders the phone code as the page draws it (js/ui/send-panel.js codeFor + codeSvg, the logo included) for
   tools/qr-logo-check.py to read as a phone's camera would - beside the code before the logo (level M, no logo, the link as
   bytes: what the planner drew until 2026-12-14) for the same builds, and a control that must not read (the 8-unit code
   with a white square over its middle, far past what it can correct). The builds are the scan test's
   (tools/qr-scan-test.html): a label and colors on every unit. Each code is drawn at 360 CSS px on a 2x screen (the panel's
   size) and at 240 CSS px on a 1x screen (the smallest the panel shrinks to, on the coarsest screen).
   usage: node tools/qr-logo-shots.mjs <out dir>     (Playwright, with the installed Chrome as the e2e suite uses it) */
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { codeFor, codeSvg, logoFree } from '../js/ui/send-panel.js';
import { qrEncode } from '../js/rules/qr.js';
import { packJson } from '../js/build-link.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || 'qr-logo-shots';
mkdirSync(out, { recursive: true });
const logo = 'data:image/svg+xml;base64,' + readFileSync(join(root, 'img/modulith-logo.svg')).toString('base64');
const words = ['M3 screws', 'Bits', 'Hex keys', 'Fuses', 'Washers', 'Nozzles', 'Glue sticks', 'Zip ties', 'Resistors', 'LEDs', 'Spare PTFE', 'Sandpaper'];
function rec(n) {
  const cols = Math.min(12, n), placed = [];
  for (let k = 0; k < n; k++) placed.push({ id: k + 1, x: (k % cols), y: Math.floor(k / cols) * 2, w: 1, hh: 2, fill: k % 3 === 2 ? 'classic' : 'decor', shelves: 0, label: words[k % words.length] + ' ' + (k + 1) });
  const over = {}; for (let k = 1; k <= n; k += 3) over[String(k)] = { Faceplate: ['#2b4c8c', '#ff6a1a', '#3ecf8e'][k % 3] };
  return { mount: 'wall', length: 185, printer: 'xl', faceStyle: 'edgelabel', doorStyle: 'essential', handleStyle: 'deco', feet: 'tpu', buildPlate: 'powder', removedStoppers: [], gridW: cols, gridH: Math.ceil(n / cols) * 2, placed, nextId: n + 1, labelStyle: null, buildId: 'scantest' + n, sideCovers: true, plateParts: {}, look: { v: 1, on: true, colors: { Case: '#1c1d20', Drawer: '#e8433a', Faceplate: '#ff6a1a', Accent: '#2b4c8c', Label: '#f2f2f2' }, over } };
}
const items = [];
for (const n of (process.env.QR_UNITS || '1,2,4,8,12,20,30,40,60,80,120,160').split(',').map(Number)) {
  const link = 'https://planner.modulith.systems/?ws=assemble&at=5.1#build=' + await packJson(JSON.stringify(rec(n)));
  const now = codeFor(link), before = qrEncode(link, { ecc: 'M' });
  if (now) items.push({ n, kind: 'logo', text: now.text, ecc: now.ecc, version: now.version, free: now.logo ? +logoFree(now, now.logo).toFixed(3) : null, svg: codeSvg(now, 'code') });
  if (before) items.push({ n, kind: 'before', text: link, ecc: 'M', version: before.version, free: null, svg: codeSvg(Object.assign(before, { logo: null }), 'code') });
  if (now && n === 8) {
    const box = { x0: now.size * 0.22, x1: now.size * 0.78, y0: now.size * 0.22, y1: now.size * 0.78 };
    items.push({ n, kind: 'control', text: now.text, ecc: now.ecc, version: now.version, free: +logoFree(now, box).toFixed(3),
      svg: codeSvg(now, 'code').replace('</svg>', `<rect x="${4 + box.x0}" y="${4 + box.y0}" width="${box.x1 - box.x0}" height="${box.y1 - box.y0}" fill="#fff"/></svg>`) });
  }
}
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
for (const [px, dpr, key] of [[360, 2, 'png'], [240, 1, 'png240']]) {
  const page = await browser.newPage({ viewport: { width: 420, height: 420 }, deviceScaleFactor: dpr });
  for (const it of items) {
    const svg = it.svg.replace('href="img/modulith-logo.svg"', `href="${logo}"`).replace(/width="360" height="360"/, `width="${px}" height="${px}"`);
    await page.setContent(`<!DOCTYPE html><body style="margin:0;background:#22242a"><div style="display:inline-block;padding:20px">${svg}</div></body>`);
    await page.evaluate(() => Promise.all([...document.querySelectorAll('image')].map((im) => new Promise((r) => { const o = new Image(); o.onload = o.onerror = r; o.src = im.getAttribute('href'); }))));
    it[key] = `${it.kind}-${String(it.n).padStart(3, '0')}u-${px}px.png`;
    await page.locator('svg.qr').screenshot({ path: join(out, it[key]) });
  }
  await page.close();
}
await browser.close();
writeFileSync(join(out, 'codes.json'), JSON.stringify(items.map(({ svg, ...k }) => k), null, 1));
console.log(`${items.length} codes in ${out}`);
