import test from "node:test";
import assert from "node:assert/strict";
import * as d from "../src/module-draft.js";
import * as m from "../src/module-composition.js";
test("draft recovery retains every supported kind and incomplete edits",()=>{
 for(const kind of m.moduleKinds)for(const value of [0,1,-1,65536,1.5,NaN]){
  const i=m.newModuleInstance(kind,"M1");
  for(const key of Object.keys(i.params))i.params[key]=value;
  const recipe={...d.emptyModuleDraft(),steps:value,instances:[i]};
  const raw=d.encodeModuleDraft(recipe);
  assert.deepEqual(d.decodeModuleDraft(raw),recipe);
  assert.equal(d.encodeModuleDraft(d.decodeModuleDraft(raw)),raw);
 }
 const recipe=m.accumulatorMemoryRecipe();
 recipe.instances.find(i=>i.id==="Operand").params.width=8;
 assert.deepEqual(d.decodeModuleDraft(d.encodeModuleDraft(recipe)),recipe);
 assert.throws(()=>m.compileModules(recipe),/MODULE_WIDTH/);
});
test("reject noncanonical, oversized, malformed and alien draft data",()=>{
 const raw=d.encodeModuleDraft(m.accumulatorMemoryRecipe());
 for(const bad of ["",raw+" ",raw.replace('"version":1','"version":1,"version":1'),raw.replace('"format":"mano-module-draft"','"format":"mano-project"'),raw.replace('"steps":16','"steps":"16"'),raw.replace('"id":"Reset"','"id":"Enable"'),raw.replace('"kind":"constant"','"kind":"unknown"'),raw.replace('"from":"Enable"','"from":"Missing"'),"x".repeat(d.MODULE_DRAFT_LIMIT+1)])assert.throws(()=>d.decodeModuleDraft(bad));
});
test("storage inspection isolates the design checkpoint and never erases unrecognized bytes",()=>{
 const data=new Map([["mano.classroom.session-draft.v1.architecture","unchanged"]]);
 const storage={getItem:k=>data.get(k)??null};
 assert.deepEqual(d.restoreModuleDraft(storage),{value:null,problem:null,protectedRaw:undefined});
 const recipe={...d.emptyModuleDraft(),steps:NaN};
 data.set(d.MODULE_DRAFT_KEY,d.encodeModuleDraft(recipe));
 assert.deepEqual(d.restoreModuleDraft(storage),{value:recipe,problem:null,protectedRaw:undefined});
 data.set(d.MODULE_DRAFT_KEY,"malformed");
 assert.deepEqual(d.restoreModuleDraft(storage),{value:null,problem:"unreadable",protectedRaw:"malformed"});
 assert.equal(data.get(d.MODULE_DRAFT_KEY),"malformed");
 assert.equal(data.get("mano.classroom.session-draft.v1.architecture"),"unchanged");
 assert.deepEqual(d.restoreModuleDraft({getItem(){throw Error("disabled");}}),{value:null,problem:"unavailable",protectedRaw:undefined});
});

test("draft files are bounded UTF-8 and distinct from executable project files",()=>{
 const recipe=m.accumulatorMemoryRecipe();
 recipe.instances[0].params.value=NaN;
 const raw=d.encodeModuleDraft(recipe);
 const bytes=new TextEncoder().encode(raw).buffer;
 assert.deepEqual(d.readModuleDraftFile(bytes,"lesson.MANO"),recipe);
 for(const name of ["lesson.json","lesson.mano.exe","lesson"])assert.throws(()=>d.readModuleDraftFile(bytes,name));
 for(const b of [new Uint8Array([0xff,0xfe]).buffer,new TextEncoder().encode("\uFEFF"+raw).buffer,new ArrayBuffer(d.MODULE_DRAFT_LIMIT+1),new TextEncoder().encode('{"format":"mano-project","version":2}').buffer])assert.throws(()=>d.readModuleDraftFile(b,"lesson.mano"));
});
