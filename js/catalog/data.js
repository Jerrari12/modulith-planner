/* =========================================================================
   GEN2 Planner — system catalog & BOM rules
   =========================================================================
   This file is the single source of truth for everything the planner knows
   about the GEN2 QuickLock Modular System. To correct a quantity rule, add
   a size/printer/style, or point a part at its exact download pages, edit
   this file only — no other code changes needed.

   Link resolution for any part works in two steps:
     1. If LINK_OVERRIDES has the part name (keyed exactly), use those URLs.
     2. Otherwise fall back to a Printables / Thangs search for the name
        (never a Cults 3D search: a part without a Cults page has no Cults link).
   Parts flagged `unreleased` show a "coming soon" tag instead of links.
   ========================================================================= */

/* REQUIREMENT SCOPE - the classification contract is NOT defined here.
   It lives in js/requirement-scope.js, loaded as a classic script BEFORE this
   file, and is vendored byte-for-byte into the viewer. One author for the
   policy; both apps still compute their own facts and pass them in.
   ⚠ If GEN2_REQ is missing, the script tag ordering in index.html broke -
   fail loudly rather than silently emitting unclassified rows. */
if (typeof GEN2_REQ === 'undefined') {
  throw new Error('requirement-scope.js must load before data.js (see index.html script order)');
}
const REQ = GEN2_REQ;
const core = REQ.core, option = REQ.option, enhancement = REQ.enhancement;
const basis = REQ.basis, resolveReasons = REQ.resolveReasons;

