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

/** A local classroom report of the measured comparison, not a certificate. */
export function wordAuditReport(audit,guided){
 const a=validateWordAudit(audit,audit.program,audit.provided_rtl);
 if(!a||typeof guided!=="boolean")throw Error("Invalid audit report");
 const hex=(n,width=4)=>n.toString(16).toUpperCase().padStart(width,"0");
 const word=w=>w===null?null:{hex:hex(w.word),data:w.data};
 return {
  format:"mano-machine-word-audit",version:1,
  scope:a.program?"allocated-memory-image":"instruction-listing",
  method:a.provided_rtl?"displayed-rtl-recompiled":"generated-addressed-rtl-recompiled",
  original_forward_rtl_semantics_proven:false,cpu_execution_equivalence_proven:false,
  timing_equivalence_proven:false,interrupt_equivalence_proven:false,
  guided_sequence:guided,matches:a.matches,
  expected_entry:a.expected_entry===null?null:hex(a.expected_entry,3),
  actual_entry:a.actual_entry===null?null:hex(a.actual_entry,3),
  omitted_data:a.omitted_data,omitted_layout:a.omitted_layout,
  expected_count:a.expected_count,actual_count:a.actual_count,different_rows:a.changed,
  rows:a.rows.map(r=>{const b=auditBits(r);return {
   key:a.program?hex(r.key,3):r.key,reference:word(r.expected),rebuilt:word(r.actual),
   same:r.same,difference:b.kind,xor:b.mask===null?null:hex(b.mask),
   differing_bits:b.bits,data_kind_changed:b.dataKindChanged
  };})
 };
}

export function formatWordAuditReport(audit,guided,format,evidence="current"){
 if(evidence!=="current"&&evidence!=="earlier-verified")throw Error("Unknown audit evidence state");
 const q=wordAuditReport(audit,guided);
 const earlier=evidence==="earlier-verified";
 // Keep the published current-report bytes stable; mark retained evidence explicitly.
 if(earlier){q.version=2;q.evidence_state=evidence;}
 if(format==="json")return JSON.stringify(q,null,2)+"\n";
 if(format!=="csv")throw Error("Unknown report format");
 // No user-controlled strings, formulas or source text are exported.
 // Repeat scope and limitations so each row is independently interpretable.
 const header=["scope","method","guided_sequence","original_forward_rtl_semantics_proven","cpu_execution_equivalence_proven","timing_equivalence_proven","interrupt_equivalence_proven","matches","expected_entry","actual_entry","omitted_data","omitted_layout","expected_count","actual_count","different_rows","key","reference_hex","reference_data","rebuilt_hex","rebuilt_data","same","difference","xor","differing_bits","data_kind_changed"];
 const prefix=[q.scope,q.method,q.guided_sequence,false,false,false,false,q.matches,q.expected_entry,q.actual_entry,q.omitted_data,q.omitted_layout,q.expected_count,q.actual_count,q.different_rows];
 if(earlier)header.push("report_version","evidence_state");
 const suffix=earlier?[q.version,q.evidence_state]:[];
 return [header.join(","),...q.rows.map(r=>[...prefix,r.key,r.reference?.hex,r.reference?.data,r.rebuilt?.hex,r.rebuilt?.data,r.same,r.difference,r.xor,r.differing_bits.join(" "),r.data_kind_changed,...suffix].map(x=>x??"").join(","))].join("\r\n")+"\r\n";
}

// Navigation is presentation-only; never infer unallocated addresses.
export function parseAuditKey(input,program){
 if(typeof input!=="string"||input.length>32)return null;
 const s=input.trim().replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
 const digits=program?s.replace(/^0x/i,""):s;
 if(!(program?/^[0-9a-f]{1,3}$/i:/^[0-9]{1,4}$/).test(digits))return null;
 const key=Number.parseInt(digits,program?16:10);
 return integer(key,program?0:1,program?4095:4096)?key:null;
}
export function auditLocate(rows,key,onlyChanged){
 const visible=onlyChanged?rows.filter(r=>!r.same):rows;
 const index=visible.findIndex(r=>r.key===key);
 return index<0?null:{key,page:Math.floor(index/20)};
}
export function auditDifferenceSummary(rows){
 const counts={equal:0,word:0,kind:0,added:0,missing:0};
 for(const row of rows)counts[auditBits(row).kind]++;
 return counts;
}
export function auditDifferenceTarget(rows,selected,direction){
 const changed=rows.filter(r=>!r.same);
 if(!changed.length)return null;
 if(direction==="first")return changed[0].key;
 if(direction==="last")return changed.at(-1).key;
 if(direction==="next")return (selected===null?changed[0]:changed.find(r=>r.key>selected))?.key??null;
 if(direction==="previous")return (selected===null?changed.at(-1):changed.slice().reverse().find(r=>r.key<selected))?.key??null;
 return null;
}
