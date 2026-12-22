/* THE FILAMENT PICKER, shared by the Colors and the Parts tabs (moved out of js/workspaces/colors.js on 2026-12-08; Joey, of the
 * Parts tab's "Change color": the same menu on the right side there, not a trip to Colors, and he chose moving the real picker
 * over a second one). The code is the Colors tab's own, moved whole: the picker aside (#ws-picker) and its body, the Polymaker
 * offer by its Buy, a spool's "change everywhere" (openSwap), the form for a filament of the visitor's own, the brand list
 * (fillBrands) and the Strip colours panel.
 *
 * createPicker(env) builds it inside the tab that asks. `env` is what stays the tab's own:
 *   stage, ctx, store, root, say         the tab's
 *   st                                   the tab's state object; the picker keeps its own fields on it (key, swap, strips, scope,
 *                                        query, mat, form, pickToken ...) and reads st.sel, the part picked on the model
 *   pal(), worn(key), commitColors(why, fn), pick(key, filament)     the palette, each change one undo step
 *   unitOfSel(), unitWord(), unitNo()    the unit a pick can be kept to ("This unit only"); unitOfSel() null where there is none
 *   plateRow(key)                        the "Printed on" row that ends the filament list, or null
 *   renderAll()                          redraw the tab (the picker with it: renderPicker, then placeFloat)
 *   showcaseHint(), regionWords(keys)    the Colors tab's hint after a few picks; a spool's regions in words
 *   phone (a getter)                     the tab's phone chrome or null; made after the picker, so read when needed
 *   selectSpool(hex)                     optional: light the room's spool for the opening (Colors' Room stage)
 *   deselect()                           optional: let go of the part picked on the model (a spool's picker takes its place)
 *   spoolTap                             optional: expose openSwap to the checks (?debug=1) as the room's spool tap
 *
 * What the Parts tab does not have: a part picked on the model (so no "This unit only"), the room and its spools, the
 * Strip colours panel, and the "Printed on" row (plateRow is the Colors tab's).
 */
import { icon } from '../ui/icons.js';
import { el } from '../ui/dom.js';
import { FILAMENT_DB, finishOfLabel } from '../filament-db.js';
import { isPhone } from '../ui/phone.js';
import { lineMaterials, materialsIn, filterByMaterial, wordMaterial, brandRows, brandChips } from '../colors/materials.js';
import { customOf, materialOf } from '../colors/custom-filament.js';
import { MY_MAX, FILE_MAX, FILE_NAME, readLibrary, addItem, updateItem, removeItem, duplicateItem, undoLast, refusal, toEntry, fromEntry, holds, freeName, needsBackup, markExported, dismissReminder, exportFile, planImport, importOutcome, applyImport } from '../state/my-filaments.js';
import { filamentForm } from '../ui/filament-form.js';
import { colourWord } from '../colors/words.js';
import { finishClass, glitterClass, swatchStyle, sparkleOnScroll } from '../colors/swatch.js';
import { dE } from '../colors/colour.js';
import { fNumbers, filamentsAtOnce, stripStep, filamentId, slotOfKey, MAX_STRIPS, STRIP_KEY, BACKER_KEY, STRIP_PALETTES } from '../chevron-mix.js';
// the Colors tab's own words and tables (a cycle with colors.js, used only inside createPicker, never while the modules load)
import { isPaid, isPolymaker, disclosureFor, short, n, regionOf, typePlural, isFeet, storage, TPU_LABELS, BRANDS_OPEN, materialOfName } from './colors.js';
/* the catalog's size, said in the search box (Joey, 2026-12-22: it was a paragraph on the Colors panel): counted from the list
   itself. The feet's pickers list only TPU, so theirs counts those. */
const searchWords = (feet = false) => `Search ${FILAMENT_DB.filter((b) => !feet || /TPU/.test(b.line)).reduce((a, b) => a + b.colors.length, 0)} filaments`;

