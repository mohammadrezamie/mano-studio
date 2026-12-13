// Validate the native comparison rather than trusting its success flag.
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const object=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const validWord=(w,program)=>w===null||object(w)&&integer(w.word,0,65535)&&typeof w.data==="boolean"&&(program||!w.data);
export function equalAuditWord(a,b){return a===null?b===null:b!==null&&a.word===b.word&&a.data===b.data;}
export function validateWordAudit(value,program,provided){
 if(!object(value)||value.program!==program||value.provided_rtl!==provided||typeof value.matches!=="boolean"||!integer(value.omitted_data,0,4096)||typeof value.omitted_layout!=="boolean"||!Array.isArray(value.rows)||!value.rows.length||value.rows.length>4096)return null;
 const entry=v=>program?integer(v,0,4095):v===null;
 if(!entry(value.expected_entry)||!entry(value.actual_entry)||program&&(value.omitted_data!==0||value.omitted_layout))return null;
 let prior=program?-1:0,expected=0,actual=0,changed=0,expectedEnded=false,actualEnded=false;
 const rows=[];
 for(const r of value.rows){
  if(!object(r)||!integer(r.key,program?0:1,program?4095:4096)||r.key<=prior||!program&&r.key!==prior+1||!validWord(r.expected,program)||!validWord(r.actual,program)||r.expected===null&&r.actual===null)return null;
  if(!program){
   if(expectedEnded&&r.expected!==null||actualEnded&&r.actual!==null)return null;
   expectedEnded ||= r.expected===null;actualEnded ||= r.actual===null;
  }
  prior=r.key;expected+=r.expected===null?0:1;actual+=r.actual===null?0:1;
  const same=equalAuditWord(r.expected,r.actual);if(!same)changed++;
  rows.push({key:r.key,expected:r.expected,actual:r.actual,same});
 }
 if(!expected||!actual||value.matches!==(changed===0&&value.expected_entry===value.actual_entry))return null;
 if(program&&(!rows.some(r=>r.key===value.expected_entry&&r.expected!==null&&!r.expected.data)||!rows.some(r=>r.key===value.actual_entry&&r.actual!==null&&!r.actual.data)))return null;
 return {...value,rows,expected_count:expected,actual_count:actual,changed};
}
export function auditPage(rows,onlyChanged,page){
 const visible=onlyChanged?rows.filter(r=>!r.same):rows;
 const pages=Math.max(1,Math.ceil(visible.length/20)),current=Math.max(0,Math.min(pages-1,page));
 return {rows:visible.slice(current*20,(current+1)*20),pages,page:current,count:visible.length};
}

/** Bit differences are meaningful only when both allocated words exist. */
export function auditBits(row){
 const a=row.expected,b=row.actual;
 if(a===null||b===null)return {kind:a===null?"added":"missing",mask:null,bits:[],dataKindChanged:false};
 const mask=a.word^b.word,bits=[];
 for(let bit=15;bit>=0;bit--)if((mask>>bit)&1)bits.push(bit);
 return {kind:mask===0?(a.data===b.data?"equal":"kind"):"word",mask,bits,dataKindChanged:a.data!==b.data};
}
