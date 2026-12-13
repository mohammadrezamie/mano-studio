import type {Graph} from "./architectureProject";
export type ModuleRecipe={version:number;clock:string;steps:number;instances:{id:string;kind:string;params:Record<string,number>}[];links:{from:string;output:string;to:string;input:string}[]};
export const catalogVersion:number;
export function compileModules(recipe:ModuleRecipe):Graph&{steps:number};
export function accumulatorMemoryRecipe(initial?:number,increment?:number,enabled?:boolean,steps?:number):ModuleRecipe;
export function validatedModuleRecipe(recipe:unknown,graph:Graph&{steps:number}):ModuleRecipe;
