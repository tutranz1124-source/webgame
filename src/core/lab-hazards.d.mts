export type LabHazard=Readonly<{id:number;x:number;y:number;radius:number;damage:number;born:number;resolveAt:number;progress:number}>;
export const LAB_RULES:Readonly<{start:number;interval:number;windup:number;radius:number;damage:number}>;
export function labHazardAt(elapsed:number,world?:number):LabHazard|null;
export function crossedLabPulse(previous:number,current:number,world?:number):LabHazard|null;
