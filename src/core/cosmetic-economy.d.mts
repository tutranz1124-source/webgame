export type GoldIncomeRow=Readonly<{elapsed:number;kills:number;level:number;collected:number;pending:number;wallet:number;generated:number}>;
export type GoldIncome=GoldIncomeRow&Readonly<{id:string;movement:'idle'|'auto';outcome:'victory'|'defeat'|'sample-limit';terminal:boolean;collectedPerMinute:number|null;collectionFraction:number|null;checkpoints:readonly GoldIncomeRow[]}>;
export function summarizeGoldIncome(scenario:unknown):GoldIncome;
