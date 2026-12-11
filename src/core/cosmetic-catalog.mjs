// Original visual-only design IDs. A price and confirmed renderer mapping are
// both required before a paid item enters the purchasable catalog.
export const LEGACY_SKIN_IDS=Object.freeze(['conductive','survivor','predator']);
export const PAID_SKIN_DESIGNS=Object.freeze([
  Object.freeze({id:'amber-chitin',name:'Amber Chitin',family:'carapace',visualKey:'amber-chitin'}),
  Object.freeze({id:'violet-spore',name:'Violet Spore',family:'fungal',visualKey:'violet-spore'}),
  Object.freeze({id:'glacier-membrane',name:'Glacier Membrane',family:'translucent',visualKey:'glacier-membrane'}),
  Object.freeze({id:'obsidian-stripe',name:'Obsidian Stripe',family:'pigment',visualKey:'obsidian-stripe'})
]);
// Review-only prices derived from reconstructed 1,428–1,442 Gold victory payouts.
// No default activation: explicitly pass an approved price map and supported art.
export const PROVISIONAL_COSMETIC_PRICES=Object.freeze({'amber-chitin':250,'violet-spore':500,'glacier-membrane':900,'obsidian-stripe':1400});
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
/** No default prices: the release owner supplies calibrated positive integers.
 * supportedVisuals must describe actual render implementations, not wishlists. */
export function createPaidCosmeticCatalog(prices,supportedVisuals){
  if(!plain(prices)||!Array.isArray(supportedVisuals))throw new TypeError('Invalid cosmetic configuration');
  const known=new Set(PAID_SKIN_DESIGNS.map(x=>x.id));
  for(const [id,price] of Object.entries(prices))
    if(!known.has(id)||!nat(price)||price===0)throw new TypeError('Invalid cosmetic price');
  const supported=new Set(supportedVisuals);
  return Object.freeze(PAID_SKIN_DESIGNS.filter(x=>supported.has(x.visualKey)&&Object.hasOwn(prices,x.id))
    .map(x=>Object.freeze({...x,price:prices[x.id]})));
}
/** Actual renderer support is independent of whether a skin is on sale.
 * Base is the mandatory fallback. Legacy visual keys equal their stable IDs.
 * Unknown renderer keys cannot create new catalog items or grant ownership. */
export function createCosmeticAvailability(prices,supportedVisuals){
  if(!Array.isArray(supportedVisuals)||!supportedVisuals.every(x=>typeof x==='string'))
    throw new TypeError('Invalid supported cosmetic visuals');
  const supported=new Set(supportedVisuals);
  const renderableIds=Object.freeze(['base',...LEGACY_SKIN_IDS.filter(id=>supported.has(id)),
    ...PAID_SKIN_DESIGNS.filter(x=>supported.has(x.visualKey)).map(x=>x.id)]);
  return Object.freeze({catalog:createPaidCosmeticCatalog(prices,supportedVisuals),renderableIds});
}
/** Call only with validated DURABLE legacy journal evidence. Never use practice,
 * session-only rows, failed-write in-memory statistics or cumulative archive kills
 * as a substitute for the historical best non-abandoned run criterion. */
export function legacySkinEntitlements(evidence){
  if(!plain(evidence)||evidence.durable!==true||evidence.practice!==false||
     !nat(evidence.victories)||!nat(evidence.bestKills)||!Array.isArray(evidence.discoveries)||
     !evidence.discoveries.every(x=>typeof x==='string'))return Object.freeze([]);
  return Object.freeze([
    ...(evidence.discoveries.includes('shock-bubbles')?['conductive']:[]),
    ...(evidence.victories>0?['survivor']:[]),
    ...(evidence.bestKills>=100?['predator']:[])
  ]);
}
