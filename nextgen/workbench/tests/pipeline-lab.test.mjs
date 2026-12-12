import test from "node:test";
import assert from "node:assert/strict";
import * as m from "../src/pipeline-lab.js";
function verify(m,assert){
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);let configs=0,vectorCases=0;
 function reference(source,initial){
 const p=m.parseProgram(source),r=Array(8).fill(0),mem=new Map(initial);let pc=0;
 for(let k=0;k<512&&pc<p.length;k++){const i=p[pc++],a=r[i.sources[0]],b=r[i.sources[1]],v={ADD:a+b,SUB:a-b,AND:a&b,OR:a|b,XOR:a^b,ADDI:a+i.immediate,LD:mem.get((a+i.immediate)&65535)??0};if(i.op==="ST")mem.set((b+i.immediate)&65535,a);if(i.op==="BEQ"&&a===b)pc=i.target;if(i.dest)r[i.dest]=v[i.op]&65535;}
 assert(pc===p.length,"reference terminated");return [r,[...mem].sort((a,b)=>a[0]-b[0])];}
 for(const s of [m.example,m.loopExample,"LD R1,R0,2\nST R1,R0,3\nLD R2,R0,3\nNOP\nNOP\nNOP","ADDI R1,R0,1\nBEQ R1,R0,END\nST R1,R0,-1\nEND: LD R2,R0,-1","ADDI R1,R0,1\nADDI R1,R1,2\nADD R2,R1,R1\nADDI R0,R0,9\nXOR R3,R2,R1"])for(const f of [true,false])for(const shared of [true,false])for(const pred of ["not_taken","taken","two_bit"]){const init=new Map([[2,17]]),p=m.runPipeline(s,f,shared,pred,init);assert(p.stop==="DONE"&&eq([p.registers,p.memory],reference(s,init)),"architectural oracle");assert(p.stalls===p.rows.filter(x=>x.stall).length&&p.structuralStalls===p.rows.filter(x=>x.structural).length&&p.mispredictions===p.rows.filter(x=>x.prediction?.[3]).length,"metrics");configs++;}
 for(const f of [true,false]){const raw=m.runPipeline("ADDI R1,R0,3\nADD R2,R1,R1",f);assert(raw.stalls===(f?0:2)&&raw.rows.length===6+raw.stalls,"RAW timing");const load=m.runPipeline("LD R1,R0,4\nSUB R2,R1,R0",f,false,"not_taken",new Map([[4,11]]));assert(load.stalls===(f?1:2)&&load.registers[2]===11,"load use");}
 const loop=m.runPipeline(m.loopExample,true,false,"two_bit");assert(loop.branches===9&&loop.mispredictions===2&&loop.registers[2]===9,"predictor learning");
 const shared=m.runPipeline("LD R1,R0,0\nNOP\nNOP\nNOP\nNOP",true,true);assert(shared.structuralStalls===1&&shared.rows.length===10,"shared port");
 assert(m.runPipeline("LOOP: BEQ R0,R0,LOOP").stop==="CYCLE_LIMIT","bounded loop");
 for(const [mode,expected] of [["add",[[6,8,10]]],["sub",[[65532,65532,65532]]],["mul",[[5,12,21]]],["mac",[[6,14,24]]],["dot",[[38]]]]){const p=m.runVector(mode,"1 2 3","5 6 7","1 2 3");assert(eq(p.output,expected)&&p.rows.length===5&&p.rows[2].accumulate[0]===0,"vector mode");vectorCases++;}
 for(let n=1;n<=8;n++)for(let k=1;k<=8;k++)for(let c=1;c<=8;c++){const a=Array.from({length:n},(_,i)=>Array.from({length:k},(_,j)=>(i-j)*10000&65535)),b=Array.from({length:k},(_,i)=>Array.from({length:c},(_,j)=>(i+j)*31337&65535)),text=x=>x.map(r=>r.join(" ")).join("\n");const p=m.runVector("matrix",text(a),text(b));const expected=a.map(row=>Array.from({length:c},(_,j)=>row.reduce((sum,v,i)=>sum+v*b[i][j],0)%65536));assert(eq(p.output,expected)&&p.rows.length===n*k*c+2,"matrix oracle");vectorCases++;}
 for(const fn of [()=>m.parseProgram(""),()=>m.parseProgram("ADD R8,R0,R0"),()=>m.parseProgram("BEQ R0,R0,END\nEND:"),()=>m.parseProgram("ADDI R1,R0,32768"),()=>m.parseProgram("X: NOP\nX: NOP"),()=>m.parseMatrix("1 2\n3"),()=>m.parseMatrix("65536"),()=>m.runVector("matrix","1 2","1 2")]){let bad=false;try{fn()}catch{bad=true}assert(bad,"invalid input");}
 return {configs,vectorCases};
}

test("Chapter 9 pipeline and vector independent oracles",()=>assert.deepEqual(verify(m,(ok,msg)=>assert.ok(ok,msg)),{configs:60,vectorCases:517}));
