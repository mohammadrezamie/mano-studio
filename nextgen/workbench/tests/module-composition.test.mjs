import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../src/module-composition.js";
import {readFileSync} from "node:fs";
function verify(m,assert){
 const recipe=m.accumulatorMemoryRecipe(),g=m.compileModules(recipe);
 assert(g.parts.length===11&&g.links.length===13&&g.steps===16,"expanded topology");
 assert(g.links.some(l=>l.from==="Acc_Q"&&l.to==="Bank_RAM"&&l.input===1)&&g.links.some(l=>l.from==="Addr_Q"&&l.to==="Bank_DEC"),"cross-module ports");
 let valid=0,invalid=0;
 for(const a of [0,1,32767,65534,65535])for(const b of [0,1,255,65535])for(const en of [true,false])for(const n of [0,1,16,128]){const x=m.compileModules(m.accumulatorMemoryRecipe(a,b,en,n));assert(x.parts.find(p=>p.id==="Acc_Q").initial===a&&x.parts.find(p=>p.id==="Operand_C").initial===b&&x.parts.find(p=>p.id==="Enable_C").initial===Number(en)&&x.steps===n,"parameters");valid++;}
 for(const edit of [x=>x.version=2,x=>x.clock="async",x=>x.steps=129,x=>x.instances.push(x.instances[0]),x=>x.instances[0].id="__proto__",x=>x.instances[0].kind="unknown",x=>x.instances[0].params.value=2,x=>x.links.pop(),x=>x.links.push(x.links[0]),x=>x.links[0].output="constructor",x=>x.links[0].to="absent",x=>x.links[0].from="Operand",x=>x.links[0].input="value",x=>x.instances[0].params.extra=1]){const x=JSON.parse(JSON.stringify(recipe));edit(x);let failed=false;try{m.compileModules(x)}catch{failed=true}assert(failed,"rejected invalid recipe");invalid++;}
 return {valid,invalid};
}

test("typed module composition and fail-closed boundaries",()=>assert.deepEqual(verify(m,(ok,msg)=>assert.ok(ok,msg)),{valid:160,invalid:14}));
test("native fixture uses the exact expanded default graph",()=>{const src=readFileSync(new URL("../../core/tests/academy_module_composition.rs",import.meta.url),"utf8");const g=m.compileModules(m.accumulatorMemoryRecipe());for(const p of g.parts)assert.ok(src.includes('id:"'+p.id+'".into()'));for(const l of g.links)assert.ok(src.includes('from:"'+l.from+'".into(),output:'+l.output+',to:"'+l.to+'".into(),input:'+l.input));});

test("module recipe is canonical, detached from input objects and exact against topology",()=>{
 for(const a of [0,1,32767,65534,65535])for(const b of [0,1,255,65535])for(const enabled of [true,false])for(const steps of [0,1,16,128]){
  const recipe=m.accumulatorMemoryRecipe(a,b,enabled,steps), graph=m.compileModules(recipe);
  const normalized=m.validatedModuleRecipe(recipe,graph);
  assert.deepEqual(m.compileModules(normalized),graph);
  assert.deepEqual(m.validatedModuleRecipe(JSON.parse(JSON.stringify(normalized)),graph),normalized);
  recipe.instances[0].params.value=99;assert.equal(normalized.instances[0].params.value,Number(enabled));
 }
 const recipe=m.accumulatorMemoryRecipe(),g=m.compileModules(recipe);
 for(const edit of [x=>x.steps++,x=>x.parts[0].initial=0,x=>x.parts.reverse(),x=>x.links.pop(),x=>x.links[0].output=1,x=>x.parts[0].id="Altered",x=>x.parts[0].width=4]){
  const bad=structuredClone(g);edit(bad);assert.throws(()=>m.validatedModuleRecipe(recipe,bad),/MODULE_GRAPH_MISMATCH/);
 }
 for(const edit of [x=>x.version=2,x=>x.links[0].input=["enable"],x=>x.instances[0].params.extra=1,x=>x.clock="async"]){
  const bad=structuredClone(recipe);edit(bad);assert.throws(()=>m.validatedModuleRecipe(bad,g),/MODULE_/);
 }
});