const GEN2 = {

  /* The shared classification contract, re-exposed on GEN2 so every BOM builder
     reaches it the same way (app.js builds rows too, not just this file).
     ⚠ This is a REFERENCE to the vendored module, never a reimplementation. */
  req: REQ,
  bomSchemaVersion: REQ.CONTRACT_VERSION,

  // Physical size of one grid unit
  units: {
    widthMM: 88,   // 1W
    heightMM: 56,  // 1H
  },

  // Usable drawer interior (mm) = pitch × units − wall. Width/height offsets track
  // the 88/56 pitch exactly (true for Classic & Decor). Depth = length − 14, VERIFIED
  // for all six lengths: 59/115/165/185/240/270 → 45/101/151/171/226/256mm (the 270
  // page also lists a legacy 286mm variant; 256 is the current spec per the designer).
  interior: { wWall: 17, hWall: 8, dWall: 14 },

  // Classic drawers have a print-in-place handle that overhangs the front:
  // their print footprint is this much longer than the case. (To confirm.)
  classicHandleExtraMM: 10,

  // Footprints offered in the palette (width units × height units)
  drawerWidths: [1, 2, 3, 4],
  drawerHeights: [0.5, 1, 1.5, 2, 3],   // Classic & Decor drawers

  // Shelves and Cabinets are built from a case plus 1H case extenders, so they
  // stack to whole-unit heights well beyond the drawer sizes. Capped at 6H so
  // the door/insert catalog stays finite (1W-1H up to 4W-6H).
  caseHeights: [1, 2, 3, 4, 5, 6],
  maxCaseHeight: 6,

  // Size combos that don't exist in the GEN2 lineup. These are hidden from the
  // palette entirely (rendered as blank gaps) rather than greyed out.
  unavailableSizes: ["3W-3H", "4W-3H"],

  // Per-collection case catalogs, where a length ships fewer sizes than the
  // full lineup. The 59 mini collection has only 4 cases (1W/2W × 0.5H/1H):
  // maxW caps EVERY fill's width (no wider case exists to build on), while
  // maxDrawerH caps only the drawer fills — shelves/cabinets stack extenders
  // above a 1H case (59 extenders exist), so their heights stay open.
  // maxClassicH caps only the CLASSIC drawer fill. It held 115/240/270 at 2H
  // while their Classic Drawer catalogs stopped there; those six 3H sizes were
  // modeled 2026-08-02, so all six lengths now ship the full 18 and only the 59
  // still needs an entry. sizeExists reads maxClassicH defensively, so the
  // option stays available for the next partial catalog — but it must be set
  // in step with the viewer generator's COLL[L].classicMaxHH: capping one side
  // only either offers a size the 3D guide can't build, or hides one it can.
  collectionCases: {
    59: { maxW: 2, maxDrawerH: 1 },
  },

  // What a case can be filled with
  fills: [
    {
      id: "classic",
      label: "Classic Drawer",
      blurb: "Print-in-place handle. No assembly, no extra parts.",
      previewImg: "img/parts/185/Classic Drawer 185-1W-1H.png",
    },
    {
      id: "decor",
      label: "Decor Drawer",
      blurb: "Swappable faceplate + handle/knob. Clips included in the drawer download (v2602).",
      previewImg: "img/parts/185/Decor Drawer 185-1W-1H.png",
    },
    {
      id: "shelf",
      label: "Shelf",
      blurb: "Open shelf · case + shelf insert.",
      integerHeightsOnly: true,
      minHeight: 1,
    },
    {
      id: "cabinet",
      label: "Cabinet",
      blurb: "Shelf with a door · case (+ extenders), shelf insert, hinges, latches, door.",
      // (soon: true went 2026-11-21 - the Essential cabinet doors and their hardware were released on Printables and Thangs)
      integerHeightsOnly: true,
      minHeight: 1,
    },
  ],

  // Appearance styles for Decor faceplates and (future) cabinet doors
  faceplateStyles: [
    // `img` (a hero shot, subject on the right) drives the fade-in card
    // background + the full-image hover preview.
    { id: "essential",  label: "Essential",   sub: "Free core faceplate",
      img: "img/parts/Faceplate-Essential.jpg",
      blurb: "The free core faceplate · a clean, complete drawer front. No labels or accents, just the standard look." },
    // The free Classic series. `integratedHandle` is the whole story: the grip
    // prints as part of the plate, so computeBom skips BOTH bolt-on rows (the
    // handle and the M3 screws that fasten it) and the card shows no wrench —
    // the only style you can finish straight off the printer.
    // NOT `classicpro` below — that's the club style with labels.
    { id: "classic",    label: "Classic",     integratedHandle: true, sub: "Free · no hardware needed",
      img: "img/parts/Faceplate-Classic.jpg",
      blurb: "The free Classic series · the grip prints as part of the faceplate, so there's no handle to bolt on and nothing to buy. No labels or accents. Optional back cover." },
    { id: "edgelabel",  label: "EdgeLabel",   integratedHandle: true, club: true, sub: "Swappable labels + accents", labelGen: "https://labels.modulith.systems/",
      img: "img/parts/Faceplate-EdgeLabel.jpg",
      blurb: "Swappable labels and accents with the signature edge-label look · restyle and relabel any drawer in seconds. Built-in handle. Included with the Club, or buy the series separately." },
    { id: "classicpro", label: "Classic Pro", integratedHandle: true, club: true, sub: "Swappable labels + accents", labelGen: "https://classic.jerrari3d.com/",
      img: "img/parts/Faceplate-ClassicPro.jpg",
      blurb: "Swappable labels and accents with a classic, premium finish · restyle and relabel any drawer in seconds. Built-in handle. Included with the Club, or buy the series separately." },
    // The PREMIUM Chevron series (2026-08-08, Joey's call). club + NO
    // integratedHandle — the first family wearing BOTH markers: the ✦ spark
    // (club) and the wrench (bolt-on handle → computeBom keeps the handle +
    // M3 screw rows). No labelGen key — its absence is what hides the
    // label-generator pill.
    { id: "chevron",    label: "Chevron",     club: true, sub: "Continuous pattern · multicolor",
      img: "img/parts/Faceplate-Chevron.jpg",
      blurb: "The 45 degree chevron runs continuously across drawers · side by side and stacked, the pattern never breaks. Every face strip can take its own filament color in the slicer. Bolt-on handle. Included with the Club, or buy the series separately." },
  ],
  /* Cabinet door styles. Essential and Chevron are the doors that exist as
     models (Fusion "MODULITH Essential Decor Doors" / "MODULITH Chevron Decor
     Doors", 1W-1H..4W-6H, left- and right-hinged, 2026-11-16..18). EdgeLabel
     and Classic Pro are kept because door-style ids are build state (saved
     builds and share links carry them), but no door model exists for either
     yet. ⚠ ids are ADDITIVE ONLY.
     `club` as on faceplateStyles: Chevron, EdgeLabel and Classic Pro doors are
     PREMIUM, listed like the premium faceplates - in the Club and for sale on
     their own (Joey 2026-11-20); the Essential door is free. */
  doorStyles: [
    { id: "essential",  label: "Essential" },
    { id: "chevron",    label: "Chevron",     club: true },
    { id: "edgelabel",  label: "EdgeLabel",   club: true },
    { id: "classicpro", label: "Classic Pro", club: true },
  ],
  /* Cabinet door hardware (2026-11-19). A door is hinged on the left unless
     its unit says `hinge: "right"`; the hinge and latch sets are handed (each
     part differs from its mirror image), so the parts list names the hand.
     A 1H door takes ONE knob on a centre hole - a bolt-on handle's 44 mm hole
     pair would put the handle into the units above and below (Joey
     2026-11-18); 2H and taller doors take a handle on two holes. The screw
     goes in from behind through the door's counterbore, so its length depends
     on how thick the door is there: 3.5 mm on Essential, 5.0 mm on Chevron. */
  doorHardware: {
    knobSeries: ["deco", "blockbar"],           // the knobs that exist (Deco, BlockBar); others fall back to [0]
    /* M3 length (mm) by door style; a style with no door model has none. The
       screw is spent 3.5 / 5.0 mm in the door, so M3x8 / M3x10 leave 4.5 / 5.0 mm
       in the knob or handle: knob pilots are 5.95 mm deep, handle pilots 5.0
       (Crystal B Wide) to 7.9 mm (measured on the STLs 2026-11-19). */
    screwLength: { essential: 8, chevron: 10 },
  },
  // Handle series for Decor drawers whose faceplate has no built-in handle.
  // ORDER MATTERS: [0] is the default for new builds AND the sanitize
  // fallback (Deco per Joey 2026-07-19). Families pick their exact variant on
  // the handle itself in the 3D studio (BlockBar A–F, Crystal A/B Wide — all
  // modeled as of 2026-07-20). `img` follows the BOM partImage scheme so one
  // render batch serves these cards AND the parts-list rows.
  handleStyles: [
    { id: "deco", label: "Deco", sub: "The default series",
      img: "img/parts/GEN2_Decor Handles - Deco Series_256p.png",
      blurb: "Swap styles anytime · every handle uses the same 2-screw faceplate mount." },
    { id: "blockbar", label: "BlockBar", sub: "6 styles (A–F) · pick the exact one in 3D",
      img: "img/parts/GEN2_Decor Handles - BlockBar Series_256p.png",
      blurb: "A family of interchangeable bars — flip through A–F on the handle itself in the 3D Build Studio." },
    { id: "crystal", label: "Crystal", sub: "2 styles (A · B Wide) · pick in 3D",
      img: "img/parts/GEN2_Decor Handles - Crystal Series_256p.png",
      blurb: "Faceted crystal bars in standard and wide — flip between them on the handle in the 3D Build Studio." },
  ],

  // Printer presets — usable bed size in mm (X × Y).
  // A part fits if its footprint fits the bed in either orientation.
  // ⚠ Printer IDS ARE BUILD STATE — they ride share links and saved builds
  // (sanitizeBuild falls unknown ids back to "any"), so ids are ADDITIVE
  // ONLY: relabel freely, never remove or rename an id. `group` renders as an
  // <optgroup>; consecutive entries sharing a group fold under one heading,
  // groupless entries (any / custom) stay top-level.
  // Bed sizes re-verified against manufacturer pages 2026-08-01 (the 2025-26
  // wave was added after `printer:custom` hit 23% of picks — people whose
  // machine isn't listed fall through to Custom). Notes from that pass:
  // Ender 5 Plus is 350×350 (was wrongly 300); H2S (340×320) outgrows the
  // H2D it was grouped with; X2D is 256 on its MAIN nozzle (GEN2 parts are
  // single-nozzle prints, so the dual-mode 235.5 limit doesn't apply);
  // Kobra 3 is 250, not the 255 sometimes quoted. Every 350 bed (K2 Plus,
  // SV08, Voron 350) sits just under the 351.6mm 4W parts — the size-fit
  // tooltip explains that, it's not a data error.
  // 2026-11-07 (Joey: "add them"): H3C 330×320, every one of its nine tools
  // reaches the whole bed; CORE One L + INDX 298×275, the dock takes the rest
  // (Prusa's INDX page); K3 260 and Kobra X 260 (the makers' stores); K2 260,
  // K2 Pro 300, Centauri 2 256, Creator 5 / 5 Pro 256 (retailers and reviews
  // that agree). The MODULITH site's catalog reads this list.
  // 2026-12-22 (a user's report): CORE One / One+ with INDX 248×205, against
  // 250×220 without it (Prusa's CORE One+ INDX and conversion kit pages; 4 and
  // 8 tools print the same area). "One/+" is Prusa's own short form for both
  // machines, and short on purpose: spelled out, the name squeezes the build's
  // name in the top bar and pushes the site's part pages past a 360 px phone.
  // The top bar shows a label only up to its first " / ".
  // 2026-12-23 (Joey's research, then every size looked up again): seven names
  // widened and 46 printers added. Kits get an entry each, since the top bar
  // would call a Micron+ "Positron"; only close relatives share one. For the
  // same reason the P1 and the A1 left `bambux1`, which an A1's owner read as
  // "Bambu X1": the id stays the X1's, so older builds open as before, and the
  // MK3S+ has its own beside the MK4S. Where two
  // sources disagree the smaller bed is listed: the VzBot 330 prints 320×315 on
  // a 330 plate, RailCore's own config stops at 290, The 100's at 157, the Rook
  // prints 110 on a 120 plate, and the Q1 Pro loses 5 mm at the back to two
  // notches. The V-Core sizes are the V-Core 3 and 4 alike. The Micron+ is
  // listed as sold, 180 (one config stops at 173 in X; no case size changes).
  // The Ender Extender 400 has one source only. Left out: belt printers, and
  // frames whose builder picks the size (HevORT, BLV, Mercury One.1), which is
  // what Custom is for.
  // Round beds, the same day (Joey: "start on the round beds for the HT90"):
  // `d` is the diameter, the makers' own figure, and x and y the largest square
  // on it, so a reader that knows only x and y stays on the bed (bedOf, below).
  // The Delta Flyer is sold as 115 and its slicer profile stops at 110.
  printers: [
    { id: "any",        label: "Any printer / not sure", x: null, y: null },
    { id: "coreone",    label: "Prusa CORE One / One+",  x: 250, y: 220, group: "Prusa" },
    { id: "coreoneindx", label: "Prusa CORE One/+ INDX", x: 248, y: 205, group: "Prusa" },
    { id: "coreonel",   label: "Prusa CORE One L / L+",  x: 300, y: 300, group: "Prusa" },
    { id: "coreonelindx", label: "Prusa CORE One L + INDX", x: 298, y: 275, group: "Prusa" },
    { id: "mk4",        label: "Prusa MK4S / MK4 / MK3.9", x: 250, y: 210, group: "Prusa" },
    { id: "mk3",        label: "Prusa MK3S+ / MK3.5",    x: 250, y: 210, group: "Prusa" },
    { id: "mini",       label: "Prusa Mini",             x: 180, y: 180, group: "Prusa" },
    { id: "xl",         label: "Prusa XL / XL+",         x: 360, y: 360, group: "Prusa" },
    { id: "ht90",       label: "Prusa Pro HT90",         x: 212, y: 212, d: 300, group: "Prusa" },
    { id: "bambux1",    label: "Bambu X1 / X1E",         x: 256, y: 256, group: "Bambu Lab" },
    { id: "bambup1",    label: "Bambu P1S / P1P",        x: 256, y: 256, group: "Bambu Lab" },
    { id: "bambua1",    label: "Bambu A1",               x: 256, y: 256, group: "Bambu Lab" },
    { id: "a1mini",     label: "Bambu A1 mini",          x: 180, y: 180, group: "Bambu Lab" },
    { id: "a2l",        label: "Bambu A2L",              x: 330, y: 320, group: "Bambu Lab" },
    { id: "h2d",        label: "Bambu H2D / H2C / H2D Pro", x: 325, y: 320, group: "Bambu Lab" },
    { id: "h2s",        label: "Bambu H2S",              x: 340, y: 320, group: "Bambu Lab" },
    { id: "x2d",        label: "Bambu X2D",              x: 256, y: 256, group: "Bambu Lab" },
    { id: "p2s",        label: "Bambu P2S",              x: 256, y: 256, group: "Bambu Lab" },
    { id: "p3c",        label: "Bambu P3C",              x: 256, y: 256, group: "Bambu Lab" },
    { id: "h3c",        label: "Bambu H3C",              x: 330, y: 320, group: "Bambu Lab" },
    { id: "k1",         label: "K1 / K1C / K1 SE",       x: 220, y: 220, group: "Creality" },
    { id: "k1max",      label: "K1 Max",                 x: 300, y: 300, group: "Creality" },
    { id: "k2",         label: "K2",                     x: 260, y: 260, group: "Creality" },
    { id: "k2se",       label: "K2 SE",                  x: 220, y: 215, group: "Creality" },
    { id: "k2pro",      label: "K2 Pro",                 x: 300, y: 300, group: "Creality" },
    { id: "k2plus",     label: "K2 Plus",                x: 350, y: 350, group: "Creality" },
    { id: "k3",         label: "K3",                     x: 260, y: 260, group: "Creality" },
    { id: "ender3",     label: "Ender 3 / Neo / V3 / V4", x: 220, y: 220, group: "Creality" },
    { id: "ender3v3plus", label: "Ender 3 V3 Plus",        x: 300, y: 300, group: "Creality" },
    { id: "ender3v3mega", label: "Ender 3 V3 Mega",        x: 420, y: 420, group: "Creality" },
    { id: "ender5plus", label: "Ender 5 Plus",           x: 350, y: 350, group: "Creality" },
    { id: "crealityhi", label: "Creality Hi",            x: 260, y: 260, group: "Creality" },
    { id: "sparkx",     label: "SPARKX i7 / i8",         x: 260, y: 260, group: "Creality" },
    { id: "centauri",   label: "Centauri Carbon / Carbon 2", x: 256, y: 256, group: "Elegoo" },
    { id: "centauri2",  label: "Centauri 2",             x: 256, y: 256, group: "Elegoo" },
    { id: "neptune4",   label: "Neptune 4 / 4 Pro / 3 Pro", x: 225, y: 225, group: "Elegoo" },
    { id: "neptune4plus", label: "Neptune 4 Plus",       x: 320, y: 320, group: "Elegoo" },
    { id: "neptune4max", label: "Neptune 4 Max",         x: 420, y: 420, group: "Elegoo" },
    { id: "neptune2",   label: "Neptune 2 / 3",          x: 220, y: 220, group: "Elegoo" },
    { id: "kobras1",    label: "Kobra S1 / Kobra 3",     x: 250, y: 250, group: "Anycubic" },
    { id: "kobras1max", label: "Kobra S1 Max",           x: 350, y: 350, group: "Anycubic" },
    { id: "kobra3max",  label: "Kobra 3 Max / 2 Max",    x: 420, y: 420, group: "Anycubic" },
    { id: "kobra2",     label: "Kobra 2 / Pro / Neo",    x: 220, y: 220, group: "Anycubic" },
    { id: "kobrax",     label: "Kobra X",                x: 260, y: 260, group: "Anycubic" },
    { id: "ad5m",       label: "Adventurer 5M / Pro / AD5X", x: 220, y: 220, group: "FlashForge" },
    { id: "creator5",   label: "Creator 5 / 5 Pro",      x: 256, y: 256, group: "FlashForge" },
    { id: "qidiq2",     label: "QIDI Q2 / Q2C",          x: 270, y: 270, group: "QIDI" },
    { id: "qidiplus4",  label: "QIDI Plus4",             x: 305, y: 305, group: "QIDI" },
    { id: "qidimax4",   label: "QIDI Max4",              x: 390, y: 390, group: "QIDI" },
    { id: "q1pro",      label: "QIDI Q1 Pro",            x: 245, y: 240, group: "QIDI" },
    { id: "qidiq3d",    label: "QIDI Q3D",               x: 260, y: 260, group: "QIDI" },
    { id: "sv06",       label: "SV06 / SV06 ACE",        x: 220, y: 220, group: "Sovol" },
    { id: "sv06plus",   label: "SV06 Plus",              x: 300, y: 300, group: "Sovol" },
    { id: "sv08",       label: "SV08",                   x: 350, y: 350, group: "Sovol" },
    { id: "sv08max",    label: "SV08 Max",               x: 500, y: 500, group: "Sovol" },
    { id: "svzero",     label: "Sovol Zero",             x: 152, y: 152, group: "Sovol" },
    { id: "snapmakeru1", label: "Snapmaker U1",           x: 270, y: 270, group: "Snapmaker" },
    { id: "ankerm5",    label: "AnkerMake M5",           x: 235, y: 235, group: "AnkerMake" },
    { id: "ankerm5c",   label: "AnkerMake M5C",          x: 220, y: 220, group: "AnkerMake" },
    { id: "arco",       label: "Phrozen Arco",           x: 300, y: 300, group: "Phrozen" },
    { id: "flsunv400",  label: "FLSUN V400",             x: 212, y: 212, d: 300, group: "FLSUN" },
    { id: "flsuns1",    label: "FLSUN S1",               x: 226, y: 226, d: 320, group: "FLSUN" },
    { id: "flsunt1",    label: "FLSUN T1",               x: 183, y: 183, d: 260, group: "FLSUN" },
    { id: "artemis",    label: "SeeMeCNC Artemis",       x: 205, y: 205, d: 290, group: "SeeMeCNC" },
    { id: "rostock4",   label: "Rostock MAX v4",         x: 197, y: 197, d: 280, group: "SeeMeCNC" },
    { id: "taz6",       label: "LulzBot TAZ 6 / TAZ Pro", x: 280, y: 280, group: "LulzBot" },
    { id: "lulzmini3",  label: "LulzBot Mini 3",         x: 180, y: 180, group: "LulzBot" },
    { id: "voronv0",    label: "Voron V0",               x: 120, y: 120, group: "Voron" },
    { id: "voron250",   label: "Voron 2.4 / Trident 250", x: 250, y: 250, group: "Voron" },
    { id: "voron300",   label: "Voron 2.4 / Trident 300", x: 300, y: 300, group: "Voron" },
    { id: "voron24",    label: "Voron 2.4 / Trident 350", x: 350, y: 350, group: "Voron" },
    { id: "switchwire", label: "Voron Switchwire",       x: 250, y: 210, group: "Voron" },
    { id: "ratrig300",  label: "Rat Rig V-Core 300",     x: 300, y: 300, group: "Rat Rig" },
    { id: "ratrig400",  label: "Rat Rig V-Core 400",     x: 400, y: 400, group: "Rat Rig" },
    { id: "ratrig500",  label: "Rat Rig V-Core 500",     x: 500, y: 500, group: "Rat Rig" },
    { id: "annexk3",    label: "Annex K3",               x: 180, y: 180, group: "Kits and community" },
    { id: "blackbox",   label: "BlackBox CE",            x: 300, y: 300, group: "Kits and community" },
    { id: "deltaflyer", label: "Delta Flyer",            x: 77, y: 77, d: 110, group: "Kits and community" },
    { id: "ender3ng",   label: "Ender 3 NG",             x: 232, y: 232, group: "Kits and community" },
    { id: "enderext400", label: "Ender Extender 400",     x: 400, y: 400, group: "Kits and community" },
    { id: "enderwire",  label: "Enderwire",              x: 220, y: 220, group: "Kits and community" },
    { id: "jubilee",    label: "Jubilee",                x: 300, y: 300, group: "Kits and community" },
    { id: "lemontron",  label: "Lemontron",              x: 180, y: 180, group: "Kits and community" },
    { id: "stinger",    label: "LH Stinger",             x: 235, y: 235, group: "Kits and community" },
    { id: "micronplus", label: "Micron+",                x: 180, y: 180, group: "Kits and community" },
    { id: "positron",   label: "Positron",               x: 180, y: 180, group: "Kits and community" },
    { id: "prusawire",  label: "Prusawire",              x: 250, y: 210, group: "Kits and community" },
    { id: "railcore300", label: "RailCore II 300",        x: 290, y: 290, group: "Kits and community" },
    { id: "rookmk1",    label: "Rook MK1",               x: 110, y: 110, group: "Kits and community" },
    { id: "saladfork180", label: "Salad Fork 180",         x: 180, y: 180, group: "Kits and community" },
    { id: "the100",     label: "The 100",                x: 157, y: 165, group: "Kits and community" },
    { id: "troodon250", label: "Troodon 2.0 Mini",       x: 250, y: 250, group: "Kits and community" },
    { id: "troodon350", label: "Troodon 2.0 350",        x: 350, y: 350, group: "Kits and community" },
    { id: "vertigo",    label: "Vertigo MK1",            x: 250, y: 220, group: "Kits and community" },
    { id: "vz235",      label: "VzBot 235",              x: 235, y: 235, group: "Kits and community" },
    { id: "vz330",      label: "VzBot 330",              x: 320, y: 315, group: "Kits and community" },
    { id: "custom",     label: "Custom…",                x: null, y: null },
  ],

  // Install locations. `askSpace` adds "available width/height in mm" inputs
  // that cap the layout grid (88mm per 1W, 56mm per 1H).
  mounts: [
    {
      id: "under-table",
      label: "Under-Table",
      img: "img/parts/mount-under-table.jpg",
      blurb: "Under-table rails screw to the underside of any surface. Drawers slide in and QuickLock in place.",
      instructions: "https://www.jerrari3d.com/gen2-modular-system/instructions/instructions-hanging",
      askSpace: true,
      spaceHint: "Measure the flat area on the underside of your table.",
      planTip: "Under-Table: rails screw to the underside and drawers slide up into them. Set the Workable area to your usable underside space so the grid can't outgrow it.",
    },
    {
      id: "tabletop",
      label: "Tabletop",
      img: "img/parts/mount-tabletop.jpg",
      blurb: "Table Top Kit · covers and foot rails create a rigid standalone unit on any surface.",
      instructions: "https://www.jerrari3d.com/gen2-modular-system/instructions/table-top-kit",
      askSpace: false,
      planTip: "Tabletop: this builds a free-standing unit, so size is entirely up to you. The Table Top Kit adds the covers and foot rails that make it rigid.",
    },
    {
      id: "wall",
      label: "Wall Mount",
      img: "img/parts/mount-wall.jpg",
      blurb: "Wall Mount Kit – Lite attaches your cases directly to the wall with wood screws.",
      instructions: "https://www.jerrari3d.com/gen2-modular-system/instructions/wall-mount",
      askSpace: true,
      spaceHint: "Measure the wall area you want to fill.",
      planTip: "Wall Mount: mounts are sectional in 1W / 2W / 3W pieces, so plan in full rows. Use wall anchors rated for your surface · drywall needs more than the screws alone.",
    },
  ],

  // Drawer lengths (depth in mm). `color` matches the official lineup art.
  lengths: [
    { id: 59,  label: "59",  color: "#f2f2f2", tagline: "Ultra-shallow · 45mm inside · cards, bits, screws, small flat parts",
      // 59 cases are too shallow to stand as a rigid free-standing unit: the
      // collection has no foot rails and no feet slots in the case undersides,
      // so there's nothing to make a Table Top build stable. Under-Table / Wall
      // only (those hang off rails / the wall, no feet needed).
      noTabletop: "The 59 collection is too shallow for a Table Top build · its cases have no foot rails and no feet slots to stand on. Use Under-Table or Wall mount.",
      page: "https://www.jerrari3d.com/gen2-modular-system" },
    { id: 115, label: "115", color: "#9ea3a8", tagline: "Medium · 101mm inside · pens, cables, tape, small parts & tins",
      page: "https://www.jerrari3d.com/gen2-modular-system" },
    { id: 165, label: "165", color: "#3aa0e8", tagline: "Mini Edition · 151mm inside · sockets, calipers, small tools, hobby bits",
      page: "https://www.jerrari3d.com/gen2-modular-system/mini" },
    { id: 185, label: "185", color: "#ff8a40", tagline: "Standard · 171mm inside · the versatile all-rounder for everyday gear",
      page: "https://www.jerrari3d.com/gen2-modular-system/standard" },
    { id: 240, label: "240", color: "#3ecfa0", tagline: "Deep · 226mm inside · power tools, spray cans, boxed sets, tall bottles",
      page: "https://www.jerrari3d.com/gen2-modular-system" },
    { id: 270, label: "270", color: "#e8453c", tagline: "Large · 256mm inside · long tools, cordless kits, big spools",
      page: "https://www.jerrari3d.com/gen2-modular-system/large" },
  ],

  /* -----------------------------------------------------------------------
     Rails: available section widths and screws per section.
     All sections live under the one Rails listing per length.
     Screw minimums: 1W=4, 2W=6, 3W=8, 4W=10  →  2 + 2×W
     ----------------------------------------------------------------------- */
  railWidths: [1, 2, 3, 4],
  railScrews: (w) => 2 + 2 * w,

  /* -----------------------------------------------------------------------
     DOES IT LIE ON THIS BED: the one rule for the layout, the parts list, the
     model and the setup sheet (2026-12-23; until then each had its own copy).
     A bed is { x, y } in mm, or round: { x, y, d }, where d is the diameter
     and x and y are the largest square on it, for a reader that knows only
     rectangles (it refuses parts that would fit, never the other way).
     A rectangle lies on a round bed when its diagonal is no longer than d.
     Measured on all 766 printed files that day, by the smallest circle round
     each: a case without its corner disks needs 2.6 mm less than the diagonal
     of w x 88 by the length, at the least; with them 8 to 9 mm more, so a 2W
     240 case (306) goes on a 300 bed only without its disks.
     ----------------------------------------------------------------------- */
  bedOf(printer, custom) {
    if (!printer || printer === "any") return null;
    if (printer === "custom") {
      const x = Number(custom && custom.x), y = Number(custom && custom.y);
      return x > 0 && y > 0 ? { x, y } : null;
    }
    const p = GEN2.printers.find((q) => q.id === printer);
    return p && p.x ? (p.d ? { x: p.x, y: p.y, d: p.d } : { x: p.x, y: p.y }) : null;
  },
  fitsBed(bed, w, l) {
    if (!bed) return true;
    if (bed.d) return Math.hypot(w, l) <= bed.d;
    return (w <= bed.x && l <= bed.y) || (w <= bed.y && l <= bed.x);
  },
  // A Classic drawer is narrower than its case, and its handle stands out in
  // the middle, where a round bed is longest: the circle round it is at most
  // 1.9 mm past the case's diagonal (270 1W), and under it from 2W up.
  classicFits(bed, w, len) {
    if (bed && bed.d) return Math.hypot(w * GEN2.units.widthMM, len) + 2 <= bed.d;
    return GEN2.fitsBed(bed, w * GEN2.units.widthMM, len + GEN2.classicHandleExtraMM);
  },
  // An under-table rail is longer than the case it holds, but at 240 (measured
  // on the files), so a bed that holds the case may not hold its rail: a 270
  // rail is 286 mm. railLies says how one goes on: 'straight', 'corner' (from
  // corner to corner, asked of the 1W only) or null. Until 2026-12-23 a
  // rectangular bed went by the case's length, and a QIDI Q2, a Snapmaker U1
  // and a TAZ 6 were billed 3W 270 rails.
  railLengthMM: { 59: 75, 115: 131, 165: 179, 185: 201, 240: 240, 270: 286 },
  // the round bed a 1W rail needs, measured: its corners are cut, so less than
  // its diagonal. The 1W is the last one to try, so it is asked exactly
  rail1WRoundMM: { 59: 110, 115: 146, 165: 190, 185: 211, 240: 254, 270: 293 },
  railLies(bed, w, len) {
    const wide = w * GEN2.units.widthMM, long = GEN2.railLengthMM[len] || len;
    if (GEN2.fitsBed(bed, wide, long)) return "straight";
    if (w !== 1) return null;
    if (bed.d) return GEN2.rail1WRoundMM[len] <= bed.d ? "straight" : null;
    // a p x q rectangle turned inside an a x b one, p longer than a (Carver 1957)
    const p = Math.max(wide, long), q = Math.min(wide, long), a = Math.max(bed.x, bed.y), b = Math.min(bed.x, bed.y), s = p * p + q * q;
    return p > a && q <= b && b * s >= 2 * p * q * a + (p * p - q * q) * Math.sqrt(s - a * a) ? "corner" : null;
  },
  railFits(bed, w, len) { return GEN2.railLies(bed, w, len) !== null; },

  /* -----------------------------------------------------------------------
     Wall mounts: sectional like rails, in 1W / 2W / 3W. Sections install
     side by side to expand the mountable area. 2 screws per 1W.
     Fit rule: 1W/2W fit if the section length fits either bed axis; the
     3W section (264mm) can be printed diagonally on beds at least Prusa
     Core One sized (~250×220mm and up). On a round bed the 56 mm high section
     lies along the middle.
     ----------------------------------------------------------------------- */
  wallMount: {
    widths: [1, 2, 3],
    screwsPer1W: 2,
    maxW(bed) {
      if (!bed) return 3;
      if (bed.d) return [3, 2].find((w) => Math.hypot(w * 88, 56) <= bed.d) || 1;
      const long = Math.max(bed.x, bed.y), short = Math.min(bed.x, bed.y);
      if (long >= 250 && short >= 220) return 3; // diagonal trick
      if (long >= 2 * 88) return 2;
      return 1;
    },
  },

  /* -----------------------------------------------------------------------
     Mount-specific BOM. Each function returns an array of items.
     `ctx` provides:
       ctx.len        — selected length (mm)
       ctx.cols       — number of occupied 1W columns
       ctx.railMix    — {width: count} rail sections chosen to fit the
                        user's printer (e.g. {2:2, 1:1} for 5W on a Core One)
       ctx.railScrews — total screws for that mix
       ctx.bed        — the chosen printer's bed (bedOf), or null
     ----------------------------------------------------------------------- */
  mountBom: {
    "under-table": (ctx) => {
      const items = [];
      const sections = Object.entries(ctx.railMix).sort((a, b) => b[0] - a[0]);
      // a rail that does not lie straight on the chosen bed says so
      const lies = GEN2.railLies(ctx.bed, 1, ctx.len), long = GEN2.railLengthMM[ctx.len] || ctx.len;
      const bed = !ctx.bed ? "" : ctx.bed.d ? `${ctx.bed.d} mm round bed` : `${ctx.bed.x}×${ctx.bed.y} mm bed`;
      const how = lies === "straight" ? "" : lies === "corner" ? ` This one is ${long} mm long: lay it from corner to corner on your ${bed}.`
        : ` This one is ${long} mm long and won't fit your ${bed}, so print it on a larger printer.`;
      sections.forEach(([w, count]) => {
        items.push({
          // matches the product page name exactly (renamed 2026-07-29) — the
          // LINK_OVERRIDES keys, partImage's regex and the diagram tooltip in
          // app.js all key off this string, so they move together
          name: `GEN2 Under Table Rails - ${ctx.len}`,
          variant: `${w}W section`,
          qty: count,
          note: "All rail widths are in the same download · print the section sizes listed." + how,
          // ⚠ CORE, not option. An under-table build cannot hang without its
          // rails, so they are core FOR THIS RESOLVED ARCHITECTURE; the basis
          // records which mount put them here. Typing mount parts `option`
          // would make the minimum build claim an under-table setup needs no
          // rail at all.
          requirement: GEN2.req.core('mount.install'),
          basis: GEN2.req.basis('mount', 'under-table', 'build'),
        });
      });
      items.push({
        name: "Countersunk wood screws (#6/#8)",
        qty: ctx.railScrews,
        // Joey's under-table default (2026-08-23): #6 x 3/4" - the 31.8 mm model the
        // viewer used to show went through a 25 mm top. The recommendation lives
        // in the NOTE, never the name: the name is the link/image key shared with
        // the wall row, and a second key would put two near-identical screw cards
        // on the site's purchased-hardware page.
        note: "Hardware store item · #6 × 3/4\" (3.5 × 19 mm) is the default - it reaches about 16 mm into the top, so check the surface is thick enough first and choose a length that cannot break through. Minimum 4 / 6 / 8 / 10 screws per 1W / 2W / 3W / 4W rail section.",
        hardware: true,
        // bought, and the rail does not mount without them - core, like the rail
        requirement: GEN2.req.core('mount.install'),
        basis: GEN2.req.basis('mount', 'under-table', 'build'),
      });
      return items;
    },
    "tabletop": (ctx) => {
      const P = GEN2.partNames;
      const kit = `GEN2 Table Top Kit V2 - ${ctx.len}`;
      // glass on some or all top cases (ctx.glassTop: their widths); on a mixed top the standard covers come first,
      // tiled over their own stretches of columns (ctx.coverRuns), then the frames and the boards
      const std = ctx.glassTop
        ? (ctx.coverRuns && ctx.coverRuns.length ? buildCoverItems(ctx.len, ctx.coverRuns, { hasStoppers: ctx.hasStoppers }) : { items: [], screws: 0 })
        : buildCoverItems(ctx.len, ctx.runs, { hasStoppers: ctx.hasStoppers });
      const cov = ctx.glassTop ? { items: std.items.concat(buildGlassTopItems(ctx.len, ctx.glassTop).items), screws: std.screws } : std;
      const items = cov.items.slice();

      // Foot rails only where a run's bottom row is more than one case (separate
      // bottom cases need tying together). Both FR layers always, full run width.
      const fru = {}, frl = {};
      let frScrews = 0, feet = 0, frUsed = false;
      ctx.runs.forEach((run) => {
        feet += 2 * (run.width + 1);
        if (run.bottomCases >= 2) {
          frUsed = true;
          const t = brickTiling(run.width);
          addMix(fru, t.upper);
          addMix(frl, t.lower);
          frScrews += run.width;
        }
      });
      if (frUsed) {
        // foot rails got their own per-length product pages 2026-07-11
        const fr = `GEN2 ${ctx.len} Foot Rails`;
        /* CORE for this resolved architecture, exactly like the under-table
           rails. They appear only when a run's bottom row has two or more
           cases - but WHERE THEY APPEAR THEY ARE NOT OPTIONAL: nothing else
           ties separate bottom cases together. */
        const frReq = () => ({
          requirement: GEN2.req.core("base.rails"),
          basis: GEN2.req.basis("mount", "tabletop", "build"),
        });
        mixLines(fru, P.footRailUpper, ctx.len, { linkAs: fr, note: "Locks into the dovetail slots under the bottom cases." })
          .forEach((i) => items.push(Object.assign(i, frReq())));
        mixLines(frl, P.footRailLower, ctx.len, { linkAs: fr, note: "Slides into the upper rail. Needed when the bottom row is more than one case." })
          .forEach((i) => items.push(Object.assign(i, frReq())));
      }

      // Feet: printed TPU feet OR adhesive rubber feet - a one-for-one
      // alternative (same count, same support spots: the adhesive ones stick
      // to the flat pads around the slots). The BOM carries the SELECTED
      // option only, never both (confirmed 2026-08-21). Count is per RUN:
      // a single bottom-row case takes them directly, a row of two or more
      // cases takes them in the lower foot rail.
      if (ctx.feet === "adhesive") {
        items.push({
          name: "Adhesive rubber feet", qty: feet, hardware: true,
          note: "Stick to the flat pads around the underside slots · same count and spots as printed TPU feet (into the lower foot rail when the bottom row has two or more cases).",
          /* ⚠ CORE although it is BOUGHT. `feet` has no off state - a tabletop
             build stands on something - so the two options are implementations
             of one obligation and purchased-ness is a separate axis entirely. */
          requirement: GEN2.req.core("base.standoff"),
          basis: GEN2.req.basis("tabletop.feet", "adhesive", "build"),
        });
      } else {
        items.push({
          name: P.foot(), qty: feet, linkAs: kit,
          note: "Snap into the underside slots · into the lower foot rail when the bottom row has two or more cases. Or pick adhesive rubber feet instead (same count, same spots).",
          requirement: GEN2.req.core("base.standoff"),
          basis: GEN2.req.basis("tabletop.feet", "tpu", "build"),
        });
      }

      // Optional M3 hardware, 1 per W. Nuts are shared by covers + foot rails.
      const nuts = cov.screws + frScrews;
      /* ENHANCEMENTS: the covers and rails hold by their own dovetails, so the
         build stands and works without any of this. Nothing selected promises
         a bolted top - it is extra rigidity for anyone who wants it. */
      const fastening = { requirement: GEN2.req.enhancement("top.fastening") };
      if (cov.screws) items.push(Object.assign({ name: "M3×6mm socket head screw", qty: cov.screws, hardware: true, optional: true,
        note: "Optional · secures the covers, 1 per 1W (threads into an M3 nut in the Cover Lower). Socket head · any M3 head style that clears the pocket works." }, fastening));
      if (frUsed) items.push(Object.assign({ name: "M3×12mm socket head screw", qty: frScrews, hardware: true, optional: true,
        note: "Optional · screws the foot rails into the case's M3 nut slots, 1 per 1W. Socket head · any M3 head style that clears the slot works." }, fastening));
      if (nuts) items.push(Object.assign({ name: "M3 hex nut", qty: nuts, hardware: true, optional: true,
        note: "Optional · pairs with the M3 cover / foot-rail screws above." }, fastening));
      return items;
    },
    "wall": (ctx) => {
      const items = [];
      Object.entries(ctx.wallMix).sort((a, b) => b[0] - a[0]).forEach(([w, count]) => {
        items.push({
          name: `GEN2 Wall Mount Kit - Lite - ${ctx.len}`,
          variant: `${w}W section`,
          qty: count,
          note: "All widths are in the same download · sections install side by side to expand the area.",
          // core for this architecture - a wall build has nothing to hang from
          // without it. Mirrors the under-table rail row exactly.
          requirement: GEN2.req.core("mount.install"),
          basis: GEN2.req.basis("mount", "wall", "build"),
        });
      });
      items.push({
        name: "Countersunk wood screws (#6/#8)",
        qty: ctx.cols * GEN2.wallMount.screwsPer1W,
        // wall guidance is deliberately SEPARATE from the under-table default
        // (Joey, 2026-08-23): the right screw length or anchor depends on the wall
        note: "Hardware store item · 2 screws per 1W. Length and anchors depend on the wall material.",
        hardware: true,
        // bought, and the bracket does not mount without them - core, like the bracket
        requirement: GEN2.req.core("mount.install"),
        basis: GEN2.req.basis("mount", "wall", "build"),
      });
      // Wall builds cap the top with the same covers (they close the exposed
      // top and carry the top-row drawer-stopper slots). No foot rails or
      // feet — a wall build hangs off the ground.
      // Staggered = one connected top (tile the whole run). Per-column = each
      // top case gets its own cover (1W/2W = a single piece; 3W/4W still tile
      // internally to reach the width), so columns lift off independently.
      const coverUnits = ctx.wallStagger ? ctx.runs : ctx.topCases.map((w) => ({ width: w }));
      const cov = buildCoverItems(ctx.len, coverUnits, { hasStoppers: ctx.hasStoppers });
      cov.items.forEach((i) => items.push(i));
      const wallFastening = { requirement: GEN2.req.enhancement("top.fastening") };
      items.push(Object.assign({ name: "M3×6mm socket head screw", qty: cov.screws, hardware: true, optional: true,
        note: "Optional · secures the covers, 1 per 1W. Socket head · any M3 head style that clears the pocket works." }, wallFastening));
      items.push(Object.assign({ name: "M3 hex nut", qty: cov.screws, hardware: true, optional: true,
        note: "Optional · pairs with the M3 cover screws above." }, wallFastening));
      return items;
    },
  },

  // QuickLocks: every case takes one Left + one Right. Included with each
  // case model, also available in the universal GEN2 Hardware download.
  quickLock: {
    note: "Included with each case model, or print from the universal GEN2 Hardware pack.",
    linkName: "GEN2 Hardware",
  },

  // Faceplate handle for Decor drawers whose faceplate has no built-in handle.
  // (Other drawer/case hardware — closures, QuickLocks — lives in the Hardware
  // section, built from `closures` + `quickLock`.)
  decorExtras: [
    {
      id: "handle",
      name: () => "Handle or knob (any GEN2-compatible design)",
      qtyPerDrawer: 1,
      boltOnOnly: true,
      note: "Pick any style · handles and knobs are swappable.",
      /* CORE, not enhancement. The obligation is "the drawer has a grip"; the
         integrated-grip families satisfy it INSIDE the faceplate, and a
         bolt-on family satisfies it with this. Within the selected family it
         is not omittable - a bolt-on plate with no handle has no grip at all.
         ⚠ LAZY on purpose, like `name` beside it: this table is inside the
         GEN2 literal, so GEN2.req does not exist yet while it evaluates.
         A plain value here throws at load. computeBom resolves it. */
      requirement: () => GEN2.req.core("drawer.grip"),
    },
    // The one REQUIRED hardware item on a bolt-on-handle build: the handle
    // screws onto the faceplate from behind. Gated on the same
    // `integratedHandle` test as the handle row (EdgeLabel / Classic Pro print
    // their grip in, so they need none).
    {
      id: "handleScrew",
      name: () => "M3×6mm button head screw",
      qtyPerDrawer: 2,
      hardware: true,
      boltOnOnly: true,
      // the one bought item a print-only build cannot avoid; same obligation
      // as the handle it fastens, and purchased-ness does not change scope.
      // Lazy for the same TDZ reason as the handle row above.
      requirement: () => GEN2.req.core("drawer.grip"),
      note: "Fastens the handle to the faceplate · 2 per handle, driven in from behind the faceplate.",
    },
  ],

  /* How a drawer closes — chosen PER DRAWER in the unit toolbar ("Drawer
     close"), default none. A closure's `parts` bill once per opted-in drawer.
     Classic and Decor share the same clip slot on the back, so closures apply
     to both. `soon` renders the option disabled with its `tip` as the reason;
     `noWall` disables it on wall builds — the push-click latch stands proud
     behind the case, which a wall doesn't allow. ⚠ `noWall` is enforced in
     THREE places and they must stay in step: the two pickers (the Build tab's
     Closures track and the Studio's "Drawer close") grey the option out, and
     schema.js refuses to decode it onto a wall build, which is the one that
     matters — mount is fixed for the life of the page, so a mount change
     reloads and re-decodes, and that decode is the only gate a share link
     meets. */
  closures: [
    { id: "none", label: "None" },
    {
      id: "magnet", label: "Magnets",
      tip: "Soft-close: a magnet clip bridges the drawer and its case.",
      parts: [
        // 2 per drawer: the closure is a FACING PAIR — one clip on the case
        // back, one on the drawer back, a magnet seated in each. The clip
        // file prints a single clip (measured 2026-08-20: one body per STL),
        // and the 3D viewer places + bills 2 per drawer; billing 1 here
        // under-supplied every magnet build by half.
        { name: () => "GEN2 Magnet Clip", qtyPerDrawer: 2, linkAs: "GEN2 Hardware",
          note: "One clips to the case back, one to the drawer back · the pair meets for a magnetic catch that pulls the drawer shut and holds it. Wider drawers have extra slots if you'd like to add more." },
        { name: () => "Magnets 10×2mm or 6×2mm", qtyPerDrawer: 2, hardware: true,
          note: "Seat in the magnet clips. Standard strength suits most builds · the N52s hold noticeably harder (can be too strong for smaller drawers)." },
      ],
    },
    {
      /* RELEASED 2026-12-18. Not a printed mechanism: a BOUGHT push-to-open
         latch sold as PR-001 (PR-002 is the same part — the maker's drawing
         covers both) held by three printed pieces. The case's back-wall hole
         takes it as-is: measured 2026-12-18, the hole's 8.00 mm channel and
         7.20 mm aperture match the latch's required 8 × 7 panel cutout, and
         the printed carrier seats in the magnet-insert pocket on the same
         snap barbs as the magnet insert, in all 95 case STLs. Vault:
         measurements.md, "Push-Click: the share file is a carrier for a
         bought latch".
         ⚠ `noWall` is not decoration. The latch body runs out through that
         hole and stands proud behind the case, so a wall build has nowhere to
         put it. See the note above the list for where that is enforced.
         The 3D stage draws it (since 2026-12-18): the retainer, carrier, striker
         and the PR-001 latch are GLBs in gen2-parts, generate.js places them
         (`hasPush`), and the assembly guide snaps the latch into the case, folds
         the striker and runs the click cycle (test/pushclick-closure.test.mjs). */
      id: "pushclick", label: "Push-Click", noWall: true,
      tip: "Push-to-open: push the drawer and it pops back out. Not for wall builds — the latch stands proud behind the case.",
      parts: [
        /* ONE printed set per drawer. The source file is a single plate of
           three bodies (carrier 19.82×20.00×2.40, retainer 19.82×20.00×1.80,
           striker 8.00×20.20×4.85), so one plate serves one drawer — unlike
           the magnet clip above, which bills 2 because it is a facing pair.
           RELEASED 2026-12-19 (Joey: "make sure we have this as a live option in
           the current planner ... and links to each of the sites to download
           from"): the `unreleased` flag is gone and LINK_OVERRIDES carries the
           Printables, Thangs and Cults pages under the listing title below.
           ⚠ THE LISTING IS MODULITH-NAMED (Joey, 2026-12-18), the row is not.
           That is this file's own convention, not an inconsistency: a row's
           `name` is the planner's internal key, which partName() strips to
           "Push-Click Hardware" for display and the goldens pin; `linkAs` is
           the real marketplace title. Everything released since the rebrand
           works this way - the Filament Sample Chip Drawers are
           "GEN2 <L>-<size> <style> Filament Sample Chip Drawer" rows pointing
           at "MODULITH <L> <style> Filament Sample Chip Drawers" pages. So
           `linkAs` below is the string a Printables/Thangs page must be
           titled for the link to resolve, and it becomes a LINK_OVERRIDES key
           the day that page exists. It no longer points at the universal
           hardware pack, which will not carry these three pieces. */
        { name: () => "GEN2 Push-Click Hardware", qtyPerDrawer: 1, linkAs: "MODULITH Push-Click Hardware",
          note: "One printed set per drawer: the retainer that holds the latch in the case's back-wall slot, the carrier that clips to the drawer back, and the striker that folds at its living hinge and reaches back from the carrier to meet the latch." },
        { name: () => "PR-001 push-to-open latch", qtyPerDrawer: 1, hardware: true,
          note: "Bought, not printed · one per drawer. Sold as PR-001, and as PR-002 — the same part. Far cheaper by the ten or twenty than singly." },
      ],
    },
  ],

  /* -----------------------------------------------------------------------
     Part-name templates. Edit these if listing names change — link fallback
     searches use the exact generated name.
     `size` is e.g. "2W-1H"; `style` is a faceplate/door style label.
     ----------------------------------------------------------------------- */
  partNames: {
    drawer:      (len, size, fillLabel) => `GEN2 ${len}-${size} ${fillLabel}`,
    case:        (len, size)            => `GEN2 ${len} Case - ${size}`,
    extender:    (len, w)               => `GEN2 ${len} Case Extender - ${w}W-1H`,
    shelfInsert: (len, w)               => `GEN2 ${len} Shelf Insert - ${w}W`,
    /* The lip carries NO length: it is width-sized hardware that fits every
       collection, the same as the faceplates and back covers - where a length
       prefix "read as length-specific and confused people". */
    shelfLip: (w)                       => `GEN2 Shelf Lip - ${w}W`,
    // Faceplates + back covers are UNIVERSAL across lengths (width × height
    // only — shared hardware), so their names carry no length. `len` stays in
    // the signature for caller symmetry. (2026-07-12, Joey: a "240" prefix on
    // a universal part read as length-specific and confused people.)
    faceplate:   (len, size, style)     => `GEN2 ${style} Decor Faceplate - ${size}`,
    backCover:   (len, size)            => `GEN2 Decor Faceplate Back Cover - ${size}`,
    // universal like the faceplates (2026-11-20): one door GLB serves every collection, so no length in the name
    door:        (len, size, style, hand) => `GEN2 ${style} Door - ${size}${hand === "right" ? " - Right-Hinged" : ""}`,
    sideCover:   (len, h)               => `GEN2 ${len} Side Cover - ${h}H`,
    // universal like the faceplates: one chip fits every chip drawer (2026-11-07)
    filamentChip: ()                    => "GEN2 Filament Sample Chip",
    // and its title pieces (2026-11-08): one universal set, the 3MFs in every chip drawer download
    filamentChipTitles: ()              => "GEN2 Filament Sample Chip Title Pieces",
    coverUpper:    (len, w)             => `GEN2 ${len} Cover Upper (CU) - ${w}W`,
    coverLower:    (len, w)             => `GEN2 ${len} Cover Lower (CL) - ${w}W`,
    footRailUpper: (len, w)             => `GEN2 ${len} Foot Rail Upper (FR-U) - ${w}W`,
    footRailLower: (len, w)             => `GEN2 ${len} Foot Rail Lower (FR-L) - ${w}W`,
    foot:          ()                   => "GEN2 Foot (TPU)",
    // handed (2026-11-19): a left-hinged door's hinge is marked L, its latch clips R; a right-hinged door's the reverse
    hinge:       (hand)                 => `GEN2 Cabinet Hinge (1H) - ${hand === "right" ? "Right" : "Left"}-Hinged Door`,
    latch:       (hand)                 => `GEN2 Door Latch (1H) - ${hand === "right" ? "Right" : "Left"}-Hinged Door`,
    knob:        (series)               => `GEN2 ${series} Knob`,
    quickLockL:  ()                     => "GEN2 QuickLock - Left",
    quickLockR:  ()                     => "GEN2 QuickLock - Right",
  },

  // Parts that aren't published yet — shown with a "coming soon" tag
  // instead of download links. Remove entries as they're released.
  // (backCover left this list 2026-07-12 — the covers ship inside every
  // faceplate series download since v2602, so its rows link the chosen
  // style's series page via linkAs.)
  // (gridfinityDrawer left this list 2026-10-03 — the five MODULITH Gridfinity
  // Decor Drawers pages went live 2026-09-24, on Thangs and Printables.)
  // (sideCover left this list 2026-10-29 — the six MODULITH Side Covers pages
  // went live 2026-10-10, on Printables and Thangs; first edit made here, in the
  // merged planner, after the old planner became a forward page at cutover.)
  // (chipDrawer left this list 2026-11-09 - the twelve MODULITH Filament Sample
  // Chip Drawers pages went live that day on Printables and Thangs, after Joey's
  // 59 test print; they are in LINK_OVERRIDES. The 185 and 240 pages are his
  // repurposed GEN2 filament drawer pages, so their ids are older.)
  // (door, hinge, latch and knob left this list 2026-11-21: the Essential cabinet doors went live on Printables and
  // Thangs with the handed hinges and latches and both knobs, one page each, all in LINK_OVERRIDES under
  // "MODULITH Essential Cabinet Doors". The PREMIUM door styles have no files yet, so a door row stays "coming soon"
  // per style: js/rules/bom.js reads "door:<style id>".)
  // ("door:chevron" left this list with the MODULITH Chevron Cabinet Doors pages: Printables 1925578 and Thangs 1664247,
  // paid and in the Club, all 48 doors on one page per store, in LINK_OVERRIDES under that title. Prepared 2026-11-22 on
  // Joey's "Yes, when we publish"; it ships when those pages go public. EdgeLabel and Classic Pro have no files yet.)
  unreleased: ["door:edgelabel", "door:classicpro"],

  /* Filament Sample Chip Drawers (v2611, 2026-11-07). A 1W-0.5H drawer that
     holds filament sample chips on edge in two slotted lanes, in Classic (the
     one-piece Classic drawer, grip moulded in) and Decor (the Decor Parts
     Drawer's closed front: a faceplate, no back cover). Same envelope as the
     standard 1W-0.5H drawer of the same collection, so it swaps in for one. A
     classic OR decor unit carries `variant: "chips"`; the field's ABSENCE is the
     standard drawer. Only 1W-0.5H exists: anywhere else the variant is kept and
     the standard drawer is billed (the Gridfinity rule). Each chip drawer adds an
     optional row for the chip itself, which ships in the same download.
     ⚠ Mirrored as CHIPS in the viewer's generate.js - keep the two in step. */
  chips: {
    lengths: [59, 115, 165, 185, 240, 270],
    width: 1,
    height: 0.5,
    lanes: 2,
    slotsPerLane: { 59: 8, 115: 22, 165: 35, 185: 40, 240: 53, 270: 61 },
    label: "Filament Sample Chip Drawer",
    /* the title pieces (2026-11-08, Joey: "include the sample chips and also the sample chip title pieces"): black material
       titles that stand in a lane between chips, shipped as two ready-to-print 3MFs (Bambu Studio, PrusaSlicer) of this
       many named titles plus a blank. The set is D:\Claude - Output\Filament Sample Chip Drawers\Title Pieces\titles.json. */
    titles: 35,
  },

  /* Classic Open Bin Drawers (v2612, 2026-12-04; Joey: "we also need to get them into the catalog and planner"). A Classic
     drawer whose front is opened up above the moulded grip, so small parts sit one reach away; the floor is FLAT. Same
     envelope as the standard Classic drawer of the same size (GLB overlay 2026-12-04: identical to 0.05 mm), so it swaps
     in for one, and the unit is otherwise a standard Classic 1H drawer: case, back, magnet insert and stoppers billed as
     ever. A CLASSIC unit only carries `variant: "openBin"` (there is no Decor one: a retype to Decor drops it); the
     field's ABSENCE is the standard drawer. 1H only, 1W-4W (the 59's 2W cap applies): anywhere else the variant is kept
     and the standard drawer is billed (the Gridfinity rule). Released: the six MODULITH pages are live.
     ⚠ Mirrored as OPEN_BIN in the viewer's generate.js - keep the two in step. */
  openBin: {
    lengths: [59, 115, 165, 185, 240, 270],
    heights: [1],
    label: "Classic Open Bin Drawer",
  },

  /* Gridfinity Decor drawers (v2609, 2026-09-18). A Decor drawer with a 42 mm
     Gridfinity grid in its floor, a half-grid channel down the right side, four
     optional 6x2 mm magnet slots per full cell and a tear-away front, on the SAME
     envelope as the standard Decor drawer, so it swaps in for one of the same
     size. A decor unit carries `variant: "gridfinity"`; the field's ABSENCE is
     the standard drawer. Only these lengths and heights exist (no 59, no 0.5H or
     3H): anywhere else the variant is kept and the standard drawer is billed.
     The tear-away front does the back cover's job and blocks one, so a
     Gridfinity drawer bills no back cover.
     ⚠ Mirrored as GRIDFINITY in the viewer's generate.js - keep the two in step. */
  gridfinity: {
    lengths: [115, 165, 185, 240, 270],
    heights: [1, 1.5, 2],
    cellsDeep: { 115: 2, 165: 3, 185: 4, 240: 5, 270: 6 },   // cells across = 2W - 1
    label: "Gridfinity Decor Drawer",
  },

  /* GLASS TOP and DRAWER INSERTS (Joey, 2026-11-25).
     topCover "glass" (the build's choice) or a unit's own top "glass" (2026-12-08): one printed Glass Top Cover on
     that top case, in place of BOTH cover layers, with a bought tempered glass cutting board resting on it. Only
     where it can be built: a 240 tabletop build with a level top, on a top case that is 2W or 4W (the two boards
     that exist), at most maxRun boards side by side (a board is a little wider than its case, so boards that
     touch push each other outward). Under glass a drawer takes no stoppers, and a frame ties nothing together
     across the top.
     inserts: a printed insert dropped into a plain 1H drawer, Classic or Decor. A list, because more are planned.
     Both fields are ADDITIVE and absent on every older build, which reads as the standard covers / no insert.
     ⚠ Mirrored as GLASS_TOP and INSERTS in js/generate.js - keep the two in step. */
  glassTop: {
    lengths: [240], widths: [2, 4], maxRun: 3,
    board: { 2: "7 × 10 in", 4: "14 × 10 in" },
    page: "MODULITH Glass Top Coffee Station Kit 240",
  },
  inserts: [
    { id: "kcup", label: "K-cup", lengths: [240], widths: [2, 4], heights: [1],
      part: (len, w) => `GEN2 ${len} K-cup Insert - ${w}W`,
      note: "Drops into the drawer, holes up, and holds K-cups upright.",
      page: "MODULITH Glass Top Coffee Station Kit 240" },
  ],

  /* Which collections' shelf decks carry a SECOND lip slot pair, so a shelf
     there can take a mid lip as well as the front one. MEASURED off the shipped
     inserts by rasterising the deck and locating the openings the lip's tabs
     drop through: every length puts the front pair 7.39 mm back, and only these
     two carry another (240 at +84 mm, 270 at +144 mm behind it).
     ⚠ Mirrored as `LIP.mid` in the viewer's generate.js, which also needs the
     offsets to place them - keep the two in step. Joey's rule is front first,
     always, so a lip value is "front" or "both", never a rear-only shelf. */
  shelfMidLipLengths: [240, 270],

  /* Drawer labels (2026-10-02). A build may carry `labelStyle` - the label
     generator's set-wide settings - and each labelled unit a `labelBadge`, its
     left icon or letter. These are the generator's OWN input limits (EdgeLabel
     generator index.html: Text size 2-18 mm (6.5 until 2026-12-02), Text depth 0.2-1.2 mm, Badge
     size 4-22 mm, the letter badge's maxlength 4), so the planner never stores
     a value the generator would not let a person type. ⚠ Mirrored in the 3D
     Build Studio's js/label-spec.js; its test compares both copies with the
     generator's inputs when the checkouts sit side by side. */
  labelSpec: {
    limits: { capMm: [2, 18], depth: [0.2, 1.2], badgeSize: [4, 22] },
    flags: ["bold", "allCaps", "predictIcons"],
    charMax: 4,
  },

  // Exact part names not modeled yet, same "coming soon" treatment as
  // `unreleased` above but for SPECIFIC size/length combos rather than a whole
  // part type — e.g. some drawer sizes exist for one length but not another.
  // A missing render in a batch usually means the model itself isn't done, so
  // this is populated alongside IMAGE_OVERRIDES from what a render batch left out.
  unreleasedParts: [
    // Classic Drawers are COMPLETE as of 2026-08-02 — the six 3H sizes at
    // 115/240/270 that the 2026-07-11 batch left out were modeled, so all six
    // lengths ship all 18. (This list is the SECOND gate: dropping the viewer's
    // classicMaxHH and the planner's maxClassicH still leaves a row reading
    // "coming soon" with its download links suppressed until the name goes.)
    // 270 Decor Drawer: one gap in an otherwise-complete batch.
    "GEN2 270-4W-1H Decor Drawer",
  ],

  /* Short instructional YouTube videos, played in the in-page modal. Surfaced
     as "▶ Watch" chips wherever the context matches: `fills` → shown in the
     toolbar when a unit of that fill is selected; `mounts` → shown next to
     that mount's parts-list section; `faceStyles` → shown in the faceplate
     style picker when that style is chosen. Adding a video = adding a row. */
  videos: [
    { id: "b2xK4EpuWog", title: "Cabinet assembly & wall installation",
      fills: ["cabinet"], mounts: ["wall"] },
    { id: "3rPmE_q4KH0", title: "EdgeLabel faceplate assembly",
      faceStyles: ["edgelabel"] },
  ],
};

