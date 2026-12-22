// A page is on one hub: what it asks of that hub names it, so a server that has opened another refuses (main.ts) and
// nothing of one hub is written into another.
export const HUB_HEADER = "x-malachite-hub";
/** A hub as a request names it. Its folder too: a copied folder keeps the hub's id. */
export const hubTag = (hub: string, root: string) => encodeURIComponent(`${hub} ${root}`);