test("custom module editor uses compiler port widths and immutable edits",()=>{
 let recipe={version:1,clock:"single_edge",steps:4,instances:[],links:[]};
 for(const kind of m.moduleKinds.slice(0,5))recipe=m.addModuleInstance(recipe,kind);
 assert.deepEqual(recipe.instances.map(i=>i.id),["M1","M2","M3","M4","M5"]);
 assert.deepEqual(m.describeModule(recipe.instances[3]).inputs,[{name:"address",width:4},{name:"data",width:4},{name:"write",width:1}]);
 const choices=m.availableModuleLinks(recipe);
 assert.ok(choices.find(p=>p.to==="M4"&&p.input==="address").sources.some(p=>p.from==="M3"));
 assert.ok(!choices.find(p=>p.to==="M4"&&p.input==="write").sources.some(p=>p.from==="M1"));
 const original=recipe;
 recipe=m.connectModulePorts(recipe,{from:"M1",output:"value",to:"M5",input:"data"});
 assert.equal(original.links.length,0);assert.equal(recipe.links.length,1);
 assert.throws(()=>m.connectModulePorts(recipe,recipe.links[0]),/MODULE_PORT/);
 assert.throws(()=>m.connectModulePorts(recipe,{from:"M1",output:"value",to:"M4",input:"write"}),/MODULE_PORT/);
 assert.equal(m.removeModuleInstance(recipe,"M1").links.length,0);assert.equal(recipe.links.length,1);
 assert.throws(()=>m.newModuleInstance("constructor","Safe"),/MODULE_KIND/);
 assert.throws(()=>m.newModuleInstance("constant","__proto__"),/MODULE_ID/);
 let complete={version:1,clock:"single_edge",steps:0,instances:[],links:[]};
 complete=m.addModuleInstance(complete,"constant");complete=m.addModuleInstance(complete,"probe");
 complete=m.connectModulePorts(complete,{from:"M1",output:"value",to:"M2",input:"data"});
 assert.deepEqual(m.compileModules(complete),{parts:[{id:"M1_C",kind:"constant",width:4,initial:0},{id:"M2_P",kind:"probe",width:4,initial:null}],links:[{from:"M1_C",output:0,to:"M2_P",input:0}],steps:0});
 for(const width of [1,4,8,16])for(const value of [0,2**width-1]){const x=structuredClone(complete);x.instances[0].params={width,value};x.instances[1].params={width};assert.equal(m.describeModule(x.instances[0]).outputs[0].width,width);assert.equal(m.compileModules(x).parts[0].initial,value);}
});