/* ---------------------------------------------------------------------------
   Cover / foot-rail brick-stagger solver + BOM helpers.
   Tiles a width N (W units) into 1W/2W pieces across two staggered layers
   (upper + lower) so their seams never align. Returns piece counts per layer.
   - 1W / 2W: single piece, lower layer optional (snaps to the case).
   - odd ≥3 : one 1W per layer on opposite ends, rest 2W; both layers required.
   - even ≥4: one all-2W layer, the other with a 1W cap at both ends; both req'd.
   --------------------------------------------------------------------------- */
function brickTiling(n) {
  if (n <= 0) return { upper: {}, lower: {}, lowerOptional: true };
  if (n === 1) return { upper: { 1: 1 }, lower: { 1: 1 }, lowerOptional: true };
  if (n === 2) return { upper: { 2: 1 }, lower: { 2: 1 }, lowerOptional: true };
  if (n % 2 === 1) {
    const twos = (n - 1) / 2;
    return { upper: { 1: 1, 2: twos }, lower: { 1: 1, 2: twos }, lowerOptional: false };
  }
  return { upper: { 2: n / 2 }, lower: { 1: 2, 2: (n - 2) / 2 }, lowerOptional: false };
}

function addMix(target, mix) {
  for (const w in mix) target[w] = (target[w] || 0) + mix[w];
}

