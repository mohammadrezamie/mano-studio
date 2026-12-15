import {useMemo} from "react";
import {readLabCheckpoint,useLabDraftCheckpoint,type LabDraftRead} from "./draftCheckpoint";

export type FlipKind="D"|"T"|"JK"|"SR";
export type FlipSample={clock:boolean;a:boolean;b:boolean};
export type RegisterKind="COUNTER"|"LEFT"|"RIGHT";
export type RegisterSample={clock:boolean;reset:boolean;load:boolean;enable:boolean;data:number;serial:boolean;down:boolean};

type FlipDraft={kind:FlipKind;initial:boolean;samples:FlipSample[]};
type RegisterDraft={kind:RegisterKind;width:number;initial:number;samples:RegisterSample[]};
type Lab="flip"|"register";
const key=(lab:Lab)=>"mano.classroom.session-draft.v1."+lab;
const MAX_RECORD_CODE_UNITS=48*1024;
const MAX_SAMPLES=256;
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const storedNumber=(v:unknown):v is number|null=>v===null||(typeof v==="number"&&Number.isFinite(v));

function decode(raw:string){
 if(raw.length>MAX_RECORD_CODE_UNITS)return null;
 const draft:unknown=JSON.parse(raw);
 if(!record(draft)||draft.version!==1||!Array.isArray(draft.samples)||draft.samples.length>MAX_SAMPLES)return null;
 return draft;
}

function decodeFlip(raw:string):FlipDraft|null{
 const draft=decode(raw);
 if(!draft)return null;
 const {kind,initial}=draft;
 if((kind!=="D"&&kind!=="T"&&kind!=="JK"&&kind!=="SR")||typeof initial!=="boolean")return null;
 const samples:FlipSample[]=[];
 for(const row of draft.samples as unknown[]){
  if(!record(row)||typeof row.clock!=="boolean"||typeof row.a!=="boolean"||typeof row.b!=="boolean")return null;
  samples.push({clock:row.clock,a:row.a,b:row.b});
 }
 return {kind,initial,samples};
}

function decodeRegister(raw:string):RegisterDraft|null{
 const draft=decode(raw);
 if(!draft)return null;
 const {kind,width,initial}=draft;
 if((kind!=="COUNTER"&&kind!=="LEFT"&&kind!=="RIGHT")||
  typeof width!=="number"||!Number.isInteger(width)||width<1||width>16||!storedNumber(initial))return null;
 const samples:RegisterSample[]=[];
 for(const row of draft.samples as unknown[]){
  if(!record(row)||typeof row.clock!=="boolean"||typeof row.reset!=="boolean"||
   typeof row.load!=="boolean"||typeof row.enable!=="boolean"||typeof row.serial!=="boolean"||
   typeof row.down!=="boolean"||!storedNumber(row.data))return null;
  samples.push({clock:row.clock,reset:row.reset,load:row.load,enable:row.enable,
   serial:row.serial,down:row.down,data:row.data??NaN});
 }
 return {kind,width,initial:initial??NaN,samples};
}

export const readFlipDraft=()=>readLabCheckpoint(key("flip"),decodeFlip);
export const readRegisterDraft=()=>readLabCheckpoint(key("register"),decodeRegister);

// The draft includes editable values, not a calculated trace. JSON null represents an empty numeric input.
const serialize=(draft:FlipDraft|RegisterDraft)=>JSON.stringify({version:1,...draft});
export function useRememberSequentialDraft(lab:Lab,draft:FlipDraft|RegisterDraft,initial:LabDraftRead<FlipDraft|RegisterDraft>){
 const width="width" in draft?draft.width:undefined;
 const snapshot=useMemo(()=>draft,[draft.kind,draft.initial,draft.samples,width]);
 return useLabDraftCheckpoint(key(lab),snapshot,serialize,initial);
}
