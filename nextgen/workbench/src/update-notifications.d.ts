export type UpdateNotice = {channel:"stable"|"beta";version:string};
export type UpdateStatus = {app_version:string;installed_channel:string;target:string;supported:boolean;updater_configured:boolean;package_qualified:boolean;automatic_checks_enabled:boolean};
export const START_DELAY_MS:number;
export const CHECK_INTERVAL_MS:number;
export function eligibleStatus(s:unknown):boolean;
export function notificationCandidate(s:unknown,r:unknown):UpdateNotice|null;
export function startUpdateNotifications(args:{
 enabled:boolean;invoke?: (command:string,args?:Record<string,unknown>)=>Promise<unknown>;
 schedule:(callback:()=>Promise<void>,delay:number)=>number;cancel:(id:number)=>void;
 readLast:(channel:UpdateNotice["channel"])=>string|null;
 writeLast:(channel:UpdateNotice["channel"],version:string)=>void;
 onAvailable:(notice:UpdateNotice)=>void;visible:()=>boolean;
 now?:()=>number;readNextCheck?:()=>number;writeNextCheck?:(deadline:number)=>void;
}):()=>void;
