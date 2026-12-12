// Chapter 8 teaching model, ported from mano/architecture/cpu_organization.py.
// Separate from the Chapter 5 Basic Computer ISA.
export const operations={0:"MOV",1:"INC",2:"ADD",5:"SUB",6:"DEC",8:"AND",10:"OR",12:"XOR",14:"NOT",16:"SHR",24:"SHL"};
export const modes=["implied","immediate","register","register_indirect","auto_increment","auto_decrement","direct","indirect","relative","indexed","base"];
const uint=(n,max=65536)=>Number.isInteger(n)&&n>=0&&n<max;
const check=(ok)=>{if(!ok)throw Error("CPU_ORGANIZATION_INPUT");};
export function parseHex(s){check(typeof s==="string"&&/^[0-9a-f]{1,4}$/i.test(s.trim()));return parseInt(s,16);}
export function parseMemory(s){
 check(typeof s==="string"&&s.length<=65536);
 const m=new Map();for(const raw of s.split(/\r?\n/)){const row=raw.split("#")[0].trim();if(!row)continue;
 const parts=row.split(":");check(parts.length===2);const a=parseHex(parts[0]),v=parseHex(parts[1]);check(!m.has(a));m.set(a,v);}return m;
}
export function transfer(words,external,a,b,d,op){
 check(Array.isArray(words)&&words.length===7&&Array.from(words).every(v=>uint(v))&&uint(external)&&[a,b,d].every(v=>uint(v,8))&&Number.isInteger(op)&&Object.hasOwn(operations,op));
 const sources=[external,...words],x=sources[a],y=sources[b];
 const values={0:x,1:x+1,2:x+y,5:x-y,6:x-1,8:x&y,10:x|y,12:x^y,14:~x,16:x>>>1,24:x<<1};
 const output=values[op]&65535,after=[...words];if(d)after[d-1]=output;
 return {word:a*2048+b*256+d*32+op,a:x,b:y,output,before:[...words],after};
}
export function newStack(mode){
 check(mode==="register"||mode==="memory");return {mode,depth:0,words:Array(64).fill(0)};
}
export function stackStep(state,operation,value=0){
 check(state&&(state.mode==="register"||state.mode==="memory")&&uint(state.depth,65)&&Array.isArray(state.words)&&state.words.length===64&&Array.from(state.words).every(v=>uint(v)));
 check(operation==="push"||operation==="pop");if(operation==="push"){check(uint(value));if(state.depth===64)throw Error("STACK_OVERFLOW");}else if(!state.depth)throw Error("STACK_UNDERFLOW");
 const addressFor=depth=>state.mode==="register"?depth%64:64-depth;
 const index=addressFor(operation==="push"?state.depth+1:state.depth),words=[...state.words],depth=state.depth+(operation==="push"?1:-1);
 if(operation==="push")words[index]=value;
 const sp=n=>state.mode==="register"?n%64:0x440-n;
 return {state:{mode:state.mode,depth,words},address:state.mode==="register"?index:0x400+index,value:words[index],before:sp(state.depth),after:sp(depth)};
}
export function resolveAddress(mode,field,register,pc,memory){
 check(modes.includes(mode)&&[field,register,pc].every(v=>uint(v))&&memory instanceof Map);
 for(const [a,v] of memory)check(uint(a)&&uint(v));
 let ea=null,operand=null,after=register;const reads=[];
 const read=a=>{const v=memory.get(a)??0;reads.push([a,v]);return v;};
 const disp=field>=32768?field-65536:field,wrap=n=>n&65535;
 switch(mode){
 case "implied":break;case "immediate":operand=field;break;case "register":operand=register;break;
 case "register_indirect":ea=register;break;case "auto_increment":ea=register;after=wrap(register+1);break;
 case "auto_decrement":after=wrap(register-1);ea=after;break;case "direct":ea=field;break;case "indirect":ea=read(field);break;
 case "relative":ea=wrap(pc+disp);break;case "indexed":case "base":ea=wrap(register+disp);break;
 }
 if(ea!==null)operand=read(ea);return {ea,operand,after,reads};
}
