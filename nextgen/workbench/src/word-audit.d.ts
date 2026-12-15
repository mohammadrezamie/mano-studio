export type AuditWord={word:number;data:boolean};
export type AuditRow={key:number;expected:AuditWord|null;actual:AuditWord|null;same:boolean};
export type WordAudit={program:boolean;provided_rtl:boolean;matches:boolean;expected_entry:number|null;actual_entry:number|null;omitted_data:number;omitted_layout:boolean;rows:AuditRow[];expected_count:number;actual_count:number;changed:number};
export function equalAuditWord(a:AuditWord|null,b:AuditWord|null):boolean;
export function validateWordAudit(value:unknown,program:boolean,provided:boolean):WordAudit|null;
export function auditPage(rows:AuditRow[],onlyChanged:boolean,page:number):{rows:AuditRow[];pages:number;page:number;count:number};
export function auditBits(row:AuditRow):{kind:"added"|"missing"|"equal"|"kind"|"word";mask:number|null;bits:number[];dataKindChanged:boolean};

export function formatWordAuditReport(audit:WordAudit,guided:boolean,format:"json"|"csv",evidence?:"current"|"earlier-verified"):string;

export function parseAuditKey(input:string,program:boolean):number|null;
export function auditLocate(rows:AuditRow[],key:number,onlyChanged:boolean):{key:number;page:number}|null;
export function auditDifferenceSummary(rows:AuditRow[]):Record<"equal"|"word"|"kind"|"added"|"missing",number>;
export function auditDifferenceTarget(rows:AuditRow[],selected:number|null,direction:"first"|"last"|"next"|"previous"):number|null;
