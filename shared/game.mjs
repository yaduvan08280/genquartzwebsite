// Game rules shared by the browser and the server.
export const GOAL = 1000;           // hits needed to break the slab
export const LEVEL_SIZE = 20;       // a new slab and colour every 20 hits
export const DISCOUNT = '7.5%';
export const VALID_DAYS = 30;       // coupon validity
export const MIN_SLABS = 2;         // minimum order for the coupon
export const MAX_HITS_PER_SEC = 25; // server-side cap; faster than this is not a human

/** 1-based level for a hit count */
export const levelFor = (hits) => Math.floor(hits / LEVEL_SIZE) + 1;
