// Chapter 9 ideal binary16 ADD/SUB pipeline. Finite values are exact integer multiples of 2^-24.
// At most 2 * 65504 * 2^24, safely below Number.MAX_SAFE_INTEGER.
export const example="ADD 3C00 3800\nSUB 4000 3C00\nADD 3C00 1000\nADD 0001 0001\nADD 7BFF 7BFF\nADD 7C00 FC00";
const unit=2**24;
export function decodeHalf(word){
 if(!Number.isInteger(word)||word<0||word>65535)throw Error("FLOAT_WORD");
 const sign=word>>>15,exponent=(word>>>10)&31,fraction=word&1023;
 const kind=exponent===31?(fraction?"nan":"infinity"):exponent?"normal":fraction?"subnormal":"zero";
 const units=exponent===31?null:(sign?-1:1)*(exponent?(1024+fraction)*2**(exponent-1):fraction);
 return {word,sign,exponent,fraction,kind,units};
}
export function encodeUnits(units,zeroSign=0){
 if(!Number.isSafeInteger(units)||Math.abs(units)>2*65504*unit||![0,1].includes(zeroSign))throw Error("FLOAT_UNITS");
 const sign=units<0||units===0&&zeroSign===1?32768:0,x=Math.abs(units);
 if(!x)return {word:sign,status:"exact",rounding:null};
 let scale=1;while(x>=2048*scale)scale*=2;
 const truncated=Math.floor(x/scale),remainder=x-truncated*scale;
 let q=truncated+Number(remainder*2>scale||remainder*2===scale&&truncated%2===1);
 const rounding={quantumUnits:scale,truncated,remainder,rounded:q};
 if(q===2048){q=1024;scale*=2;}
 const exponent=Math.log2(scale)+1;
 if(exponent>=31)return {word:sign|0x7c00,status:"overflow",rounding};
 const word=sign|(q<1024?q:exponent*1024+q-1024);
 return {word,status:decodeHalf(word).units===units?"exact":"rounded",rounding};
}
export function parseJobs(text){
 if(typeof text!=="string"||text.length>8192)throw Error("FLOAT_LIMIT");
 const jobs=[];for(const [i,raw] of text.split(/\r?\n/).entries()){
 const line=raw.split("#")[0].trim().toUpperCase();if(!line)continue;
 const m=/^(ADD|SUB)\s+([0-9A-F]{4})[\s,]+([0-9A-F]{4})$/.exec(line);if(!m)throw Error("FLOAT_LINE:"+(i+1));
 jobs.push({number:jobs.length+1,op:m[1],a:parseInt(m[2],16),b:parseInt(m[3],16)});}
 if(!jobs.length||jobs.length>128)throw Error("FLOAT_LIMIT");return jobs;
}
function compare(job){
 const a=decodeHalf(job.a),b=decodeHalf(job.b^(job.op==="SUB"?32768:0));
 const ea=Math.max(1,a.exponent)-15,eb=Math.max(1,b.exponent)-15;
 const exponent=a.units===null||b.units===null?null:Math.max(ea,eb);
 return {job,a,b,exponent,shifts:exponent===null?null:[exponent-ea,exponent-eb]};
}
function align(c){
 const denominator=c.exponent===null?null:2**(24+c.exponent);
 return {...c,left:denominator===null?null:c.a.units/denominator,right:denominator===null?null:c.b.units/denominator};
}
function add(a){
 return {...a,exactUnits:a.left===null?null:a.a.units+a.b.units,significand:a.left===null?null:a.left+a.right,zeroSign:Number(a.a.kind==="zero"&&a.b.kind==="zero"&&a.a.sign===1&&a.b.sign===1)};
}
function finish(s){
 const a=s.a,b=s.b;let result;
 if(s.exactUnits!==null)result=encodeUnits(s.exactUnits,s.zeroSign);
 else if(a.kind==="nan"||b.kind==="nan")result={word:0x7e00,status:"nan",rounding:null};
 else if(a.kind==="infinity"&&b.kind==="infinity"&&a.sign!==b.sign)result={word:0x7e00,status:"invalid",rounding:null};
 else result={word:(a.kind==="infinity"?a.sign:b.sign)*32768+0x7c00,status:"infinity",rounding:null};
 return {...s,...result};
}
export function runFloating(text){
 const jobs=parseJobs(text),rows=[],results=[];let c=null,a=null,s=null;
 for(let i=0;i<jobs.length+3;i++){
 const nc=i<jobs.length?compare(jobs[i]):null,na=c?align(c):null,ns=a?add(a):null,r=s?finish(s):null;
 if(r)results.push(r);rows.push({compare:nc,align:na,add:ns,round:r});c=nc;a=na;s=ns;
 }return {rows,results};
}
