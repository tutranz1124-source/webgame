// Proposed G16 layout fixture ONLY. No runtime default or authoritative anchor generation.
export const PROPOSED_GRAND_BOUNDS=Object.freeze({minX:360,maxX:840,minZ:500,maxZ:700});
export const PROPOSED_GRAND_ANCHORS=Object.freeze([480,600,720,480,600,720].map((x,index)=>Object.freeze({index,side:index<3?'north':'south',landing:Object.freeze({x,y:index<3?514:686}),edgeZ:index<3?500:700})));
