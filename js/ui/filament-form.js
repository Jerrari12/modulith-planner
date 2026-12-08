/* THE FORM FOR A FILAMENT OF THE VISITOR'S OWN (2026-12-08; Joey's order, 2026-12-07: "name, type, color, then optional silk
   and glitter"). One screen, shown in the filament list's own place: Name, Material, Color (a square and a hue strip, Hex
   and R, G, B), two independent ticks (Silk or metallic, Glitter), the glitter's color when it is ticked, and Save.

   It owns no storage and no stage: the caller says what a name's problem is, shows the draft on the model (onPreview) and
   saves (onSave). So the Colors workspace and the Labels workspace open the same form.

   filamentForm(opts) -> { node, focus() }
     title        the heading
     initial      { name, hex, material, sheen, flake? } to start from (a new one starts at the color the part wears)
     feet         true: the material is TPU and the others are off (feet print in TPU)
     useLabel     the main button's words when adding ("Save and use on cases"); null when editing
     editing      true: one button, "Save changes"
     also         when editing, how many parts of this build wear it (0 hides the tick)
     problem(name) -> null | { text, action?: { label, run } }   a name that cannot be saved, and a way out
     word(hex)    a color's word for a screen reader
     icon         the sprite helper
     onPreview(fields, commit)   the draft changed; `commit` false while a drag is still moving
     onSave(fields, { use, also }) -> null | string   the string is shown as the reason nothing was saved
     onBack()
   The name is user text: it only ever reaches a text node or an input's value. */
import { el } from './dom.js';
import { colorField, parseHex, hexToRgb, rgbToHex } from './color-field.js';
import { CUSTOM_MATERIALS, FLAKE_WORDS } from '../colors/custom-filament.js';
import { finishClass, swatchStyle } from '../colors/swatch.js';

export const NAME_SHOWN = 40;   // what fits the lists; the cleaners' cap of 80 is the hard one
const FLAKE_LABEL = { gold: 'Gold', silver: 'Silver' };
const FLAKE_ORDER = ['gold', 'silver'];   // Silver and White are one choice (Joey, 2026-12-08): they looked the same on the model

