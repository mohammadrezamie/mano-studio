import {simulate} from "../../prototype/engine.mjs";
import {CPU_DMA_PROJECT_LIMIT,readCpuDmaPayload,type CpuDmaRecipe} from "./cpuDmaProject";
import {MICRO_PROJECT_LIMIT,readMicroPayload,type MicroProject} from "./microProject";
import {ARCH_PROJECT_LIMIT,readArchitecturePayload,type ArchitectureProject} from "./architectureProject";
import {readCpuCheckpoint,type SavedCpuCheckpoint} from "./savedCpuCheckpoint";
import {pins} from "./model";
import type {Circuit,Part,Wire,Kind,WideArity} from "./model";
import {CIRCUIT_CANVAS,CIRCUIT_POSITION_LIMIT,DEFAULT_CIRCUIT_EXTENT,DEFAULT_CIRCUIT_ORIGIN,MAX_CIRCUIT_EXTENT,circuitAxisUpper,expandedLayoutExtent,offsetForCircuitAxis} from "./circuitCanvas";
import type {CircuitExtent,CircuitOrigin} from "./circuitCanvas";

export const PROJECT_LIMIT=1024*1024;
export const SOURCE_LIMIT_BYTES=1024*1024;
const QT_SOURCE_PROJECT_LIMIT_BYTES=2_000_000;
const PORTABLE_EXERCISE_LIMIT=32*1024;
// A CRLF can use twice the transport of its normalized LF. A marked UTF-16
// file can additionally use two bytes per ASCII code unit. Bound the raw read
// before decoding; readSourceText still enforces the normalized UTF-8 limit.
const UTF8_SOURCE_TRANSPORT_BYTES=2*SOURCE_LIMIT_BYTES;
const UTF16_SOURCE_CONTAINER_LIMIT_BYTES=4*SOURCE_LIMIT_BYTES+2;
const isQtSourceProject=(name:string)=>/\.mano$/i.test(name);
export function sourceContainerLimitError(bytes:number,name:string):"SOURCE_PROJECT_LIMIT"|"SOURCE_FILE_LIMIT"|null{
 if(isQtSourceProject(name))return bytes>QT_SOURCE_PROJECT_LIMIT_BYTES?"SOURCE_PROJECT_LIMIT":null;
 return bytes>UTF16_SOURCE_CONTAINER_LIMIT_BYTES?"SOURCE_FILE_LIMIT":null;
}
export const MAX_CIRCUIT_PARTS=500;
const MAX_WIRES=1000;
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const id=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(v);
function fail():never{throw Error("PROJECT_FORMAT");}
function position(v:unknown,min:number,max:number):v is number{return typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;}
const hasOffset=(origin:CircuitOrigin)=>origin.x!==0||origin.y!==0;
const hasExtent=(extent:CircuitExtent)=>extent.width!==CIRCUIT_CANVAS.width||extent.height!==CIRCUIT_CANVAS.height;
const legacyName=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z][A-Za-z0-9_]{0,23}$/.test(v);
// The hyphen is outside Qt's signal namespace and keeps probe identity separate.
const qtProbeId=(label:string)=>"QtProbe-"+label;
const exactKeys=(v:Record<string,unknown>,keys:string[])=>Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function legacyUnsupported():never{throw Error("PROJECT_LEGACY_UNSUPPORTED");}

// JSON.parse validates syntax but drops duplicate object keys. Qt rejects
// these; do not silently choose one definition during migration.
function validateJsonTokens(text:string,requireIntegerSpelling=false,qtEnvelope=false){
 const scopes:(Set<string>|null)[]=[];
 const integerProperty=/[ \t\r\n]*-?\d+(?=[ \t\r\n]*[,}])/y;
 const structuralTokens=/"(?:[^"\\]|\\.)*"\s*:?|[{}\[\]]/gs;
 const tokens=requireIntegerSpelling?new RegExp(structuralTokens.source+String.raw`|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?`,"gs"):structuralTokens;
 for(const token of text.matchAll(tokens)){
  const value=token[0];
  if(value==="{")scopes.push(new Set());
  else if(value==="[")scopes.push(null);
  else if(value==="}"||value==="]")scopes.pop();
  else if(value.endsWith(":")){
   const keys=scopes.at(-1),key=JSON.parse(value.slice(0,-1).trimEnd()) as string;
   if(keys?.has(key))fail();
   keys?.add(key);
   if(qtEnvelope&&scopes.length===1&&key==="version"){
    // The Qt envelope requires a JSON integer, not a decimal or exponent
    // that happens to round to the same JavaScript number.
    integerProperty.lastIndex=token.index+value.length;
    if(!integerProperty.test(text))fail();
   }
  }else if(requireIntegerSpelling&&/^[-0-9]/.test(value)&&/[.eE]/.test(value)){
   // JSON.parse represents 1, 1.0 and 1e0 identically; the Qt codec does not.
   fail();
  }
  if(scopes.length>64)fail();
 }
}
const BOM="\uFEFF";
function rejectRepeatedSourceBom(text:string){
 if(text.startsWith(BOM+BOM))throw Error("SOURCE_FILE_BOM");
}