// One BOM line per width present (2W first, then 1W), merging `extra` fields.
function mixLines(mix, nameFn, len, extra) {
  const out = [];
  [2, 1].forEach((w) => {
    if (mix[w]) out.push(Object.assign({ name: nameFn(len, w), qty: mix[w] }, extra));
  });
  return out;
}

// Covers (CU + CL) tiled over each contiguous run. Shared by tabletop + wall.
// Returns { items, screws } where screws = optional M3-6mm count (1 per W).
// Covers got their own per-length product pages 2026-07-11 — rows link there
// now, not to the Table Top Kit bundle.
function buildCoverItems(len, runs, opts) {
  const P = GEN2.partNames;
  const hasStoppers = !!(opts && opts.hasStoppers);
  const cu = {}, cl = {};
  let screws = 0;
  /* ⚠ `lowerOptional` USED TO BE THROWN AWAY HERE. brickTiling() computes it
     per run - false on runs of 3W and up, where the staggered layout needs
     both layers to tie the sections together - and this function aggregated
     every Cover Lower into one mix without ever reading it. The fact survived
     only inside the note string below, so nothing downstream could act on it.
     Now each run contributes its CAUSE, and the row resolves them. */
  let staggerRequired = false, rigidityOnly = false;
  runs.forEach((run) => {
    const t = brickTiling(run.width);
    addMix(cu, t.upper);
    addMix(cl, t.lower);
    if (t.lowerOptional) rigidityOnly = true; else staggerRequired = true;
    screws += run.width;
  });

  /* THE COVER LOWER'S REASONS, per Joey 2026-08-22. A run whose layout needs
     the lower layer makes it core; stoppers make it required by that choice
     (they seat INTO the lower cover); otherwise it is a rigidity enhancement.
     A build can hit several of these at once, so they are all preserved and
     the strongest wins the row. */
  const lowerReasons = [];
  if (staggerRequired) {
    lowerReasons.push(Object.assign(core('top.enclosure'),
      { basis: basis('cover.layout', 'staggered', 'build') }));
  }
  if (hasStoppers) {
    lowerReasons.push(Object.assign(option('drawer.stopper.seat', 'drawer.stoppers'),
      { basis: basis('drawer.stoppers', 'on', 'build') }));
  }
  if (rigidityOnly && !staggerRequired && !hasStoppers) {
    lowerReasons.push(enhancement('top.rigidity'));
  }

  const covers = `GEN2 ${len} Covers`;
  const items = [];
  mixLines(cu, P.coverUpper, len, Object.assign(
    { linkAs: covers, note: "Snaps over the Cover Lower for a smooth finished top." },
    // the UPPER layer is what closes the top on every covered build
    { requirement: core('top.enclosure') }))
    .forEach((i) => items.push(i));
  mixLines(cl, P.coverLower, len, Object.assign(
    { linkAs: covers, note: "Optional on 1W/2W-only builds, but needed for drawer stoppers and rigidity." },
    resolveReasons(lowerReasons)))
    .forEach((i) => items.push(i));
  return { items, screws };
}

/* A glass top's rows: one frame and one bought board per top case (GEN2.glassTop). No screws: the frame is
   held by the case's QuickLocks and the board only rests on it. `widths` = the top cases' widths. */
function buildGlassTopItems(len, widths) {
  const G = GEN2.glassTop, mix = {};
  widths.forEach((w) => { mix[w] = (mix[w] || 0) + 1; });
  const items = [];
  Object.keys(mix).map(Number).sort((a, b) => a - b).forEach((w) => {
    items.push({ name: `GEN2 ${len} Glass Top Cover - ${w}W`, qty: mix[w], linkAs: G.page,
      note: "Slides over its case from the back in place of both the lower and the upper cover. A drawer under it takes no stoppers.",
      requirement: core('top.enclosure') });
  });
  Object.keys(mix).map(Number).sort((a, b) => a - b).forEach((w) => {
    items.push({ name: `Tempered glass cutting board ${G.board[w]}`, qty: mix[w], hardware: true,
      note: "Rests on the Glass Top Cover · about 3 mm thick, its own rubber feet sit in the frame's grooves.",
      requirement: core('top.enclosure') });
  });
  return { items, screws: 0 };
}

/* ---------------------------------------------------------------------------
   Download links. Keyed by the generated part name OR by a shared "collection"
   key that many sizes resolve to (see partLinks / COLLECTION_RULES below —
   e.g. every 185 case size points at "GEN2 185 Cases - All").
   Values: { p: printablesURL, t: thangsURL, m: makerworldURL, c: cultsURL } — any may be omitted.
   Resolution order per platform: exact name → collection page → platform search
   (Cults 3D has no search: a part without a `c:` page gets no Cults link).
   URLs sourced from the verified GEN2 Printables/Thangs link inventory; the `c:`
   urls (2026-11-27; the 115/240 rails, wall brackets, cabinet pages, 270 Under-Table kit and
   240 extenders 2026-11-30; Hardware, the 59/165/185/270 rails, the 240 chip drawers, the 185
   Under-Table kit, BlockBar and Crystal 2026-12-02; the 115/270 Classic Drawers, the old GEN2
   pages updated in place, the Chevron faceplates and doors and the 59 extenders, also 2026-12-02)
   are the live MODULITH Cults pages in the vault's uploads ledger (docs/marketplace/pages.csv,
   platform cults, its `planner keys`). The Glass Top Coffee Station Kit stays off Cults (Joey).
   --------------------------------------------------------------------------- */
