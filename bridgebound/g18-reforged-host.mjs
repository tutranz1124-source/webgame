// Exact A/B/C candidate pins; A and B independently passed; C pending combined review.
import {createReforgedPresentation,advanceReforgedPresentation} from '../src/core/g18-presentation-contract.mjs';
import {createReforgedKnightDriver} from '../experiments/three-lab/creature/animation/bridgebound-reforged-knight.mjs';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {createReforgedCrossing} from './world-pins/g18-reforged-crossing.mjs';
import {createSkinnedHeroDecorator} from './g18-skinned-hero.mjs';
export function reforgedHostOptions(cache,{quality='standard'}={}){
 return {heroDecorator:createSkinnedHeroDecorator({cache,createDriver:createReforgedKnightDriver,normalize:decorateReforgedKnight,createFrame:(p,s,e)=>p?advanceReforgedPresentation(p,s,e):createReforgedPresentation(s)}),
 worldFactory:(_T,S,b,a)=>createReforgedCrossing(S,b,a,{quality:quality==='light'?'low':'medium'})};
}
