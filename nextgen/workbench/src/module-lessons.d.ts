import type {ModuleRecipe} from "./module-composition.js";
export const moduleLessons:readonly {id:string;title:readonly string[];question:readonly string[];answer:readonly string[]}[];
export function loadModuleLesson(id:string):ModuleRecipe;
export function moduleLessonCheckpoints(id:string):{edge:number;part:string;values:number[]}[];
