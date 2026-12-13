// Versioned single-clock word-module recipes, flattened into the existing native architecture graph.
// No separate simulator, implicit width conversion, or cross-clock adapter.
const fail=(code)=>{throw Error(code);};
const check=(v,code="MODULE_FORMAT")=>{if(!v)fail(code);};
const width=w=>[1,4,8,16].includes(w);
const word=(v,w)=>Number.isInteger(v)&&v>=0&&v<2**w;
const id=s=>typeof s==="string"&&/^[A-Za-z][A-Za-z0-9_]{0,15}$/.test(s);
const rec=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const keys=(v,k)=>rec(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const pin=(part,port,width)=>({part,port,width});
const part=(id,kind,width,initial=null)=>({id,kind,width,initial});
const link=(from,output,to,input)=>({from,output,to,input});
export const catalogVersion=1;
// Single-part wrappers expose the existing native port order without a second simulator.
const primitiveKinds=Object.freeze({
 register:{initial:true,inputs:[["data","word"],["enable",1]],outputs:[["value","word"]]},
 add:{inputs:[["a","word"],["b","word"]],outputs:[["sum","word"],["carry",1]]},
 and:{inputs:[["a","word"],["b","word"]],outputs:[["value","word"]]},
 xor:{inputs:[["a","word"],["b","word"]],outputs:[["value","word"]]},
 not:{inputs:[["data","word"]],outputs:[["value","word"]]},
 mux:{inputs:[["a","word"],["b","word"],["select",1]],outputs:[["value","word"]]},
 zero:{inputs:[["data","word"]],outputs:[["zero",1]]},
 alu:{inputs:[["a","word"],["b","word"],["operation",4]],outputs:[["value","word"],["carry",1],["zero",1]]},
 counter:{initial:true,inputs:[["enable",1],["reset",1]],outputs:[["value","word"]]},
 shift_register:{initial:true,inputs:[["serial",1],["enable",1],["direction",1]],outputs:[["value","word"]]},
 decoder:{fixedWidth:4,inputs:[["address",4]],outputs:[["select",16]]},
 ram:{inputs:[["address",4],["data","word"],["write",1]],outputs:[["data","word"]]}
});
function primitiveModule(kind,p){
 const spec=primitiveKinds[kind];
 const fields=spec.fixedWidth?[]:spec.initial?["width","initial"]:["width"];
 check(keys(p,fields),"MODULE_FORMAT");
 const w=spec.fixedWidth??p.width;
 check(width(w)&&(!spec.initial||word(p.initial,w)),"MODULE_FORMAT");
 const bits=v=>v==="word"?w:v;
 return {parts:[part("N",kind,w,spec.initial?p.initial:null)],links:[],inputs:Object.fromEntries(spec.inputs.map(([name,size],i)=>[name,[pin("N",i,bits(size))]])),outputs:Object.fromEntries(spec.outputs.map(([name,size],i)=>[name,pin("N",i,bits(size))]))};
}
function moduleFor(kind,p){
 if(kind==="constant"){
 check(keys(p,["width","value"])&&width(p.width)&&word(p.value,p.width));
 return {parts:[part("C","constant",p.width,p.value)],links:[],inputs:{},outputs:{value:pin("C",0,p.width)}};
 }
 if(kind==="accumulator"){
 check(keys(p,["width","initial"])&&width(p.width)&&word(p.initial,p.width));
 const w=p.width;
 return {parts:[part("Q","register",w,p.initial),part("ALU","alu",w)],links:[link("Q",0,"ALU",0),link("ALU",0,"Q",0)],inputs:{operand:[pin("ALU",1,w)],operation:[pin("ALU",2,4)],enable:[pin("Q",1,1)]},outputs:{value:pin("Q",0,w),next:pin("ALU",0,w),carry:pin("ALU",1,1),zero:pin("ALU",2,1)}};
 }
 if(kind==="address_counter"){
 check(keys(p,["initial"])&&word(p.initial,4));
 return {parts:[part("Q","counter",4,p.initial)],links:[],inputs:{enable:[pin("Q",0,1)],reset:[pin("Q",1,1)]},outputs:{address:pin("Q",0,4)}};
 }
 if(kind==="memory_bank"){
 check(keys(p,["width"])&&width(p.width));const w=p.width;
 return {parts:[part("RAM","ram",w),part("DEC","decoder",4)],links:[],inputs:{address:[pin("RAM",0,4),pin("DEC",0,4)],data:[pin("RAM",1,w)],write:[pin("RAM",2,1)]},outputs:{data:pin("RAM",0,w),select:pin("DEC",0,16)}};
 }
 if(kind==="probe"){
 check(keys(p,["width"])&&width(p.width));return {parts:[part("P","probe",p.width)],links:[],inputs:{data:[pin("P",0,p.width)]},outputs:{}};
 }
 if(typeof kind==="string"&&Object.hasOwn(primitiveKinds,kind))return primitiveModule(kind,p);
 fail("MODULE_KIND");
}
export function compileModules(recipe){
 check(keys(recipe,["version","clock","instances","links","steps"])&&recipe.version===catalogVersion&&recipe.clock==="single_edge"&&Number.isInteger(recipe.steps)&&recipe.steps>=0&&recipe.steps<=128&&Array.isArray(recipe.instances)&&recipe.instances.length>=1&&recipe.instances.length<=32&&Array.isArray(recipe.links)&&recipe.links.length<=192);
 const modules=new Map(),parts=[],links=[],driven=new Set();
 const full=(id,p)=>id+"_"+p;
 for(const i of recipe.instances){check(keys(i,["id","kind","params"])&&id(i.id)&&!modules.has(i.id),"MODULE_ID");const m=moduleFor(i.kind,i.params);modules.set(i.id,m);
 for(const p of m.parts)parts.push({...p,id:full(i.id,p.id)});
 for(const l of m.links)links.push({...l,from:full(i.id,l.from),to:full(i.id,l.to)});
 }
 for(const l of recipe.links){check(keys(l,["from","output","to","input"])&&[l.from,l.output,l.to,l.input].every(x=>typeof x==="string"),"MODULE_LINK");
 const src=modules.get(l.from),dst=modules.get(l.to);
 check(src&&dst&&Object.hasOwn(src.outputs,l.output)&&Object.hasOwn(dst.inputs,l.input),"MODULE_PORT");
 const output=src.outputs[l.output],inputs=dst.inputs[l.input],key=l.to+":"+l.input;
 check(!driven.has(key),"MODULE_DRIVER");driven.add(key);
 for(const input of inputs){check(output.width===input.width,"MODULE_WIDTH");links.push(link(full(l.from,output.part),output.port,full(l.to,input.part),input.port));}
 }
 for(const [name,m] of modules)for(const p of Object.keys(m.inputs))check(driven.has(name+":"+p),"MODULE_UNCONNECTED");
 check(parts.length<=64&&links.length<=192,"MODULE_LIMIT");
 return {parts,links,steps:recipe.steps};
}
export function accumulatorMemoryRecipe(initial=65534,increment=1,enabled=true,steps=16){
 check(word(initial,16)&&word(increment,16)&&typeof enabled==="boolean");
 const instance=(id,kind,params)=>({id,kind,params}),constant=(id,width,value)=>instance(id,"constant",{width,value}),wire=(from,output,to,input)=>({from,output,to,input});
 return {version:catalogVersion,clock:"single_edge",steps,instances:[constant("Enable",1,Number(enabled)),constant("Reset",1,0),constant("Operand",16,increment),constant("Operation",4,0),instance("Acc","accumulator",{width:16,initial}),instance("Addr","address_counter",{initial:0}),instance("Bank","memory_bank",{width:16}),instance("Read","probe",{width:16}),instance("Carry","probe",{width:1})],links:[wire("Enable","value","Acc","enable"),wire("Enable","value","Addr","enable"),wire("Enable","value","Bank","write"),wire("Reset","value","Addr","reset"),wire("Operand","value","Acc","operand"),wire("Operation","value","Acc","operation"),wire("Addr","address","Bank","address"),wire("Acc","value","Bank","data"),wire("Bank","data","Read","data"),wire("Acc","carry","Carry","data")]};
}

// Persist only a recipe that independently reproduces the exact graph.
// The graph remains the native execution input; metadata cannot override it.
export function validatedModuleRecipe(recipe,graph){
 const expanded=compileModules(recipe);
 const same=(a,b,fields)=>Array.isArray(b)&&a.length===b.length&&a.every((x,i)=>rec(b[i])&&fields.every(k=>x[k]===b[i][k]));
 check(rec(graph)&&expanded.steps===graph.steps&&same(expanded.parts,graph.parts,["id","kind","width","initial"])&&same(expanded.links,graph.links,["from","output","to","input"]),"MODULE_GRAPH_MISMATCH");
 return {version:recipe.version,clock:recipe.clock,steps:recipe.steps,instances:recipe.instances.map(i=>({id:i.id,kind:i.kind,params:Object.fromEntries(Object.keys(i.params).sort().map(k=>[k,i.params[k]]))})),links:recipe.links.map(l=>({from:l.from,output:l.output,to:l.to,input:l.input}))};
}

export const moduleKinds=Object.freeze(["constant","accumulator","address_counter","memory_bank","probe",...Object.keys(primitiveKinds)]);
export function newModuleInstance(kind,idValue){
 check(id(idValue),"MODULE_ID");
 const defaults={constant:{width:4,value:0},accumulator:{width:4,initial:0},address_counter:{initial:0},memory_bank:{width:4},probe:{width:4}};
 check(typeof kind==="string"&&moduleKinds.includes(kind),"MODULE_KIND");
 const spec=Object.hasOwn(primitiveKinds,kind)?primitiveKinds[kind]:null;
 const params=spec?(spec.fixedWidth?{}:spec.initial?{width:4,initial:0}:{width:4}):defaults[kind];
 return {id:idValue,kind,params:{...params}};
}
export function describeModule(instance){
 check(rec(instance)&&id(instance.id),"MODULE_ID");
 const m=moduleFor(instance.kind,instance.params);
 return {inputs:Object.entries(m.inputs).map(([name,pins])=>({name,width:pins[0].width})),outputs:Object.entries(m.outputs).map(([name,p])=>({name,width:p.width}))};
}
// Editor helpers are immutable. Invalid intermediate graphs remain local
// to the module editor and never replace the validated active graph.
export function addModuleInstance(recipe,kind){
 check(recipe.instances.length<32,"MODULE_LIMIT");
 const used=new Set(recipe.instances.map(i=>i.id));let n=1;while(used.has("M"+n))n++;
 return {...recipe,instances:[...recipe.instances,newModuleInstance(kind,"M"+n)]};
}
export function removeModuleInstance(recipe,id){
 return {...recipe,instances:recipe.instances.filter(i=>i.id!==id),links:recipe.links.filter(l=>l.from!==id&&l.to!==id)};
}
export function availableModuleLinks(recipe){
 const ports=recipe.instances.flatMap(i=>{try{return [{id:i.id,...describeModule(i)}];}catch{return [];}});
 const driven=new Set(recipe.links.map(l=>l.to+":"+l.input));
 return ports.flatMap(dst=>dst.inputs.filter(p=>!driven.has(dst.id+":"+p.name)).map(p=>({to:dst.id,input:p.name,width:p.width,sources:ports.flatMap(src=>src.outputs.filter(q=>q.width===p.width).map(q=>({from:src.id,output:q.name})))})));
}
export function connectModulePorts(recipe,connection){
 check(recipe.links.length<192,"MODULE_LIMIT");
 check(keys(connection,["from","output","to","input"])&&Object.values(connection).every(x=>typeof x==="string"),"MODULE_LINK");
 const target=availableModuleLinks(recipe).find(p=>p.to===connection.to&&p.input===connection.input);
 check(target&&target.sources.some(p=>p.from===connection.from&&p.output===connection.output),"MODULE_PORT");
 return {...recipe,links:[...recipe.links,{...connection}]};
}

export function renameModuleInstance(recipe,oldId,newId){
 check(id(newId)&&recipe.instances.some(i=>i.id===oldId)&&!recipe.instances.some(i=>i.id===newId),"MODULE_ID");
 return {...recipe,instances:recipe.instances.map(i=>i.id===oldId?{...i,id:newId}:i),links:recipe.links.map(l=>({...l,from:l.from===oldId?newId:l.from,to:l.to===oldId?newId:l.to}))};
}
export function duplicateModuleInstance(recipe,idValue){
 const original=recipe.instances.find(i=>i.id===idValue);check(original,"MODULE_ID");
 const next=addModuleInstance(recipe,original.kind);
 const copy=next.instances.at(-1);
 return {...next,instances:[...next.instances.slice(0,-1),{...copy,params:{...original.params}}]};
}

/** Explain incomplete drafts without modifying or executing them. */
export function moduleDraftDiagnostics(recipe){
 const valid=new Map(),invalid=[],missing=[],wires=[],driven=new Set();
 for(const instance of recipe.instances){
  try{valid.set(instance.id,describeModule(instance));}catch{invalid.push(instance.id);}
 }
 for(const l of recipe.links){
  const out=valid.get(l.from)?.outputs.find(p=>p.name===l.output),input=valid.get(l.to)?.inputs.find(p=>p.name===l.input),key=l.to+":"+l.input;
  const reason=!out||!input?"MODULE_PORT":out.width!==input.width?"MODULE_WIDTH":driven.has(key)?"MODULE_DRIVER":null;
  if(!reason)driven.add(key);
  wires.push({link:l,reason,width:out?.width??null});
 }
 for(const [id,ports] of valid)for(const p of ports.inputs)if(!driven.has(id+":"+p.name))missing.push({id,port:p.name,width:p.width});
 return {invalid,missing,wires};
}
