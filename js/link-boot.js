// Imported by js/boot.js BEFORE app.js, for this side effect alone: a packed build link in the address is replaced by its
// plain form, synchronously, before any module that reads the address runs (js/build-link.js, 2026-11-30). A static
// import evaluates fully before the next sibling begins, so app.js and main.js see the address exactly as they always have.
import { unpackAddress } from './build-link.js';

unpackAddress();
