export type OriginRow={ordinal:number;line:number;first:number;last:number};
type SearchRow={text:string;folded:string};
export type OriginPreview=OriginRow&{sourcePreview:string;outputPreview:string;sourceSearch:SearchRow;outputSearch:SearchRow[];sourceMatch?:boolean;sourceMatchPreview?:string;outputMatch?:{line:number;preview:string}};
export function physicalRows(text:string):string[];
export function rowSpan(text:string,first:number,last?:number):{start:number;end:number}|null;
export function sourceScalarSpan(row:string,line:number,column:number):{start:number;end:number};
export function validateOrigins(raw:unknown,lines:readonly number[],source:string,output:string):OriginRow[]|null;
export function indexOrigins(rows:readonly OriginRow[],source:string,output:string):OriginPreview[];
export function filterOrigins(rows:OriginPreview[],query:string):OriginPreview[];
export function originPage<T>(rows:T[],page:number,size?:number):{page:number;pages:number;rows:T[]}|null;
export function originCoverage(rows:readonly OriginRow[],output:string):{instructions:number;anchors:number;mapped:number;total:number;unmapped:number;gaps:{first:number;last:number}[]};
export function originAnchorPage(rows:readonly OriginRow[],ordinal:number,size?:number):number|null;

export function filterOriginGaps(gaps:{first:number;last:number}[],query:string):{first:number;last:number}[];