const LINK_OVERRIDES = {
  // ---- Under-table rails (Printables pages for every length, 2026-07-12).
  //      Thangs renamed all six to "GEN2 Under Table Rails - <L>" 2026-07-29
  //      (old names: SMALL / MEDIUM / 165 / STANDARD / 240 Lite / LARGE). The
  //      model ids are unchanged and Thangs resolves by the trailing id, so the
  //      old urls still land — these are the canonical forms. Printables rails
  //      pages were NOT renamed in that cycle. ----
  "GEN2 Under Table Rails - 59":  { p: "https://www.printables.com/model/1053797-gen2-rails-59-small", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%2059-1165763", m: "https://makerworld.com/en/models/3093597-gen2-under-table-rails-59", c: "https://cults3d.com/en/3d-model/tool/modulith-59-under-table-rails" },
  "GEN2 Under Table Rails - 115": { p: "https://www.printables.com/model/1053795-gen2-rails-115-medium", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20115-1165720", m: "https://makerworld.com/en/models/755511-gen2-under-table-rails-115", c: "https://cults3d.com/en/3d-model/tool/modulith-115-under-table-rails" },
  "GEN2 Under Table Rails - 165": { p: "https://www.printables.com/model/1053557-gen2-rails-165-mini", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20165-1165793", m: "https://makerworld.com/en/models/939507-gen2-under-table-rails-165", c: "https://cults3d.com/en/3d-model/tool/modulith-165-under-table-rails" },
  "GEN2 Under Table Rails - 185": { p: "https://www.printables.com/model/1052357-gen2-rails-185-standard", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20185-1163830", m: "https://makerworld.com/en/models/2199580-gen2-under-table-rails-185", c: "https://cults3d.com/en/3d-model/tool/modulith-185-under-table-rails" },
  "GEN2 Under Table Rails - 240": { p: "https://www.printables.com/model/1322484-gen2-rails-240", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20240-1360077", m: "https://makerworld.com/en/models/1516579-gen2-under-table-rails-240", c: "https://cults3d.com/en/3d-model/tool/modulith-240-under-table-rails" },
  "GEN2 Under Table Rails - 270": { p: "https://www.printables.com/model/1053793-gen2-rails-270-large", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Under%20Table%20Rails%20-%20270-1165816", m: "https://makerworld.com/en/models/1938132-gen2-under-table-rails-270", c: "https://cults3d.com/en/3d-model/tool/modulith-270-under-table-rails" },

  // ---- Cases — one "{len} Cases - All" collection page per length ----
  "GEN2 59 Cases - All":  { p: "https://www.printables.com/model/1658749-gen2-59-cases-all", t: "https://than.gs/m/1535454", m: "https://makerworld.com/en/models/3092550-gen2-59-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-59-cases-all" },
  "GEN2 115 Cases - All": { p: "https://www.printables.com/model/1658744-gen2-115-cases-all", t: "https://than.gs/m/1535435", m: "https://makerworld.com/en/models/3092499-gen2-115-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-115-cases-all" },
  "GEN2 165 Cases - All": { p: "https://www.printables.com/model/1658722-gen2-165-cases-all", t: "https://than.gs/m/1535457", m: "https://makerworld.com/en/models/3092414-gen2-165-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-165-cases-all" },
  "GEN2 185 Cases - All": { p: "https://www.printables.com/model/1658700-gen2-185-cases-all", t: "https://than.gs/m/1535455", m: "https://makerworld.com/en/models/3092219-gen2-185-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-185-cases-all" },
  "GEN2 240 Cases - All": { p: "https://www.printables.com/model/1658608-gen2-240-cases-all", t: "https://than.gs/m/1535459", m: "https://makerworld.com/en/models/3091292-gen2-240-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-240-cases-all" },
  "GEN2 270 Cases - All": { p: "https://www.printables.com/model/1658688-gen2-270-cases-all", t: "https://than.gs/m/1535458", m: "https://makerworld.com/en/models/3092111-gen2-270-cases-all", c: "https://cults3d.com/en/3d-model/tool/modulith-270-cases-all" },

  // ---- Case extenders ----
  //      Thangs (2026-12-21, Joey), read in the Thangs API that day: GEN2 59 - Case Extenders (1504074) holds the 59's 1W
  //      and 2W, all the 59 bills, so the whole family links it; GEN2 115 - Case Extenders (1504075) holds only the 115's
  //      1W and 2W, so those two rows link it by exact name and the 3W and 4W keep a Thangs search (Printables and Cults
  //      come from the collection entry, partLinks). The four other lengths have no Thangs page. Mirrored in generate.js
  //      (LINKS_BY_LEN.extender[59], EXTENDER_THANGS_BY_WIDTH).
  "GEN2 59 Case Extenders":  { p: "https://www.printables.com/model/1563420-gen2-59-case-extenders", t: "https://than.gs/m/1504074", c: "https://cults3d.com/en/3d-model/tool/modulith-59-case-extenders" },
  "GEN2 115 Case Extenders": { p: "https://www.printables.com/model/1563509-gen2-115-case-extenders", c: "https://cults3d.com/en/3d-model/tool/modulith-115-case-extenders" },
  "GEN2 115 Case Extender - 1W-1H": { t: "https://than.gs/m/1504075" },
  "GEN2 115 Case Extender - 2W-1H": { t: "https://than.gs/m/1504075" },
  "GEN2 165 Case Extenders": { p: "https://www.printables.com/model/1710717-gen2-165-case-extenders", c: "https://cults3d.com/en/3d-model/tool/modulith-165-case-extenders" },
  "GEN2 185 Case Extenders": { p: "https://www.printables.com/model/1706520-gen2-185-case-extenders", c: "https://cults3d.com/en/3d-model/tool/modulith-185-case-extenders" },
  "GEN2 240 Case Extenders": { p: "https://www.printables.com/model/1702093-gen2-240-case-extenders", c: "https://cults3d.com/en/3d-model/tool/modulith-240-case-extenders" },
  "GEN2 270 Case Extenders": { p: "https://www.printables.com/model/1706499-gen2-270-case-extenders", c: "https://cults3d.com/en/3d-model/tool/modulith-270-case-extenders" },

  /* ---- Shelf inserts ----
     ONE page per length carries that length's inserts AND the universal
     1W-4W shelf lips, so BOTH row families linkAs this key (see the shelf
     branch of computeBom). Printables-only for now, like the extenders
     above; adding Thangs later is a `t:` on each row. */
  "GEN2 59 Shelf Inserts":  { p: "https://www.printables.com/model/1828405-gen2-59-shelf-inserts", t: "https://than.gs/m/1595944", c: "https://cults3d.com/en/3d-model/tool/modulith-59-shelf-inserts" },
  "GEN2 115 Shelf Inserts": { p: "https://www.printables.com/model/1828408-gen2-115-shelf-inserts", t: "https://than.gs/m/1595952", c: "https://cults3d.com/en/3d-model/tool/modulith-115-shelf-inserts" },
  "GEN2 165 Shelf Inserts": { p: "https://www.printables.com/model/1828409-gen2-165-shelf-inserts", t: "https://than.gs/m/1595957", c: "https://cults3d.com/en/3d-model/tool/modulith-165-shelf-inserts" },
  "GEN2 185 Shelf Inserts": { p: "https://www.printables.com/model/1828395-gen2-185-shelf-inserts", t: "https://than.gs/m/1595956", c: "https://cults3d.com/en/3d-model/tool/modulith-185-shelf-inserts" },
  "GEN2 240 Shelf Inserts": { p: "https://www.printables.com/model/1828410-gen2-240-shelf-inserts", t: "https://than.gs/m/1595955", c: "https://cults3d.com/en/3d-model/tool/modulith-240-shelf-inserts" },
  "GEN2 270 Shelf Inserts": { p: "https://www.printables.com/model/1828411-gen2-270-shelf-inserts", t: "https://than.gs/m/1595953", c: "https://cults3d.com/en/3d-model/tool/modulith-270-shelf-inserts" },

  // ---- Classic drawers — per-length "…Classic Drawers - All" collection ----
  // 59: Thangs had only single-drawer pages until 2026-11-18, when "MODULITH 59 Classic Drawers - All" (1661209) went up.
  "GEN2 59 Classic Drawers - All":  { p: "https://www.printables.com/model/234780-gen2-59-classic-drawers-all", t: "https://than.gs/m/1661209", m: "https://makerworld.com/en/models/2364890-gen2-59-classic-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-59-classic-drawers-all" },
  "GEN2 115 Classic Drawers - All": { p: "https://www.printables.com/model/1143243-gen2-115-classic-drawers-all", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20115%20Classic%20Drawers-1069181", m: "https://makerworld.com/en/models/755424-gen2-115-classic-drawers-all", c: "https://cults3d.com/en/3d-model/tool/gen2-drawers-medium" },
  "GEN2 165 Classic Drawers - All": { p: "https://www.printables.com/model/625776-gen2-165-classic-drawers-all", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Classic%20Drawers-1044262", m: "https://makerworld.com/en/models/922620-gen2-165-classic-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-165-classic-drawers-all" },
  // no MakerWorld url — the 185 classic-drawers page was withdrawn 2026-07-25
  // (Joey); the row falls back to Printables and MakerWorld drops out of its ▾
  "GEN2 185 Classic Drawers - All": { p: "https://www.printables.com/model/278293-gen2-185-classic-drawers-all", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20-%20Classic%20Drawers-1042322", c: "https://cults3d.com/en/3d-model/tool/gen2-modular-drawers-standard" },
  "GEN2 240 Classic Drawers - All": { p: "https://www.printables.com/model/1324538-gen2-240-classic-drawers-all", t: "https://than.gs/m/1360091", m: "https://makerworld.com/en/models/1516621-gen2-240-classic-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-240-classic-drawers-all" },
  "GEN2 270 Classic Drawers - All": { p: "https://www.printables.com/model/1164306-gen2-270-classic-drawers-all", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Drawers%20-%20Large-1093398", m: "https://makerworld.com/en/models/1938234-gen2-270-classic-drawers-all", c: "https://cults3d.com/en/3d-model/tool/gen2-slim-drawers-large" },

  // ---- Decor drawers — per-length "…Decor Drawers - All" collection ----
  "GEN2 59 Decor Drawers - All":  { p: "https://www.printables.com/model/1070454-gen2-59-decor-drawers-all", t: "https://than.gs/m/1481534", m: "https://makerworld.com/en/models/2364145-gen2-59-decor-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-59-decor-drawers-all" },
  "GEN2 115 Decor Drawers - All": { p: "https://www.printables.com/model/1307794-gen2-115-decor-drawers-all", t: "https://than.gs/m/1158598", m: "https://makerworld.com/en/models/755457-gen2-115-decor-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-115-decor-drawers-all" },
  "GEN2 165 Decor Drawers - All": { p: "https://www.printables.com/model/1100978-gen2-165-decor-drawers-all", t: "https://than.gs/m/1493950", m: "https://makerworld.com/en/models/861753-gen2-165-decor-drawers-all", c: "https://cults3d.com/en/3d-model/tool/gen2-165-1w-0-5h-decor-drawer" },
  "GEN2 185 Decor Drawers - All": { p: "https://www.printables.com/model/964551-gen2-185-decor-drawers-all", t: "https://than.gs/m/1116945", m: "https://makerworld.com/en/models/1253173-gen2-185-decor-drawers-all", c: "https://cults3d.com/en/3d-model/home/gen2-decor-drawers-standard" },
  "GEN2 240 Decor Drawers - All": { p: "https://www.printables.com/model/1322479-gen2-240-decor-drawers-all", t: "https://than.gs/m/1360074", m: "https://makerworld.com/en/models/1516607-gen2-240-decor-drawers-all", c: "https://cults3d.com/en/3d-model/tool/modulith-240-decor-drawers-all" },
  "GEN2 270 Decor Drawers - All": { p: "https://www.printables.com/model/1062961-gen2-270-decor-drawers-all", t: "https://than.gs/m/1171387", m: "https://makerworld.com/en/models/1938424-gen2-270-decor-drawers-all", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-drawers-large" },

  // ---- Gridfinity Decor drawers — one MODULITH page per length (all live 2026-09-24;
  //      Printables ids from its API, Thangs ids from TICKET-listing-images-2026-09-23.md) ----
  "MODULITH 115 Gridfinity Decor Drawers": { p: "https://www.printables.com/model/1852804-modulith-115-gridfinity-decor-drawers", t: "https://than.gs/m/1609256", c: "https://cults3d.com/en/3d-model/tool/modulith-115-gridfinity-decor-drawers" },
  "MODULITH 165 Gridfinity Decor Drawers": { p: "https://www.printables.com/model/1852834-modulith-165-gridfinity-decor-drawers", t: "https://than.gs/m/1609255", c: "https://cults3d.com/en/3d-model/tool/gen2-2x1-decor-gridfinity-magnet-double-drawer-mini" },
  "MODULITH 185 Gridfinity Decor Drawers": { p: "https://www.printables.com/model/1852597-modulith-185-gridfinity-decor-drawers", t: "https://than.gs/m/1609253", c: "https://cults3d.com/en/3d-model/tool/gen2-2x1-decor-gridfinity-magnet-double-drawer-standard" },
  "MODULITH 240 Gridfinity Decor Drawers": { p: "https://www.printables.com/model/1852867-modulith-240-gridfinity-decor-drawers", t: "https://than.gs/m/1609254", c: "https://cults3d.com/en/3d-model/tool/modulith-240-gridfinity-decor-drawers" },
  "MODULITH 270 Gridfinity Decor Drawers": { p: "https://www.printables.com/model/1852873-modulith-270-gridfinity-decor-drawers", t: "https://than.gs/m/1609252", c: "https://cults3d.com/en/3d-model/tool/modulith-270-gridfinity-decor-drawers" },

  // ---- Filament Sample Chip Drawers (v2611) - a MODULITH page per style per
  //      length, all live 2026-11-09 (Printables slugs from its API, Thangs
  //      short links checked in a browser). The chip and title piece rows link
  //      these too, through linkAs. 185/240 are the repurposed GEN2 pages. ----
  "MODULITH 59 Classic Filament Sample Chip Drawers":  { p: "https://www.printables.com/model/1907113-modulith-59-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1654495", c: "https://cults3d.com/en/3d-model/tool/modulith-59-classic-filament-sample-chip-drawers" },
  "MODULITH 59 Decor Filament Sample Chip Drawers":    { p: "https://www.printables.com/model/1907114-modulith-59-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1654499", c: "https://cults3d.com/en/3d-model/tool/modulith-59-decor-filament-sample-chip-drawers" },
  "MODULITH 115 Classic Filament Sample Chip Drawers": { p: "https://www.printables.com/model/1907116-modulith-115-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1654501", c: "https://cults3d.com/en/3d-model/tool/modulith-115-classic-filament-sample-chip-drawers" },
  "MODULITH 115 Decor Filament Sample Chip Drawers":   { p: "https://www.printables.com/model/1907118-modulith-115-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1654502", c: "https://cults3d.com/en/3d-model/tool/modulith-115-decor-filament-sample-chip-drawers" },
  "MODULITH 165 Classic Filament Sample Chip Drawers": { p: "https://www.printables.com/model/1907120-modulith-165-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1654504", c: "https://cults3d.com/en/3d-model/tool/modulith-165-classic-filament-sample-chip-drawers" },
  "MODULITH 165 Decor Filament Sample Chip Drawers":   { p: "https://www.printables.com/model/1907121-modulith-165-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1654505", c: "https://cults3d.com/en/3d-model/tool/modulith-165-decor-filament-sample-chip-drawers" },
  "MODULITH 185 Classic Filament Sample Chip Drawers": { p: "https://www.printables.com/model/270907-modulith-185-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1269482", c: "https://cults3d.com/en/3d-model/tool/gen2-filament-drawer-standard" },
  "MODULITH 185 Decor Filament Sample Chip Drawers":   { p: "https://www.printables.com/model/1189655-modulith-185-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1268614", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-filament-drawer-standard" },
  "MODULITH 240 Classic Filament Sample Chip Drawers": { p: "https://www.printables.com/model/1347965-modulith-240-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1378551", c: "https://cults3d.com/en/3d-model/tool/modulith-240-classic-filament-sample-chip-drawers" },
  "MODULITH 240 Decor Filament Sample Chip Drawers":   { p: "https://www.printables.com/model/1347927-modulith-240-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1378535", c: "https://cults3d.com/en/3d-model/tool/modulith-240-decor-filament-sample-chip-drawers" },
  "MODULITH 270 Classic Filament Sample Chip Drawers": { p: "https://www.printables.com/model/1907129-modulith-270-classic-filament-sample-chip-drawers", t: "https://than.gs/m/1654510", c: "https://cults3d.com/en/3d-model/tool/modulith-270-classic-filament-sample-chip-drawers" },
  "MODULITH 270 Decor Filament Sample Chip Drawers":   { p: "https://www.printables.com/model/1907133-modulith-270-decor-filament-sample-chip-drawers", t: "https://than.gs/m/1654511", c: "https://cults3d.com/en/3d-model/tool/modulith-270-decor-filament-sample-chip-drawers" },

  // ---- Classic Open Bin Drawers (v2612) - one MODULITH page per length, all live by 2026-12-04 on Printables, Thangs
  //      and Cults 3D. ----
  "MODULITH 59 Classic Open Bin Drawers":  { p: "https://www.printables.com/model/1940646-modulith-59-classic-open-bin-drawers", t: "https://than.gs/m/1673067", c: "https://cults3d.com/en/3d-model/tool/modulith-59-classic-open-bin-drawers" },
  "MODULITH 115 Classic Open Bin Drawers": { p: "https://www.printables.com/model/1940653-modulith-115-classic-open-bin-drawers", t: "https://than.gs/m/1673069", c: "https://cults3d.com/en/3d-model/tool/modulith-115-classic-open-bin-drawers" },
  "MODULITH 165 Classic Open Bin Drawers": { p: "https://www.printables.com/model/1940655-modulith-165-classic-open-bin-drawers", t: "https://than.gs/m/1673070", c: "https://cults3d.com/en/3d-model/tool/modulith-165-classic-open-bin-drawers" },
  "MODULITH 185 Classic Open Bin Drawers": { p: "https://www.printables.com/model/1940596-modulith-185-classic-open-bin-drawers", t: "https://than.gs/m/1672784", c: "https://cults3d.com/en/3d-model/tool/modulith-185-classic-open-bin-drawers" },
  "MODULITH 240 Classic Open Bin Drawers": { p: "https://www.printables.com/model/1940657-modulith-240-classic-open-bin-drawers", t: "https://than.gs/m/1673075", c: "https://cults3d.com/en/3d-model/tool/modulith-240-classic-open-bin-drawers" },
  "MODULITH 270 Classic Open Bin Drawers": { p: "https://www.printables.com/model/1940658-modulith-270-classic-open-bin-drawers", t: "https://than.gs/m/1673080", c: "https://cults3d.com/en/3d-model/tool/modulith-270-classic-open-bin-drawers" },

  // ---- The Glass Top Coffee Station Kit: its Glass Top Cover and K-cup Insert rows funnel here ----
  //      Thangs 1666921 (2026-12-21, Joey: the K-cup Inserts linked a Thangs search): "MODULITH Glass Top Coffee Station
  //      Kit - 240", a Club page, its files read in the Thangs API that day - K-cup Insert 240-2W/4W, Glass Top Cover
  //      240-2W/4W among 17 (the uploads ledger's twin of printables:1507379). Mirrored in generate.js links.glassTop.
  "MODULITH Glass Top Coffee Station Kit 240": { p: "https://www.printables.com/model/1507379-modulith-glass-top-coffee-station-kit-240", t: "https://than.gs/m/1666921" },

  // ---- Covers — dedicated per-length pages (Thangs added 2026-07-12; CL/CU rows funnel here) ----
  "GEN2 59 Covers":  { p: "https://www.printables.com/model/1777881-gen2-59-cover", t: "https://than.gs/m/1574324", m: "https://makerworld.com/en/models/3094116-gen2-59-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-59-covers" },
  "GEN2 115 Covers": { p: "https://www.printables.com/model/1777837-gen2-115-cover", t: "https://than.gs/m/1574330", m: "https://makerworld.com/en/models/3093900-gen2-115-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-115-covers" },
  "GEN2 165 Covers": { p: "https://www.printables.com/model/1774498-gen2-165-covers", t: "https://than.gs/m/1574320", m: "https://makerworld.com/en/models/3094016-gen2-165-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-165-covers" },
  "GEN2 185 Covers": { p: "https://www.printables.com/model/1777844-gen2-185-cover", t: "https://than.gs/m/1574319", m: "https://makerworld.com/en/models/3093827-gen2-185-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-185-covers" },
  "GEN2 240 Covers": { p: "https://www.printables.com/model/1777846-gen2-240-cover", t: "https://than.gs/m/1574326", m: "https://makerworld.com/en/models/3094065-gen2-240-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-240-covers" },
  "GEN2 270 Covers": { p: "https://www.printables.com/model/1777849-gen2-270-cover", t: "https://than.gs/m/1574325", m: "https://makerworld.com/en/models/3094095-gen2-270-covers", c: "https://cults3d.com/en/3d-model/tool/modulith-270-covers" },

  // ---- Foot Rails — dedicated per-length pages (Thangs added 2026-07-12; FR rows
  //      funnel here; no 59 — that collection has no foot rails) ----
  "GEN2 115 Foot Rails": { p: "https://www.printables.com/model/1777819-gen2-115-foot-rails", t: "https://than.gs/m/1574331", m: "https://makerworld.com/en/models/3093882-gen2-115-foot-rails", c: "https://cults3d.com/en/3d-model/tool/modulith-115-foot-rails" },
  "GEN2 165 Foot Rails": { p: "https://www.printables.com/model/1775386-gen2-165-foot-rails", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Foot%20Rails-1574329", m: "https://makerworld.com/en/models/3093999-gen2-165-foot-rails", c: "https://cults3d.com/en/3d-model/tool/modulith-165-foot-rails" },
  "GEN2 185 Foot Rails": { p: "https://www.printables.com/model/1777823-gen2-185-foot-rails", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20Foot%20Rails-1574328", m: "https://makerworld.com/en/models/3093787-gen2-185-foot-rails", c: "https://cults3d.com/en/3d-model/tool/modulith-185-foot-rails" },
  "GEN2 240 Foot Rails": { p: "https://www.printables.com/model/1777826-gen2-240-foot-rails", t: "https://than.gs/m/1574322", m: "https://makerworld.com/en/models/3094051-gen2-240-foot-rails", c: "https://cults3d.com/en/3d-model/tool/modulith-240-foot-rails" },
  "GEN2 270 Foot Rails": { p: "https://www.printables.com/model/1777830-gen2-270-foot-rails", t: "https://than.gs/m/1574327", c: "https://cults3d.com/en/3d-model/tool/modulith-270-foot-rails" },

  // ---- Table Top Kit V2 (feet still funnel here via linkAs).
  //      The PAGES were renamed to "GEN2 <L> Tabletop Starter Kit" on BOTH
  //      platforms 2026-07-29; ids unchanged (Printables 301s the old slug,
  //      Thangs resolves by trailing id). The KEY stays the generated BOM row
  //      name — rename that and these entries must move with it. ----
  "GEN2 Table Top Kit V2 - 115": { p: "https://www.printables.com/model/1146353-gen2-115-tabletop-starter-kit", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20115%20Tabletop%20Starter%20Kit-1245167", c: "https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-medium" },
  "GEN2 Table Top Kit V2 - 165": { p: "https://www.printables.com/model/1124278-gen2-165-tabletop-starter-kit", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20165%20Tabletop%20Starter%20Kit-1233752", c: "https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-mini" },
  "GEN2 Table Top Kit V2 - 185": { p: "https://www.printables.com/model/1118906-gen2-185-tabletop-starter-kit", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20185%20Tabletop%20Starter%20Kit-1231757", c: "https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-standard" },
  "GEN2 Table Top Kit V2 - 240": { p: "https://www.printables.com/model/1324501-gen2-240-tabletop-starter-kit", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20240%20Tabletop%20Starter%20Kit-1360073", c: "https://cults3d.com/en/3d-model/tool/modulith-240-tabletop-starter-kit" },
  "GEN2 Table Top Kit V2 - 270": { p: "https://www.printables.com/model/1163955-gen2-270-tabletop-starter-kit", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20270%20Tabletop%20Starter%20Kit-1253780", c: "https://cults3d.com/en/3d-model/tool/gen2-table-top-kit-v2-large" },

  // ---- Wall Mount Kit – Lite — ONE universal brackets page for every length
  //      (2026-07-12, Joey: the 1W/2W/3W sections are shared hardware, so the
  //      per-length pages were retired in favor of the single brackets page) ----
  "GEN2 Wall Mount Kit - Lite - 59":  { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },
  "GEN2 Wall Mount Kit - Lite - 115": { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },
  "GEN2 Wall Mount Kit - Lite - 165": { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },
  "GEN2 Wall Mount Kit - Lite - 185": { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },
  "GEN2 Wall Mount Kit - Lite - 240": { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },
  "GEN2 Wall Mount Kit - Lite - 270": { p: "https://www.printables.com/model/1777719-gen2-wall-mount-brackets", t: "https://than.gs/m/1574321", c: "https://cults3d.com/en/3d-model/tool/modulith-wall-mount-brackets" },

  // ---- Universal hardware (QuickLocks funnel here via linkAs) ----
  "GEN2 Hardware": { p: "https://www.printables.com/model/1012796-gen2-hardware", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Hardware-1141439", c: "https://cults3d.com/en/3d-model/tool/modulith-hardware" },

  // ---- Decor faceplate series — one page per style ----
  "GEN2 Decor - Faceplates - EdgeLabel Series":   { p: "https://www.printables.com/model/1093933-gen2-decor-faceplates-edgelabel-series", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplate%20-%20EdgeLabel-1215609", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-faceplate-edgelabel-series-jerrari-2" },
  "GEN2 Decor - Faceplates - Classic Pro Series": { p: "https://www.printables.com/model/1291210-gen2-decor-faceplates-classic-pro-series", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Classic%20Pro%20Series-1332444", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-pro-series" },
  "GEN2 Decor - Faceplates - Essential Series":   { p: "https://www.printables.com/model/964559-gen2-decor-faceplates-essential-series", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Faceplates%20-%20Essential%20Series-1116946", c: "https://cults3d.com/en/3d-model/home/gen2-decor-faceplates-essential-series" },
  // the FREE Classic series (2026-07-25). COLLECTION_RULES derives this key
  // from the style label, and the BACK COVER rows linkAs it too — so this one
  // entry keeps both row types off the fallback search URLs.
  "GEN2 Decor - Faceplates - Classic Series":     { p: "https://www.printables.com/model/1280870-gen2-decor-faceplates-classic-series", t: "https://than.gs/m/1334047", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-faceplates-classic-series" },
  "GEN2 Decor - Faceplates - Chevron Series":     { p: "https://www.printables.com/model/968654-gen2-decor-faceplates-chevron-series", t: "https://than.gs/m/1116950", c: "https://cults3d.com/en/3d-model/tool/modulith-decor-faceplates-chevron-series" },

  // ---- The Essential cabinet doors (2026-11-21): ONE page per store holds all 48 doors (left- and right-hinged), the
  //      handed hinges and latches and both knobs. The doors and knobs resolve here through COLLECTION_RULES.
  //      Both went live 2026-11-21: Printables 1672641 (Joey's link) and Thangs 1537267 (the converted Cabinet Preview page).
  // ---- Push-Click (2026-12-19): one page per store, the printed set (retainer, carrier, striker) for one drawer. The
  //      Push-Click closure row links here by its linkAs. Printables 1966699, Thangs 1684066, Cults 5491944.
  "MODULITH Push-Click Hardware": { p: "https://www.printables.com/model/1966699-modulith-push-click-hardware", t: "https://thangs.com/designer/Jerrari/3d-model/MODULITH%20Push-Click%20Hardware-1684066", c: "https://cults3d.com/en/3d-model/tool/modulith-push-click-hardware" },
  "MODULITH Essential Cabinet Doors": { p: "https://www.printables.com/model/1672641-modulith-essential-cabinet-doors", t: "https://thangs.com/designer/Jerrari/3d-model/MODULITH%20Essential%20Cabinet%20Doors-1537267", c: "https://cults3d.com/en/3d-model/tool/modulith-essential-cabinet-doors" },
  // ---- The cabinet hardware on its own free page per store (2026-11-23): the handed hinges and latches, the same files
  //      as on the Essential page. They link here, whatever the door style: a Chevron door's hardware is not on its page.
  //      Both went live 2026-11-23: Printables 1925529 and Thangs 1664246.
  "MODULITH Cabinet Hardware": { p: "https://www.printables.com/model/1925529-modulith-cabinet-hardware", t: "https://thangs.com/designer/Jerrari/3d-model/MODULITH%20Cabinet%20Hardware-1664246", c: "https://cults3d.com/en/3d-model/tool/modulith-cabinet-hardware" },
  // ---- The Chevron cabinet doors: ONE paid page per store holds all 48 doors, left- and right-hinged (the hinges, latches,
  //      knobs and handles stay on the free pages). Every Chevron door name resolves here through COLLECTION_RULES.
  "MODULITH Chevron Cabinet Doors": { p: "https://www.printables.com/model/1925578-modulith-chevron-cabinet-doors", t: "https://thangs.com/designer/Jerrari/3d-model/MODULITH%20Chevron%20Cabinet%20Doors-1664247", c: "https://cults3d.com/en/3d-model/tool/modulith-chevron-cabinet-doors" },
  // ---- Decor handle series (parts-list handle row links the chosen style) ----
  "GEN2 Decor Handles - BlockBar Series": { p: "https://www.printables.com/model/965604-gen2-decor-handles-blockbar-series", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20BlockBar-1116949", c: "https://cults3d.com/en/3d-model/home/modulith-decor-handles-blockbar-series" },
  "GEN2 Decor Handles - Deco Series":     { p: "https://www.printables.com/model/1044972-gen2-decor-handles-deco-series", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20Handles%20-%20Deco%20Series-1159960", c: "https://cults3d.com/en/3d-model/home/gen2-decor-handles-deco-series" },
  "GEN2 Decor Handles - Crystal Series":  { p: "https://www.printables.com/model/1001155-gen2-decor-handles-crystal", t: "https://thangs.com/designer/Jerrari/3d-model/GEN2%20Decor%20-%20Handles%20-%20Crystal-1134382", c: "https://cults3d.com/en/3d-model/home/modulith-decor-handles-crystal-series" },

  // ---- Individual drawer SKUs with a more specific page than their collection ----
  "GEN2 185-1W-3H Classic Drawer":   { p: "https://www.printables.com/model/262035-gen2-185-1w-3h-classic-drawer" },
  "GEN2 185-2W-1H Decor Drawer":     { p: "https://www.printables.com/model/964551-gen2-185-2w-1h-decor-drawer", m: "https://makerworld.com/en/models/1253173-gen2-185-decor-drawers-all" },
  "GEN2 185-4W-0.5H Decor Drawer":   { p: "https://www.printables.com/model/1413275-gen2-185-4w-05h-decor-drawer" },
  "GEN2 240-2W-2H Decor Drawer":     { p: "https://www.printables.com/model/1365853-gen2-240-2w-2h-decor-drawer" },
  "GEN2 240-2W-0.5H Classic Drawer": { p: "https://www.printables.com/model/1324543-gen2-240-2w-05h-classic-drawer" },

  // ---- Starter kits (shown as a tip) ----
  "GEN2 Under Table Starter Kit - 185": { p: "https://www.printables.com/model/231288-gen2-under-table-starter-kit-185", c: "https://cults3d.com/en/3d-model/tool/modulith-185-under-table-starter-kit" },
  "GEN2 Under Table Starter Kit - 270": { p: "https://www.printables.com/model/312837-gen2-under-table-starter-kit-270", c: "https://cults3d.com/en/3d-model/tool/modulith-270-under-table-starter-kit" },
};

/* A free size of a paid series, to try before buying (Joey, 2026-11-20: "something for the 1W-1H to try for free
   linking to the intro model pages"). Keyed by the EXACT BOM row name. The row keeps its CLUB badge and its link to
   the paid series page; this adds a second, plainly labelled link to the free listing. The EdgeLabel Intro Edition
   is the 1W-1H with its accent, back cover, label and clip: Printables 1231302 (CC BY-NC-ND) and Thangs 1292349
   (vault marketplace-index.md). Both ids come from that index, not from a fetch: Printables answers automated
   checks with a bot challenge, so these links are checked by hand. Cults 2839247 is its Cults page (2026-11-27,
   the uploads ledger; Cloudflare answers automated checks there too). */
const TRY_FREE = {
  "GEN2 EdgeLabel Decor Faceplate - 1W-1H": { label: "Intro Edition", p: "https://www.printables.com/model/1231302", t: "https://than.gs/m/1292349", c: "https://cults3d.com/en/3d-model/tool/gen2-decor-faceplate-edgelabel-intro-edition" },
};

/* Amazon affiliate links for the hardware-store items (Joey's, 2026-07-12).
   Keyed by the EXACT BOM row name; each entry renders as a labeled buy button
   in the row's link cell (renderBom adds the affiliate disclosure line).
   Magnets come in two strengths because people complained the standard ones
   were too weak: standard suits most builds, the N52s hold noticeably harder
   (can be too strong for smaller drawers) — the row note says so.
   The three M3 rows deliberately SHARE one pair of links: both listings are
   VIGRUE 570-piece M3 assortments (stainless B08H24W42K / steel B09MYDQCXX)
   that carry every screw length AND the hex nuts, so one kit satisfies the
   whole optional cover / foot-rail hardware list. Adding a row here is what
   swaps its plain "hardware store" tag for buy buttons. */
const HARDWARE_BUY = {
  // Push-Click's bought latch: Joey's only link for it, NOT an affiliate link (2026-12-19: "the only link i have is ...
  // and that is non-affiliate"); the Push-Click listings carry the same page
  "PR-001 push-to-open latch": [
    { id: "pr001-latch", label: "AliExpress", url: "https://www.aliexpress.us/item/3256809080524143.html" },
  ],
  // the two boards a Glass Top Cover seats (the listing's own links; ids mirror generate.js BUY.glassBoard)
  "Tempered glass cutting board 7 × 10 in": [
    { id: "glass-board-7x10", label: "7×10 in board", url: "https://amzn.to/4iMTHNp" },
  ],
  "Tempered glass cutting board 14 × 10 in": [
    { id: "glass-board-14x10", label: "14×10 in board", url: "https://amzn.to/4a1GRZf" },
  ],
  "M3×6mm socket head screw": [
    { id: "m3-assort-stainless", label: "Stainless", url: "https://amzn.to/4ymX5G8" },
    { id: "m3-assort-steel", label: "Steel", url: "https://amzn.to/4gA0NWl" },
  ],
  "M3×12mm socket head screw": [
    { id: "m3-assort-stainless", label: "Stainless", url: "https://amzn.to/4ymX5G8" },
    { id: "m3-assort-steel", label: "Steel", url: "https://amzn.to/4gA0NWl" },
  ],
  // same assortment kits as the screws above — the nuts ship in the same box
  "M3 hex nut": [
    { id: "m3-assort-stainless", label: "Stainless", url: "https://amzn.to/4ymX5G8" },
    { id: "m3-assort-steel", label: "Steel", url: "https://amzn.to/4gA0NWl" },
  ],
  // the handle fastener — the one REQUIRED buy on a bolt-on-handle build
  "M3×6mm button head screw": [
    { id: "m3-button-head", label: "Buy M3×6 button head", url: "https://amzn.to/4x4opHK" },
  ],
  // the cabinet doors' knob and handle screws (bom.js: M3x8 on an Essential door, M3x10 on a
  // Chevron door). Same listing as the M3x6 above, an Fgruh button head assortment (B0GHVDC8GD),
  // so the same analytics id (Joey, 2026-11-24: "Same kit as M3×6").
  "M3×8mm button head screw": [
    { id: "m3-button-head", label: "Buy M3×8 button head", url: "https://amzn.to/4x4opHK" },
  ],
  "M3×10mm button head screw": [
    { id: "m3-button-head", label: "Buy M3×10 button head", url: "https://amzn.to/4x4opHK" },
  ],
  "Countersunk wood screws (#6/#8)": [
    { id: "woodscrew-6", label: "#6 × 3/4\"", url: "https://amzn.to/4s487gc" },
    { id: "woodscrew-8", label: "#8", url: "https://amzn.to/4pTWDuq" },
  ],
  "Magnets 10×2mm or 6×2mm": [
    { id: "magnet-10x2", label: "10×2mm", url: "https://amzn.to/4sesPKm" },
    { id: "magnet-6x2", label: "6×2mm", url: "https://amzn.to/4aH1ASw" },
    { id: "magnet-n52-10x2", label: "N52 10×2mm", url: "https://amzn.to/4q4JX3Z" },
    { id: "magnet-n52-6x2", label: "N52 6×2mm", url: "https://amzn.to/49BZyC0" },
  ],
  // the purchased one-for-one alternative to printed TPU feet (2026-08-21):
  // same count, same support spots, stuck to the flat pads around the slots.
  // Billed INSTEAD of the TPU feet when the build picks "Buy adhesive feet".
  "Adhesive rubber feet": [
    { id: "rubber-feet", label: "Rubber feet", url: "https://amzn.to/4cEanSB" },
  ],
};

/* Size-varying parts (cases, drawers, extenders, faceplates) all point at one
   shared "collection" model page. Map a generated part name to that collection
   key — the key itself lives in LINK_OVERRIDES above. Extender before Case so
   "Case Extender - " never matches the plain "Case - " rule. */
const COLLECTION_RULES = [
  [/^GEN2 (\d+) Case Extender - /,      (m) => `GEN2 ${m[1]} Case Extenders`],
  [/^GEN2 (\d+) Case - /,               (m) => `GEN2 ${m[1]} Cases - All`],
  // ⚠ BEFORE the Classic and Decor rules, for the Gridfinity rule's reason: a
  // chip drawer's name also ends in "Drawer". One MODULITH page per style per
  // collection, twelve in all, each carrying the chip too (Joey 2026-11-07:
  // "page per style per length"); its title is the key.
  [/^GEN2 (\d+)-.+ (Classic|Decor) Filament Sample Chip Drawer$/, (m) => `MODULITH ${m[1]} ${m[2]} Filament Sample Chip Drawers`],
  // the Classic Open Bin drawers (2026-12-04): one MODULITH page per length, BEFORE the Classic rule for the same reason
  [/^GEN2 (\d+)-.+ Classic Open Bin Drawer$/, (m) => `MODULITH ${m[1]} Classic Open Bin Drawers`],
  [/^GEN2 (\d+)-.+ Classic Drawer$/,    (m) => `GEN2 ${m[1]} Classic Drawers - All`],
  // ⚠ BEFORE the Decor rule: "GEN2 185-2W-1H Gridfinity Decor Drawer" also ends
  // in " Decor Drawer", and would link the standard Decor page. The key is the
  // MODULITH page's own title, which is also its LINK_OVERRIDES key.
  [/^GEN2 (\d+)-.+ Gridfinity Decor Drawer$/, (m) => `MODULITH ${m[1]} Gridfinity Decor Drawers`],
  [/^GEN2 (\d+)-.+ Decor Drawer$/,      (m) => `GEN2 ${m[1]} Decor Drawers - All`],
  // The Essential cabinet doors (2026-11-21): ONE page per store carries all 48 doors, the handed hinges and latches
  // and both knobs. The doors and knobs resolve to it.
  [/^GEN2 Essential Door - \dW-\dH( - Right-Hinged)?$/, () => "MODULITH Essential Cabinet Doors"],
  // The Chevron cabinet doors: their own paid page per store carries all 48 doors and no hardware.
  [/^GEN2 Chevron Door - \dW-\dH( - Right-Hinged)?$/, () => "MODULITH Chevron Cabinet Doors"],
  // The hinges and latches link their own free page (2026-11-23), for every door style.
  [/^GEN2 (Cabinet Hinge|Door Latch) \(1H\) - (Left|Right)-Hinged Door$/, () => "MODULITH Cabinet Hardware"],
  [/^GEN2 (Deco|BlockBar) Knob$/,       () => "MODULITH Essential Cabinet Doors"],
  // NB anchored so "GEN2 Decor Faceplate Back Cover - …" (no style token)
  // can't false-match — the back cover links via linkAs instead.
  [/^GEN2 (.+) Decor Faceplate - /,     (m) => `GEN2 Decor - Faceplates - ${m[1]} Series`],
];
function collectionKeyFor(name) {
  for (const [re, fn] of COLLECTION_RULES) {
    const m = name.match(re);
    if (m) return fn(m);
  }
  return null;
}

/* The 3D model stores a part can live on. MIRRORS the viewer's STORES table in
   main.js — keep the ids and order in step. `order` here IS the array order:
   it's the fallback chain when the user's preferred store doesn't carry a part
   (Printables first — the most complete catalog). Adding a store = a row here,
   a `search` builder, and the url key on the LINK_OVERRIDES entries.
   NB MakerWorld serves 403 to automated fetchers, so its urls can't be
   link-checked in CI — verify those by eye when adding them. */
const STORES = [
  { id: "printables", key: "p", label: "Printables", host: "printables.com", search: (q) => "https://www.printables.com/search/models?q=" + q },
  { id: "thangs",     key: "t", label: "Thangs",     host: "thangs.com",     search: (q) => "https://thangs.com/search/" + q },
  { id: "makerworld", key: "m", label: "MakerWorld", host: "makerworld.com", search: (q) => "https://makerworld.com/en/search/models?keyword=" + q },
  /* NO search builder (Joey, 2026-10-18: "if it doesn't exist on their site it instead does a standard search"). A
     Cults link goes to a real Cults page or is not offered: the `c:` urls above are the live MODULITH pages on Cults
     (2026-11-27, vault docs/marketplace/pages.csv, platform cults), and a part without one has no Cults entry. */
  { id: "cults",      key: "c", label: "Cults 3D",   host: "cults3d.com",    search: null },
];

/* Resolve links for a part name. Per platform: an exact name override wins,
   else the part's collection page, else a search on that platform. Returns one
   entry per store that the part could be shown on, each {id,label,url,exact} —
   `exact` false means it fell through to a search and the button stays `ghost`.
   A store with no search builder (Cults 3D) and no real url for this part is
   omitted; `printables`/`thangs`/`exactP`/`exactT` stay for older callers. */
function partLinks(name) {
  const exact = LINK_OVERRIDES[name] || {};
  const ck = collectionKeyFor(name);
  const coll = (ck && LINK_OVERRIDES[ck]) || {};
  const q = encodeURIComponent(name);
  const stores = STORES.map((s) => {
    const url = exact[s.key] || coll[s.key];
    if (!url && !s.search) return null;   // a real page or nothing: never a search
    return { id: s.id, label: s.label, url: url || s.search(q), exact: !!url };
  }).filter(Boolean);
  const byId = Object.fromEntries(stores.map((s) => [s.id, s]));
  // a free size of a paid series (TRY_FREE): present only on those rows, so every other row's shape is unchanged
  const free = TRY_FREE[name];
  const tryFree = free ? STORES.filter((s) => free[s.key]).map((s) => ({ id: s.id, label: s.label, url: free[s.key], name: free.label })) : null;
  return {
    stores,
    ...(tryFree && tryFree.length ? { tryFree } : {}),
    // legacy shape (kept so nothing silently breaks)
    printables: byId.printables.url,
    thangs: byId.thangs.url,
    exactP: byId.printables.exact,
    exactT: byId.thangs.exact,
  };
}

/* Parts that share one render, or whose file doesn't follow the naming rule.
   Exact part name → path. Checked before the automatic slug below.
   NOTE: filenames are case-sensitive once hosted (GitHub Pages), even though
   Windows doesn't care locally. */
const IMAGE_OVERRIDES = {
  "GEN2 QuickLock - Left": "img/parts/QuickLock.png",
  "GEN2 QuickLock - Right": "img/parts/QuickLock-R.png", // the Left render flipped horizontally (2026-07-10) — they're mirror parts
  "GEN2 Magnet Clip": "img/parts/Magnet Clip.png",
  // TPU foot — ONE universal render: the foot is length-agnostic (it seats in
  // the foot rail / case underside slots, identical on every collection), so
  // there's no per-length set. Needs an override because the row's name carries
  // parentheses the automatic slug can't produce a file for.
  "GEN2 Foot (TPU)": "img/parts/TPU Foot.png",
  // L/R stoppers are mirrored parts sharing one render
  "GEN2 Drawer Stopper - Left": "img/parts/Drawer Stopper.png",
  "GEN2 Drawer Stopper - Right": "img/parts/Drawer Stopper.png",
  // Hardware-store items (bought, not printed) — real reference photos instead
  // of the generic wrench icon, so a user knows exactly what to pick up.
  // renderBom() looks these up specially: it.hardware skips partImage()'s
  // auto-pattern (these names don't follow the "GEN2 ..." convention anyway)
  // and falls back to hardware.svg, never the "coming soon" placeholder.
  "M3×6mm socket head screw": "img/parts/Screw.png",
  "M3×12mm socket head screw": "img/parts/Screw.png",
  "M3×6mm button head screw": "img/parts/ButtonHeadScrew_M3-6.png",
  // the cabinet doors' M3x8 / M3x10: the same button head screw, one render (as js/workspaces/parts.js HW_THUMB)
  "M3×8mm button head screw": "img/parts/ButtonHeadScrew_M3-6.png",
  "M3×10mm button head screw": "img/parts/ButtonHeadScrew_M3-6.png",
  "M3 hex nut": "img/parts/Nut.png",
  "Magnets 10×2mm or 6×2mm": "img/parts/Magnets.png",
  "Countersunk wood screws (#6/#8)": "img/parts/Wood Screw.png",
  // 185 Decor Drawer renders (2026-07) live in img/parts/185/ with a
  // "Decor Drawer 185-<size>" scheme — no dots in filenames (0.5H → 05H).
  // All 18 catalog sizes; case-sensitive once hosted on GitHub Pages.
  "GEN2 185-1W-0.5H Decor Drawer": "img/parts/185/Decor Drawer 185-1W-05H.png",
  "GEN2 185-1W-1H Decor Drawer":   "img/parts/185/Decor Drawer 185-1W-1H.png",
  "GEN2 185-1W-1.5H Decor Drawer": "img/parts/185/Decor Drawer 185-1W-15H.png",
  "GEN2 185-1W-2H Decor Drawer":   "img/parts/185/Decor Drawer 185-1W-2H.png",
  "GEN2 185-1W-3H Decor Drawer":   "img/parts/185/Decor Drawer 185-1W-3H.png",
  "GEN2 185-2W-0.5H Decor Drawer": "img/parts/185/Decor Drawer 185-2W-05H.png",
  "GEN2 185-2W-1H Decor Drawer":   "img/parts/185/Decor Drawer 185-2W-1H.png",
  "GEN2 185-2W-1.5H Decor Drawer": "img/parts/185/Decor Drawer 185-2W-15H.png",
  "GEN2 185-2W-2H Decor Drawer":   "img/parts/185/Decor Drawer 185-2W-2H.png",
  "GEN2 185-2W-3H Decor Drawer":   "img/parts/185/Decor Drawer 185-2W-3H.png",
  "GEN2 185-3W-0.5H Decor Drawer": "img/parts/185/Decor Drawer 185-3W-05H.png",
  "GEN2 185-3W-1H Decor Drawer":   "img/parts/185/Decor Drawer 185-3W-1H.png",
  "GEN2 185-3W-1.5H Decor Drawer": "img/parts/185/Decor Drawer 185-3W-15H.png",
  "GEN2 185-3W-2H Decor Drawer":   "img/parts/185/Decor Drawer 185-3W-2H.png",
  "GEN2 185-4W-0.5H Decor Drawer": "img/parts/185/Decor Drawer 185-4W-05H.png",
  "GEN2 185-4W-1H Decor Drawer":   "img/parts/185/Decor Drawer 185-4W-1H.png",
  "GEN2 185-4W-1.5H Decor Drawer": "img/parts/185/Decor Drawer 185-4W-15H.png",
  "GEN2 185-4W-2H Decor Drawer":   "img/parts/185/Decor Drawer 185-4W-2H.png",
  // 185 Case renders (2026-07) — all 18 valid sizes (no 3W-3H/4W-3H; those
  // combos don't exist, see GEN2.unavailableSizes).
  "GEN2 185 Case - 1W-0.5H": "img/parts/185/Case 185-1W-05H.png",
  "GEN2 185 Case - 1W-1H":   "img/parts/185/Case 185-1W-1H.png",
  "GEN2 185 Case - 1W-1.5H": "img/parts/185/Case 185-1W-15H.png",
  "GEN2 185 Case - 1W-2H":   "img/parts/185/Case 185-1W-2H.png",
  "GEN2 185 Case - 1W-3H":   "img/parts/185/Case 185-1W-3H.png",
  "GEN2 185 Case - 2W-0.5H": "img/parts/185/Case 185-2W-05H.png",
  "GEN2 185 Case - 2W-1H":   "img/parts/185/Case 185-2W-1H.png",
  "GEN2 185 Case - 2W-1.5H": "img/parts/185/Case 185-2W-15H.png",
  "GEN2 185 Case - 2W-2H":   "img/parts/185/Case 185-2W-2H.png",
  "GEN2 185 Case - 2W-3H":   "img/parts/185/Case 185-2W-3H.png",
  "GEN2 185 Case - 3W-0.5H": "img/parts/185/Case 185-3W-05H.png",
  "GEN2 185 Case - 3W-1H":   "img/parts/185/Case 185-3W-1H.png",
  "GEN2 185 Case - 3W-1.5H": "img/parts/185/Case 185-3W-15H.png",
  "GEN2 185 Case - 3W-2H":   "img/parts/185/Case 185-3W-2H.png",
  "GEN2 185 Case - 4W-0.5H": "img/parts/185/Case 185-4W-05H.png",
  "GEN2 185 Case - 4W-1H":   "img/parts/185/Case 185-4W-1H.png",
  "GEN2 185 Case - 4W-1.5H": "img/parts/185/Case 185-4W-15H.png",
  "GEN2 185 Case - 4W-2H":   "img/parts/185/Case 185-4W-2H.png",
  // 185 Classic Drawer renders — all 18 catalog sizes (the 3W/4W × 1.5H/2H
  // models + renders landed with the 2026-07-11 all-lengths batch).
  "GEN2 185-1W-0.5H Classic Drawer": "img/parts/185/Classic Drawer 185-1W-05H.png",
  "GEN2 185-1W-1H Classic Drawer":   "img/parts/185/Classic Drawer 185-1W-1H.png",
  "GEN2 185-1W-1.5H Classic Drawer": "img/parts/185/Classic Drawer 185-1W-15H.png",
  "GEN2 185-1W-2H Classic Drawer":   "img/parts/185/Classic Drawer 185-1W-2H.png",
  "GEN2 185-1W-3H Classic Drawer":   "img/parts/185/Classic Drawer 185-1W-3H.png",
  "GEN2 185-2W-0.5H Classic Drawer": "img/parts/185/Classic Drawer 185-2W-05H.png",
  "GEN2 185-2W-1H Classic Drawer":   "img/parts/185/Classic Drawer 185-2W-1H.png",
  "GEN2 185-2W-1.5H Classic Drawer": "img/parts/185/Classic Drawer 185-2W-15H.png",
  "GEN2 185-2W-2H Classic Drawer":   "img/parts/185/Classic Drawer 185-2W-2H.png",
  "GEN2 185-2W-3H Classic Drawer":   "img/parts/185/Classic Drawer 185-2W-3H.png",
  "GEN2 185-3W-0.5H Classic Drawer": "img/parts/185/Classic Drawer 185-3W-05H.png",
  "GEN2 185-3W-1H Classic Drawer":   "img/parts/185/Classic Drawer 185-3W-1H.png",
  "GEN2 185-3W-1.5H Classic Drawer": "img/parts/185/Classic Drawer 185-3W-15H.png",
  "GEN2 185-3W-2H Classic Drawer":   "img/parts/185/Classic Drawer 185-3W-2H.png",
  "GEN2 185-4W-0.5H Classic Drawer": "img/parts/185/Classic Drawer 185-4W-05H.png",
  "GEN2 185-4W-1H Classic Drawer":   "img/parts/185/Classic Drawer 185-4W-1H.png",
  "GEN2 185-4W-1.5H Classic Drawer": "img/parts/185/Classic Drawer 185-4W-15H.png",
  "GEN2 185-4W-2H Classic Drawer":   "img/parts/185/Classic Drawer 185-4W-2H.png",
  // 185 Case Extender renders (2026-07) — width-only, all 4 sizes (1W-4W).
  "GEN2 185 Case Extender - 1W-1H": "img/parts/185/Case Extender 185-1W.png",
  "GEN2 185 Case Extender - 2W-1H": "img/parts/185/Case Extender 185-2W.png",
  "GEN2 185 Case Extender - 3W-1H": "img/parts/185/Case Extender 185-3W.png",
  "GEN2 185 Case Extender - 4W-1H": "img/parts/185/Case Extender 185-4W.png",
  // 165 Classic Drawer renders — all 18 catalog sizes (3W/4W × 1.5H/2H landed
  // with the 2026-07-11 all-lengths batch, same as 185).
  "GEN2 165-1W-0.5H Classic Drawer": "img/parts/165/Classic Drawer 165-1W-05H.png",
  "GEN2 165-1W-1H Classic Drawer":   "img/parts/165/Classic Drawer 165-1W-1H.png",
  "GEN2 165-1W-1.5H Classic Drawer": "img/parts/165/Classic Drawer 165-1W-15H.png",
  "GEN2 165-1W-2H Classic Drawer":   "img/parts/165/Classic Drawer 165-1W-2H.png",
  "GEN2 165-1W-3H Classic Drawer":   "img/parts/165/Classic Drawer 165-1W-3H.png",
  "GEN2 165-2W-0.5H Classic Drawer": "img/parts/165/Classic Drawer 165-2W-05H.png",
  "GEN2 165-2W-1H Classic Drawer":   "img/parts/165/Classic Drawer 165-2W-1H.png",
  "GEN2 165-2W-1.5H Classic Drawer": "img/parts/165/Classic Drawer 165-2W-15H.png",
  "GEN2 165-2W-2H Classic Drawer":   "img/parts/165/Classic Drawer 165-2W-2H.png",
  "GEN2 165-2W-3H Classic Drawer":   "img/parts/165/Classic Drawer 165-2W-3H.png",
  "GEN2 165-3W-0.5H Classic Drawer": "img/parts/165/Classic Drawer 165-3W-05H.png",
  "GEN2 165-3W-1H Classic Drawer":   "img/parts/165/Classic Drawer 165-3W-1H.png",
  "GEN2 165-3W-1.5H Classic Drawer": "img/parts/165/Classic Drawer 165-3W-15H.png",
  "GEN2 165-3W-2H Classic Drawer":   "img/parts/165/Classic Drawer 165-3W-2H.png",
  "GEN2 165-4W-0.5H Classic Drawer": "img/parts/165/Classic Drawer 165-4W-05H.png",
  "GEN2 165-4W-1H Classic Drawer":   "img/parts/165/Classic Drawer 165-4W-1H.png",
  "GEN2 165-4W-1.5H Classic Drawer": "img/parts/165/Classic Drawer 165-4W-15H.png",
  "GEN2 165-4W-2H Classic Drawer":   "img/parts/165/Classic Drawer 165-4W-2H.png",
  // 165 Decor Drawer renders (2026-07) — all 18 catalog sizes.
  "GEN2 165-1W-0.5H Decor Drawer": "img/parts/165/Decor Drawer 165-1W-05H.png",
  "GEN2 165-1W-1H Decor Drawer":   "img/parts/165/Decor Drawer 165-1W-1H.png",
  "GEN2 165-1W-1.5H Decor Drawer": "img/parts/165/Decor Drawer 165-1W-15H.png",
  "GEN2 165-1W-2H Decor Drawer":   "img/parts/165/Decor Drawer 165-1W-2H.png",
  "GEN2 165-1W-3H Decor Drawer":   "img/parts/165/Decor Drawer 165-1W-3H.png",
  "GEN2 165-2W-0.5H Decor Drawer": "img/parts/165/Decor Drawer 165-2W-05H.png",
  "GEN2 165-2W-1H Decor Drawer":   "img/parts/165/Decor Drawer 165-2W-1H.png",
  "GEN2 165-2W-1.5H Decor Drawer": "img/parts/165/Decor Drawer 165-2W-15H.png",
  "GEN2 165-2W-2H Decor Drawer":   "img/parts/165/Decor Drawer 165-2W-2H.png",
  "GEN2 165-2W-3H Decor Drawer":   "img/parts/165/Decor Drawer 165-2W-3H.png",
  "GEN2 165-3W-0.5H Decor Drawer": "img/parts/165/Decor Drawer 165-3W-05H.png",
  "GEN2 165-3W-1H Decor Drawer":   "img/parts/165/Decor Drawer 165-3W-1H.png",
  "GEN2 165-3W-1.5H Decor Drawer": "img/parts/165/Decor Drawer 165-3W-15H.png",
  "GEN2 165-3W-2H Decor Drawer":   "img/parts/165/Decor Drawer 165-3W-2H.png",
  "GEN2 165-4W-0.5H Decor Drawer": "img/parts/165/Decor Drawer 165-4W-05H.png",
  "GEN2 165-4W-1H Decor Drawer":   "img/parts/165/Decor Drawer 165-4W-1H.png",
  "GEN2 165-4W-1.5H Decor Drawer": "img/parts/165/Decor Drawer 165-4W-15H.png",
  "GEN2 165-4W-2H Decor Drawer":   "img/parts/165/Decor Drawer 165-4W-2H.png",
  /* 165 Case Extender renders — width-only, all 4 sizes, matching the other
     five lengths. ⚠ THESE FOUR FILES DO NOT EXIST YET: the 165 extenders were
     the one length never rendered (there is no "165 Case Extenders" folder in
     D:\Render Projects, unlike 59/115/185/240/270). The rows are wired anyway
     because renderBom's <img> onerror falls back to placeholder.svg, so a
     missing file looks exactly like the auto-pattern miss it replaces — and the
     day the PNGs land in img/parts/165/ they light up with no code change.
     Joey is producing them (2026-08-29). */
  "GEN2 165 Case Extender - 1W-1H": "img/parts/165/Case Extender 165-1W.png",
  "GEN2 165 Case Extender - 2W-1H": "img/parts/165/Case Extender 165-2W.png",
  "GEN2 165 Case Extender - 3W-1H": "img/parts/165/Case Extender 165-3W.png",
  "GEN2 165 Case Extender - 4W-1H": "img/parts/165/Case Extender 165-4W.png",
  // 165 Case renders (2026-07) — all 18 valid sizes (no 3W-3H/4W-3H).
  "GEN2 165 Case - 1W-0.5H": "img/parts/165/Case 165-1W-05H.png",
  "GEN2 165 Case - 1W-1H":   "img/parts/165/Case 165-1W-1H.png",
  "GEN2 165 Case - 1W-1.5H": "img/parts/165/Case 165-1W-15H.png",
  "GEN2 165 Case - 1W-2H":   "img/parts/165/Case 165-1W-2H.png",
  "GEN2 165 Case - 1W-3H":   "img/parts/165/Case 165-1W-3H.png",
  "GEN2 165 Case - 2W-0.5H": "img/parts/165/Case 165-2W-05H.png",
  "GEN2 165 Case - 2W-1H":   "img/parts/165/Case 165-2W-1H.png",
  "GEN2 165 Case - 2W-1.5H": "img/parts/165/Case 165-2W-15H.png",
  "GEN2 165 Case - 2W-2H":   "img/parts/165/Case 165-2W-2H.png",
  "GEN2 165 Case - 2W-3H":   "img/parts/165/Case 165-2W-3H.png",
  "GEN2 165 Case - 3W-0.5H": "img/parts/165/Case 165-3W-05H.png",
  "GEN2 165 Case - 3W-1H":   "img/parts/165/Case 165-3W-1H.png",
  "GEN2 165 Case - 3W-1.5H": "img/parts/165/Case 165-3W-15H.png",
  "GEN2 165 Case - 3W-2H":   "img/parts/165/Case 165-3W-2H.png",
  "GEN2 165 Case - 4W-0.5H": "img/parts/165/Case 165-4W-05H.png",
  "GEN2 165 Case - 4W-1H":   "img/parts/165/Case 165-4W-1H.png",
  "GEN2 165 Case - 4W-1.5H": "img/parts/165/Case 165-4W-15H.png",
  "GEN2 165 Case - 4W-2H":   "img/parts/165/Case 165-4W-2H.png",
  // 270 Case renders (2026-07) — all 18 valid sizes (no 3W-3H/4W-3H).
  "GEN2 270 Case - 1W-0.5H": "img/parts/270/Case 270-1W-05H.png",
  "GEN2 270 Case - 1W-1H":   "img/parts/270/Case 270-1W-1H.png",
  "GEN2 270 Case - 1W-1.5H": "img/parts/270/Case 270-1W-15H.png",
  "GEN2 270 Case - 1W-2H":   "img/parts/270/Case 270-1W-2H.png",
  "GEN2 270 Case - 1W-3H":   "img/parts/270/Case 270-1W-3H.png",
  "GEN2 270 Case - 2W-0.5H": "img/parts/270/Case 270-2W-05H.png",
  "GEN2 270 Case - 2W-1H":   "img/parts/270/Case 270-2W-1H.png",
  "GEN2 270 Case - 2W-1.5H": "img/parts/270/Case 270-2W-15H.png",
  "GEN2 270 Case - 2W-2H":   "img/parts/270/Case 270-2W-2H.png",
  "GEN2 270 Case - 2W-3H":   "img/parts/270/Case 270-2W-3H.png",
  "GEN2 270 Case - 3W-0.5H": "img/parts/270/Case 270-3W-05H.png",
  "GEN2 270 Case - 3W-1H":   "img/parts/270/Case 270-3W-1H.png",
  "GEN2 270 Case - 3W-1.5H": "img/parts/270/Case 270-3W-15H.png",
  "GEN2 270 Case - 3W-2H":   "img/parts/270/Case 270-3W-2H.png",
  "GEN2 270 Case - 4W-0.5H": "img/parts/270/Case 270-4W-05H.png",
  "GEN2 270 Case - 4W-1H":   "img/parts/270/Case 270-4W-1H.png",
  "GEN2 270 Case - 4W-1.5H": "img/parts/270/Case 270-4W-15H.png",
  "GEN2 270 Case - 4W-2H":   "img/parts/270/Case 270-4W-2H.png",
  // 270 Case Extender renders (2026-07) — width-only, all 4 sizes.
  "GEN2 270 Case Extender - 1W-1H": "img/parts/270/Case Extender 270-1W.png",
  "GEN2 270 Case Extender - 2W-1H": "img/parts/270/Case Extender 270-2W.png",
  "GEN2 270 Case Extender - 3W-1H": "img/parts/270/Case Extender 270-3W.png",
  "GEN2 270 Case Extender - 4W-1H": "img/parts/270/Case Extender 270-4W.png",
  // 270 Classic Drawer renders — all 18 catalog sizes (3W/4W × 1.5H/2H landed
  // with the 2026-07-11 all-lengths batch; 1W/2W-3H followed 2026-08-02).
  "GEN2 270-1W-0.5H Classic Drawer": "img/parts/270/Classic Drawer 270-1W-05H.png",
  "GEN2 270-1W-1H Classic Drawer":   "img/parts/270/Classic Drawer 270-1W-1H.png",
  "GEN2 270-1W-1.5H Classic Drawer": "img/parts/270/Classic Drawer 270-1W-15H.png",
  "GEN2 270-1W-2H Classic Drawer":   "img/parts/270/Classic Drawer 270-1W-2H.png",
  "GEN2 270-1W-3H Classic Drawer":   "img/parts/270/Classic Drawer 270-1W-3H.png",
  "GEN2 270-2W-0.5H Classic Drawer": "img/parts/270/Classic Drawer 270-2W-05H.png",
  "GEN2 270-2W-1H Classic Drawer":   "img/parts/270/Classic Drawer 270-2W-1H.png",
  "GEN2 270-2W-1.5H Classic Drawer": "img/parts/270/Classic Drawer 270-2W-15H.png",
  "GEN2 270-2W-2H Classic Drawer":   "img/parts/270/Classic Drawer 270-2W-2H.png",
  "GEN2 270-2W-3H Classic Drawer":   "img/parts/270/Classic Drawer 270-2W-3H.png",
  "GEN2 270-3W-0.5H Classic Drawer": "img/parts/270/Classic Drawer 270-3W-05H.png",
  "GEN2 270-3W-1H Classic Drawer":   "img/parts/270/Classic Drawer 270-3W-1H.png",
  "GEN2 270-3W-1.5H Classic Drawer": "img/parts/270/Classic Drawer 270-3W-15H.png",
  "GEN2 270-3W-2H Classic Drawer":   "img/parts/270/Classic Drawer 270-3W-2H.png",
  "GEN2 270-4W-0.5H Classic Drawer": "img/parts/270/Classic Drawer 270-4W-05H.png",
  "GEN2 270-4W-1H Classic Drawer":   "img/parts/270/Classic Drawer 270-4W-1H.png",
  "GEN2 270-4W-1.5H Classic Drawer": "img/parts/270/Classic Drawer 270-4W-15H.png",
  "GEN2 270-4W-2H Classic Drawer":   "img/parts/270/Classic Drawer 270-4W-2H.png",
  // 270 Decor Drawer renders (2026-07). 17 of 18 sizes — see unreleasedParts
  // for the one gap (4W-1H).
  "GEN2 270-1W-0.5H Decor Drawer": "img/parts/270/Decor Drawer 270-1W-05H.png",
  "GEN2 270-1W-1H Decor Drawer":   "img/parts/270/Decor Drawer 270-1W-1H.png",
  "GEN2 270-1W-1.5H Decor Drawer": "img/parts/270/Decor Drawer 270-1W-15H.png",
  "GEN2 270-1W-2H Decor Drawer":   "img/parts/270/Decor Drawer 270-1W-2H.png",
  "GEN2 270-1W-3H Decor Drawer":   "img/parts/270/Decor Drawer 270-1W-3H.png",
  "GEN2 270-2W-0.5H Decor Drawer": "img/parts/270/Decor Drawer 270-2W-05H.png",
  "GEN2 270-2W-1H Decor Drawer":   "img/parts/270/Decor Drawer 270-2W-1H.png",
  "GEN2 270-2W-1.5H Decor Drawer": "img/parts/270/Decor Drawer 270-2W-15H.png",
  "GEN2 270-2W-2H Decor Drawer":   "img/parts/270/Decor Drawer 270-2W-2H.png",
  "GEN2 270-2W-3H Decor Drawer":   "img/parts/270/Decor Drawer 270-2W-3H.png",
  "GEN2 270-3W-0.5H Decor Drawer": "img/parts/270/Decor Drawer 270-3W-05H.png",
  "GEN2 270-3W-1H Decor Drawer":   "img/parts/270/Decor Drawer 270-3W-1H.png",
  "GEN2 270-3W-1.5H Decor Drawer": "img/parts/270/Decor Drawer 270-3W-15H.png",
  "GEN2 270-3W-2H Decor Drawer":   "img/parts/270/Decor Drawer 270-3W-2H.png",
  "GEN2 270-4W-0.5H Decor Drawer": "img/parts/270/Decor Drawer 270-4W-05H.png",
  "GEN2 270-4W-1.5H Decor Drawer": "img/parts/270/Decor Drawer 270-4W-15H.png",
  "GEN2 270-4W-2H Decor Drawer":   "img/parts/270/Decor Drawer 270-4W-2H.png",
  // 59 Decor Drawer renders (2026-07) — 59 has only the 4 short sizes
  "GEN2 59-1W-0.5H Decor Drawer": "img/parts/59/Decor Drawer 59-1W-05H.png",
  "GEN2 59-1W-1H Decor Drawer": "img/parts/59/Decor Drawer 59-1W-1H.png",
  "GEN2 59-2W-0.5H Decor Drawer": "img/parts/59/Decor Drawer 59-2W-05H.png",
  "GEN2 59-2W-1H Decor Drawer": "img/parts/59/Decor Drawer 59-2W-1H.png",
  // 59 Classic Drawer renders (2026-07)
  "GEN2 59-1W-0.5H Classic Drawer": "img/parts/59/Classic Drawer 59-1W-05H.png",
  "GEN2 59-1W-1H Classic Drawer": "img/parts/59/Classic Drawer 59-1W-1H.png",
  "GEN2 59-2W-0.5H Classic Drawer": "img/parts/59/Classic Drawer 59-2W-05H.png",
  "GEN2 59-2W-1H Classic Drawer": "img/parts/59/Classic Drawer 59-2W-1H.png",
  // 59 Case renders (2026-07)
  "GEN2 59 Case - 1W-0.5H": "img/parts/59/Case 59-1W-05H.png",
  "GEN2 59 Case - 1W-1H": "img/parts/59/Case 59-1W-1H.png",
  "GEN2 59 Case - 2W-0.5H": "img/parts/59/Case 59-2W-05H.png",
  "GEN2 59 Case - 2W-1H": "img/parts/59/Case 59-2W-1H.png",
  // 59 Case Extender renders (2026-07)
  "GEN2 59 Case Extender - 1W-1H": "img/parts/59/Case Extender 59-1W.png",
  "GEN2 59 Case Extender - 2W-1H": "img/parts/59/Case Extender 59-2W.png",
  "GEN2 59 Case Extender - 3W-1H": "img/parts/59/Case Extender 59-3W.png",
  "GEN2 59 Case Extender - 4W-1H": "img/parts/59/Case Extender 59-4W.png",
  // 115 Decor Drawer renders (2026-07) — all 18 sizes
  "GEN2 115-1W-0.5H Decor Drawer": "img/parts/115/Decor Drawer 115-1W-05H.png",
  "GEN2 115-1W-1.5H Decor Drawer": "img/parts/115/Decor Drawer 115-1W-15H.png",
  "GEN2 115-1W-1H Decor Drawer": "img/parts/115/Decor Drawer 115-1W-1H.png",
  "GEN2 115-1W-2H Decor Drawer": "img/parts/115/Decor Drawer 115-1W-2H.png",
  "GEN2 115-1W-3H Decor Drawer": "img/parts/115/Decor Drawer 115-1W-3H.png",
  "GEN2 115-2W-0.5H Decor Drawer": "img/parts/115/Decor Drawer 115-2W-05H.png",
  "GEN2 115-2W-1.5H Decor Drawer": "img/parts/115/Decor Drawer 115-2W-15H.png",
  "GEN2 115-2W-1H Decor Drawer": "img/parts/115/Decor Drawer 115-2W-1H.png",
  "GEN2 115-2W-2H Decor Drawer": "img/parts/115/Decor Drawer 115-2W-2H.png",
  "GEN2 115-2W-3H Decor Drawer": "img/parts/115/Decor Drawer 115-2W-3H.png",
  "GEN2 115-3W-0.5H Decor Drawer": "img/parts/115/Decor Drawer 115-3W-05H.png",
  "GEN2 115-3W-1.5H Decor Drawer": "img/parts/115/Decor Drawer 115-3W-15H.png",
  "GEN2 115-3W-1H Decor Drawer": "img/parts/115/Decor Drawer 115-3W-1H.png",
  "GEN2 115-3W-2H Decor Drawer": "img/parts/115/Decor Drawer 115-3W-2H.png",
  "GEN2 115-4W-0.5H Decor Drawer": "img/parts/115/Decor Drawer 115-4W-05H.png",
  "GEN2 115-4W-1.5H Decor Drawer": "img/parts/115/Decor Drawer 115-4W-15H.png",
  "GEN2 115-4W-1H Decor Drawer": "img/parts/115/Decor Drawer 115-4W-1H.png",
  "GEN2 115-4W-2H Decor Drawer": "img/parts/115/Decor Drawer 115-4W-2H.png",
  // 115 Classic Drawer renders — all 18 catalog sizes (3W/4W landed with the
  // 2026-07-11 all-lengths batch; 1W/2W-3H followed 2026-08-02)
  "GEN2 115-1W-0.5H Classic Drawer": "img/parts/115/Classic Drawer 115-1W-05H.png",
  "GEN2 115-1W-1.5H Classic Drawer": "img/parts/115/Classic Drawer 115-1W-15H.png",
  "GEN2 115-1W-1H Classic Drawer": "img/parts/115/Classic Drawer 115-1W-1H.png",
  "GEN2 115-1W-2H Classic Drawer": "img/parts/115/Classic Drawer 115-1W-2H.png",
  "GEN2 115-1W-3H Classic Drawer": "img/parts/115/Classic Drawer 115-1W-3H.png",
  "GEN2 115-2W-0.5H Classic Drawer": "img/parts/115/Classic Drawer 115-2W-05H.png",
  "GEN2 115-2W-1.5H Classic Drawer": "img/parts/115/Classic Drawer 115-2W-15H.png",
  "GEN2 115-2W-1H Classic Drawer": "img/parts/115/Classic Drawer 115-2W-1H.png",
  "GEN2 115-2W-2H Classic Drawer": "img/parts/115/Classic Drawer 115-2W-2H.png",
  "GEN2 115-2W-3H Classic Drawer": "img/parts/115/Classic Drawer 115-2W-3H.png",
  "GEN2 115-3W-0.5H Classic Drawer": "img/parts/115/Classic Drawer 115-3W-05H.png",
  "GEN2 115-3W-1.5H Classic Drawer": "img/parts/115/Classic Drawer 115-3W-15H.png",
  "GEN2 115-3W-1H Classic Drawer": "img/parts/115/Classic Drawer 115-3W-1H.png",
  "GEN2 115-3W-2H Classic Drawer": "img/parts/115/Classic Drawer 115-3W-2H.png",
  "GEN2 115-4W-0.5H Classic Drawer": "img/parts/115/Classic Drawer 115-4W-05H.png",
  "GEN2 115-4W-1.5H Classic Drawer": "img/parts/115/Classic Drawer 115-4W-15H.png",
  "GEN2 115-4W-1H Classic Drawer": "img/parts/115/Classic Drawer 115-4W-1H.png",
  "GEN2 115-4W-2H Classic Drawer": "img/parts/115/Classic Drawer 115-4W-2H.png",
  // 115 Case renders (2026-07) — all 18 sizes
  "GEN2 115 Case - 1W-0.5H": "img/parts/115/Case 115-1W-05H.png",
  "GEN2 115 Case - 1W-1.5H": "img/parts/115/Case 115-1W-15H.png",
  "GEN2 115 Case - 1W-1H": "img/parts/115/Case 115-1W-1H.png",
  "GEN2 115 Case - 1W-2H": "img/parts/115/Case 115-1W-2H.png",
  "GEN2 115 Case - 1W-3H": "img/parts/115/Case 115-1W-3H.png",
  "GEN2 115 Case - 2W-0.5H": "img/parts/115/Case 115-2W-05H.png",
  "GEN2 115 Case - 2W-1.5H": "img/parts/115/Case 115-2W-15H.png",
  "GEN2 115 Case - 2W-1H": "img/parts/115/Case 115-2W-1H.png",
  "GEN2 115 Case - 2W-2H": "img/parts/115/Case 115-2W-2H.png",
  "GEN2 115 Case - 2W-3H": "img/parts/115/Case 115-2W-3H.png",
  "GEN2 115 Case - 3W-0.5H": "img/parts/115/Case 115-3W-05H.png",
  "GEN2 115 Case - 3W-1.5H": "img/parts/115/Case 115-3W-15H.png",
  "GEN2 115 Case - 3W-1H": "img/parts/115/Case 115-3W-1H.png",
  "GEN2 115 Case - 3W-2H": "img/parts/115/Case 115-3W-2H.png",
  "GEN2 115 Case - 4W-0.5H": "img/parts/115/Case 115-4W-05H.png",
  "GEN2 115 Case - 4W-1.5H": "img/parts/115/Case 115-4W-15H.png",
  "GEN2 115 Case - 4W-1H": "img/parts/115/Case 115-4W-1H.png",
  "GEN2 115 Case - 4W-2H": "img/parts/115/Case 115-4W-2H.png",
  // 115 Case Extender renders (2026-07)
  "GEN2 115 Case Extender - 1W-1H": "img/parts/115/Case Extender 115-1W.png",
  "GEN2 115 Case Extender - 2W-1H": "img/parts/115/Case Extender 115-2W.png",
  "GEN2 115 Case Extender - 3W-1H": "img/parts/115/Case Extender 115-3W.png",
  "GEN2 115 Case Extender - 4W-1H": "img/parts/115/Case Extender 115-4W.png",
  // 240 Decor Drawer renders (2026-07) — all 18 sizes
  "GEN2 240-1W-0.5H Decor Drawer": "img/parts/240/Decor Drawer 240-1W-05H.png",
  "GEN2 240-1W-1.5H Decor Drawer": "img/parts/240/Decor Drawer 240-1W-15H.png",
  "GEN2 240-1W-1H Decor Drawer": "img/parts/240/Decor Drawer 240-1W-1H.png",
  "GEN2 240-1W-2H Decor Drawer": "img/parts/240/Decor Drawer 240-1W-2H.png",
  "GEN2 240-1W-3H Decor Drawer": "img/parts/240/Decor Drawer 240-1W-3H.png",
  "GEN2 240-2W-0.5H Decor Drawer": "img/parts/240/Decor Drawer 240-2W-05H.png",
  "GEN2 240-2W-1.5H Decor Drawer": "img/parts/240/Decor Drawer 240-2W-15H.png",
  "GEN2 240-2W-1H Decor Drawer": "img/parts/240/Decor Drawer 240-2W-1H.png",
  "GEN2 240-2W-2H Decor Drawer": "img/parts/240/Decor Drawer 240-2W-2H.png",
  "GEN2 240-2W-3H Decor Drawer": "img/parts/240/Decor Drawer 240-2W-3H.png",
  "GEN2 240-3W-0.5H Decor Drawer": "img/parts/240/Decor Drawer 240-3W-05H.png",
  "GEN2 240-3W-1.5H Decor Drawer": "img/parts/240/Decor Drawer 240-3W-15H.png",
  "GEN2 240-3W-1H Decor Drawer": "img/parts/240/Decor Drawer 240-3W-1H.png",
  "GEN2 240-3W-2H Decor Drawer": "img/parts/240/Decor Drawer 240-3W-2H.png",
  "GEN2 240-4W-0.5H Decor Drawer": "img/parts/240/Decor Drawer 240-4W-05H.png",
  "GEN2 240-4W-1.5H Decor Drawer": "img/parts/240/Decor Drawer 240-4W-15H.png",
  "GEN2 240-4W-1H Decor Drawer": "img/parts/240/Decor Drawer 240-4W-1H.png",
  "GEN2 240-4W-2H Decor Drawer": "img/parts/240/Decor Drawer 240-4W-2H.png",
  // 240 Classic Drawer renders — all 18 catalog sizes (3W/4W × 1.5H/2H landed
  // with the 2026-07-11 all-lengths batch; 1W/2W-3H followed 2026-08-02).
  "GEN2 240-1W-0.5H Classic Drawer": "img/parts/240/Classic Drawer 240-1W-05H.png",
  "GEN2 240-1W-1.5H Classic Drawer": "img/parts/240/Classic Drawer 240-1W-15H.png",
  "GEN2 240-1W-1H Classic Drawer": "img/parts/240/Classic Drawer 240-1W-1H.png",
  "GEN2 240-1W-2H Classic Drawer": "img/parts/240/Classic Drawer 240-1W-2H.png",
  "GEN2 240-1W-3H Classic Drawer": "img/parts/240/Classic Drawer 240-1W-3H.png",
  "GEN2 240-2W-0.5H Classic Drawer": "img/parts/240/Classic Drawer 240-2W-05H.png",
  "GEN2 240-2W-1.5H Classic Drawer": "img/parts/240/Classic Drawer 240-2W-15H.png",
  "GEN2 240-2W-1H Classic Drawer": "img/parts/240/Classic Drawer 240-2W-1H.png",
  "GEN2 240-2W-2H Classic Drawer": "img/parts/240/Classic Drawer 240-2W-2H.png",
  "GEN2 240-2W-3H Classic Drawer": "img/parts/240/Classic Drawer 240-2W-3H.png",
  "GEN2 240-3W-0.5H Classic Drawer": "img/parts/240/Classic Drawer 240-3W-05H.png",
  "GEN2 240-3W-1.5H Classic Drawer": "img/parts/240/Classic Drawer 240-3W-15H.png",
  "GEN2 240-3W-1H Classic Drawer": "img/parts/240/Classic Drawer 240-3W-1H.png",
  "GEN2 240-3W-2H Classic Drawer": "img/parts/240/Classic Drawer 240-3W-2H.png",
  "GEN2 240-4W-0.5H Classic Drawer": "img/parts/240/Classic Drawer 240-4W-05H.png",
  "GEN2 240-4W-1.5H Classic Drawer": "img/parts/240/Classic Drawer 240-4W-15H.png",
  "GEN2 240-4W-1H Classic Drawer": "img/parts/240/Classic Drawer 240-4W-1H.png",
  "GEN2 240-4W-2H Classic Drawer": "img/parts/240/Classic Drawer 240-4W-2H.png",
  // 240 Case renders (2026-07) — all 18 sizes
  "GEN2 240 Case - 1W-0.5H": "img/parts/240/Case 240-1W-05H.png",
  "GEN2 240 Case - 1W-1.5H": "img/parts/240/Case 240-1W-15H.png",
  "GEN2 240 Case - 1W-1H": "img/parts/240/Case 240-1W-1H.png",
  "GEN2 240 Case - 1W-2H": "img/parts/240/Case 240-1W-2H.png",
  "GEN2 240 Case - 1W-3H": "img/parts/240/Case 240-1W-3H.png",
  "GEN2 240 Case - 2W-0.5H": "img/parts/240/Case 240-2W-05H.png",
  "GEN2 240 Case - 2W-1.5H": "img/parts/240/Case 240-2W-15H.png",
  "GEN2 240 Case - 2W-1H": "img/parts/240/Case 240-2W-1H.png",
  "GEN2 240 Case - 2W-2H": "img/parts/240/Case 240-2W-2H.png",
  "GEN2 240 Case - 2W-3H": "img/parts/240/Case 240-2W-3H.png",
  "GEN2 240 Case - 3W-0.5H": "img/parts/240/Case 240-3W-05H.png",
  "GEN2 240 Case - 3W-1.5H": "img/parts/240/Case 240-3W-15H.png",
  "GEN2 240 Case - 3W-1H": "img/parts/240/Case 240-3W-1H.png",
  "GEN2 240 Case - 3W-2H": "img/parts/240/Case 240-3W-2H.png",
  "GEN2 240 Case - 4W-0.5H": "img/parts/240/Case 240-4W-05H.png",
  "GEN2 240 Case - 4W-1.5H": "img/parts/240/Case 240-4W-15H.png",
  "GEN2 240 Case - 4W-1H": "img/parts/240/Case 240-4W-1H.png",
  "GEN2 240 Case - 4W-2H": "img/parts/240/Case 240-4W-2H.png",
  // 240 Case Extender renders (2026-07)
  "GEN2 240 Case Extender - 1W-1H": "img/parts/240/Case Extender 240-1W.png",
  "GEN2 240 Case Extender - 2W-1H": "img/parts/240/Case Extender 240-2W.png",
  "GEN2 240 Case Extender - 3W-1H": "img/parts/240/Case Extender 240-3W.png",
  "GEN2 240 Case Extender - 4W-1H": "img/parts/240/Case Extender 240-4W.png",
  // Cover renders (2026-07-10) — CL + CU, all six lengths × 1W/2W. Filenames
  // are the library part codes, so images and GLBs share names.
  "GEN2 59 Cover Lower (CL) - 1W": "img/parts/59/CL-59-1W.png",
  "GEN2 59 Cover Lower (CL) - 2W": "img/parts/59/CL-59-2W.png",
  "GEN2 59 Cover Upper (CU) - 1W": "img/parts/59/CU-59-1W.png",
  "GEN2 59 Cover Upper (CU) - 2W": "img/parts/59/CU-59-2W.png",
  "GEN2 115 Cover Lower (CL) - 1W": "img/parts/115/CL-115-1W.png",
  "GEN2 115 Cover Lower (CL) - 2W": "img/parts/115/CL-115-2W.png",
  "GEN2 115 Cover Upper (CU) - 1W": "img/parts/115/CU-115-1W.png",
  "GEN2 115 Cover Upper (CU) - 2W": "img/parts/115/CU-115-2W.png",
  "GEN2 165 Cover Lower (CL) - 1W": "img/parts/165/CL-165-1W.png",
  "GEN2 165 Cover Lower (CL) - 2W": "img/parts/165/CL-165-2W.png",
  "GEN2 165 Cover Upper (CU) - 1W": "img/parts/165/CU-165-1W.png",
  "GEN2 165 Cover Upper (CU) - 2W": "img/parts/165/CU-165-2W.png",
  "GEN2 185 Cover Lower (CL) - 1W": "img/parts/185/CL-185-1W.png",
  "GEN2 185 Cover Lower (CL) - 2W": "img/parts/185/CL-185-2W.png",
  "GEN2 185 Cover Upper (CU) - 1W": "img/parts/185/CU-185-1W.png",
  "GEN2 185 Cover Upper (CU) - 2W": "img/parts/185/CU-185-2W.png",
  "GEN2 240 Cover Lower (CL) - 1W": "img/parts/240/CL-240-1W.png",
  "GEN2 240 Cover Lower (CL) - 2W": "img/parts/240/CL-240-2W.png",
  "GEN2 240 Cover Upper (CU) - 1W": "img/parts/240/CU-240-1W.png",
  "GEN2 240 Cover Upper (CU) - 2W": "img/parts/240/CU-240-2W.png",
  "GEN2 270 Cover Lower (CL) - 1W": "img/parts/270/CL-270-1W.png",
  "GEN2 270 Cover Lower (CL) - 2W": "img/parts/270/CL-270-2W.png",
  "GEN2 270 Cover Upper (CU) - 1W": "img/parts/270/CU-270-1W.png",
  "GEN2 270 Cover Upper (CU) - 2W": "img/parts/270/CU-270-2W.png",
  // Foot Rail renders (2026-07-10) — FR-L + FR-U × 1W/2W, five lengths (the 59
  // has no foot rails at all — hanging-only collection).
  "GEN2 115 Foot Rail Lower (FR-L) - 1W": "img/parts/115/FR-L_115-1W.png",
  "GEN2 115 Foot Rail Lower (FR-L) - 2W": "img/parts/115/FR-L_115-2W.png",
  "GEN2 115 Foot Rail Upper (FR-U) - 1W": "img/parts/115/FR-U_115-1W.png",
  "GEN2 115 Foot Rail Upper (FR-U) - 2W": "img/parts/115/FR-U_115-2W.png",
  "GEN2 165 Foot Rail Lower (FR-L) - 1W": "img/parts/165/FR-L_165-1W.png",
  "GEN2 165 Foot Rail Lower (FR-L) - 2W": "img/parts/165/FR-L_165-2W.png",
  "GEN2 165 Foot Rail Upper (FR-U) - 1W": "img/parts/165/FR-U_165-1W.png",
  "GEN2 165 Foot Rail Upper (FR-U) - 2W": "img/parts/165/FR-U_165-2W.png",
  "GEN2 185 Foot Rail Lower (FR-L) - 1W": "img/parts/185/FR-L_185-1W.png",
  "GEN2 185 Foot Rail Lower (FR-L) - 2W": "img/parts/185/FR-L_185-2W.png",
  "GEN2 185 Foot Rail Upper (FR-U) - 1W": "img/parts/185/FR-U_185-1W.png",
  "GEN2 185 Foot Rail Upper (FR-U) - 2W": "img/parts/185/FR-U_185-2W.png",
  "GEN2 240 Foot Rail Lower (FR-L) - 1W": "img/parts/240/FR-L_240-1W.png",
  "GEN2 240 Foot Rail Lower (FR-L) - 2W": "img/parts/240/FR-L_240-2W.png",
  "GEN2 240 Foot Rail Upper (FR-U) - 1W": "img/parts/240/FR-U_240-1W.png",
  "GEN2 240 Foot Rail Upper (FR-U) - 2W": "img/parts/240/FR-U_240-2W.png",
  "GEN2 270 Foot Rail Lower (FR-L) - 1W": "img/parts/270/FR-L_270-1W.png",
  "GEN2 270 Foot Rail Lower (FR-L) - 2W": "img/parts/270/FR-L_270-2W.png",
  "GEN2 270 Foot Rail Upper (FR-U) - 1W": "img/parts/270/FR-U_270-1W.png",
  "GEN2 270 Foot Rail Upper (FR-U) - 2W": "img/parts/270/FR-U_270-2W.png",
};

/* Thumbnail path for a part. Render files mirror the part name with "GEN2 " →
   "GEN2_", every "." dropped (we avoid dots mid-filename, so 0.5H → 05H and
   1.5H → 15H), and a resolution suffix — e.g. "GEN2 240-3W-0.5H Classic Drawer"
   → img/parts/GEN2_240-3W-05H Classic Drawer_256p.png. Off-pattern or shared art
   goes in IMAGE_OVERRIDES above; anything missing falls back to placeholder.svg. */
const RENDER_SUFFIX = "_256p";
function partImage(name, variant) {
  if (IMAGE_OVERRIDES[name]) return IMAGE_OVERRIDES[name];
  // Wall Mount Lite rows share one name per length with a "<w>W section"
  // variant — the render set (2026-07-11 batch) is per WIDTH, universal
  // across lengths, so the variant picks the file.
  if (variant && /^GEN2 Wall Mount Kit - Lite/.test(name)) {
    const w = variant.match(/^(\d)W/);
    if (w) return "img/parts/WallMount_Lite_" + w[1] + "W.png";
  }
  // Decor faceplates are SHARED hardware — one render set serves every length,
  // so their files can't carry a length. EdgeLabel (2026-07-08 batch),
  // Classic Pro (2026-07-13) and Classic (2026-07-25) have per-size renders —
  // <Family>_<size>.png, dots dropped like everywhere else; Essential shows its
  // hero card art until a per-size batch exists. NB the Classic files are
  // named ClassicDecor_* (the GLB exporter's name), NOT Classic_*.
  // Under-table rails: per-length + per-width renders (2026-07-19 batch) live
  // in img/parts/<len>/Rails <len>-<w>W.png — the BOM row's "<w>W section"
  // variant picks the file, same pattern as Wall Mount Lite above. All six
  // lengths have a render batch (2026-07-19).
  if (variant && /^GEN2 Under Table Rails - \d+$/.test(name)) {
    const rl = name.match(/(\d+)$/)[1];
    const rw = variant.match(/^(\d)W/);
    if (rw && ["59", "115", "165", "185", "240", "270"].includes(rl))
      return "img/parts/" + rl + "/Rails " + rl + "-" + rw[1] + "W.png";
  }
  // "Classic Pro" MUST precede "Classic" in the alternation — leftmost-first
  // matching would otherwise try the shorter one on a Classic Pro name
  const fp = name.match(/^GEN2 (Essential|EdgeLabel|Classic Pro|Classic|Chevron) Decor Faceplate - (.+)$/);
  if (fp) {
    if (fp[1] === "EdgeLabel") return "img/parts/EdgeLabel_" + fp[2].replace(/\./g, "") + ".png";
    if (fp[1] === "Classic") return "img/parts/ClassicDecor_" + fp[2].replace(/\./g, "") + ".png";
    if (fp[1] === "Classic Pro") return "img/parts/ClassicPro_" + fp[2].replace(/\./g, "") + ".png";
    if (fp[1] === "Chevron") return "img/parts/Chevron_" + fp[2].replace(/\./g, "") + ".png";
    return "img/parts/Faceplate-" + fp[1].replace(" ", "") + ".jpg";
  }
  // universal faceplate back covers: per-size renders (2026-07-13 batch),
  // shared by every faceplate family — same dots-dropped size token
  const bc = name.match(/^GEN2 Decor Faceplate Back Cover - (.+)$/);
  if (bc) return "img/parts/BackCover_" + bc[1].replace(/\./g, "") + ".png";
  // Gridfinity Decor drawers (2026-09-18 batch): per-length renders in
  // img/parts/<len>/, "Gridfinity Decor Drawer <len>-<size>", dots dropped
  const gf = name.match(/^GEN2 (\d+)-(.+) Gridfinity Decor Drawer$/);
  if (gf) return "img/parts/" + gf[1] + "/Gridfinity Decor Drawer " + gf[1] + "-" + gf[2].replace(/\./g, "") + ".png";
  // Filament Sample Chip Drawers (2026-11-07), the same scheme: per length, the
  // style in the name, dots dropped; the chip is universal, one render
  const cd = name.match(/^GEN2 (\d+)-(.+) (Classic|Decor) Filament Sample Chip Drawer$/);
  if (cd) return "img/parts/" + cd[1] + "/" + cd[3] + " Filament Sample Chip Drawer " + cd[1] + "-" + cd[2].replace(/\./g, "") + ".png";
  // Classic Open Bin Drawers (2026-12-04), the same scheme: per length, dots dropped
  const ob = name.match(/^GEN2 (\d+)-(.+) Classic Open Bin Drawer$/);
  if (ob) return "img/parts/" + ob[1] + "/Classic Open Bin Drawer " + ob[1] + "-" + ob[2].replace(/\./g, "") + ".png";
  if (name === "GEN2 Filament Sample Chip") return "img/parts/Filament Sample Chip.png";
  if (name === "GEN2 Filament Sample Chip Title Pieces") return "img/parts/Filament Sample Chip Title Pieces.png";
  // Cabinet doors and door hardware (2026-11-20): universal, so one FLAT render
  // set, the files js/workspaces/parts.js partThumb names. A door by style, size
  // and hand; a latch row is the SET of both clips, and a left-hinged door's
  // clips are the R ones (partNames above); the knobs by series.
  const door = name.match(/^GEN2 (Essential|Chevron) Door - (\dW-\dH)( - Right-Hinged)?$/);
  if (door) return "img/parts/Door_" + door[1] + "_" + door[2] + (door[3] ? "_RH" : "") + ".png";
  const hinge = name.match(/^GEN2 Cabinet Hinge \(1H\) - (Left|Right)-Hinged Door$/);
  if (hinge) return "img/parts/CabinetHinge_" + (hinge[1] === "Left" ? "L" : "R") + ".png";
  const latch = name.match(/^GEN2 Door Latch \(1H\) - (Left|Right)-Hinged Door$/);
  if (latch) return "img/parts/CabinetLatch_Set_" + (latch[1] === "Left" ? "R" : "L") + ".png";
  const knob = name.match(/^GEN2 (Deco|BlockBar) Knob$/);
  if (knob) return "img/parts/Knob_" + knob[1] + ".png";
  const file = name.replace(/^GEN2 /, "GEN2_").replace(/\./g, "") + RENDER_SUFFIX + ".png";
  return "img/parts/" + file;
}

/* Human-readable size token, e.g. (2, 0.5) -> "2W-0.5H" */
function sizeToken(w, h) {
  return `${w}W-${h}H`;
}
