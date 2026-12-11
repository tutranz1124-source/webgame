// G14C8 visual-only palette studies. These IDs are not saved skin IDs.
import {HUMANOID_PALETTE} from './hero-humanoid-study.mjs';
import {humanoidMaskEnabled} from './hero-mask-study.mjs';
export const HUMANOID_PALETTES=Object.freeze({
 bioelectric:HUMANOID_PALETTE,
 infernal:Object.freeze({skin:0x492b37,ventral:0xa53d43,armor:0xf77a38,claw:0xffd079,shadow:0x25212c}),
 venom:Object.freeze({skin:0x25382f,ventral:0x659f43,armor:0xbae65b,claw:0x9859b9,shadow:0x18262b}),
 chitin:Object.freeze({skin:0x30384c,ventral:0x647b9a,armor:0xb4cad8,claw:0xee9f57,shadow:0x222332}),
});
export function humanoidPaletteFor(options={}){
 const id=options.heroHumanoidPalette;
 return humanoidMaskEnabled(options)&&typeof id==='string'&&Object.hasOwn(HUMANOID_PALETTES,id)?HUMANOID_PALETTES[id]:HUMANOID_PALETTE;
}
