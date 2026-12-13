import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {moduleLessons,loadModuleLesson,moduleLessonCheckpoints} from "../src/module-lessons.js";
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
