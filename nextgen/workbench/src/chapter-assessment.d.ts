export type Question={chapter:number;id:string;en:string;fa:string;options:string[];faOptions:string[];answer:number;enWhy:string;faWhy:string};
export const questions:Question[];
export function selectQuestions(chapter:number):Question[];
export function grade(items:Question[],answers:number[]):number;
export function readBest(raw:string|null):Record<number,number>;
