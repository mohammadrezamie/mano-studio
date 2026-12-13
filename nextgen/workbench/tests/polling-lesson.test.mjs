import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pollingImage,pollingStages,pollingProgress} from "../src/polling-lesson.js";
const initial={pc:256,ir:0,sc:0,ac:0,input:0,output:0,fgi:false,fgo:false,e:true,ien:false,r:false,running:true};
test("literal polling fixture and every recorded prefix",()=>{
 const expected=readFileSync(new URL("../../core/tests/fixtures/polling_lesson.tsv",import.meta.url),"utf8").split("\n").filter(l=>l&&!l.startsWith("#"));
 assert.deepEqual(pollingStages.map(s=>[s.clock,s.kind,s.pc,s.ir,s.ac,Number(s.fgi),Number(s.fgo),s.output,s.byte??"-",s.write??"-",Number(s.running)].join("\t")),expected);
 const t={image:pollingImage,initial,frames:[],device_events:[],stop:"READY"};
 assert.equal(pollingProgress(t).completed,0);
 for(const [i,s] of pollingStages.entries()){
  const regs={...initial,pc:s.pc,ir:s.ir,ac:s.ac,fgi:s.fgi,fgo:s.fgo,output:s.output,running:s.running,input:s.byte??0};
  if(s.kind==="step"){while(t.frames.length<s.clock)t.frames.push({registers:regs,memory_write:null});t.frames[s.clock-1]={registers:regs,memory_write:s.write===null?null:[0x301,s.write]};t.stop=s.running?"INSTRUCTION":"HALT";}
  else t.device_events.push({clock:s.clock,kind:s.kind,byte:s.byte,registers:regs});
  assert.equal(pollingProgress(t).completed,i+1);
 }
 assert.equal(pollingProgress(t).status,"complete");
 const bad=structuredClone(t);bad.device_events[0].byte^=1;assert.equal(pollingProgress(bad).status,"different");
 const badImage=structuredClone(t);badImage.image[0][1]^=1;assert.equal(pollingProgress(badImage).status,"different");
 const badWrite=structuredClone(t);badWrite.frames[46].memory_write=[0x301,0];assert.equal(pollingProgress(badWrite).status,"different");
 const noEvent=structuredClone(t);noEvent.device_events=[];assert.equal(pollingProgress(noEvent).status,"different");
 const badStop={...t,stop:"LIMIT"};assert.equal(pollingProgress(badStop).status,"different");
 assert.equal(pollingProgress(null).status,"waiting");
});
