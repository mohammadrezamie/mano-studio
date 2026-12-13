import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {moduleLessons,loadModuleLesson,moduleLessonCheckpoints,matchModuleLesson,reviewModuleLessonTrace} from "../src/module-lessons.js";
import {compileModules} from "../src/module-composition.js";
test("six original lesson graphs exactly match the native fixture",()=>{
 const fixture=readFileSync(new URL("../../core/tests/fixtures/module_lessons.tsv",import.meta.url),"utf8").split("\n").filter(s=>s&&!s.startsWith("#"));
 const rows=[];
 assert.equal(moduleLessons.length,6);
 for(const item of moduleLessons){
  assert.ok(item.title.every(Boolean)&&item.question.every(Boolean)&&item.answer.every(Boolean));
  const graph=compileModules(loadModuleLesson(item.id));
  rows.push(["case",item.id,graph.steps].join("\t"));
  for(const p of graph.parts)rows.push(["part",p.id,p.kind,p.width,p.initial??"-"].join("\t"));
  for(const w of graph.links)rows.push(["link",w.from,w.output,w.to,w.input].join("\t"));
  for(const c of moduleLessonCheckpoints(item.id)){assert.ok(c.edge<=graph.steps&&graph.parts.some(p=>p.id===c.part));rows.push(["expect",c.edge,c.part,c.values.join(",")].join("\t"));}
  rows.push("end");
  const editable=loadModuleLesson(item.id);editable.instances[0].params.value=999;
  assert.notDeepEqual(editable,loadModuleLesson(item.id));
 }
 assert.deepEqual(rows,fixture);assert.throws(()=>loadModuleLesson("unknown"),/MODULE_LESSON/);assert.throws(()=>moduleLessonCheckpoints("unknown"),/MODULE_LESSON/);
});

test("reference feedback binds exact graph, edge count and observed values",()=>{
 for(const item of moduleLessons){
  const graph=compileModules(loadModuleLesson(item.id));
  const checkpoints=moduleLessonCheckpoints(item.id);
  const frames=Array.from({length:graph.steps+1},(_,edge)=>({edge,outputs:{}}));
  for(const c of checkpoints)frames[c.edge].outputs[c.part]=[...c.values];
  assert.equal(matchModuleLesson(graph).id,item.id);
  const result=reviewModuleLessonTrace(graph,frames);
  assert.equal(result.passed,checkpoints.length);
  assert.equal(result.total,checkpoints.length);
  const first=checkpoints[0],value=frames[first.edge].outputs[first.part];
  value[0]^=1;
  assert.equal(reviewModuleLessonTrace(graph,frames).passed,checkpoints.length-1);
  assert.equal(result.checkpoints[0].actual[0],first.values[0]);
  delete frames[first.edge].outputs[first.part];
  assert.equal(reviewModuleLessonTrace(graph,frames).checkpoints[0].actual,null);
  assert.equal(reviewModuleLessonTrace({...graph,steps:graph.steps+1},frames),null);
  const changed=structuredClone(graph);changed.parts[0].initial^=1;
  assert.equal(matchModuleLesson(changed),null);
  assert.equal(reviewModuleLessonTrace(graph,frames.slice(1)),null);
  frames[0].edge=99;
  assert.equal(reviewModuleLessonTrace(graph,frames),null);
 }
});
