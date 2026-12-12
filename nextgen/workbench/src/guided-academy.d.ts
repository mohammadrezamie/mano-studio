export type GuidedQuestion={id:string;en:string;fa:string;options:string[];answer:number;enWhy:string;faWhy:string};
export type GuidedUnit={chapter:number;en:string;fa:string;prereqEn:string;prereqFa:string;conceptEn:string;conceptFa:string;questions:GuidedQuestion[];taskEn:string;taskFa:string;route:string;topics:string;gaps:string};
export const units:GuidedUnit[];
export function readProgress(raw:string|null):string[];
export function recordPrediction(progress:string[],id:string,option:number):{correct:boolean;progress:string[]};
export function filterUnits(query:string,progress:string[],unfinished?:boolean):GuidedUnit[];