export function createPicker(env) {
  const { stage, ctx, store, st, root, say, pal, worn, commitColors, unitOfSel, unitWord, unitNo, pick, plateRow, showcaseHint, regionWords, renderAll } = env;
  const picker = el('aside.glass.glass-edge', { id: 'ws-picker', 'aria-label': 'Filament picker', hidden: true });
  root.appendChild(picker);
  const pickerSparkle = sparkleOnScroll(picker);
  /* THE POLYMAKER OFFER (Joey, 2026-11-04: "is there a way to make purchasing the affiliate filament more noticeable ... like they get
     15% percent off their first order of polymaker ... could we make it so each time they select a polymaker filament maybe something
     pops up? but if they close it or click the link it remembers to go away? it just feels like hidden text at the moment. maybe consult
     on that"). Consulted (Sol 01a1a971): not a pop-up over the colours on every pick, which would make shopping compete with choosing
     them, but a card by the Buy button, worded support first (OFFER_COPY). Closing it or following a Buy retires it in this browser
     (gen2-poly-offer); ignoring it does not. The Buy line is a button for good, offer or not.
     WHERE THE CARD GOES. On a desktop it FLOATS beside the picker, level with the foot's Buy, as the hover hints float beside a panel
     (Joey 2026-11-05, of the card at the swatch list's end: "this feels like it eats up so much realestate when trying to select
     filament ... what if it's a floating modal like how we do those short tutorial video clips on hover? and maybe a small x button to
     make it disapear?", then "Build it"). Nothing in the picker moves for it: the list keeps its height, the foot its plain Buy and
     commission line. It covers a corner of the stage instead, never a card on it (placeFloat). Before it: the 200 px support-first
     card in the fixed foot left a 1366 x 768 laptop 15 px of list, and at the list's end (Sol 01a1aa04) it filled that laptop's
     142 px list once scrolled to. On a phone the foot already ends the sheet's own scroll, where growth moves nothing: the card wraps
     the foot's Buy and the commission line under it, and a pill on the sheet's handle (phone.js badge), in the title's room and clear
     of its ×, brings it into view. No card floats on a phone: the sheet takes the full width, so a card beside it would have to sit
     over the model, and no hint shows on a touch screen either (hint.js). A phone's card that goes leaves its height and layout
     behind until the picker is next built, so a sheet scrolled to its end does not slide under the finger (Sol 01a1aa10).
     Counted: the offer seen (its words or the pill), each line's Buy seen, the pill's tap, the offer's close and click, beside the Buy
     click it always sent. */
  const OFFER_KEY = 'gen2-poly-offer';
  const offer = { retired: (() => { try { return !!localStorage.getItem(OFFER_KEY); } catch { return false; } })(), live: false };
  const retireOffer = (how) => {
    if (offer.retired) return;
    offer.retired = true; offer.live = false;
    stage.track('offer:polymaker:' + how);
    try { localStorage.setItem(OFFER_KEY, how); } catch { /* this page still remembers */ }
    if (floatCard) floatCard.hidden = true;   // a desktop's floating card goes at once,
    if (env.phone) env.phone.refresh();   // a phone's pill on the sheet's handle with its card
  };
  const seenOnce = new Set();
  const seenObs = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((es) => { for (const e of es) {
      // the observer also reports a node merely coming into view (Sol 01a1a995) and its first look at a node, whatever the ratio: a sliver is not seen
      if (!e.isIntersecting || e.intersectionRatio < 0.6) { if (!e.target.isConnected) seenObs.unobserve(e.target); continue; }   // a dropped node goes
      const n = e.target.dataset.seen; seenObs.unobserve(e.target);
      if (n && !seenOnce.has(n)) { seenOnce.add(n); stage.track(n); }
    } }, { threshold: 0.6 })
    : null;
  const seen = (node, name) => { if (seenObs && !seenOnce.has(name)) { node.dataset.seen = name; seenObs.observe(node); } return node; };
  /* SUPPORT FIRST, THE DISCOUNT SECOND (Joey, 2026-11-04, asked whether the offer would feel scummy: "I want the user to know about the
     deal but first feel like they would be helping the project first and foremost"; he took the title and the body below, "let's send
     it with the support first wording"). Shortened in his own words 2026-11-05 ("this feels a bit wordy"; "like purchasing this
     filament through this link helps support the Modulith project... rather than saying polymaker pays me"), and the no-pressure line
     dropped ("it's like you are trying to sell filament and then telling them nah you don't need it, i would omit that as it's pretty
     obvious they can select other materials and colors"). So the card says the support and the first-order 15%, and the commission is
     said once, by the line under the Buy (disclosureFor), which stays beside every Buy: under the foot's on a desktop, the card floating
     beside it; inside a phone's card, under the Buy the card wraps. "Supports the project" alone would not tell a buyer that the link
     earns money, and the line does. No pleading. */
  const OFFER_COPY = {
    title: 'Purchasing this filament through this link helps support the MODULITH project.',
    body: 'As a thank-you, your first Polymaker order is 15% off.',
    pill: 'Supports MODULITH',   // the discount is the card's to say; "Supports MODULITH · 15% off" squeezed the S23's sheet title to 25 px
    pillSays: 'Show the offer: buying this filament through this link helps support MODULITH, and your first Polymaker order is 15% off',
  };
  /* a Polymaker Buy names the shop's product (Joey's "Buy Polymaker <filament> →"), in the card and out of it alike, so closing the
     card never relabels a button: the colour's own words without the catalog's brand prefix, and PLA for Panchroma PLA, whose colours
     are bare colour names ("Black"); the other lines' colours carry their line's word already (PETG Black, Silk Black, Galaxy Black) */
  const polyBuyText = (label) => {
    const b = label ? FILAMENT_DB.find((x) => x.colors.some((c) => c.label === label)) : null;
    const c = b ? b.colors.find((x) => x.label === label) : null;
    if (!c) return 'Shop Polymaker filament →';   // no pick: the generic link, FILAMENT_DB[0]'s page
    const nm = c.name.replace(/\bPolymaker /g, '');   // a colour named for the brand ("Polymaker Teal") says it once
    return `Buy Polymaker ${b.line === 'Panchroma™ PLA' ? 'PLA ' : ''}${nm} →`;
  };
  /* A DESKTOP'S CARD, one for the page: shown while the foot's Buy is a live offer's (floatBuy) and there is room beside the picker
     (placeFloat). It follows the picker in the page's order, so the keyboard reaches its × from the foot; × puts the focus back on the
     foot's Buy */
  let floatBuy = null;
  // isPhone(): the same call that makes `phone`, which is made further down
  const floatCard = isPhone() ? null : el('div.glass', { id: 'ws-offer', role: 'group', 'aria-label': 'Supporting MODULITH', hidden: true }, [
    el('div.ohead', {}, [el('b', { text: OFFER_COPY.title }),
      el('button.ox', { type: 'button', title: 'Hide this offer', 'aria-label': 'Hide this offer', onclick: () => { const a = floatBuy; retireOffer('close'); if (a && a.isConnected) a.focus({ preventScroll: true }); } }, [icon('x', { size: 14 })])]),
    el('p.obody', { text: OFFER_COPY.body }),
    el('i.notch', { 'aria-hidden': 'true' }),
  ]);
  if (floatCard) { picker.after(floatCard); seen(floatCard.querySelector('.ohead'), 'offer:polymaker:shown'); }
  /* the foot's Buy, for a region's picker and a spool's alike: `pick` is what buyFilamentEvent names, `url` where it goes */
  function buyArea(url, text, pick) {
    const ev = stage.buyFilamentEvent(pick);
    const live = isPolymaker(url) && !offer.retired;
    offer.live = live;
    if (isPolymaker(url)) text = polyBuyText(pick && pick.name);
    const rel = isPaid(url) ? 'noopener sponsored' : 'noopener';
    const disc = el('span.disc', { text: disclosureFor([url]) });   // the one line under the Buy: Amazon's sentence or the Polymaker sentence
    const follow = () => {
      stage.track(ev);
      if (!live || offer.retired) return;
      retireOffer('click');   // a desktop's floating card goes with it, the Buy itself staying where it is
      // a phone's card gives way once the new tab has its click (moving the link inside its own click handler could cost the
      // navigation) and a keyboard's Enter left the focus on it, which a move would drop (Sol 01a1a995)
      if (env.phone) setTimeout(() => { const had = document.activeElement === a; dropCard(); if (had) a.focus({ preventScroll: true }); }, 0);
    };
    const a = el('a.buy', { href: url, target: '_blank', rel, text, onclick: follow });
    seen(a, ev.replace(/^buy:/, 'seen:'));
    const area = el('div.buyarea', {}, [a, disc]);
    if (!live) return area;
    if (!env.phone) { floatBuy = a; return area; }   // the card floats beside it (placeFloat, at renderAll's end)
    const head = el('div.ohead', {}, [el('b', { text: OFFER_COPY.title }),
      el('button.ox', { type: 'button', title: 'Hide this offer', 'aria-label': 'Hide this offer', onclick: () => { retireOffer('close'); dropCard(); a.focus({ preventScroll: true }); } }, [icon('x', { size: 14 })])]);
    const card = el('div.offer', { role: 'group', 'aria-label': 'Supporting MODULITH' }, [head, el('p.obody', { text: OFFER_COPY.body }), a, disc]);   // the commission line stays under the Buy
    seen(head, 'offer:polymaker:shown');
    /* the card goes, its room stays until the picker is next built: the foot keeps the card's height under the Buy and its line, which
       step out of it, and its layout (.held: the reset stays on its own row, not up where the card's × was), so a sheet scrolled to its end
       does not slide under the finger (Sol 01a1aa10: the reset rising to the Buy's row shortened the foot and the sheet slid 127 px) */
    function dropCard() {
      if (!card.isConnected) return;
      area.style.minHeight = area.offsetHeight + 'px'; area.classList.add('held'); card.replaceWith(a, disc);
    }
    area.replaceChildren(card);
    return area;
  }
  /* a phone's pill while the offer shows, on the sheet's handle, the sheet open or swiped down to it: a tap opens the sheet if it has
     to, scrolls it to its end, where the card is, and puts the focus on the card's Buy */
  const offerBadge = () => !offer.live || !env.phone ? null : seen(el('button.hbadge', { type: 'button', text: OFFER_COPY.pill, title: OFFER_COPY.pillSays.replace(/^Show the offer: b/, 'B'), 'aria-label': OFFER_COPY.pillSays, onclick: (e) => {
    e.stopPropagation();   // the handle's own click would open or close the sheet
    stage.track('offer:polymaker:jump');
    const go = () => {
      const c = picker.querySelector('.offer');
      if (!c) return;
      picker.scrollTo({ top: picker.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      c.querySelector('a.buy').focus({ preventScroll: true });
    };
    if (!picker.classList.contains('open')) { env.phone.open(picker); requestAnimationFrame(() => requestAnimationFrame(go)); } else go();
  } }), 'offer:polymaker:shown');
  /* `opener` (2026-12-21, Joey: "Escape closes the top thing, then focus returns to what opened it"): a function that finds the
     control the picker was opened from, asked when it closes, since every pick draws the panel again. It is given the spool
     being changed, whose heading has moved to its new filament by then. None (a part or a spool clicked in the picture): the
     focus is left alone, and so it is on a phone, where the sheet that opened it has stepped down. */
  function openPicker(key, scope = null, opener = null) { st.opener = opener; st.regionScope = scope || null; st.pickToken = (st.pickToken || 0) + 1; st.strips = false; st.key = key; st.swap = null; st.query = ''; st.mat = 'all'; renderAll(); if (env.phone) env.phone.open(picker); }   // the search and the material chip start afresh per region
  function closePicker() {
    if (st.form) { cancelAnimationFrame(st.form.raf); st.form = null; stage.endPreview?.(); }
    const opener = st.opener, was = st.swap;
    st.key = null; st.swap = null; st.strips = false; st.opener = null; renderAll();
    if (env.phone) env.phone.collapse(picker); else if (opener) opener(was)?.focus();
    if (st.scHintDue) { st.scHintDue = false; showcaseHint(); }
  }
  /* THE SPOOL'S FILAMENT, EVERYWHERE (Joey 2026-10-26: "what if i could select a spool and change it's color, and doing so
     would replace everything in the build that used that same color, kind of a handy feature"). A spool in the room is a
     colour (done.js onSpool); what the build prints in it is every filament picked in that colour and every region still
     in an instruction colour of it (filamentsInBuild; a label's stripe is not a region). The feet's TPU is its own: a
     spool of it lists TPU only and changes the feet only, and no other spool reaches the feet. */
  /* `only` (2026-12-07): a filament's NAME, from the panel's "Change everywhere", whose heading names one filament: then it is
     that filament alone, not another of the same colour and no unpicked region that merely shares it (Sol 01a253a8). A spool
     in the room passes none: a spool is a colour. */
  /* THE PARTS ARE REMEMBERED, NOT THE COLOR (2026-12-21; Joey: Mint to Cold White, then Wine, turned every white part of the
     build Wine. "The picker remembers the parts it opened with, and every later pick changes only those until it closes").
     The target was looked up again by its new filament after each pick, so the second pick took along whatever wore that
     filament already. `slots` are the palette's entries those parts wear at the opening, [null, key] the build's own and
     [unit, key] a unit's; every pick and the form's draft write those entries and no other (swapLook), and the words, the
     swatch and the Buy say what they wear now (swapNow). */
  function swapTarget(hex, only = null) {
    const h = String(hex).toLowerCase(), fc = stage.filamentsInBuild();
    const fil = fc.filaments.filter((f) => f.hex.toLowerCase() === h && (!only || f.name === only)), bare = only ? [] : fc.unpicked.filter((u) => !u.stripe && u.hex.toLowerCase() === h);
    // a label stripe's spool is the label palette's (the Labels workspace), not a Colors pick: never swapped from here
    const keys = [...new Set([...fil.flatMap((f) => f.keys), ...bare.map((u) => u.key)])].filter((k) => !/:STRIPE@/.test(k));
    if (!keys.length) return null;
    const feet = keys.every(isFeet), names = fil.map((f) => f.name), p = pal();
    const wearing = (o) => Object.entries(o || {}).filter(([k, c]) => c && names.includes(c.name) && (!customOf(c) || String(c.hex).toLowerCase() === h) && isFeet(k) === feet).map(([k]) => k);
    const own = [...new Set([...wearing(p.colors), ...bare.map((u) => u.key).filter((k) => isFeet(k) === feet)])];
    const slots = [...own.map((k) => [null, k]), ...Object.entries(p.over || {}).flatMap(([u, o]) => wearing(o).map((k) => [u, k]))];
    return { hex: h, names, slots, keys: keys.filter((k) => isFeet(k) === feet), feet, url: fil.length ? fil[0].url : null };
  }
  /* what the remembered parts wear now: after a pick, and after an Undo or a Redo while the picker is open */
  function swapNow(t) {
    const p = pal(), at = ([u, k]) => (p.on ? (u != null && (p.over[u] || {})[k]) || p.colors[k] || null : null);
    if (!t.slots.length) return;
    const worn = t.slots.map(at), first = worn.find(Boolean);
    t.names = [...new Set(worn.filter(Boolean).map((c) => c.name))];
    t.hex = String(first ? first.hex : stage.activeHex(t.slots[0][1])).toLowerCase();
    t.url = first ? first.url || null : null;
  }
  function openSwap(hex, only = null, opener = null) {
    const t = swapTarget(hex, only);
    if (!t) {
      const h = String(hex).toLowerCase(), fc = stage.filamentsInBuild();
      /* a spool that prints only label stripes is the LABEL PALETTE's (2026-10-28): its meaning's row opens in Labels, the
         spool's picker open, so the spool is changed where every stripe of that meaning takes it */
      const sp = fc.filaments.find((f) => f.hex.toLowerCase() === h && f.keys.some((k) => /:STRIPE@/.test(k)));
      const ms = sp ? [...new Set(sp.keys.map((k) => (/:STRIPE@([a-z-]+)$/.exec(k) || [])[1]).filter(Boolean))] : [];
      // one meaning: its row's picker; a spool two meanings share: the rows, none guessed (the palette says they share it)
      if (ms.length) { if (ctx.memo) ctx.memo.labelPalette = { pick: ms.length === 1 ? ms[0] : null }; ctx.switchTo('labels'); return; }
      // a stripe in a colour the palette does not hold (one the Label Studio has and the planner does not offer): its own
      if (fc.unpicked.some((u) => u.stripe && u.hex.toLowerCase() === h)) say('That spool prints the label stripes: their color is set on each label, in Labels.');
      return;
    }
    if (env.deselect) env.deselect();   // one selection at a time: a part picked on the model earlier gives way to the spool
    st.opener = opener; st.pickToken = (st.pickToken || 0) + 1; st.swap = t; st.key = null; st.strips = false; st.query = ''; st.mat = 'all'; renderAll(); if (env.phone) env.phone.open(picker);
  }
  if (env.spoolTap && new URLSearchParams(location.search).get('debug')) window.__GEN2_SPOOL_TAP__ = openSwap;   // the room's spool tap, for checks (done.js onSpool)
  /* the palette with a spool's parts in another filament (swapTo; the form's draft). A unit that an Undo took off the build
     while the picker was open gets no color of its own back */
  function swapLook(t, fil) {
    const p = pal(), colors = { ...p.colors }, over = Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, { ...o }]));
    for (const [u, k] of t.slots) {
      if (u == null) colors[k] = { ...fil };
      else if (over[u] || store.state.placed.some((x) => String(x.id) === u)) (over[u] || (over[u] = {}))[k] = { ...fil };
    }
    return { colors, over };
  }
  function swapTo(f, t = st.swap) {
    if (!t) return;
    const fil = { name: f.label || f.name, hex: f.hex, url: f.url, ...(f.custom ? { custom: f.custom } : {}) };
    store.flush();   // one undo step a pick: the store joins changes made within 350 ms, so two quick picks undid as one
    commitColors('color', () => stage.setPalette({ ...swapLook(t, fil), on: true }));
    store.flush();
    renderAll();   // the picker stays on the same parts, now in their new filament, for another try
  }
  /* THE LIST KEEPS ITS PLACE (Joey, 2026-11-23: "when you place a color the filament list scrolls to the top each time, which
     become annoying the larger the list grows"). A pick re-renders the picker, and its scroller is rebuilt with it (the brand
     list on a desktop, the strip panel's body; the sheet itself on a phone, emptied and refilled), so it came back at the top.
     The scroll is carried across a re-render; only opening the picker afresh (another region, spool or the strip panel, each
     through openPicker / openSwap / openStrips) starts it at the top, as before. */
  /* THE PART'S REGIONS, WHERE NO LIST NAMES THEM (Joey, 2026-12-09, of a Chevron faceplate's Change color on the Parts tab:
     "if i select a multi color print and i select change color i think i can only change the body color from the color menu
     rather than specify one of it's many colors?"). The Colors tab lists every region on its left; the Parts tab opens the
     picker on a part type's body and has no such list, so there (env.regionTabs) the picker offers the type's regions as
     tabs under its title: one per region of that type in this build, as Colors names them (Body, Face, Grip ...), and the
     Chevron strip colours as one more, the way Colors' list has its strips row under the Face. Strip colours 2..n are not
     tabs of their own: the Strips tab is where they are chosen. A type with one region shows no tabs.
     THE PART'S OWN REGIONS (the audit after, 2026-12-09): `openPicker(key, scope)` may name the regions one part wears
     (`scope.keys`) and whether it is a Chevron strip part (`scope.strips`); then the tabs are those alone, so an EdgeLabel
     faceplate shows Body / Grip, not the Face and Strips a Chevron door of the same type brings to the build. A pick on a
     tab still colours that region on every part of the type, as the title says. */
  function regionTabs(type, active) {
    if (!env.regionTabs || !type) return null;
    let keys = [];
    try { keys = stage.keysInBuild().filter((k) => k.type === type && !k.locked && !k.slot && !/^STRIPE@/.test(k.zone || '')); } catch { keys = []; }
    let SI = null;
    if (type === 'Faceplate' && stage.stripInfo) { try { SI = stage.stripInfo(); } catch { SI = null; } }
    let strips = !!(SI && SI.parts);
    const sc = st.regionScope;
    if (sc && Array.isArray(sc.keys)) { keys = keys.filter((k) => sc.keys.includes(k.key)); strips = strips && !!sc.strips; }
    if (keys.length + (strips ? 1 : 0) < 2) return null;
    const p = pal();
    const swOf = (key) => { const f = (p.on && p.colors[key]) || null; return el('i.sw' + finishClass(f && f.name), { style: swatchStyle(f && f.name, stage.activeHex ? stage.activeHex(key) : null), 'aria-hidden': 'true' }); };
    const go = (open) => { open(); const b = picker.querySelector('.rtabs button.on'); if (b) b.focus({ preventScroll: true }); };
    const tab = (label, sw, on, title, open) => el('button.seg.sm' + (on ? '.on' : ''), { type: 'button', title, 'aria-pressed': String(on), onclick: () => { if (!on) go(open); } }, [sw, el('span', { text: label })]);
    const tabs = keys.map((k) => tab(regionOf(k.key), swOf(k.key), active === k.key, `Pick the filament for the ${regionOf(k.key).toLowerCase()} of every ${typePlural(k.key).replace(/s$/, '')}`, () => openPicker(k.key, st.regionScope)));
    if (strips) tabs.push(tab('Strips', el('span.sws', { 'aria-hidden': 'true' }, SI.slots.slice(0, 3).map((f) => el('i.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }))), active === 'strips', 'Strip colors: one color, two-tone or a mix of up to 9', () => openStrips()));
    return el('div.track.rtabs', { role: 'group', 'aria-label': 'Part of it to color' }, tabs);
  }
  function renderPicker() {
    // the same opening as the last render drew (no openPicker / openSwap / openStrips since): its scroll carries over
    const same = st.pickToken === st.pickDrawn;
    const at = { picker: picker.scrollTop, brands: picker.querySelector('.brands')?.scrollTop || 0, sbody: picker.querySelector('.sbody')?.scrollTop || 0 };
    renderPickerBody();
    st.pickDrawn = st.pickToken;
    if (!same || picker.hidden) return;
    const b = picker.querySelector('.brands'), sb = picker.querySelector('.sbody');
    if (sb) sb.scrollTop = at.sbody; else if (b) b.scrollTop = at.brands;
    picker.scrollTop = at.picker;
  }
  function renderPickerBody() {
    // the form belongs to the opening it was opened in: another region, spool or the strip panel closes it
    if (st.form && st.form.token !== st.pickToken) { cancelAnimationFrame(st.form.raf); st.form = null; stage.endPreview?.(); }
    // the form is built once and kept: while it is up a re-render leaves it exactly as it is (a half-typed name, the focus)
    if (st.form && !picker.hidden && picker.firstElementChild === st.form.ui.node) return;
    picker.replaceChildren();
    picker.classList.toggle('forming', !!st.form);
    const key = st.key, swap = st.swap;
    if (swap) swapNow(swap);
    // the spool whose picker this is, lit in the room; and a region's row picked, the spool it prints in (Astra's review,
    // brought by Joey 2026-10-28: "selecting its row could also briefly highlight the corresponding spool")
    if (env.selectSpool) env.selectSpool(swap ? swap.hex : key && stage.activeHex ? stage.activeHex(key) : null);
    offer.live = false; floatBuy = null;   // the foot's buyArea says again whether the offer shows
    if (!key && !swap && !st.strips) { picker.hidden = true; st.offerFor = null; return; }
    // another tab may have retired it since this page loaded: each opening (another region, another spool) reads the browser's word
    // again, once, so no pick inside an opening takes the card away unasked
    const opening = st.strips ? 'strips' : key ? 'key:' + key : 'spool:' + swap.hex;
    if (opening !== st.offerFor) {
      st.offerFor = opening;
      if (!offer.retired) { try { if (localStorage.getItem(OFFER_KEY)) offer.retired = true; } catch { /* storage that throws keeps this page's word */ } }
    }
    picker.hidden = false;
    if (st.form) { picker.appendChild(st.form.ui.node); return; }
    if (st.strips) { renderStrips(); return; }
    if (swap) { renderSwap(swap); return; }
    const keys = stage.keysInBuild(); const k = keys.find((x) => x.key === key); const count = k ? k.count : 0; const own = k ? k.own : 0;
    const uid = unitOfSel(); if (uid == null) st.scope = 'all';
    const unitPick = uid != null ? (pal().on && pal().over[uid] && pal().over[uid][key]) || null : null;
    const w = st.scope === 'unit' ? (unitPick || null) : worn(key);   // what the chosen scope is wearing
    const scopeText = st.scope === 'unit' ? `This ${unitWord()} only${unitNo()}` : `All ${typePlural(key)} · ${count}`;
    /* THE MATERIAL CHIPS (Joey, 2026-10-23: "should we also have a way to filter by material type when applicable?"): one
       chip per material the region's lines offer, All first and pressed; no row when they offer one material only (the
       feet's TPU). A chip narrows the brand groups and the In this build row, combines with the search, holds through a
       pick's re-render and starts at All when a picker opens (openPicker). Buttons with aria-pressed: the keyboard reaches
       them; app.css .mrow puts 8 px between them and scrolls the row sideways on the phone */
    const offered = FILAMENT_DB.filter((b) => /TPU/.test(b.line) === isFeet(key));   // TPU for the feet, and only for the feet
    const mats = materialsIn(offered);
    const matRow = mats.length >= 2 ? el('div.mrow', { role: 'group', 'aria-label': 'Material' }, ['all', ...mats].map((m) => el('button.mchip', { 'data-mat': m, title: m === 'all' ? 'Every material' : m === 'TPU' ? 'TPU only: the flexible filament' : `${m} only`, onclick: () => { if (st.mat === m) return; st.mat = m; syncMats(); renderBrands(); } }, [m === 'all' ? null : el('i.mat-dot.' + m.toLowerCase()), m === 'all' ? 'All' : m]))) : null;
    // the pressed state is set on the chips in place, never by rebuilding them: a rebuilt row drops the keyboard's focus to the document (Terra 01a16a51)
    const syncMats = () => { if (matRow) for (const b of matRow.children) { const on = b.dataset.mat === st.mat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); } };
    syncMats();
    picker.append(...[
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: regionOf(key) }), ` · ${scopeText}`]), el('button.x', { title: 'Close', 'aria-label': 'Close the picker', onclick: closePicker }, [icon('x', { size: 16 })])]),
      regionTabs(key.split(':')[0], key),
      el('div.track.seg2', { role: 'group', 'aria-label': 'Apply to' }, [
        el('button.seg' + (st.scope === 'all' ? '.on' : ''), { text: `All ${typePlural(key)} · ${count}`, onclick: () => { st.scope = 'all'; renderAll(); } }),
        el('button.seg' + (st.scope === 'unit' ? '.on' : ''), { text: uid != null ? `This ${unitWord()} only` : 'This unit only', disabled: uid == null, title: uid == null ? 'Click a part of a unit on the model first' : `Only unit ${unitNo().replace(/[() ]|unit /g, '')} keeps this pick; the other ${typePlural(key)} follow the build color`, onclick: () => { st.scope = 'unit'; renderAll(); } }),
      ]),
      st.scope === 'unit' ? el('p.note', { text: unitPick ? `This ${unitWord()} wears its own ${regionOf(key).toLowerCase()} color. The build color for ${typePlural(key)} is ${worn(key) ? short(worn(key).name) : 'the instruction color'}.` : `Picks here color this ${unitWord()} alone; the build color stays for the others.` }) : (own ? el('p.note', { text: `${n(own, 'unit')} keep${own === 1 ? 's' : ''} ${own === 1 ? 'its' : 'their'} own color for this region; the build color applies to the rest.` }) : null),
      // the search and the chips: one row on a phone, stacked on a desktop (app.css .find)
      el('div.find', {}, [el('input.search', { type: 'search', placeholder: searchWords(isFeet(key)), value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } }), matRow].filter(Boolean)),
      isFeet(key) ? el('p.note.feet', { text: 'Feet print in TPU, the flexible filament, so only TPU is listed. PolyFlex TPU95 Black is the default.' }) : null,
    ].filter(Boolean));   // append(null) writes the word "null" (it showed under the scope switch, 2026-10-17)
    const brands = el('div.brands');
    picker.appendChild(brands);
    /* for the form: the color to start from, the button's words, and the look with a draft on what this picker changes */
    const pr = plateRow(key);   // the finish this part prints on: the list's last row, scrolling with it
    const unitScope = st.scope === 'unit' && uid != null;
    const ownForm = { hex: stage.activeHex ? stage.activeHex(key) : null, perMove: !unitScope,
      useLabel: unitScope ? `Save and use on this ${unitWord()}` : `Save and use on all ${typePlural(key)}`,
      draft: (entry) => { const p = pal(); return unitScope ? { colors: p.on ? p.colors : {}, over: { ...(p.on ? p.over : {}), [uid]: { ...((p.on && p.over[uid]) || {}), [key]: entry } } } : { colors: { ...(p.on ? p.colors : {}), [key]: entry }, over: p.on ? p.over : {} }; } };
    const renderBrands = () => fillBrands(brands, { tpu: isFeet(key), active: w ? w.name : null, onPick: (f) => pick(key, f), mat: st.mat, own: ownForm, tail: pr });
    renderBrands();
    const buyUrl = w ? (w.url || (byLabel.get(w.name) || {}).url) : FILAMENT_DB[0].url;   // a catalog color that came without its link (a shared look) buys at the catalog's page
    picker.appendChild(el('div.foot', {}, [
      // a filament with no shop page (one of the visitor's own, or an uploaded color without a link) has nothing to buy here
      w && !buyUrl ? el('span.nobuy', { text: customOf(w) ? 'Your own filament' : 'No shop link for this color' }) : buyArea(buyUrl, w ? `Buy ${short(w.name)} →` : 'Shop filament →', w),
      el('div.resets', {}, st.scope === 'unit'
        ? [el('button.key.sm', { text: 'Use build color', title: `Drop this ${unitWord()}’s own ${regionOf(key).toLowerCase()} color · it follows the build again`, disabled: !unitPick, onclick: () => commitColors('color-unit', () => stage.setOverride(uid, key, null)) })]
        : [el('button.key.sm', { text: isFeet(key) ? 'Reset to TPU95 Black' : 'Reset to instruction color', title: isFeet(key) ? 'Every foot back to PolyFlex TPU95 Black, own colors included' : `Every ${typePlural(key).replace(/s$/, '')} ${regionOf(key).toLowerCase()} back to the kit’s color, own colors included`, disabled: isFeet(key) ? !!w && w.name === 'Polymaker PolyFlex TPU95 Black' && !own : !w && !own, onclick: () => commitColors('color', () => { stage.setColor(key, null); if (own) stage.clearOverrides(null, key); }) })]),
    ]));
  }

  /* the filaments to pick from: those already in this build, then every brand's, TPU for the feet and only for them;
     `active` the one worn now, `onPick` what a swatch does, `mat` the material chip's (the region picker's; 'all' else) */
  /* ---------------- a filament of the visitor's own: the form (2026-12-08) ----------------
     It opens in the filament list's own place, like the strip panel: Back returns to the list where it was scrolled. The
     form is built ONCE per opening and kept (a re-render of the picker puts the same node back), so a store change while
     it is up never empties a half-typed name. The draft shows on the model through previewPalette, which is never saved and
     never enters the history; every way out ends it. */
  const myWhy = (why) => ({ name: 'You already have a filament with that name.', catalog: 'That name is in the built-in list.', full: `My filaments holds ${MY_MAX}. Delete one to add another.`,
    storage: 'This browser would not save it to My filaments.', gone: 'That filament is no longer in My filaments.', invalid: 'Give it a name and a color.', nothing: 'Nothing to undo.' }[why] || 'That did not work.');
  const catalogLabelOf = (name) => { const k = String(name).trim().toLowerCase(); for (const b of FILAMENT_DB) for (const c of b.colors) if (c.label.toLowerCase() === k) return c; return null; };
  const entryOfFields = (f) => ({ name: f.name, hex: f.hex, custom: { v: 1, material: f.material, sheen: f.sheen, ...(f.flake ? { flake: f.flake } : {}) } });
  /* the look with `entry` on what the form was opened for (own.draft), or with every part that wears `was` wearing it (an edit) */
  function draftLook(form, entry) {
    const p = pal();
    if (form.was) {
      const hit = (c) => wearsItem(c, form.was);
      const map = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, c]) => [k, hit(c) ? { ...entry } : c]));
      return { colors: map(p.colors), over: Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, map(o)])) };
    }
    return form.own.draft ? form.own.draft(entry) : null;
  }
  /* does this palette entry wear this list item, the same in EVERY field? A build's copy that an earlier edit left behind (the
     same name and color, another finish or material) is its own filament and is not taken along (Sol 01a2561c) */
  const wearsItem = (c, it) => { const m = c && customOf(c); return !!m && c.name === it.name && String(c.hex).toLowerCase() === it.hex && m.material === it.material && m.sheen === it.sheen && (m.flake || '') === (it.flake || ''); };
  /* THE LIST'S UNDO AND THE BUILD'S UNDO ARE ONE ACTION after an edit that took this build's parts along (st.editLink, kept
     while the page is open): Undo in My filaments also puts those parts back, as one undo step of the build; the build's
     own Undo of that step also puts the list back. So the list and the parts never disagree about that edit. */
  function relink(from, to) {
    const p = pal(), swap = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, c]) => [k, wearsItem(c, from) ? toEntry(to) : c]));
    if (!usesOf(from)) return;
    commitColors('scheme', () => stage.setPalette({ colors: swap(p.colors), over: Object.fromEntries(Object.entries(p.over || {}).map(([u, o]) => [u, swap(o)])), on: true }));
  }
  /* the parts this tab can take along: Colors regions. A label stripe's spool is the Labels tab's (the record's label palette),
     so it is not counted in "the N parts" and not promised (Terra 01a2575d) */
  const everyWorn = () => { const fc = stage.filamentsInBuild(); return [...fc.filaments, ...(fc.shown ? fc.shown.filaments : [])]; };   // and what only the shown parts wear (a K-cup): no filament of the build, but a color an edit takes along
  const usesOf = (it) => everyWorn().filter((f) => wearsItem(f, it)).reduce((s, f) => s + f.keys.filter((k) => !/:STRIPE@/.test(k)).length, 0);
  function openForm({ tpu, onPick, own = {}, id = null }) {
    const item = id ? readLibrary(storage()).items.find((it) => it.id === id) : null;
    if (id && !item) { say(myWhy('gone')); return; }
    const form = { token: st.pickToken, tpu, onPick, own, id, was: item ? { ...item } : null, scroll: picker.querySelector('.brands')?.scrollTop || 0, sheet: picker.scrollTop, raf: 0, ui: null };
    const also = item ? usesOf(item) : 0;
    form.ui = filamentForm({
      title: item ? 'Edit filament' : 'Add your own filament', editing: !!item, also, feet: tpu, icon, word: (hex) => colourWord(hex),
      initial: item || { hex: own.hex || '#2e8fdc', material: tpu ? 'TPU' : 'PLA' },
      useLabel: item ? null : own.useLabel || null,
      problem: (name) => {
        const cat = catalogLabelOf(name);
        if (cat) return { text: 'That name is in the built-in list.', action: (/TPU/.test((FILAMENT_DB.find((b) => b.colors.includes(cat)) || {}).line || '') === tpu) ? { label: 'Use that one', run: () => { closeForm(); onPick(cat); } } : null };
        return refusal(readLibrary(storage()).items, { name, hex: '#000000' }, id) === 'name' ? { text: myWhy('name') } : null;
      },
      onPreview: (fields, commit) => {
        // a unit's own pick is a cloned material per color: shown when a drag ends, not on every move of it
        if (!commit && own.perMove === false) return;
        cancelAnimationFrame(form.raf);
        form.raf = requestAnimationFrame(() => { if (st.form !== form) return; const look = draftLook(form, entryOfFields({ ...fields, name: fields.name || 'New filament' })); if (look) stage.previewPalette(look); });
      },
      onSave: (fields, { use, also: alsoOn }) => {
        const entry = entryOfFields(fields);
        if (item) {
          const r = updateItem(storage(), id, fields);
          if (!r.ok) return myWhy(r.why);
          closeForm();
          // the parts of THIS build that wore it take the whole edited filament, as one undo step; other builds are never touched
          if (alsoOn && also) {
            commitColors('scheme', () => { const look = draftLook(form, entry); stage.setPalette({ ...look, on: true }); });
            // ONE UNDO FOR BOTH: this edit changed the list and the build together, so undoing either puts both back (editLink)
            st.editLink = { rev: r.lib.rev, was: { ...item }, now: { ...r.item } };
          } else st.editLink = null;
          stage.track('colors:custom:edit'); say(`${fields.name} saved.`);
          return null;
        }
        const r = addItem(storage(), fields);
        if (!r.ok && !(r.why === 'storage' && use)) return myWhy(r.why);
        if (r.ok) { try { navigator.storage?.persist?.(); } catch { /* best effort: nothing depends on it */ } }
        closeForm();
        stage.track('colors:custom:save');
        stage.track('colors:custom:finish:' + ([fields.sheen === 'silk' ? 'silk' : '', fields.flake ? 'glitter' : ''].filter(Boolean).join('-') || 'none'));
        if (use) { onPick({ label: entry.name, hex: entry.hex, custom: entry.custom }); stage.track('colors:custom:apply'); }
        // the filament travels in the build's own palette and link either way, so a refused save still uses it
        say(r.ok ? `${fields.name} saved to My filaments.` : 'Used in this build. This browser would not save it to My filaments.');
        return null;
      },
      onBack: () => closeForm(),
    });
    st.form = form; st.mineMenu = null;
    stage.track(item ? 'colors:custom:open:edit' : 'colors:custom:open');
    renderAll();
    if (env.phone) env.phone.refresh?.();
    form.ui.focus();
  }
  function closeForm() {
    const form = st.form; if (!form) return;
    cancelAnimationFrame(form.raf);
    st.form = null; stage.endPreview?.(); renderAll();
    const b = picker.querySelector('.brands'); if (b) b.scrollTop = form.scroll;
    picker.scrollTop = form.sheet;
    picker.querySelector('.addown')?.focus({ preventScroll: true });
  }

  /* `tail` (2026-12-08, Joey: "let Printed on scroll with the list"): a node that ends the list and scrolls with it - the
     region picker's "Printed on" row. Pinned under the list it took about a third of the picker's height from the filaments,
     and with My filaments above them one brand row was left in view on a 900 px window. */
  function fillBrands(brands, { tpu, active, onPick, mat = 'all', own = {}, tail = null }) {
    brands.replaceChildren();
    const q2 = st.query.trim().toLowerCase();
    const p = pal();
    /* MY FILAMENTS, FIRST (2026-12-08; state/my-filaments.js): the filaments the visitor added, and the ONE door to the form
       (Joey: "we only need it once"): a dashed + tile, always there. A saved filament picks like any swatch; its ⋯ (shown on
       hover or focus; a long press or a right click opens it too) gives Edit, Duplicate and Delete. Delete does not ask: the
       line under the group says what went and offers Undo, and it is there again whenever the list opens, until the next
       change to My filaments. The search and the material chip narrow the group as they narrow a brand; a TPU of the
       visitor's own lists for the feet and only there. */
    if (st.mineUp && st.mineUp.token !== st.pickToken) st.mineUp = null;   // an upload's summary belongs to the list it was opened in
    const lib = readLibrary(storage());
    const mineAll = lib.items.filter((it) => (it.material === 'TPU') === tpu);
    const mine = mineAll.filter((it) => (!q2 || it.name.toLowerCase().includes(q2)) && (mat === 'all' || it.material === mat));
    const redraw = (focus) => { fillBrands(brands, { tpu, active, onPick, mat, own, tail }); if (focus) brands.querySelector(focus)?.focus({ preventScroll: true }); };
    /* Download and Upload stay on the title line at all times (a browser never says whether a download was kept, so a
       cancelled one is one click to repeat). The file holds the whole list; a saved build file holds only what that build wears. */
    const download = (focus) => {
      const now = readLibrary(storage()); if (!now.items.length) return;
      const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(exportFile(now), null, 2)], { type: 'application/json' })), download: FILE_NAME });
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      markExported(storage(), now.rev); stage.track('colors:custom:download'); redraw(focus);
    };
    const upload = () => {
      const input = el('input', { type: 'file', accept: '.json,application/json' });
      input.addEventListener('change', async () => {
        const f = input.files[0]; if (!f) return;
        if (f.size > FILE_MAX) { say('That file is too large to be a filaments file.'); return; }
        let text = ''; try { text = await f.text(); } catch { say('That file could not be read.'); return; }
        const plan = planImport(readLibrary(storage()), text);
        if (!plan.ok) { say(plan.why === 'size' ? 'That file is too large to be a filaments file.' : 'That is not a filaments file. Download makes one.'); return; }
        st.mineUp = { plan, replace: new Set(), file: f.name, token: st.pickToken }; st.mineMenu = null; redraw('.mineup .key');
      });
      input.click();
    };
    brands.appendChild(el('div.bhead.minehead', {}, [
      el('span', {}, ['My filaments', mineAll.length ? el('i', { text: ` · ${mineAll.length}` }) : null].filter(Boolean)),
      el('span.minefile', {}, [
        el('button.key.sm.minedl', { type: 'button', disabled: !lib.items.length, title: lib.items.length ? `Download your ${n(lib.items.length, 'filament')} as a file, to keep or move to another browser` : 'Nothing to download yet', 'aria-label': 'Download my filaments', onclick: () => download('.minedl') }, [icon('download-simple', { size: 14 })]),
        el('button.key.sm.mineul', { type: 'button', title: 'Upload a filaments file you downloaded here', 'aria-label': 'Upload my filaments', onclick: upload }, [icon('upload-simple', { size: 14 })]),
      ]),
    ]));
    brands.appendChild(el('div.swatches.mineline', {}, [
      el('button.sw.addown', { type: 'button', title: 'Add your own filament', 'aria-label': 'Add your own filament', onclick: () => openForm({ tpu, onPick, own }) }, [icon('plus', { size: 14 })]),
      ...mine.map((it) => {
        const e = toEntry(it), menu = () => { st.mineMenu = st.mineMenu === it.id ? null : it.id; redraw(st.mineMenu ? '.minemenu button' : `.minemore[data-id="${it.id}"]`); };
        return el('span.mine', {}, [
          el('button.sw' + (active === it.name ? '.active' : '') + finishClass(e), { type: 'button', style: swatchStyle(e, it.hex), title: `${it.name} · ${it.material} · added by you`, 'aria-label': it.name, onclick: () => onPick({ label: it.name, hex: it.hex, custom: e.custom }), oncontextmenu: (ev) => { ev.preventDefault(); menu(); } }),
          el('button.minemore', { type: 'button', 'data-id': it.id, title: `Edit, duplicate or delete ${it.name}`, 'aria-label': `Edit, duplicate or delete ${it.name}`, 'aria-expanded': String(st.mineMenu === it.id), onclick: menu }, ['⋯']),
        ]);
      }),
    ]));
    if (!lib.items.length) brands.appendChild(el('p.note.minehint', { text: 'Don’t see your filament? Add your own.' }));
    /* THE UPLOAD, BEFORE IT IS WRITTEN: one summary of what the file would do, a choice for each filament that differs from
       one of the same name here, and a button that says what will happen. Cancel changes nothing. */
    if (st.mineUp) {
      const up = st.mineUp, out = importOutcome(lib.items, up.plan, up.replace);
      const parts = [up.plan.fresh.length ? `${up.plan.fresh.length} new` : null, up.plan.same ? `${up.plan.same} already here` : null, up.plan.differs.length ? `${up.plan.differs.length} ${up.plan.differs.length === 1 ? 'differs' : 'differ'}` : null].filter(Boolean);
      const total = out.added + out.replaced + out.left;
      const does = !total ? null : out.left ? `Add ${out.added} of ${out.added + out.left}${out.replaced ? `, replace ${out.replaced}` : ''}` : out.replaced ? (out.added ? `Add ${out.added}, replace ${out.replaced}` : `Replace ${out.replaced}`) : `Add ${n(out.added, 'filament')}`;
      const done = () => { st.mineUp = null; };
      brands.appendChild(el('div.mineup', { role: 'group', 'aria-label': 'Upload my filaments' }, [
        el('b', { text: parts.length ? parts.join(' · ') : 'No filaments in that file.' }),
        ...up.plan.differs.map((f) => { const on = up.replace.has(f.name.toLowerCase()); const set = (v) => { up.replace[v ? 'add' : 'delete'](f.name.toLowerCase()); redraw(`.mineup [data-name="${CSS.escape(f.name)}"] [aria-pressed="true"]`); };
          return el('div.updiff', { 'data-name': f.name }, [
            el('span.upname', {}, [el('i.sw' + finishClass({ name: f.name, custom: toEntry(f).custom }), { style: swatchStyle({ name: f.name, custom: toEntry(f).custom }, f.hex), 'aria-hidden': 'true' }), f.name]),
            el('span.track.seg2', { role: 'group', 'aria-label': `${f.name} is here already, and differs` }, [
              el('button.seg.sm' + (on ? '' : '.on'), { type: 'button', text: 'Keep both', 'aria-pressed': String(!on), title: 'Keep yours and add the file’s as a second one, numbered (2)', onclick: () => set(false) }),
              el('button.seg.sm' + (on ? '.on' : ''), { type: 'button', text: 'Replace', 'aria-pressed': String(on), title: 'Yours takes the file’s color, material and finish', onclick: () => set(true) }),
            ]),
          ]); }),
        out.left ? el('p.note', { text: `My filaments holds ${MY_MAX}. ${out.left} of these will not fit.` }) : null,
        up.plan.catalog.length ? el('p.note', { text: `${up.plan.catalog.length === 1 ? '1 is' : `${up.plan.catalog.length} are`} in the built-in list already and ${up.plan.catalog.length === 1 ? 'is' : 'are'} left out: ${up.plan.catalog.slice(0, 4).join(', ')}${up.plan.catalog.length > 4 ? '…' : ''}.` }) : null,
        up.plan.skipped ? el('p.note', { text: `${up.plan.skipped} could not be read and ${up.plan.skipped === 1 ? 'is' : 'are'} left out.` }) : null,
        el('div.upacts', {}, [
          does ? el('button.key.sm.primary', { type: 'button', text: does, onclick: () => { const r = applyImport(storage(), up.plan, [...up.replace]); done(); if (!r.ok) say(myWhy(r.why)); else stage.track('colors:custom:upload'); redraw(r.ok ? '.mineundo button' : '.mineul'); } }) : null,
          el('button.key.sm', { type: 'button', text: does ? 'Cancel' : 'Close', onclick: () => { done(); redraw('.mineul'); } }),
        ].filter(Boolean)),
      ].filter(Boolean)));
    }
    /* THE REMINDER: while the list has changes no file holds. Never a pop-up, never on a timer; Download or Dismiss puts it
       away until the next change. Nothing here claims a backup exists. */
    if (needsBackup(lib) && !st.mineUp) brands.appendChild(el('p.note.minebackup', {}, [
      'Saved in this browser only. Download your filaments so a cleared browser doesn’t lose them. A saved build file keeps only the filaments that build uses. ',
      el('button.link', { type: 'button', text: 'Download', onclick: () => download('.minedl') }), ' ',
      el('button.link.quiet', { type: 'button', text: 'Dismiss', title: 'Hide this until My filaments changes again', onclick: () => { dismissReminder(storage()); redraw('.addown'); } }),
    ]));
    const menuOf = st.mineMenu ? mine.find((it) => it.id === st.mineMenu) : null;
    if (menuOf) {
      brands.appendChild(el('div.minemenu', { role: 'group', 'aria-label': menuOf.name }, [
        el('b', { text: menuOf.name }),
        el('button.key.sm', { type: 'button', onclick: () => { st.mineMenu = null; openForm({ tpu, onPick, own, id: menuOf.id }); } }, [icon('pencil-simple', { size: 14 }), 'Edit']),
        el('button.key.sm', { type: 'button', onclick: () => { const r = duplicateItem(storage(), menuOf.id); st.mineMenu = null; if (!r.ok) say(myWhy(r.why)); redraw('.mineline .mine .sw'); } }, [icon('copy', { size: 14 }), 'Duplicate']),
        el('button.key.sm', { type: 'button', onclick: () => { const r = removeItem(storage(), menuOf.id); st.mineMenu = null; if (!r.ok) say(myWhy(r.why)); else stage.track('colors:custom:delete'); redraw('.mineundo button'); } }, [icon('trash', { size: 14 }), 'Delete']),
      ]));
    }
    if (lib.last) {
      const uses = everyWorn().filter((f) => f.custom && f.name === lib.last.name).reduce((s, f) => s + f.keys.length, 0);
      const text = lib.last.kind === 'delete' ? `${lib.last.name} deleted.${uses ? ` The ${n(uses, 'part')} that ${uses === 1 ? 'uses' : 'use'} it ${uses === 1 ? 'keeps its' : 'keep their'} color.` : ''}`
        : lib.last.kind === 'edit' ? `${lib.last.name} changed.` : `Added ${lib.last.added}, replaced ${lib.last.replaced}.`;
      brands.appendChild(el('p.note.mineundo', { role: 'status' }, [text, ' ', el('button.link', { type: 'button', text: 'Undo', title: 'Put My filaments back as it was before that change', onclick: () => { const link = st.editLink && st.editLink.rev === lib.rev ? st.editLink : null; const r = undoLast(storage()); if (!r.ok) say(myWhy(r.why)); else if (link) relink(link.now, link.was); st.editLink = null; redraw('.addown'); } })]));
    }

    const seen = new Map(); for (const c of Object.values(p.colors)) if (c && c.name && c.hex && !seen.has(c.name)) seen.set(c.name, c);
    const isTpuFil = (c) => TPU_LABELS.has(c.name) || materialOf(c) === 'TPU';   // a TPU of the visitor's own is TPU too
    const inBuild = [...seen.values()].filter((c) => (!q2 || c.name.toLowerCase().includes(q2)) && isTpuFil(c) === tpu && (mat === 'all' || (materialOf(c) || materialOfName(c.name)) === mat));
    if (inBuild.length) {
      brands.appendChild(el('div.bhead', { text: 'In this build' }));
      brands.appendChild(el('div.swatches', {}, inBuild.map((c) => el('button.sw' + (active === c.name ? '.active' : '') + finishClass(c), { style: swatchStyle(c, c.hex), title: `${c.name} · already in this build`, 'aria-label': c.name, onclick: () => onPick({ label: c.name, hex: c.hex, url: c.url, custom: c.custom }) }))));
    }
    /* A FILAMENT THAT CAME WITH THE BUILD (a shared link, a file, a cleared browser): it is the build's own copy and not in
       this browser's list. One line each offers to keep it; a name the list already has in another color is kept beside it as "(2)". */
    for (const c of inBuild.filter((x) => customOf(x) && !holds(lib, x)).slice(0, 3)) {
      brands.appendChild(el('p.note.minekeep', {}, [`${c.name} came with this build. `, el('button.link', { type: 'button', text: 'Save to my filaments', onclick: () => {
        const f = fromEntry(c); if (!f) return;
        let r = addItem(storage(), f);
        if (!r.ok && r.why === 'name') r = addItem(storage(), { ...f, name: freeName(f.name, readLibrary(storage()).items.map((it) => it.name), true) });
        if (r.ok) stage.track('colors:custom:import');
        say(r.ok ? `${r.item.name} saved to My filaments.` : myWhy(r.why)); redraw('.mineline .mine .sw');
      } })]));
    }
    let any = inBuild.length > 0;
    /* THE BRANDS, ONE ROW EACH, CLOSED (2026-12-07; colors/materials.js brandRows): the pinned brand first and the rest A to
       Z, a closed row showing six of its colours, its filament types as small headings inside it. The list was every
       product line open at once: 216 swatches in one scroll for a case, and a customer still saw "only a couple options".
       Closed rows put every brand on screen; "Show all colors" is the old list in one click, so nothing is further away
       than that. The brand of the filament the part wears starts open. A search opens what it matches, as before.
       ?brands=open starts them all open (the list as it was: the comparison arm, and the suite's default). */
    const lines = filterByMaterial(FILAMENT_DB.filter((b) => /TPU/.test(b.line) === tpu), mat).map((b) => (q2 ? { ...b, colors: b.colors.filter((f) => `${b.brand} ${b.line} ${f.label}`.toLowerCase().includes(q2)) } : b)).filter((b) => b.colors.length);
    const rows = brandRows(lines);
    const wornBrand = active ? (FILAMENT_DB.find((b) => b.colors.some((c) => c.label === active)) || {}).brand : null;
    /* the rows the visitor opened and closed are kept while the page is open, across pickers; but each picker, opened afresh,
       shows the brand of the filament ITS part wears, whatever was closed before (Sol 01a253d0: a kept set hid the worn
       filament of the next part). Closing it again in this opening holds. */
    if (st.brandsOpen && wornBrand && st.brandsFor !== st.pickToken) st.brandsOpen.add(wornBrand);
    st.brandsFor = st.pickToken;
    const isOpen = (r) => (q2 || rows.length === 1 ? true : st.brandsOpen ? st.brandsOpen.has(r.brand) : BRANDS_OPEN || r.brand === wornBrand);   // a list of one brand (the feet's TPU) is simply open
    const again = () => fillBrands(brands, { tpu, active, onPick, mat, own, tail });
    if (rows.length > 1 && !q2) {
      const allOpen = rows.every(isOpen);
      brands.appendChild(el('div.bhead.ball', {}, [
        el('span', { text: 'Brands' }),
        el('button.key.sm.showall', { text: allOpen ? 'Close all' : 'Show all colors', title: allOpen ? 'Close every brand' : `Open every brand: all ${rows.reduce((n, r) => n + r.count, 0)} colors in one list`, 'aria-pressed': String(allOpen), onclick: () => { st.brandsOpen = new Set(allOpen ? [] : rows.map((r) => r.brand)); again(); brands.querySelector('.showall')?.focus({ preventScroll: true }); } }),
      ]));
    }
    for (const r of rows) {
      any = true;
      const open = isOpen(r);
      brands.appendChild(el('button.bhead.toggle.brand', { 'aria-expanded': String(open), 'data-brand': r.brand, title: `${r.brand} · ${n(r.count, 'color')}`, onclick: () => {
        if (!st.brandsOpen) st.brandsOpen = new Set(rows.filter(isOpen).map((x) => x.brand));
        st.brandsOpen[st.brandsOpen.has(r.brand) ? 'delete' : 'add'](r.brand); again();
        [...brands.querySelectorAll('.bhead.brand')].find((x) => x.dataset.brand === r.brand)?.focus({ preventScroll: true });
      } }, [
        el('span.bname', {}, [r.brand, el('i', { text: ` · ${r.count}` }), el('span.mats', {}, r.materials.map((m) => el('span.mat.' + m.toLowerCase(), { text: m, title: m === 'TPU' ? 'TPU: flexible, for the feet' : m })))]),
        open ? null : el('span.bchips', { 'aria-hidden': 'true' }, brandChips(r).map((f) => el('i' + finishClass(f.label).replace(/\.glitter.*$/, ''), { style: `background:${f.hex}` }))),
        el('span.chev', { text: open ? '▾' : '▸' }),
      ].filter(Boolean)));
      if (!open) continue;
      for (const ty of r.types) {
        if (r.types.length > 1) brands.appendChild(el('div.thead', {}, [ty.type, el('i', { text: ` · ${ty.colors.length}` })]));
        brands.appendChild(el('div.swatches', {}, ty.colors.map((f) => el('button.sw' + (active === f.label ? '.active' : '') + (f.pick ? '.pick' : '') + finishClass(f.label), { style: swatchStyle(f.label, f.hex), title: f.label + (f.pick ? (f.pickNote || ' · ★ Used by Jerrari') : ''), 'aria-label': f.label, onclick: () => onPick(f) }))));
      }
    }
    if (!any) brands.appendChild(el('p.note', { text: 'No filaments match.' }));
    if (tail) brands.appendChild(tail);
    pickerSparkle.sync();
  }
  /* WHERE A DESKTOP'S CARD FLOATS: 12 px off the picker's left edge, as a hover hint sits beside its panel (hint.js), level with the
     foot's Buy and its notch pointing there. Never over a card on the stage (the part card a click on the model opens, the shopping
     list, the compare tray, Simplify), the dock, or the panels on the left: a card in its way lifts it clear above, the notch going
     when the Buy is no longer beside it, and where nothing clears (or it would rise past the picker's top) it waits hidden, still
     live, until there is room. Run at renderAll's end and whenever one of those changes size, appears or goes */
  const FLOAT_CLEAR = '#ws-colors, #ws-gallery, #ws-surprise, #ws-partcard, #ws-shop, #ws-tray, #ws-simplify, #ws-dock, #ws-parts, #ws-flow .pf-pop';   // the last two are the Parts tab's (its list, the flow's cards)
  /* hidden with the keyboard on its ×, the focus goes to the foot's Buy, not to the page (Sol 01a1ad36: a part card or a window that
     leaves it no room hides it under the keyboard); a closed picker takes its own focus with it, as for any of its controls */
  function hideFloat() {
    const had = floatCard.contains(document.activeElement);
    floatCard.hidden = true;
    if (had && floatBuy && floatBuy.isConnected && !picker.hidden) floatBuy.focus({ preventScroll: true });
  }
  function placeFloat() {
    if (!floatCard) return;
    const buy = offer.live && !offer.retired && !picker.hidden && floatBuy && floatBuy.isConnected ? floatBuy : null;
    if (!buy) { hideFloat(); return; }
    floatCard.hidden = false;
    const P = picker.getBoundingClientRect(), B = buy.getBoundingClientRect(), w = floatCard.offsetWidth, h = floatCard.offsetHeight;
    const x = P.left - w - 12, mid = B.top + B.height / 2;
    let y = Math.min(innerHeight - h - 8, mid - h / 2);
    const blocks = [...root.querySelectorAll(FLOAT_CLEAR)].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.height > 0);
    const hit = () => blocks.find((q) => x < q.right + 8 && x + w > q.left - 8 && y < q.bottom + 8 && y + h > q.top - 8);
    for (let q = hit(), n = 0; q && n < blocks.length; q = hit(), n++) y = q.top - 8 - h - 4;
    if (hit() || y < P.top || x < 8) { hideFloat(); return; }
    floatCard.style.left = `${Math.round(x)}px`; floatCard.style.top = `${Math.round(y)}px`;
    const notch = floatCard.querySelector('.notch'), at = mid - y;
    notch.hidden = at < 16 || at > h - 16;
    notch.style.top = `${Math.round(at - 6)}px`;
  }
  /* the picker on a spool (swapTarget): what it prints, and one pick changes all of it */
  const swapName = (t) => t.names.length === 1 ? short(t.names[0]) : t.names.length ? t.names.map(short).join(' & ') : 'Instruction color';
  function renderSwap(t) {
    const name = swapName(t);
    const brands = el('div.brands');
    const own = { hex: t.hex, perMove: true, useLabel: 'Save and use on these parts', draft: (entry) => swapLook(t, entry) };
    const renderBrands = () => fillBrands(brands, { tpu: t.feet, active: t.names[0] || null, onPick: (f) => swapTo(f, t), own });
    picker.append(...[
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: 'Spool' }), ` · ${name}`]), el('button.x', { title: 'Close', 'aria-label': 'Close the picker', onclick: closePicker }, [icon('x', { size: 16 })])]),
      el('p.note.swapnote', {}, [el('i.sw' + glitterClass(t.names.length === 1 ? t.names[0] : null), { style: swatchStyle(t.names.length === 1 ? t.names[0] : null, t.hex), 'aria-hidden': 'true' }), `Prints ${regionWords(t.keys).toLowerCase()}. Pick a filament and all of it takes it, in one undo step.`]),
      el('div.find', {}, [el('input.search', { type: 'search', placeholder: searchWords(t.feet), value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } })]),   // as the region picker's: in a sheet a bare input shrank to 19 px
      t.feet ? el('p.note.feet', { text: 'The feet print in TPU, the flexible filament, so only TPU is listed.' }) : null,
      brands,
    ].filter(Boolean));
    renderBrands();
    if (t.url) {
      // the region picker's foot, the same buyArea: a plain label (this one still said "· paid link" after 2026-10-24), the
      // offer while it lives, and the one disclosure line
      picker.appendChild(el('div.foot', {}, [buyArea(t.url, `Buy ${name} →`, { name: t.names[0], url: t.url })]));
    }
  }

  /* ---------------- the Chevron strip colours (2026-11-23) ----------------
     Joey: "I want to be able to assign Prusament rPLA colors like we did in our hero and thumbnail render" (live for
     everyone). The spec is docs/redesign/CHEVRON-STRIP-COLOURS.md: one control with three steps that each say what printing
     takes (One colour / Two-tone / Strip mix), 2 to 9 strip colours, a swatch per strip colour with the slicer's F number,
     palettes and Shuffle. It opens in the picker's place, from a Chevron part's Strips chip or the Chevron strips row.
     The step is read from the colours, never stored (chevron-mix.js stripStep). Every step, count and palette change is
     one undo step; a strip colour or the backer picked from the list is an ordinary colour pick. */
  const stripAside = [];   // strip colours set aside this session, by slot number: stepping down sets the top ones aside, stepping up brings them back
  let stripPrevBacker = null;   // the backer before One colour made it strip colour 1's filament: Two-tone brings it back
  const byLabel = new Map(FILAMENT_DB.flatMap((b) => b.colors.map((c) => [c.label, c])));
  const filOf = (label) => { const c = byLabel.get(label); return c ? { name: c.label, hex: c.hex, url: c.url } : null; };
  // the strip palettes: js/chevron-mix.js STRIP_PALETTES (named catalog filaments; test/chevron-mix.test.mjs checks them)
  const sameFil = (a, b) => !!filamentId(a) && filamentId(a) === filamentId(b);
  const stripState = () => { const S = stage.stripInfo(st.sel ? st.sel.id : null); return { S, slots: S.slots, backer: S.backer, step: stripStep(S.slots, S.backer) }; };
  const stepWord = (step, nslots) => step === 'one' ? 'One color' : step === 'two' ? 'Two-tone' : `${nslots} colors`;
  function openStrips(opener = null) { st.opener = opener; st.pickToken = (st.pickToken || 0) + 1; st.strips = true; st.key = null; st.swap = null; st.query = ''; st.mat = 'all'; st.stripSel = 1; st.stripMore = stripState().slots.length > 5; renderAll(); if (env.phone) env.phone.open(picker); }
  function commitStrips(slots, backer) { commitColors('strips', () => stage.setStrips({ slots, backer })); }
  const colorMaterialOf = (b, c) => (lineMaterials(b.line).length <= 1 ? lineMaterials(b.line)[0] : wordMaterial(`${c.name} ${c.label}`));
  /* a new strip colour, in the spec's fill order: a filament already in this build, else the catalog (the rPLA line first),
     never one that looks almost like a colour already there (CIEDE2000 under 10, the Surprise me rule) */
  function nextStripFilament(taken) {
    const used = taken.filter((f) => f && f.hex);
    const far = (f) => used.every((u) => !sameFil(u, f) && dE(u.hex, f.hex) >= 10);
    for (const f of stage.filamentsInBuild().filaments) { if (TPU_LABELS.has(f.name) || materialOfName(f.name) === 'PETG') continue; const g = { name: f.name, hex: f.hex, url: f.url }; if (far(g)) return g; }
    const lines = [...FILAMENT_DB.filter((b) => b.line === 'rPLA'), ...FILAMENT_DB.filter((b) => b.line !== 'rPLA')];
    for (const b of lines) {
      if (/TPU/.test(b.line)) continue;
      for (const c of b.colors) { if (colorMaterialOf(b, c) !== 'PLA') continue; const g = { name: c.label, hex: c.hex, url: c.url }; if (far(g)) return g; }
    }
    return null;
  }
  /* the ladder (the spec's table): One colour puts the backer in strip colour 1's filament; Two-tone keeps a backer that
     differs, else brings back the one One colour replaced, else the first filament in the build unlike strip colour 1;
     Strip mix brings back the strip colours set aside, else adds one (from Two-tone, the backer's filament). Stepping down
     sets strip colours 2..n aside. */
  function setStep(step) {
    const { slots, backer, step: was } = stripState();
    if (step === was) return;
    stage.track('strips:step:' + (step === 'two' ? 'twotone' : step));
    const s1 = slots[0];
    if (step !== 'mix') slots.slice(1).forEach((f, i) => { stripAside[i + 2] = f; });
    if (step === 'one') {
      if (!sameFil(backer, s1)) stripPrevBacker = backer;
      commitStrips([s1], { ...s1 });
      say('One color · the backer is strip color 1’s filament.');
    } else if (step === 'two') {
      let b = backer;
      if (sameFil(b, s1)) b = stripPrevBacker && !sameFil(stripPrevBacker, s1) ? stripPrevBacker : (nextStripFilament([s1]) || filOf('Panchroma Black'));
      commitStrips([s1], b);
    } else {
      const back = [];
      for (let i = 2; i <= MAX_STRIPS && stripAside[i]; i++) back.push(stripAside[i]);
      const add = back.length ? back : [was === 'two' && !sameFil(backer, s1) ? backer : nextStripFilament([s1, backer])].filter(Boolean);
      commitStrips([s1, ...add]);
      if (!back.length && !st.mixSeen) { st.mixSeen = true; say('From here, colors change inside every strip layer, so a strip mix needs a printer that switches filament by itself: an MMU, an AMS or several tool heads.'); }
    }
  }
  function setCount(nNew) {
    const { slots, backer } = stripState();
    if (nNew === slots.length) return;
    stage.track('strips:count:' + nNew);
    let next = slots.slice();
    if (nNew < next.length) { next.slice(nNew).forEach((f, i) => { stripAside[nNew + 1 + i] = f; }); next = next.slice(0, nNew); }
    else while (next.length < nNew) {
      const i = next.length + 1, kept = stripAside[i];
      const f = kept && !next.some((g) => sameFil(g, kept)) ? kept : nextStripFilament([...next, backer]);
      if (!f) break;
      next.push(f);
    }
    commitStrips(next);
  }
  /* a strip colour or the backer from the list. Picking a filament another strip colour already has swaps the two, so a
     mix never loses a colour to a duplicate by accident */
  function pickStrip(f) {
    const fil = { name: f.label || f.name, hex: f.hex, url: f.url };
    const { slots } = stripState();
    if (st.stripSel === 'backer') { commitColors('color', () => stage.setStrips({ backer: fil })); return; }
    const i = st.stripSel - 1, next = slots.slice();
    const j = next.findIndex((g, q) => q !== i && sameFil(g, fil));
    if (j >= 0 && !sameFil(next[i], fil)) { next[j] = next[i]; next[i] = fil; commitColors('color', () => stage.setStrips({ slots: next })); say(`Swapped strip colors ${i + 1} and ${j + 1}.`); return; }
    next[i] = fil;
    commitColors('color', () => stage.setStrips({ slots: next }));
  }
  function applyStripPalette(pal0) {
    /* a backer already in a filament that looks like the palette's (another brand's black) stays, and stands in for it
       among the strips too: the palette brings its colours, not a second black spool */
    const cur = stripState().backer, want = pal0.backer ? filOf(pal0.backer) : null;
    const keep = want && cur && cur.name && dE(cur.hex, want.hex) < 10 ? { name: cur.name, hex: cur.hex, url: cur.url } : null;
    const strips = pal0.strips.map((l) => (keep && l === pal0.backer ? keep : filOf(l))).filter(Boolean);
    if (strips.length < 2) return;
    stage.track('strips:palette:' + pal0.id);
    commitStrips(strips, want ? (keep || want) : undefined);
    st.stripSel = 1; st.stripMore = strips.length > 5;
    say(`${pal0.name} strips · Undo to go back.`);
  }
  /* the build's own filaments as strip colours: every one it prints in but the backer and TPU, up to 9 */
  function buildStripColours(backer) {
    return stage.filamentsInBuild().filaments.filter((f) => !TPU_LABELS.has(f.name) && !sameFil(f, backer)).slice(0, MAX_STRIPS).map((f) => ({ name: f.name, hex: f.hex, url: f.url }));
  }
  function shuffleStrips() {
    stage.track('strips:shuffle');
    const cur = store.state.stripSeed || 1;
    let s = cur;
    while (s === cur) s = 1 + Math.floor(Math.random() * 0xFFFFFFFE);
    store.flush(); store.commit((state) => { state.stripSeed = s; }, 'strips'); store.flush();
    say('New strip arrangement · Undo to go back.');
  }
  // a radio group's arrow keys: the next or previous option is chosen and takes the focus, as a native radio group does
  const radioKeys = (e) => {
    const k = e.key; if (!['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(k)) return;
    e.preventDefault();
    const opts = [...e.currentTarget.parentElement.querySelectorAll('[role=radio]:not([disabled])')];
    const i = opts.indexOf(e.currentTarget), to = opts[(i + (k === 'ArrowRight' || k === 'ArrowDown' ? 1 : opts.length - 1)) % opts.length];
    st.focusStrip = to.dataset.v; to.click();
  };
  /* the Colors list's row for the strips as a set: its swatches, the step and the parts */
  function stripsRow(SI) {
    const step = stripStep(SI.slots, SI.backer);
    return el('button.crow.key.stripsrow' + (st.strips ? '.on' : ''), { title: 'Strip colors: one color, two-tone or a mix of up to 9', onclick: () => openStrips(() => root.querySelector('.stripsrow')) }, [
      el('span.sws', {}, SI.slots.slice(0, 5).map((f) => el('i.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }))),
      el('span.lbl', {}, [el('b', { text: 'Chevron strips' }), el('span.cnt', { text: ` ×${SI.parts}` })]),
      el('span.fil', { text: SI.on ? stepWord(step, SI.slots.length) : 'Instruction color' }),
    ]);
  }
  function renderStrips() {
    const { S, slots, backer, step } = stripState();
    const nS = slots.length;
    if (st.stripSel !== 'backer' && !(st.stripSel >= 1 && st.stripSel <= nS)) st.stripSel = 1;
    const fnum = fNumbers(slots, backer), need = filamentsAtOnce(slots, backer);
    const body = el('div.sbody');
    picker.append(
      el('div.head', {}, [el('h2.h2', {}, [el('b.region', { text: 'Strip colors' }), ` · ${n(S.parts, 'Chevron part')}`]), el('button.x', { title: 'Close', 'aria-label': 'Close strip colors', onclick: closePicker }, [icon('x', { size: 16 })])]),
      ...[regionTabs('Faceplate', 'strips')].filter(Boolean),
      body,
    );
    // the ladder: three steps, each saying what printing it takes
    const STEPS = [['one', 'One color', 'any printer'], ['two', 'Two-tone', 'one filament change'], ['mix', 'Strip mix', 'switches filament by itself']];
    body.appendChild(el('div.sladder', { role: 'radiogroup', 'aria-label': 'How the strips print' }, STEPS.map(([id, t, sub]) => el('button.sstep' + (step === id ? '.on' : ''), {
      role: 'radio', 'aria-checked': String(step === id), tabindex: step === id ? '0' : '-1', 'data-v': id, onclick: () => setStep(id), onkeydown: radioKeys,
    }, [el('b', { text: t }), el('span', { text: sub })]))));
    // the count, in a mix: [2] [3] [4] [5] [More], or [‹] [6] [7] [8] [9]
    if (step === 'mix') {
      const nums = st.stripMore ? [6, 7, 8, 9] : [2, 3, 4, 5];
      const opt = (v) => el('button.scount' + (nS === v ? '.on' : ''), { role: 'radio', 'aria-checked': String(nS === v), 'aria-label': `${v} strip colors`, tabindex: nS === v || (!nums.includes(nS) && v === nums[0]) ? '0' : '-1', 'data-v': 'c' + v, text: String(v), onclick: () => setCount(v), onkeydown: radioKeys });
      const flip = st.stripMore
        ? el('button.scount.more', { text: '‹', 'aria-label': 'Fewer strip colors: 2 to 5', onclick: () => { st.stripMore = false; st.focusStrip = 'c5'; renderPicker(); } })
        : el('button.scount.more', { text: 'More', 'aria-label': 'More strip colors: 6 to 9', onclick: () => { st.stripMore = true; st.focusStrip = 'c6'; renderPicker(); } });
      body.appendChild(el('div.scounts', { role: 'radiogroup', 'aria-label': 'Strip colors' }, st.stripMore ? [flip, ...nums.map(opt)] : [...nums.map(opt), flip]));
      if (st.stripMore) body.appendChild(el('p.note', { text: `Most strip colors: ${MAX_STRIPS} · the smallest faceplate (1W-0.5H) has 10 strips, so all ${MAX_STRIPS} can show. Each extra color adds filament changes in every strip layer.` }));
    }
    // what it takes
    const takes = step === 'one' ? 'Prints in one filament, on any printer.'
      : step === 'two' ? 'One filament change where the backer starts: the first layer above 2.0 mm (2.2 mm with 0.2 mm layers), on any printer that can pause for it.'
        : `${n(nS, 'strip color')} with this backer: ${need} filaments at once. It needs a printer that switches filament by itself, such as one with an MMU, an AMS or several tool heads.`;
    body.appendChild(el('p.note.takes', { role: 'status', 'aria-live': 'polite', text: takes }));
    if (S.others) body.appendChild(el('p.note', { text: `The backer and strip color 1 also color ${n(S.others, 'other faceplate-shaped part')} in this build.` }));
    if (S.own) body.appendChild(el('p.note', { text: `Mix on ${S.parts - S.own} of ${S.parts} Chevron parts · ${S.own} ${S.own === 1 ? 'has its' : 'have their'} own color.` }));
    // the swatches: Strip 1 .. Strip n | Backer, each with its F number
    const sw = (sel, f, label, fn) => el('button.sslot' + (st.stripSel === sel ? '.on' : ''), { 'aria-pressed': String(st.stripSel === sel), 'aria-label': `${label}: ${f.name || 'instruction color'}`, title: `${label}: ${f.name || 'instruction color'} · pick its filament below`, onclick: () => { st.stripSel = sel; renderPicker(); } }, [
      el('i.sw' + finishClass(f.name), { style: swatchStyle(f.name, f.hex) }), el('span.snm', { text: label }), ...String(fn).split(' = ').map((t, i) => el('span.fnum', { text: i ? '= ' + t : t })),   // "F1 = backer" on two lines: a swatch is 55 px wide
    ]);
    body.appendChild(el('div.sslots', {}, [
      ...slots.map((f, i) => sw(i + 1, f, nS > 1 ? `Strip ${i + 1}` : 'Strips', fnum[i] === 1 ? 'F1 = backer' : `F${fnum[i]}`)),
      sw('backer', backer, 'Backer', 'F1'),
    ]));
    // the notes a mix needs: a duplicate counts once, look-alikes, the finish the preview draws
    if (step === 'mix') {
      const ids = slots.map(filamentId);
      const dup = ids.findIndex((id, i) => ids.indexOf(id) !== i);
      if (dup >= 0) body.appendChild(el('p.note.warn', { text: `Strip colors ${ids.indexOf(ids[dup]) + 1} and ${dup + 1} are the same filament · it counts once.` }));
      let alike = null;
      for (let i = 0; i < nS && !alike; i++) for (let j = i + 1; j < nS && !alike; j++) if (ids[i] !== ids[j] && dE(slots[i].hex, slots[j].hex) < 10) alike = `Strip colors ${i + 1} and ${j + 1} look almost alike.`;
      if (alike) body.appendChild(el('p.note.warn', { text: alike }));
      /* each strip draws its own silk or plain finish (main.js mixMatFor, 2026-11-23); glitter is still strip colour 1's, on every
         strip or on none, so only a mix that glitters in part says so (the catalog's family, not the swatch class's flake tint) */
      const glit = new Set(slots.map((f) => finishOfLabel(f.name) === 'glitter'));
      if (glit.size > 1) body.appendChild(el('p.note', { text: 'Glitter shows as strip color 1’s in the preview: on every strip or on none.' }));
    }
    // palettes and Shuffle
    const own = buildStripColours(backer);
    const palBtn = (name, title, hexes, on, dis = false) => el('button.spal', { title, disabled: dis, onclick: on }, [el('span.sws', {}, hexes.slice(0, 6).map((h) => el('i', { style: `background:${h}` }))), el('span', { text: name })]);
    body.appendChild(el('div.spals', {}, [
      ...STRIP_PALETTES.filter((pp) => !pp.group).map((pp) => palBtn(pp.name, pp.title, pp.strips.map((l) => (filOf(l) || {}).hex || '#888888'), () => applyStripPalette(pp))),
      palBtn('This build’s colors', own.length >= 2 ? `The ${own.length} filaments this build already prints in, as strip colors` : 'Needs two filaments in the build besides the backer', own.map((f) => f.hex), () => { stage.track('strips:palette:build'); commitStrips(own); st.stripSel = 1; st.stripMore = own.length > 5; say('This build’s colors on the strips · Undo to go back.'); }, own.length < 2),
    ]));
    /* POPULAR COMBOS (2026-11-23): the most liked Coolors palettes as named filaments (chevron-mix.js), behind a disclosure so the
       panel's own palettes stay short; open or shut is remembered for the session */
    const popular = STRIP_PALETTES.filter((pp) => pp.group === 'popular');
    if (popular.length) {
      body.appendChild(el('button.spopular', { 'aria-expanded': String(!!st.popOpen), onclick: () => { st.popOpen = !st.popOpen; renderPicker(); } }, [el('span', { text: `Popular combos · ${popular.length}` }), el('span.chev', { text: st.popOpen ? '▾' : '▸' })]));
      if (st.popOpen) {
        body.appendChild(el('p.note', { text: 'The most liked palettes on Coolors, each color matched to the nearest filament you can buy.' }));
        body.appendChild(el('div.spals', {}, popular.map((pp) => palBtn(pp.name, pp.title, pp.strips.map((l) => (filOf(l) || {}).hex || '#888888'), () => applyStripPalette(pp)))));
      }
    }
    if (step === 'mix') body.appendChild(el('button.key.sm.shuffle', { title: 'Every Chevron part rolls new strips in the same colors', onclick: shuffleStrips }, [icon('arrow-clockwise', { size: 14 }), 'Shuffle strips']));
    // what a buyer gets
    if (step === 'mix' && S.part) {
      const links = stage.partInfo(S.part.id)?.links || [];
      body.appendChild(el('p.note.buyer', {}, [
        `The planner’s arrangement is a guide. In the slicer you give each strip its filament: ${S.part.strips} strips on this ${S.part.size}${S.part.door ? ' door' : ''}. The Chevron files are Club files, also for sale.`,
        links[0] ? el('a', { href: links[0].url, target: '_blank', rel: 'noopener', text: ` ${links[0].label || 'Chevron files'} ↗`, onclick: () => stage.trackOut?.(links[0].url) }) : null,
      ]));
    }
    // the filament list, for the swatch being edited
    const selF = st.stripSel === 'backer' ? backer : slots[st.stripSel - 1];
    const selName = st.stripSel === 'backer' ? 'Backer' : nS > 1 ? `Strip color ${st.stripSel}` : 'Strip color';
    body.appendChild(el('p.note.editing', {}, [el('b', { text: selName }), ` · ${selF && selF.name ? short(selF.name) : 'instruction color'}`]));
    body.appendChild(el('div.find', {}, [el('input.search', { type: 'search', placeholder: searchWords(), value: st.query, 'aria-label': 'Search filaments', oninput: (e) => { st.query = e.target.value; renderBrands(); } })]));
    const brands = el('div.brands');
    body.appendChild(brands);
    const renderBrands = () => fillBrands(brands, { tpu: false, active: selF ? selF.name : null, onPick: pickStrip, mat: 'all' });
    renderBrands();
    if (selF && selF.url) picker.appendChild(el('div.foot', {}, [buyArea(selF.url, `Buy ${short(selF.name)} →`, selF)]));
    if (st.focusStrip) { const f = picker.querySelector(`[data-v="${st.focusStrip}"]`); st.focusStrip = null; if (f) f.focus(); }
  }

  /* after a store change, before the tab redraws: the build's Undo of an edit that took its parts along puts My filaments
     back too (relink's note). The tab that owns the store's subscription calls it */
  function afterStore(why) {
    if (why === 'undo' && st.editLink) { const l = st.editLink, lib = readLibrary(storage()); if (lib.rev === l.rev && lib.last && lib.last.kind === 'edit' && !usesOf(l.now) && usesOf(l.was)) { undoLast(storage()); st.editLink = null; } }
  }
  return { picker, floatCard, FLOAT_CLEAR, offerBadge, openPicker, closePicker, openSwap, openStrips, stripsRow, renderPicker, usesOf, closeForm, placeFloat, swapName, afterStore };
}