export function readSourceFile(bytes:ArrayBuffer,name:string,kind:"rtl"|"asm"):string{
 const limit=sourceContainerLimitError(bytes.byteLength,name);
 if(limit)throw Error(limit);
 // Plain source files may come from Windows editors that wrote UTF-16.
 // Never infer an encoding for unmarked text or change the Qt JSON codec.
 const marker=new Uint8Array(bytes,0,Math.min(bytes.byteLength,4));
 const qtSource=isQtSourceProject(name);
 let encoding="utf-8";
 if(!qtSource){
  const little=marker[0]===0xff&&marker[1]===0xfe;
  const big=marker[0]===0xfe&&marker[1]===0xff;
  if((little&&marker[2]===0&&marker[3]===0)||
     (marker[0]===0&&marker[1]===0&&marker[2]===0xfe&&marker[3]===0xff))throw Error("SOURCE_FILE_UTF32");
  if(little||big)encoding=little?"utf-16le":"utf-16be";
 }
 // Unmarked text is still UTF-8 only. Allow its possible CRLF overhead,
 // but do not grant it the larger cap reserved for marked UTF-16.
 const utf8MarkerBytes=marker[0]===0xef&&marker[1]===0xbb&&marker[2]===0xbf?3:0;
 if(encoding==="utf-8"&&!qtSource&&bytes.byteLength>UTF8_SOURCE_TRANSPORT_BYTES+utf8MarkerBytes)throw Error("SOURCE_FILE_LIMIT");
 // Retain every marker so that a second marker cannot vanish during decoding.
 let text:string;
 try{text=new TextDecoder(encoding,{fatal:true,ignoreBOM:true}).decode(bytes);}
 catch(error){
  if(qtSource)throw error;
  throw Error(encoding==="utf-8"?"SOURCE_FILE_UTF8":"SOURCE_FILE_ENCODING");
 }
 if(encoding!=="utf-8"&&text.startsWith(BOM+"\uFFFE"))throw Error("SOURCE_FILE_BOM");
 try{return readSourceText(text,name,kind);}
 catch(error){
  if(qtSource&&error instanceof Error&&error.message==="PROJECT_FORMAT"){
   // Only the Home parser can prove this non-source project is usable.
   // Preserve the original diagnostic for unknown, invalid or ambiguous files.
   let destination:SavedProject["kind"]|undefined;
   try{destination=readSavedProject(bytes,name).kind;}catch{/* Keep the original error. */}
   if(destination&&destination!=="rtl"&&destination!=="asm"&&destination!=="circuit")throw Error("SOURCE_PROJECT_HOME");
  }
  throw error;
 }
}