export function filamentForm(opts) {
  const { title, initial = {}, feet = false, useLabel = null, editing = false, also = 0, problem = () => null, word = null, icon = null, onPreview = () => {}, onSave = () => null, onBack = () => {} } = opts;
  const flake0 = initial.flake === 'white' ? 'silver' : initial.flake;   // the first day's "White" (the cleaners read it as silver too)
  const freeFlake = flake0 && !FLAKE_WORDS.includes(flake0) ? flake0 : null;
  const f = {
    name: initial.name || '',
    hex: parseHex(initial.hex) || '#2e8fdc',
    material: feet ? 'TPU' : CUSTOM_MATERIALS.includes(initial.material) ? initial.material : 'PLA',
    silk: initial.sheen === 'silk',
    glitter: !!initial.flake,
    flake: freeFlake ? 'other' : FLAKE_WORDS.includes(flake0) ? flake0 : 'gold',
    flakeHex: freeFlake || '#33cc66',
  };
  let alsoOn = also > 0;
  const fields = () => ({ name: f.name.trim().replace(/\s+/g, ' '), hex: f.hex, material: f.material, sheen: f.silk ? 'silk' : 'none', ...(f.glitter ? { flake: f.flake === 'other' ? f.flakeHex : f.flake } : {}) });
  const preview = (commit = true) => { paintSwatch(); onPreview(fields(), commit); };

  /* ---- name ---- */
  const nameIn = el('input.cname', { type: 'text', maxlength: '80', placeholder: 'Brand and color, like eSun Blue', value: f.name, 'aria-label': 'Filament name', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'cf-name-msg' });
  const nameMsg = el('p.cmsg', { id: 'cf-name-msg', 'aria-live': 'polite' });
  function checkName(shout = false) {
    const p = f.name.trim() ? problem(fields().name) : (shout ? { text: 'Give the filament a name.' } : null);
    nameMsg.replaceChildren();
    nameIn.classList.toggle('bad', !!p);
    if (p) { nameMsg.append(p.text); if (p.action) nameMsg.append(' ', el('button.link', { type: 'button', text: p.action.label, onclick: p.action.run })); }
    else if (f.name.trim().length > NAME_SHOWN) nameMsg.append('Long names are cut short in the lists.');
    return !p;
  }
  nameIn.addEventListener('input', () => { f.name = nameIn.value; checkName(); });

  /* ---- material ---- */
  const matRow = el('div.cmats', { role: 'group', 'aria-label': 'Material' }, CUSTOM_MATERIALS.map((m) => el('button.mchip', { type: 'button', 'data-mat': m, disabled: feet && m !== 'TPU', onclick: () => { f.material = m; syncMats(); preview(); } }, [m])));
  const syncMats = () => { for (const b of matRow.children) { const on = b.dataset.mat === f.material; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
  syncMats();

  /* ---- color ---- */
  const swatch = el('span.sw.cprev', { 'aria-hidden': 'true' });
  function paintSwatch() {
    const e = { name: 'draft', custom: { v: 1, material: f.material, sheen: f.silk ? 'silk' : 'none', ...(f.glitter ? { flake: f.flake === 'other' ? f.flakeHex : f.flake } : {}) } };
    swatch.className = 'sw cprev' + finishClass(e).replace(/\./g, ' ');
    swatch.setAttribute('style', swatchStyle(e, f.hex));
  }
  const hexIn = el('input.chex', { type: 'text', value: f.hex.toUpperCase(), maxlength: '7', 'aria-label': 'Hex color', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'cf-hex-msg' });
  const rgbIn = ['Red', 'Green', 'Blue'].map((n) => el('input.crgb', { type: 'number', min: '0', max: '255', step: '1', inputmode: 'numeric', 'aria-label': n }));
  const hexMsg = el('p.cmsg', { id: 'cf-hex-msg', 'aria-live': 'polite' });
  const syncText = (skip = null) => {
    if (skip !== hexIn) hexIn.value = f.hex.toUpperCase();
    const rgb = hexToRgb(f.hex);
    rgbIn.forEach((inp, i) => { if (skip !== inp) inp.value = String(rgb[i]); inp.classList.remove('bad'); });
    hexIn.classList.remove('bad'); hexMsg.textContent = '';
  };
  const field = colorField({ hex: f.hex, word,
    onInput: (hex) => { f.hex = hex; syncText(); preview(false); },
    onCommit: (hex) => { f.hex = hex; syncText(); preview(true); } });
  hexIn.addEventListener('input', () => {
    const p = parseHex(hexIn.value);
    if (!p) { hexIn.classList.add('bad'); hexMsg.textContent = 'Enter a hex color, like #2E8FDC.'; return; }   // never applied
    f.hex = p; field.set(p); syncText(hexIn); preview(true);
  });
  hexIn.addEventListener('blur', () => { if (parseHex(hexIn.value)) hexIn.value = f.hex.toUpperCase(); });
  rgbIn.forEach((inp) => inp.addEventListener('input', () => {
    const v = rgbIn.map((x) => Number(x.value));
    // a number outside 0-255, or none: outlined and never applied, and Save waits for it (Sol 01a2561c)
    rgbIn.forEach((x) => x.classList.toggle('bad', x.value === '' || !Number.isInteger(Number(x.value)) || Number(x.value) < 0 || Number(x.value) > 255));
    if (rgbIn.some((x) => x.classList.contains('bad'))) return;
    f.hex = rgbToHex(...v); field.set(f.hex); syncText(inp); preview(true);
  }));
  const dropper = typeof window !== 'undefined' && window.EyeDropper
    ? el('button.key.sm.cdrop', { type: 'button', title: 'Pick a color from anything on your screen, like a photo of the spool', 'aria-label': 'Pick a color from the screen', onclick: async () => {
      try { const r = await new window.EyeDropper().open(); const p = parseHex(r && r.sRGBHex); if (p) { f.hex = p; field.set(p); syncText(); preview(true); } } catch { /* closed without a pick */ }
    } }, [icon ? icon('eyedropper', { size: 14 }) : 'Pick'])
    : null;
  syncText();

  /* ---- finish ---- */
  const tick = (label, key, hint) => {
    const box = el('input', { type: 'checkbox' }); box.checked = f[key];
    box.addEventListener('change', () => { f[key] = box.checked; if (key === 'glitter') syncFlake(true); preview(true); });
    return el('label.ctick', { title: hint }, [box, el('span', { text: label })]);
  };
  const flakeRow = el('div.cflake', { role: 'group', 'aria-label': 'Glitter color' }, [...FLAKE_ORDER, 'other'].map((k) => el('button.mchip', { type: 'button', 'data-flake': k, onclick: () => { f.flake = k; syncFlake(k === 'other'); preview(true); } }, [k === 'other' ? null : el('i.fdot.' + k, { 'aria-hidden': 'true' }), k === 'other' ? 'Other' : FLAKE_LABEL[k]])));
  const flakeHexIn = el('input.chex', { type: 'text', value: f.flakeHex.toUpperCase(), maxlength: '7', 'aria-label': 'Glitter hex color', autocomplete: 'off', spellcheck: 'false' });
  /* the flake's own color: the model takes it when a drag ENDS, never per move - a new flake color is a new shader program,
     and compiling one per pointer move would stall the page (the swatch follows the drag) */
  const flakeField = colorField({ hex: f.flakeHex, word,
    onInput: (hex) => { f.flakeHex = hex; flakeHexIn.value = hex.toUpperCase(); flakeHexIn.classList.remove('bad'); paintSwatch(); },
    onCommit: (hex) => { f.flakeHex = hex; preview(true); } });
  flakeHexIn.addEventListener('input', () => { const p = parseHex(flakeHexIn.value); flakeHexIn.classList.toggle('bad', !p); if (!p) return; f.flakeHex = p; flakeField.set(p); preview(true); });
  const flakeOther = el('div.cother', {}, [flakeField.node, el('label.cfield', {}, [el('span', { text: 'Hex' }), flakeHexIn])]);
  flakeField.node.classList.add('small');
  const flakeBox = el('div.cflakebox', {}, [el('span.clabel', { text: 'Glitter color' }), flakeRow, flakeOther]);
  function syncFlake(reveal = false) {
    flakeBox.hidden = !f.glitter;
    flakeOther.hidden = f.flake !== 'other';
    for (const b of flakeRow.children) { const on = b.dataset.flake === f.flake; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    if (reveal && f.glitter) flakeBox.scrollIntoView?.({ block: 'nearest' });   // a phone's short sheet: the new row comes into view
  }

  /* ---- save ---- */
  const status = el('p.cmsg.cstatus', { role: 'status', 'aria-live': 'polite' });
  const save = (use) => {
    if (!checkName(true)) { nameIn.focus(); return; }
    if (!parseHex(hexIn.value)) { hexIn.focus(); return; }
    // what is on screen is what is saved: a field still showing a value that was not applied stops the save
    const wrong = rgbIn.find((x) => x.classList.contains('bad')) || (f.glitter && f.flake === 'other' && !parseHex(flakeHexIn.value) ? flakeHexIn : null);
    if (wrong) { status.textContent = wrong === flakeHexIn ? 'Enter a hex color for the glitter, like #33CC66.' : 'R, G and B are whole numbers from 0 to 255.'; wrong.focus(); return; }
    status.textContent = '';
    const why = onSave(fields(), { use, also: alsoOn });
    if (why) status.textContent = why;
  };
  const alsoBox = el('input', { type: 'checkbox' }); alsoBox.checked = alsoOn;
  alsoBox.addEventListener('change', () => { alsoOn = alsoBox.checked; });
  const foot = el('div.foot.cfoot', {}, [
    editing && also > 0 ? el('label.ctick', {}, [alsoBox, el('span', { text: `Also update the ${also} ${also === 1 ? 'part that uses' : 'parts that use'} it in this build` })]) : null,
    el('div.csave', {}, editing
      ? [el('button.key.primary', { type: 'button', text: 'Save changes', onclick: () => save(false) })]
      : [useLabel ? el('button.key.primary', { type: 'button', text: useLabel, onclick: () => save(true) }) : null,
        el('button.' + (useLabel ? 'link' : 'key.primary'), { type: 'button', text: useLabel ? 'Save without using' : 'Save', onclick: () => save(false) })].filter(Boolean)),
    status,
  ].filter(Boolean));

  const node = el('div.cform', {}, [
    el('div.head', {}, [
      el('button.key.sm.back', { type: 'button', title: 'Back to the filament list', onclick: onBack }, [icon ? icon('arrow-left', { size: 14 }) : '←', 'Back']),
      el('h2.h2', { text: title }),
    ]),
    el('div.sbody.cbody', {}, [
      el('label.cfield.wide', {}, [el('span.clabel', { text: 'Name' }), nameIn]),
      nameMsg,
      el('div.cgroup', {}, [el('span.clabel', { text: 'Material' }), matRow, feet ? el('p.note', { text: 'Feet print in TPU, the flexible filament.' }) : null].filter(Boolean)),
      el('div.cgroup', {}, [el('span.clabel', { text: 'Color' }), field.node,
        el('div.cvals', {}, [swatch, el('label.cfield', {}, [el('span', { text: 'Hex' }), hexIn]), ...['R', 'G', 'B'].map((n, i) => el('label.cfield.num', {}, [el('span', { text: n }), rgbIn[i]])), dropper].filter(Boolean)),
        hexMsg]),
      el('div.cgroup', {}, [el('span.clabel', { text: 'Finish (optional)' }), el('div.cticks', {}, [
        tick('Silk or metallic', 'silk', 'A glossy filament with a satin or metal-like sheen'),
        tick('Glitter', 'glitter', 'A filament with small sparkling flakes in it'),
      ])]),
      flakeBox,
    ]),
    foot,
  ]);
  syncFlake(); paintSwatch();
  return { node, focus: () => nameIn.focus({ preventScroll: true }), fields };
}