test("complete native catalog: independently specified port widths and exact topology",()=>{
 const expected={
 register:[["data",4,"enable",1],["value",4]],
 add:[["a",4,"b",4],["sum",4,"carry",1]],
 and:[["a",4,"b",4],["value",4]],xor:[["a",4,"b",4],["value",4]],
 not:[["data",4],["value",4]],mux:[["a",4,"b",4,"select",1],["value",4]],
 zero:[["data",4],["zero",1]],alu:[["a",4,"b",4,"operation",4],["value",4,"carry",1,"zero",1]],
 counter:[["enable",1,"reset",1],["value",4]],shift_register:[["serial",1,"enable",1,"direction",1],["value",4]],
 decoder:[["address",4],["select",16]],ram:[["address",4,"data",4,"write",1],["data",4]]
 };
 assert.equal(m.moduleKinds.length,17);
 const source=(id,width,value=0)=>({id,kind:"constant",params:{width,value}});
 for(const [kind,[ins,outs]] of Object.entries(expected)){
  const instance=m.newModuleInstance(kind,"Unit");
  const ports=m.describeModule(instance);
  assert.deepEqual(ports.inputs.flatMap(p=>[p.name,p.width]),ins);
  assert.deepEqual(ports.outputs.flatMap(p=>[p.name,p.width]),outs);
  const recipe={version:1,clock:"single_edge",steps:4,instances:[instance],links:[]};
  ports.inputs.forEach((p,i)=>{recipe.instances.push(source("In"+i,p.width));recipe.links.push({from:"In"+i,output:"value",to:"Unit",input:p.name});});
  ports.outputs.forEach((p,i)=>{recipe.instances.push({id:"Out"+i,kind:"probe",params:{width:p.width}});recipe.links.push({from:"Unit",output:p.name,to:"Out"+i,input:"data"});});
  const g=m.compileModules(recipe);
  assert.equal(g.parts[0].kind,kind);assert.equal(g.parts[0].width,4);
  ports.inputs.forEach((p,i)=>assert.deepEqual(g.links[i],{from:"In"+i+"_C",output:0,to:"Unit_N",input:i}));
  ports.outputs.forEach((p,i)=>assert.deepEqual(g.links[ports.inputs.length+i],{from:"Unit_N",output:i,to:"Out"+i+"_P",input:0}));
  assert.deepEqual(m.compileModules(m.validatedModuleRecipe(recipe,g)),g);
 }
});
test("rename keeps connectivity, duplicate preserves parameters without copying drivers",()=>{
 const recipe=m.accumulatorMemoryRecipe();
 const changed=m.renameModuleInstance(recipe,"Acc","RegisterA");
 assert.ok(changed.links.every(l=>l.to!=="Acc"&&l.from!=="Acc"));
 assert.ok(m.compileModules(changed).parts.some(p=>p.id==="RegisterA_Q"));
 assert.ok(m.compileModules(recipe).parts.some(p=>p.id==="Acc_Q"));
 assert.throws(()=>m.renameModuleInstance(recipe,"Acc","Addr"),/MODULE_ID/);
 const copy=m.duplicateModuleInstance(changed,"RegisterA");
 assert.equal(copy.instances.at(-1).kind,"accumulator");
 assert.deepEqual(copy.instances.at(-1).params,changed.instances.find(i=>i.id==="RegisterA").params);
 assert.equal(copy.links.length,changed.links.length);
 assert.throws(()=>m.compileModules(copy),/MODULE_UNCONNECTED/);
});

test("draft diagnostics locate missing inputs and invalid wires without touching recipe",()=>{
 const recipe=m.accumulatorMemoryRecipe();
 const missing={...recipe,links:recipe.links.slice(1)};
 assert.deepEqual(m.moduleDraftDiagnostics(missing).missing,[{id:"Acc",port:"enable",width:1}]);
 const mismatch=structuredClone(recipe);mismatch.instances.find(i=>i.id==="Operand").params.width=8;
 const d=m.moduleDraftDiagnostics(mismatch);assert.equal(d.wires.find(w=>w.link.to==="Acc"&&w.link.input==="operand").reason,"MODULE_WIDTH");
 assert.ok(d.missing.some(p=>p.id==="Acc"&&p.port==="operand"&&p.width===16));
 const dup={...recipe,links:[...recipe.links,recipe.links[0]]};
 assert.equal(m.moduleDraftDiagnostics(dup).wires.at(-1).reason,"MODULE_DRIVER");
 const invalid=structuredClone(recipe);invalid.instances[0].params.value=2;
 assert.deepEqual(m.moduleDraftDiagnostics(invalid).invalid,["Enable"]);
 assert.equal(m.moduleDraftDiagnostics(invalid).wires[0].reason,"MODULE_PORT");
 assert.equal(m.moduleDraftDiagnostics(recipe).missing.length,0);assert.equal(recipe.links.length,10);
});
