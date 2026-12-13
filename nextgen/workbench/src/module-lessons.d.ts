import type {ModuleRecipe} from "./module-composition.js";
export const moduleLessons:readonly {id:string;title:readonly string[];question:readonly string[];answer:readonly string[]}[];
export function loadModuleLesson(id:string):ModuleRecipe;
export function moduleLessonCheckpoints(id:string):{edge:number;part:string;values:number[]}[];
export type ModuleLesson=typeof moduleLessons[number];
export type LessonGraph=Parameters<typeof import("./module-composition.js").validatedModuleRecipe>[1];
export function matchModuleLesson(graph:LessonGraph):ModuleLesson|null;
export function reviewModuleLessonTrace(graph:LessonGraph,frames:{edge:number;outputs:Record<string,number[]>}[]):{lesson:ModuleLesson;checkpoints:{edge:number;part:string;values:number[];actual:number[]|null;passed:boolean}[];passed:number;total:number}|null;