export function readSourceText(text:string,name:string,kind:"rtl"|"asm"):string{
 rejectRepeatedSourceBom(text);
 if(text.startsWith(BOM))text=text.slice(1);
 let fileKind=kind;
 if(isQtSourceProject(name)){
  const parsed:unknown=JSON.parse(text);
  validateJsonTokens(text,false,record(parsed)&&parsed.format==="mano-studio");
  if(!record(parsed))fail();
  // Only steer a user elsewhere for a project that the other workspace can
  // actually open. An invalid circuit still gets the generic file diagnostic.
  if(parsed.format==="mano-logic"||parsed.format==="mano-circuit"||
    (["mano-studio","mano-project","datmano"].some(format=>format===parsed.format)&&parsed.kind==="circuit")){
   const circuit=readProject(text);
   try{simulate(circuit.nodes,circuit.wires);}
   catch{throw Error("SOURCE_PROJECT_CIRCUIT_GRAPH");}
   throw Error("SOURCE_PROJECT_CIRCUIT");
  }
  if(!exactKeys(parsed,["format","version","kind","payload"])||
     parsed.format!=="mano-studio"||parsed.version!==1||(parsed.kind!=="rtl"&&parsed.kind!=="asm")||
     typeof parsed.payload!=="string"||/[\uD800-\uDFFF]/u.test(parsed.payload))fail();
  fileKind=parsed.kind;
  text=parsed.payload;
  rejectRepeatedSourceBom(text);
 }
 // UTF-8 decoding alone accepts NUL bytes, including common BOM-less UTF-16 inputs.
 if(text.includes("\u0000"))throw Error("SOURCE_FILE_BINARY");
 const source=text.replace(/\r\n?/g,"\n");
 if(new TextEncoder().encode(source).length>SOURCE_LIMIT_BYTES)throw Error("SOURCE_FILE_LIMIT");
 if(fileKind!==kind)throw Error(fileKind==="rtl"?"SOURCE_PROJECT_RTL":"SOURCE_PROJECT_ASM");
 return source;
}
function importQtCircuit(raw:unknown):Circuit{
 if(!record(raw)||raw.format!=="mano-logic")fail();
 if(raw.version!==1&&raw.version!==2)legacyUnsupported();
 const fields=["format","version","inputs","gates","outputs"];
 // The original v1 schema had no layout. Do not silently drop extra fields.
 // Qt's v2 schema permits an omitted positions field.
 const hasPositions=raw.version===2&&Object.hasOwn(raw,"positions");
 const savedPositions=hasPositions?raw.positions:[];
 if(hasPositions)fields.push("positions");
 if(!exactKeys(raw,fields)||
    !Array.isArray(raw.inputs)||!Array.isArray(raw.gates)||!Array.isArray(raw.outputs)||!Array.isArray(savedPositions))fail();
 if(raw.inputs.length<1||raw.inputs.length>10||raw.gates.length>96||raw.outputs.length<1||raw.outputs.length>16||
    savedPositions.length>raw.inputs.length+raw.gates.length+raw.outputs.length)fail();

 const nodes:Part[]=[],wires:Wire[]=[],signals=new Set<string>(),ids=new Set<string>(),layoutIds=new Map<string,string>();
 function add(name:unknown,type:Kind,layoutPrefix="",arity?:WideArity):string{
  if(!legacyName(name))fail();
  if(ids.has(name))fail();
  if(type!=="PROBE")signals.add(name);
  ids.add(name);layoutIds.set(layoutPrefix+name,name);
  nodes.push({id:name,type,x:0,y:0,...(type==="INPUT"?{value:0}:{}),...(arity?{arity}:{})});
  return name;
 }
 raw.inputs.forEach(name=>add(name,"INPUT"));
 for(const gate of raw.gates){
  if(!record(gate)||!exactKeys(gate,["output","op","inputs"])||typeof gate.op!=="string"||!Array.isArray(gate.inputs))fail();
  if(!Object.hasOwn(pins,gate.op)||gate.op==="INPUT"||gate.op==="PROBE")legacyUnsupported();
  const type=gate.op as Kind;
  const count=gate.inputs.length;
  const arity=pins[type]===2&&(count===3||count===4)?count:undefined;
  if(count!==pins[type]&&!arity)legacyUnsupported();
  const target=add(gate.output,type,"",arity);
  gate.inputs.forEach((source,pin)=>{
   if(!legacyName(source))fail();
   wires.push({from:source,to:target,pin});
  });
 }
 const outputNames=new Set<string>();
 for(const out of raw.outputs){
  if(!Array.isArray(out)||out.length!==2||!legacyName(out[0])||!legacyName(out[1])||!signals.has(out[1])||outputNames.has(out[0]))fail();
  const [label,signal]=out,aliased=signals.has(label),target=aliased?qtProbeId(label):label;
  outputNames.add(label);
  if(ids.has(target))fail();
  ids.add(target);layoutIds.set("@"+label,target);
  nodes.push({id:target,type:"PROBE",x:0,y:0,...(aliased?{label}:{})});
  wires.push({from:signal,to:target,pin:0});
 }
 if(wires.some(w=>!signals.has(w.from)))fail();

 const positions=new Map<string,{x:number;y:number}>();
 for(const entry of savedPositions){
  if(!Array.isArray(entry)||entry.length!==3||typeof entry[0]!=="string")fail();
  const [name,x,y]=entry,key=layoutIds.get(name);
  if(key===undefined||positions.has(key))fail();
  if(!position(x,-CIRCUIT_POSITION_LIMIT,CIRCUIT_POSITION_LIMIT)||!position(y,-CIRCUIT_POSITION_LIMIT,CIRCUIT_POSITION_LIMIT))legacyUnsupported();
  positions.set(key,{x,y});
 }
 const explicit=[...positions.values()];
 let extent=expandedLayoutExtent(explicit);
 if(!extent)legacyUnsupported();
 // Retry only when legacy files omit enough positions to exhaust one frame.
 // Every attempt keeps the explicit coordinates and electrical document intact.
 for(;;){
  const originX=offsetForCircuitAxis(explicit.map(p=>p.x),extent.width,CIRCUIT_CANVAS.partWidth);
  const originY=offsetForCircuitAxis(explicit.map(p=>p.y),extent.height,CIRCUIT_CANVAS.partHeight);
  if(originX===null||originY===null){
   // A decimal boundary can require the next representable extent even when
   // the rounded coordinate span fit. Keep strict bounds on the native file.
   if((originX===null&&extent.width>=MAX_CIRCUIT_EXTENT.width)||
      (originY===null&&extent.height>=MAX_CIRCUIT_EXTENT.height))legacyUnsupported();
   extent={width:extent.width+(originX===null?1:0),height:extent.height+(originY===null?1:0)};
   continue;
  }
  const canvasOrigin={x:originX,y:originY};
  const placed=new Map(positions);
  for(const node of nodes){
   if(placed.has(node.id))continue;
   let available:CircuitOrigin|undefined;
   for(let y=originY+10;y<=originY+extent.height-CIRCUIT_CANVAS.partHeight-8&&!available;y+=60){
    for(let x=originX+10;x<=originX+extent.width-CIRCUIT_CANVAS.partWidth-8&&!available;x+=110){
     if(![...placed.values()].some(p=>Math.abs(p.x-x)<100&&Math.abs(p.y-y)<56))available={x,y};
    }
   }
   if(!available)break;
   placed.set(node.id,available);
  }
  if(placed.size===nodes.length){
   for(const node of nodes)Object.assign(node,placed.get(node.id));
   return {nodes,wires,...(hasOffset(canvasOrigin)?{canvasOrigin}:{}),...(hasExtent(extent)?{canvasExtent:extent}:{})};
  }
  if(extent.width===MAX_CIRCUIT_EXTENT.width&&extent.height===MAX_CIRCUIT_EXTENT.height)legacyUnsupported();
  extent={width:Math.min(MAX_CIRCUIT_EXTENT.width,Math.ceil(extent.width*1.5)),
          height:Math.min(MAX_CIRCUIT_EXTENT.height,Math.ceil(extent.height*1.5))};
 }
}
export function circuitProjectFileLimit(name:string):number{
 return isQtSourceProject(name)?QT_SOURCE_PROJECT_LIMIT_BYTES:PROJECT_LIMIT;
}
export function readCircuitProjectFile(bytes:ArrayBuffer,name:string):Circuit{
 return readProjectFile(bytes,name,false);
}
function readProjectFile(bytes:ArrayBuffer,name:string,home:boolean):Circuit{
 if(bytes.byteLength>circuitProjectFileLimit(name))throw Error("PROJECT_LIMIT");
 const text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);
 const inspectCpu=home&&isQtSourceProject(name);
 if(bytes.byteLength<=PROJECT_LIMIT)return parseProject(text,inspectCpu,home?bytes.byteLength:undefined);
 // A larger .mano file can only produce a workspace hint, never a circuit.
 const candidate:unknown=JSON.parse(text);
 if(inspectCpu&&record(candidate)&&candidate.format==="mano-studio"&&candidate.kind==="cpu-run"){
  if(!exactKeys(candidate,["format","version","kind","payload"]))fail();
  if(candidate.version!==1)legacyUnsupported();
  validateJsonTokens(text,false,true);
  return routeQtCpu(candidate.payload,text);
 }
 if(!record(candidate)||candidate.format!=="mano-studio"||
    (candidate.kind!=="rtl"&&candidate.kind!=="asm"))throw Error("PROJECT_LIMIT");
 return routeQtSource(text,candidate.kind);
}
export type SavedSourceProject={kind:"rtl"|"asm";name:string;text:string};
export type KarnaughCell=0|1|null;
export type SavedKarnaughProject={kind:"karnaugh";name:string;form:"SOP"|"POS";values:KarnaughCell[]};
type StateBit=0|1;
export type SavedStateDesign={
 bits:1|2|3;mode:"Moore"|"Mealy";flipflop:"D"|"T"|"JK";table:[number,StateBit][];
};
export type SavedStateProject={name:string;design:SavedStateDesign}&(
 {kind:"state-design"}|{kind:"state-run";base:number;inputs:StateBit[];selected:StateBit}
);
const busSources=["AR","R0","R1","RAM","EXT","ALU"] as const;
const busDestinations=["AR","R0","R1","RAM"] as const;
const busOperations=["ADD","ADC","SUB","INC","DEC","AND","OR","XOR","NOT","SHL","SHR","ASR","ROL","ROR","CIL","CIR"] as const;
export type SavedBusControls={
 sources:typeof busSources[number][];destinations:typeof busDestinations[number][];
 external:number;operation:typeof busOperations[number];carry:0|1;
};
export type SavedBusCheckpoint={registers:number[];ram:number[];events:SavedBusControls[];controls:SavedBusControls;};
export type SavedBusProject={kind:"databus";name:string;checkpoint:SavedBusCheckpoint;};
export type SavedCpuProject={kind:"cpu-run";name:string;checkpoint:SavedCpuCheckpoint};
export type SavedLogicPreview=SavedKarnaughProject|SavedStateProject|SavedBusProject|SavedCpuProject;
export type SavedCpuDmaProject={kind:"cpu-dma";name:string;recipe:CpuDmaRecipe};
export type SavedArchitectureProject={kind:"architecture";name:string;project:ArchitectureProject};
export type SavedMicroProject={kind:"microprogram";name:string;project:MicroProject};
export type SavedProject=SavedMicroProject|SavedSourceProject|SavedLogicPreview|SavedCpuDmaProject|SavedArchitectureProject|{kind:"circuit";doc:Circuit};
class MicroRoute extends Error{constructor(readonly project:MicroProject){super("PROJECT_MICROPROGRAM");}}
class ArchitectureRoute extends Error{constructor(readonly project:ArchitectureProject){super("PROJECT_ARCHITECTURE");}}
class CpuDmaRoute extends Error{constructor(readonly recipe:CpuDmaRecipe){super("PROJECT_CPU_DMA");}}

