import test from "node:test";
import assert from "node:assert/strict";
import {simulate,halfAdder} from "./engine.mjs";
import {wirePath} from "./vendor/logicflow/wire-path.mjs";
test("half-adder independent truth table",()=>{for(const [a,b,s,c] of [[0,0,0,0],[0,1,1,0],[1,0,1,0],[1,1,0,1]]){const d=halfAdder();d.nodes[0].value=a;d.nodes[1].value=b;const v=simulate(d.nodes,d.wires);assert.equal(v.get("SUM"),s);assert.equal(v.get("CARRY"),c);}});
test("missing connection unknown; duplicate and cycle rejected",()=>{const d=halfAdder();assert.equal(simulate(d.nodes,d.wires.slice(0,-1)).get("CARRY"),null);assert.throws(()=>simulate(d.nodes,[...d.wires,d.wires[0]]),/multiple-driver/);const nodes=[{id:"a",type:"NOT"},{id:"b",type:"NOT"}];assert.throws(()=>simulate(nodes,[{from:"a",to:"b",pin:0},{from:"b",to:"a",pin:0}]),/feedback/);});
test("adopted wire path tracks actual endpoints",()=>{assert.equal(wirePath({x:0,y:10},{x:100,y:20}),"M 0 10 C 46 10, 54 20, 100 20");});
