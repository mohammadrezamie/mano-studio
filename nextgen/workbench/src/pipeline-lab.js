// Functional Chapter 9 teaching models, ported from the legacy Python pipeline models.
// Not the Mano Basic Computer ISA. All words and addresses wrap at 16 bits.
export const example="ADDI R1, R0, 5\nST R1, R0, 16\nLD R2, R0, 16\nADD R3, R2, R1\nBEQ R3, R3, DONE\nADDI R4, R0, 99\nDONE: SUB R5, R3, R1";
export const loopExample="ADDI R1,R0,5\nLOOP: ADDI R1,R1,-1\nBEQ R1,R0,END\nBEQ R0,R0,LOOP\nEND: ADDI R2,R0,9";
const aluOps=["ADD","SUB","AND","OR","XOR"],mask=n=>n&65535;
const fail=code=>{throw Error(code);};
const check=(v,code="PIPE_INPUT")=>{if(!v)fail(code);};
export function parseProgram(source){
 check(typeof source==="string"&&source.length<=8192);
 const labels=new Map(),rows=[];
 for(const [i,raw] of source.split(/\r?\n/).entries()){
 let text=raw.split("#")[0].trim().toUpperCase();if(!text)continue;
 if(text.includes(":")){const [label,...rest]=text.split(":");const key=label.trim();check(rest.length===1&&/^[A-Z_][A-Z0-9_]*$/.test(key)&&!labels.has(key),"PIPE_LABEL:"+(i+1));labels.set(key,rows.length);text=rest[0].trim();}
 if(text)rows.push([i+1,text]);}
 check(rows.length>=1&&rows.length<=128);
 const reg=s=>{check(/^R[0-7]$/.test(s));return +s[1];};
 const imm=s=>{check(/^[+-]?\d{1,5}$/.test(s)&&+s>=-32768&&+s<=32767);return +s;};
 return rows.map(([line,text])=>{try{
 const [op,...rest]=text.split(/\s+/),args=rest.length?rest.join(" ").split(",").map(s=>s.trim()):[];
 const ins={op,dest:0,sources:[],immediate:0,target:0,text};
 if(aluOps.includes(op)&&args.length===3){ins.dest=reg(args[0]);ins.sources=[reg(args[1]),reg(args[2])];}
 else if(["ADDI","LD"].includes(op)&&args.length===3){ins.dest=reg(args[0]);ins.sources=[reg(args[1])];ins.immediate=imm(args[2]);}
 else if(op==="ST"&&args.length===3){ins.sources=[reg(args[0]),reg(args[1])];ins.immediate=imm(args[2]);}
 else if(op==="BEQ"&&args.length===3&&labels.has(args[2])&&labels.get(args[2])<rows.length){ins.sources=[reg(args[0]),reg(args[1])];ins.target=labels.get(args[2]);}
 else check(op==="NOP"&&args.length===0);return ins;
 }catch{fail("PIPE_LINE:"+line);}});
}
export function runPipeline(source,forwarding=true,shared=false,predictor="not_taken",initialMemory=new Map()){
 const program=parseProgram(source);
 check(typeof forwarding==="boolean"&&typeof shared==="boolean"&&["not_taken","taken","two_bit"].includes(predictor)&&initialMemory instanceof Map);
 const memory=new Map(initialMemory),registers=Array(8).fill(0),counters=new Map(),rows=[];
 for(const [a,v] of memory)check(Number.isInteger(a)&&a>=0&&a<=65535&&Number.isInteger(v)&&v>=0&&v<=65535);
 let pc=0,retired=0,stalls=0,structuralStalls=0,flushes=0,branches=0,mispredictions=0;
 function fetch(){if(pc>=program.length)return null;const p=pc,ins=program[p];const predicted=ins.op==="BEQ"&&(predictor==="taken"||predictor==="two_bit"&&(counters.get(p)??1)>=2);pc=predicted?ins.target:p+1;return {pc:p,ins,value:0,address:0,predicted,next:pc};}
 let stages=[fetch(),null,null,null,null];
 while(stages.some(Boolean)&&rows.length<512){
 const [f,d,e,m,w]=stages,forwarded=[],writes=[],flushed=[];
 if(w){if(w.ins.dest)registers[w.ins.dest]=w.value;retired++;}
 let nw=m,ne=e,branch=null,prediction=null;
 if(m?.ins.op==="LD")nw={...m,value:memory.get(m.address)??0};
 if(m?.ins.op==="ST"){memory.set(m.address,m.value);writes.push([m.address,m.value]);}
 function operand(reg){if(reg&&forwarding&&m?.ins.dest===reg){check(m.ins.op!=="LD","PIPE_INTERLOCK");forwarded.push([reg,m.pc,"MEM"]);return m.value;}if(reg&&forwarding&&w?.ins.dest===reg)forwarded.push([reg,w.pc,"WB"]);return registers[reg];}
 if(e){const ins=e.ins,[a,b]=ins.sources.map(operand);
 const values={ADD:a+b,SUB:a-b,AND:a&b,OR:a|b,XOR:a^b,ADDI:a+ins.immediate};
 if(Object.hasOwn(values,ins.op))ne={...e,value:mask(values[ins.op])};
 else if(ins.op==="LD")ne={...e,address:mask(a+ins.immediate)};
 else if(ins.op==="ST")ne={...e,value:a,address:mask(b+ins.immediate)};
 else if(ins.op==="BEQ"){const taken=a===b,actual=taken?ins.target:e.pc+1,wrong=actual!==e.next;prediction=[e.pc,e.predicted,taken,wrong];branches++;
 if(predictor==="two_bit")counters.set(e.pc,Math.max(0,Math.min(3,(counters.get(e.pc)??1)+(taken?1:-1))));
 if(wrong){mispredictions++;branch=actual;}}}
 let nf,nd,nx,stall=false,structural=false;
 if(branch!==null){for(const slot of [d,f])if(slot)flushed.push(slot.pc);flushes+=flushed.length;pc=branch;nf=fetch();nd=nx=null;}
 else {const needed=new Set((d?.ins.sources??[]).filter(Boolean));stall=(forwarding?[e]:[e,m]).some(s=>s&&needed.has(s.ins.dest)&&(!forwarding||s.ins.op==="LD"));
 if(stall){stalls++;nf=f;nd=d;nx=null;}
 else if(shared&&m&&["LD","ST"].includes(m.ins.op)&&f){structural=true;structuralStalls++;nf=f;nd=null;nx=d;}
 else {nf=fetch();nd=f;nx=d;}}
 rows.push({stages:stages.map(s=>s?.pc??null),stall,structural,forwarded,flushed,writes,prediction,retired:w?.pc??null,registers:[...registers]});stages=[nf,nd,nx,ne,nw];
 }
 return {program,rows,registers,memory:[...memory].sort((a,b)=>a[0]-b[0]),counters:[...counters],retired,stalls,structuralStalls,flushes,branches,mispredictions,stop:stages.some(Boolean)?"CYCLE_LIMIT":"DONE"};
}
export function parseMatrix(text){
 check(typeof text==="string"&&text.length<=4096,"VECTOR_INPUT");
 const rows=text.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>s.trim().split(/[\s,]+/).map(v=>{check(/^[+-]?\d{1,5}$/.test(v)&&+v>=-32768&&+v<=65535,"VECTOR_INPUT");return mask(+v);}));
 check(rows.length>=1&&rows.length<=8&&rows[0].length>=1&&rows[0].length<=8&&rows.every(row=>row.length===rows[0].length),"VECTOR_SHAPE");return rows;
}
export function runVector(mode,aText,bText,cText=""){
 const a=parseMatrix(aText),b=parseMatrix(bText),jobs=[];let shape;
 const add=(index,output,a,b,c=0)=>jobs.push({index,output,a,b,c});
 if(mode==="matrix"){check(a[0].length===b.length,"VECTOR_SHAPE");shape=[a.length,b[0].length];for(let i=0;i<shape[0];i++)for(let j=0;j<shape[1];j++)for(let k=0;k<b.length;k++)add([i,j,k],[i,j],a[i][k],b[k][j]);}
 else {check(["add","sub","mul","mac","dot"].includes(mode)&&a.length===1&&b.length===1&&a[0].length===b[0].length,"VECTOR_SHAPE");const n=a[0].length,c=mode==="mac"?parseMatrix(cText):null;check(!c||c.length===1&&c[0].length===n,"VECTOR_SHAPE");shape=[1,mode==="dot"?1:n];for(let i=0;i<n;i++){const x=a[0][i],y=b[0][i],out=[0,mode==="dot"?0:i];if(mode==="add"||mode==="sub")add([i],out,x,1,mode==="add"?y:mask(-y));else add([i],out,x,y,c?c[0][i]:0);}}
 const output=Array.from({length:shape[0]},()=>Array(shape[1]).fill(0)),rows=[];
 for(let i=0;i<jobs.length+2;i++){const load=jobs[i]??null,multiply=jobs[i-1]??null,accumulate=jobs[i-2]??null;let before=null,after=null;
 if(accumulate){const [r,c]=accumulate.output;before=output[r][c];after=mask(before+accumulate.a*accumulate.b+accumulate.c);output[r][c]=after;}
 rows.push({load:load?.index??null,multiply:multiply?.index??null,accumulate:accumulate?.index??null,product:multiply?mask(multiply.a*multiply.b):null,before,after});}
 return {rows,output,jobs:jobs.length};
}