type StatePreviewPayload=Omit<Extract<SavedStateProject,{kind:"state-design"}>,"name">|Omit<Extract<SavedStateProject,{kind:"state-run"}>,"name">;
class QtStatePreview extends Error{
 constructor(readonly project:StatePreviewPayload){super("PROJECT_LEGACY_UNSUPPORTED");}
}
function stateBit(value:unknown):value is StateBit{return value===0||value===1;}
function readStateDesign(value:unknown):SavedStateDesign{
 if(!record(value)||!exactKeys(value,["bits","mode","flipflop","table"])||
    (value.bits!==1&&value.bits!==2&&value.bits!==3)||
    (value.mode!=="Moore"&&value.mode!=="Mealy")||
    (value.flipflop!=="D"&&value.flipflop!=="T"&&value.flipflop!=="JK")||!Array.isArray(value.table))fail();
 const states=2**value.bits;
 if(value.table.length!==states*2)fail();
 const table=value.table.map((row):[number,StateBit]=>{
  if(!Array.isArray(row)||row.length!==2||!position(row[0],0,states-1)||!Number.isInteger(row[0])||!stateBit(row[1]))fail();
  return [row[0],row[1]];
 });
 if(value.mode==="Moore"&&table.some((row,i)=>i%2===1&&row[1]!==table[i-1][1]))fail();
 return {bits:value.bits,mode:value.mode,flipflop:value.flipflop,table};
}
function routeQtState(kind:"state-design"|"state-run",payload:unknown):never{
 if(kind==="state-design")throw new QtStatePreview({kind,design:readStateDesign(payload)});
 if(!record(payload)||!exactKeys(payload,["design","base","inputs","selected"])||
    !Array.isArray(payload.inputs)||payload.inputs.length>64||!payload.inputs.every(stateBit)||!stateBit(payload.selected))fail();
 const design=readStateDesign(payload.design);
 if(!position(payload.base,0,2**design.bits-1)||!Number.isInteger(payload.base))fail();
 throw new QtStatePreview({kind,design,base:payload.base,inputs:payload.inputs,selected:payload.selected});
}

