export type PollingQuestion={stage:number;field:"pc"|"ac"|"fgo"|"output"|"write"|"running";options:readonly number[];correct:number;prompt:readonly string[];why:readonly string[]};
export const pollingQuestions:readonly PollingQuestion[];
export function pollingQuestion(stage:number):PollingQuestion|undefined;
export function predictionReview(status:string,completed:number,answers:Record<number,number>):{question:PollingQuestion;answer:number;correct:boolean}[];
