export type OriginRow={ordinal:number;line:number;first:number;last:number};
export type OriginPreview=OriginRow&{sourcePreview:string;outputPreview:string};
export function physicalRows(text:string):string[];
export function rowSpan(text:string,first:number,last?:number):{start:number;end:number}|null;
export function validateOrigins(raw:unknown,lines:readonly number[],source:string,output:string):OriginRow[]|null;
export function indexOrigins(rows:readonly OriginRow[],source:string,output:string):OriginPreview[];
export function filterOrigins(rows:OriginPreview[],query:string):OriginPreview[];
export function originPage(rows:OriginPreview[],page:number,size?:number):{page:number;pages:number;rows:OriginPreview[]}|null;