class QtCpuPreview extends Error{
 constructor(readonly project:Omit<SavedCpuProject,"name">){super("PROJECT_LEGACY_UNSUPPORTED");}
}
function routeQtCpu(value:unknown,text:string):never{
 throw new QtCpuPreview({kind:"cpu-run",checkpoint:readCpuCheckpoint(value,text)});
}

class QtBusPreview extends Error{
 constructor(readonly project:Omit<SavedBusProject,"name">){super("PROJECT_LEGACY_UNSUPPORTED");}
}
function busWord(value:unknown):value is number{return typeof value==="number"&&Number.isInteger(value)&&value>=0&&value<=15;}
function oneOf<T extends string>(value:unknown,allowed:readonly T[]):value is T{
 return typeof value==="string"&&allowed.some(item=>item===value);
}
function busPins<T extends string>(value:unknown,allowed:readonly T[]):T[]{
 if(!Array.isArray(value)||value.length>allowed.length||!value.every(pin=>oneOf(pin,allowed))||
    new Set(value).size!==value.length)fail();
 return value;
}
function busControls(value:unknown):SavedBusControls{
 if(!record(value))fail();
 const basic=["sources","destinations","external"];
 const withAlu=exactKeys(value,[...basic,"operation","carry"]);
 if(!withAlu&&!exactKeys(value,basic))fail();
 const {external}=value,operation=withAlu?value.operation:"ADD",carry=withAlu?value.carry:0;
 if(!busWord(external)||!oneOf(operation,busOperations)||!stateBit(carry))fail();
 return {sources:busPins(value.sources,busSources),destinations:busPins(value.destinations,busDestinations),external,operation,carry};
}
function routeQtBus(value:unknown):never{
 if(!record(value)||!exactKeys(value,["registers","ram","events","controls"]))fail();
 const {registers,ram,events}=value;
 if(!Array.isArray(registers)||registers.length!==3||!registers.every(busWord)||
    !Array.isArray(ram)||ram.length!==16||!ram.every(busWord)||!Array.isArray(events)||events.length>64)fail();
 const history=events.map(busControls);
 if(history.some(event=>event.destinations.length&&event.sources.length!==1))fail();
 throw new QtBusPreview({kind:"databus",checkpoint:{registers,ram,events:history,controls:busControls(value.controls)}});
}

