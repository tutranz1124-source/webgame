// Exact independently verified A/B/C pins; combined acceptance remains separate.
import {buildReforgedHostFrame} from '../src/core/g18-presentation-host.mjs';
import {createReforgedKnightDriver} from '../experiments/three-lab/creature/animation/bridgebound-reforged-knight.mjs';
import {decorateReforgedKnight} from '../experiments/three-lab/creature/g18-reforged-knight-art.mjs';
import {createReforgedCrossing} from './world-pins/g18-reforged-crossing.mjs';
import {createSkinnedHeroDecorator} from './g18-skinned-hero.mjs';
export function reforgedHostOptions(cache,{quality='standard',reduced=false,grounding=true,heroScale=1,polish=false}={}){
 return {heroDecorator:createSkinnedHeroDecorator({cache,createDriver:lease=>createReforgedKnightDriver(lease,{grounding,polish}),normalize:decorateReforgedKnight,createFrame:buildReforgedHostFrame,reduced,heroScale,weaponTrails:quality!=='light'}),
 worldFactory:(_T,S,b,a)=>createReforgedCrossing(S,b,a,{quality:quality==='light'?'low':'medium'})};
}
