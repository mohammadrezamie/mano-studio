// Independent semantic replay of native Chapter 7 traces; reject inconsistent results before rendering.
export function validateMicroTrace(t,control,memory,start,steps,watch){
 const keys=["car","sbr","ac","dr","ar","pc"],limits=[128,128,65536,65536,2048,2048];
 const uint=(n,max)=>Number.isInteger(n)&&n>=0&&n<max;
 const regs=r=>r!==null&&typeof r==="object"&&!Array.isArray(r)&&keys.every((k,i)=>uint(r[k],limits[i]));
 const same=(a,b)=>regs(a)&&regs(b)&&keys.every(k=>a[k]===b[k]);
 const tuple=(a,b)=>Array.isArray(a)&&a.length===b.length&&b.every((v,i)=>a[i]===v);
 const access=(a,b)=>b===null?a===null:tuple(a,b);
 if(!t||!regs(start)||!regs(t.final_registers)||!Array.isArray(t.frames)||!uint(steps,257)||steps===0||t.frames.length>steps||!Array.isArray(t.watched)||t.watched.length!==watch.length)return false;
 const store=new Map(control),ram=new Map(memory);
 let old={...start};
 for(const f of t.frames){
  if(!f||!same(f.before,old)||!regs(f.after)||!uint(f.word,1048576)||store.get(old.car)!==f.word)return false;
  const w=f.word,a=Math.floor(w/131072),b=Math.floor(w/16384)%8,c=Math.floor(w/2048)%8,cd=Math.floor(w/512)%4,br=Math.floor(w/128)%4,ad=w%128;
  if(!tuple(f.fields,[a,b,c,cd,br,ad])||c===7||a===7&&b===4)return false;
  const next={...old},written=new Set();
  const set=(k,v)=>{if(written.has(k))return false;written.add(k);next[k]=v;return true;};
  let read=null,write=null;
  const av=old.ac,dv=old.dr,ar=old.ar,pc=old.pc;
  if(a>=1&&a<=4){if(!set("ac",[0,(av+dv)%65536,0,(av+1)%65536,dv][a]))return false;}
  else if(a===5||a===6){if(!set("ar",a===5?dv%2048:pc))return false;}
  else if(a===7)write=[ar,ram.get(ar)??0,dv];
  if(b>=1&&b<=3){if(!set("ac",[0,(av-dv+65536)%65536,av|dv,av&dv][b]))return false;}
  else if(b>=4){if(b===4)read=[ar,ram.get(ar)??0];if(!set("dr",b===4?read[1]:b===5?av:b===6?(dv+1)%65536:Math.floor(dv/2048)*2048+pc))return false;}
  if(c>=1&&c<=4){if(!set("ac",[0,av^dv,65535-av,av*2%65536,Math.floor(av/2)][c]))return false;}
  else if(c===5||c===6){if(!set("pc",c===5?(pc+1)%2048:ar))return false;}
  const condition=[true,dv>=32768,av>=32768,av===0][cd];
  const candidates=[(old.car+1)%128,ad,old.sbr,Math.floor(dv/2048)%16*4];
  const selected=br===2?2:br===3?3:condition?1:0;
  next.car=candidates[selected];if(br===1&&condition)next.sbr=candidates[0];
  if(f.condition!==condition||f.next!==["CAR+1","AD","SBR","MAP"][selected]||!tuple(f.candidates,candidates)||!same(f.after,next)||!access(f.read,read)||!access(f.write,write))return false;
  if(write)ram.set(write[0],write[2]);old=next;
 }
 return same(t.final_registers,old)&&t.watched.every((v,i)=>tuple(v,[watch[i],ram.get(watch[i])??0]))&&(t.stop==="STEP_LIMIT"?t.frames.length===steps:t.stop==="UNINITIALIZED_CONTROL"&&t.frames.length<steps&&!store.has(old.car));
}
