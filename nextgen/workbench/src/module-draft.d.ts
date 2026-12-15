import type {LabDraftRead} from "./draftCheckpoint";
import type {ModuleRecipe} from "./module-composition.js";
export const MODULE_DRAFT_KEY:string;
export const MODULE_DRAFT_LIMIT:number;
export function emptyModuleDraft():ModuleRecipe;
export function encodeModuleDraft(recipe:ModuleRecipe):string;
export function decodeModuleDraft(raw:string):ModuleRecipe;
export function restoreModuleDraft(storage:Pick<Storage,"getItem">):LabDraftRead<ModuleRecipe>;
export function readModuleDraftFile(bytes:ArrayBuffer,name:string):ModuleRecipe;