class QtKarnaughPreview extends Error{
 constructor(readonly project:Omit<SavedKarnaughProject,"name">){
  super("PROJECT_LEGACY_UNSUPPORTED");
 }
}
function readKarnaugh(payload:unknown):Omit<SavedKarnaughProject,"name">{
 if(!record(payload)||!exactKeys(payload,["form","values"])||
    (payload.form!=="SOP"&&payload.form!=="POS")||!Array.isArray(payload.values)||
    ![4,8,16].includes(payload.values.length)||
    !payload.values.every(v=>v===null||v===0||v===1))fail();
 return {kind:"karnaugh",form:payload.form,values:payload.values};
}

type PortableExercise=Omit<SavedKarnaughProject,"name">|Omit<Extract<SavedStateProject,{kind:"state-design"}>,"name">;
class PortableExercisePreview extends Error{
 constructor(readonly project:PortableExercise){super("PROJECT_PORTABLE_EXERCISE");}
}
function routePortableExercise(parsed:Record<string,unknown>):never{
 const {format,version,kind,...payload}=parsed;
 if(version!==1)legacyUnsupported();
 if(kind==="karnaugh")throw new PortableExercisePreview(readKarnaugh(payload));
 if(kind==="state-design")throw new PortableExercisePreview({kind,design:readStateDesign(payload)});
 fail();
}

class QtSourceRoute extends Error{
 constructor(readonly kind:"rtl"|"asm",readonly text:string){
  super(kind==="rtl"?"PROJECT_LEGACY_RTL":"PROJECT_LEGACY_ASM");
 }
}

function routeQtSource(text:string,kind:"rtl"|"asm"):never{
 // Carry the already validated, normalized source. The direct Circuit Lab
 // picker still explains which editor to use, without changing its draft.
 throw new QtSourceRoute(kind,readSourceText(text,"source.mano",kind));
}

/** Home opens only explicitly identified project envelopes, never guesses a
 * language for plain text and never hands off an invalid circuit graph. */
