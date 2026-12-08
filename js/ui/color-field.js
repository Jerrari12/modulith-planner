/* A COLOR FIELD (2026-12-08, for a filament of the visitor's own): a saturation/brightness square and a hue strip, drawn with
   CSS gradients and moved by a pointer or the arrow keys. No library. It was chosen over <input type=color>: Windows opens a
   modal system dialog and Android a different sheet, and neither can show the color on the model while it is dragged.

   colorField({ hex, onInput, onCommit, word }) -> { node, set(hex), get() }
   - onInput(hex) on every move; onCommit(hex) when a drag ends or a key moved it (the moment to do anything costly);
   - `word(hex)` names a color for a screen reader (colors/words.js colourWord), optional;
   - the square and the strip are two tab stops, each a slider: left / right for how strong the color is and up / down for
     how bright; left / right on the strip for the hue; Shift moves ten times as far.
   The Hex and R, G, B fields beside it (the form's) reach every color without it; set(hex) keeps it in step with them.

   The math is exported and pure (test/color-field.test.mjs). */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HEX6 = /^#?([0-9a-fA-F]{6})$/, HEX3 = /^#?([0-9a-fA-F]{3})$/;

/** A typed hex as '#rrggbb' (lower case): 3 or 6 digits, with or without '#', spaces around ignored; null when it is not one. */
export function parseHex(text) {
  const s = String(text ?? '').trim();
  let m = HEX6.exec(s);
  if (m) return '#' + m[1].toLowerCase();
  m = HEX3.exec(s);
  return m ? '#' + [...m[1]].map((c) => c + c).join('').toLowerCase() : null;
}
export const hexToRgb = (hex) => { const h = parseHex(hex) || '#000000'; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
export const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => clamp(Math.round(Number(v) || 0), 0, 255).toString(16).padStart(2, '0')).join('');
/** { h: 0-360, s: 0-1, v: 0-1 } */
export function hexToHsv(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { h, s: max ? d / max : 0, v: max };
}
export function hsvToHex({ h, s, v }) {
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

export function colorField({ hex = '#888888', onInput = () => {}, onCommit = () => {}, word = null } = {}) {
  /* the hue is kept apart from the hex: a grey has none, and a drag through black or white must not throw it back to red */
  let hsv = hexToHsv(hex);
  const mk = (cls, attrs) => { const n = document.createElement('div'); n.className = cls; for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const sv = mk('cf-sv', { tabindex: '0', role: 'slider', 'aria-label': 'Color strength and brightness', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  const dot = mk('cf-dot', { 'aria-hidden': 'true' });
  const hue = mk('cf-hue', { tabindex: '0', role: 'slider', 'aria-label': 'Hue', 'aria-valuemin': '0', 'aria-valuemax': '360' });
  const knob = mk('cf-knob', { 'aria-hidden': 'true' });
  sv.appendChild(dot); hue.appendChild(knob);
  const node = mk('cf', {}); node.append(sv, hue);
  const now = () => hsvToHex(hsv);
  function draw() {
    sv.style.setProperty('--cf-hue', `hsl(${Math.round(hsv.h)} 100% 50%)`);
    dot.style.left = `${hsv.s * 100}%`; dot.style.top = `${(1 - hsv.v) * 100}%`; dot.style.background = now();
    knob.style.left = `${(hsv.h / 360) * 100}%`;
    const name = word ? word(now()) : now();
    sv.setAttribute('aria-valuenow', String(Math.round(hsv.s * 100)));
    sv.setAttribute('aria-valuetext', `${name}: strength ${Math.round(hsv.s * 100)} percent, brightness ${Math.round(hsv.v * 100)} percent`);
    hue.setAttribute('aria-valuenow', String(Math.round(hsv.h)));
    hue.setAttribute('aria-valuetext', `${name}: hue ${Math.round(hsv.h)} degrees`);
  }
  const moved = (commit) => { draw(); onInput(now()); if (commit) onCommit(now()); };
  function drag(target, at) {
    target.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault(); target.focus({ preventScroll: true });
      try { target.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer has nothing to capture */ }
      const to = (ev) => { const r = target.getBoundingClientRect(); at(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); };
      to(e); moved(false);
      const move = (ev) => { to(ev); moved(false); };
      const up = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', up); target.removeEventListener('pointercancel', up); moved(true); };
      target.addEventListener('pointermove', move); target.addEventListener('pointerup', up); target.addEventListener('pointercancel', up);
    });
  }
  drag(sv, (x, y) => { hsv = { ...hsv, s: x, v: 1 - y }; });
  drag(hue, (x) => { hsv = { ...hsv, h: Math.min(359.999, x * 360) }; });
  sv.addEventListener('keydown', (e) => {
    const step = (e.shiftKey ? 10 : 1) / 100;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault(); hsv = { ...hsv, s: clamp(hsv.s + d[0], 0, 1), v: clamp(hsv.v + d[1], 0, 1) }; moved(true);
  });
  hue.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 10 : 1;
    const d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step }[e.key];
    if (!d) return;
    e.preventDefault(); hsv = { ...hsv, h: clamp(hsv.h + d, 0, 359.999) }; moved(true);
  });
  draw();
  return {
    node,
    get: now,
    /* from a typed value: the hue it had stays when the new color is a grey (a grey names no hue) */
    set(next) { const p = parseHex(next); if (!p || p === now()) return; const n = hexToHsv(p); hsv = n.s === 0 || n.v === 0 ? { ...n, h: hsv.h } : n; draw(); },
  };
}
