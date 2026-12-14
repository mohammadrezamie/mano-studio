export type ShiftDirection="left"|"right"|"arithmetic"|"rotate-left"|"rotate-right";
export type ShiftLesson={direction:ShiftDirection;count:number};
export type ShiftFrame={op:"CLA"|"CLE"|"CIL"|"CIR"|"CMA"|"SPA"|"CME"|null;ac:number;e:number};
export const shiftLessons:Readonly<Record<string,ShiftLesson|undefined>>;
export function parseShiftHex(input:unknown):number|null;
export function shiftLessonTrace(ac:number,e:number,direction:ShiftDirection,count:number):ShiftFrame[]|null;

export function isCarryRotation(direction:unknown):boolean;
