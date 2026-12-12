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