export function readSavedProject(bytes:ArrayBuffer,name:string):SavedProject{
 if(!/\.(?:mano|datmano|json)$/i.test(name))fail();
 try{
  const doc=readProjectFile(bytes,name,true);
  simulate(doc.nodes,doc.wires);
  return {kind:"circuit",doc};
 }catch(error){
  if(error instanceof MicroRoute&&isQtSourceProject(name))return {kind:"microprogram",name,project:error.project};
  if(error instanceof ArchitectureRoute&&isQtSourceProject(name))return {kind:"architecture",name,project:error.project};
  if(error instanceof CpuDmaRoute&&isQtSourceProject(name))return {kind:"cpu-dma",name,recipe:error.recipe};
  if(error instanceof PortableExercisePreview)return {...error.project,name};
  if(error instanceof QtSourceRoute)return {kind:error.kind,name,text:error.text};
  if((error instanceof QtKarnaughPreview||error instanceof QtStatePreview||error instanceof QtBusPreview||error instanceof QtCpuPreview)&&isQtSourceProject(name))return {...error.project,name};
  throw error;
 }
}
export function readProject(text:string):Circuit{
 return parseProject(text,false);
}
function parseProject(text:string,inspectCpu:boolean,homeBytes?:number):Circuit{
 if(new TextEncoder().encode(text).length>PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
 const parsed:unknown=JSON.parse(text);
 // Reject ambiguity before choosing a format; JSON.parse already selected
 // the last value of any duplicate key, including the format discriminator.
 const portable=homeBytes!==undefined&&record(parsed)&&parsed.format==="mano-exercise";
 if(portable&&homeBytes>PORTABLE_EXERCISE_LIMIT)throw Error("PROJECT_LIMIT");
 validateJsonTokens(text,portable,record(parsed)&&parsed.format==="mano-studio");
 if(portable)routePortableExercise(parsed);
 if(record(parsed)&&parsed.format==="mano-project"&&parsed.kind==="microprogram"){
  if(!exactKeys(parsed,["format","version","kind","payload"])||parsed.version!==1)fail();
  if(new TextEncoder().encode(text).length>MICRO_PROJECT_LIMIT||(homeBytes!==undefined&&homeBytes>MICRO_PROJECT_LIMIT))throw Error("PROJECT_LIMIT");
  throw new MicroRoute(readMicroPayload(parsed.payload));
 }
 if(record(parsed)&&parsed.format==="mano-project"&&parsed.kind==="architecture"){
  if(!exactKeys(parsed,["format","version","kind","payload"])||(parsed.version!==1&&parsed.version!==2))fail();
  if(new TextEncoder().encode(text).length>ARCH_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
  throw new ArchitectureRoute(readArchitecturePayload(parsed.payload,parsed.version===2));
 }
 if(record(parsed)&&parsed.format==="mano-project"&&parsed.kind==="cpu-dma"){
  if(!exactKeys(parsed,["format","version","kind","payload"])||parsed.version!==1)fail();
  if(new TextEncoder().encode(text).length>CPU_DMA_PROJECT_LIMIT)throw Error("PROJECT_LIMIT");
  throw new CpuDmaRoute(readCpuDmaPayload(parsed.payload));
 }
 if(record(parsed)&&(parsed.format==="mano-studio"||parsed.format==="mano-logic")){
  if(parsed.format==="mano-logic")return importQtCircuit(parsed);
  if(!exactKeys(parsed,["format","version","kind","payload"]))fail();
  if(parsed.version!==1)legacyUnsupported();
  if(parsed.kind==="rtl"||parsed.kind==="asm")routeQtSource(text,parsed.kind);
  if(parsed.kind==="karnaugh")throw new QtKarnaughPreview(readKarnaugh(parsed.payload));
  if(parsed.kind==="databus")routeQtBus(parsed.payload);
  if(inspectCpu&&parsed.kind==="cpu-run")routeQtCpu(parsed.payload,text);
  if(parsed.kind==="state-design"||parsed.kind==="state-run")routeQtState(parsed.kind,parsed.payload);
  if(parsed.kind!=="circuit")legacyUnsupported();
  return importQtCircuit(parsed.payload);
 }
 // .mano is the native extension. Accept the transitional datmano envelope too.
 let raw:unknown=parsed;
 let canvasOrigin:CircuitOrigin=DEFAULT_CIRCUIT_ORIGIN;
 let canvasExtent:CircuitExtent=DEFAULT_CIRCUIT_EXTENT;
 if(record(parsed)&&(parsed.format==="mano-project"||parsed.format==="datmano")){
  if(!exactKeys(parsed,["format","version","kind","payload"])||parsed.version!==1||parsed.kind!=="circuit"||!record(parsed.payload))fail();
  const keys=["nodes","wires"];
  if(parsed.format==="mano-project"&&Object.hasOwn(parsed.payload,"canvasExtent")){
   const extent=parsed.payload.canvasExtent;
   if(!record(extent)||!exactKeys(extent,["width","height"])||
      !position(extent.width,CIRCUIT_CANVAS.width,MAX_CIRCUIT_EXTENT.width)||
      !position(extent.height,CIRCUIT_CANVAS.height,MAX_CIRCUIT_EXTENT.height)||
      !Number.isInteger(extent.width)||!Number.isInteger(extent.height))fail();
   canvasExtent={width:extent.width,height:extent.height};
   keys.push("canvasExtent");
  }
  if(parsed.format==="mano-project"&&Object.hasOwn(parsed.payload,"canvasOrigin")){
   const origin=parsed.payload.canvasOrigin;
   if(!record(origin)||!exactKeys(origin,["x","y"])||
      !position(origin.x,-CIRCUIT_POSITION_LIMIT,CIRCUIT_POSITION_LIMIT-(canvasExtent.width-CIRCUIT_CANVAS.partWidth))||
      !position(origin.y,-CIRCUIT_POSITION_LIMIT,CIRCUIT_POSITION_LIMIT-(canvasExtent.height-CIRCUIT_CANVAS.partHeight)))fail();
   canvasOrigin={x:origin.x,y:origin.y};
   keys.push("canvasOrigin");
  }
  if(!exactKeys(parsed.payload,keys))fail();
  raw={format:"mano-circuit",version:1,nodes:parsed.payload.nodes,wires:parsed.payload.wires};
 }
 if(!record(raw)||!exactKeys(raw,["format","version","nodes","wires"])||raw.format!=="mano-circuit"||raw.version!==1||!Array.isArray(raw.nodes)||!Array.isArray(raw.wires))fail();
 if(raw.nodes.length>MAX_CIRCUIT_PARTS||raw.wires.length>MAX_WIRES)throw Error("PROJECT_LIMIT");
 const nodes:Part[]=[],wires:Wire[]=[],ids=new Set<string>(),probeNames=new Set<string>();
 for(const n of raw.nodes){
  if(!record(n)||!id(n.id)||ids.has(n.id)||typeof n.type!=="string"||!Object.hasOwn(pins,n.type)||!position(n.x,canvasOrigin.x,circuitAxisUpper(canvasOrigin.x,canvasExtent.width,CIRCUIT_CANVAS.partWidth))||!position(n.y,canvasOrigin.y,circuitAxisUpper(canvasOrigin.y,canvasExtent.height,CIRCUIT_CANVAS.partHeight)))fail();
  const type=n.type as Kind;
  // Older Gen 2 editors also wrote value:0 on newly placed non-input gates.
  const fields=["id","type","x","y"];
  if(type==="INPUT"){
   if(n.value!==0&&n.value!==1)fail();
   fields.push("value");
  }else if(Object.hasOwn(n,"value")){
   if(n.value!==0)fail();
   fields.push("value");
  }
  let arity:WideArity|undefined;
  if(Object.hasOwn(n,"arity")){
   if(pins[type]!==2||(n.arity!==3&&n.arity!==4))fail();
   arity=n.arity;fields.push("arity");
  }
  let label:string|undefined;
  if(Object.hasOwn(n,"label")){
   if(type!=="PROBE"||!legacyName(n.label)||n.id!==qtProbeId(n.label))fail();
   label=n.label;fields.push("label");
  }
  if(type==="PROBE"){
   const name=label??n.id;
   if(probeNames.has(name))fail();
   probeNames.add(name);
  }
  if(!exactKeys(n,fields))fail();
  const part:Part={id:n.id,type,x:n.x,y:n.y,...(type==="INPUT"?{value:n.value as number}:{}),...(arity?{arity}:{}),...(label?{label}:{})};
  ids.add(n.id);nodes.push(part);
 }
 for(const w of raw.wires){
  if(!record(w)||!exactKeys(w,["from","to","pin"])||!id(w.from)||!id(w.to)||!ids.has(w.from)||!ids.has(w.to)||typeof w.pin!=="number"||!Number.isInteger(w.pin)||w.pin<0||w.pin>3)fail();
  // The actual simulation validates the receiving gate; preserve its graph diagnostic.
  wires.push({from:w.from,to:w.to,pin:w.pin});
 }
 return {nodes,wires,...(hasOffset(canvasOrigin)?{canvasOrigin}:{}),...(hasExtent(canvasExtent)?{canvasExtent}:{})};
}
export function writeProject(doc:Circuit):string{
 const text=JSON.stringify({format:"mano-project",version:1,kind:"circuit",payload:{nodes:doc.nodes,wires:doc.wires,...(doc.canvasOrigin?{canvasOrigin:doc.canvasOrigin}:{}),...(doc.canvasExtent?{canvasExtent:doc.canvasExtent}:{})}},null,2)+"\n";
 readProject(text);
 return text;
}
