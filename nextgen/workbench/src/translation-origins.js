// Native instruction-origin rows, not a second translator or heuristic alignment.
const positive=n=>Number.isSafeInteger(n)&&n>=1;
export function physicalRows(text){return text.split(/\r\n|\r|\n/);}
export function rowSpan(text,first,last=first){
 if(typeof text!=="string"||!positive(first)||!positive(last)||last<first)return null;
 // Scan only until the selected last row. No full-document offset array
 // is needed for a single seek, even for a one-MiB source.
 let row=1,start=first===1?0:null;
 for(const separator of text.matchAll(/\r\n|\r|\n/g)){
  if(row===last)return {start,end:separator.index};
  row++;
  if(row===first)start=separator.index+separator[0].length;
 }
 return row===last?{start,end:text.length}:null;
}
export function validateOrigins(raw,lines,source,output){
 if(!Array.isArray(raw)||!Array.isArray(lines)||raw.length!==lines.length||!raw.length||typeof source!=="string"||typeof output!=="string")return null;
 const src=physicalRows(source),out=physicalRows(output);
 if(raw.length>out.length)return null;
 let prior=0;
 const rows=[];
 for(let i=0;i<raw.length;i++){
  const t=raw[i];
  if(!Array.isArray(t)||t.length!==3||!t.every(positive)||Object.keys(t).length!==3)return null;
  const [line,first,last]=t;
  if(line!==lines[i]||line>src.length||first<=prior||last<first||last>out.length||!src[line-1].trim()||!out[first-1].trim()||!out[last-1].trim())return null;
  rows.push({ordinal:i+1,line,first,last});prior=last;
 }
 return rows;
}
export function indexOrigins(rows,source,output){
 const src=physicalRows(source),out=physicalRows(output);
 // Copy only row previews, not full multi-line output blocks per record.
 const preview=text=>text.length>180?text.slice(0,180)+"…":text;
 return rows.map(row=>({...row,sourcePreview:preview(src[row.line-1]??""),outputPreview:preview(out[row.first-1]??"")}));
}
export function filterOrigins(rows,query){
 const q=query.trim().toLowerCase();
 if(!q)return rows;
 const exact=/^([so]):([1-9]\d*)$/.exec(q);
 if(exact){
  const n=Number(exact[2]);
  return rows.filter(r=>exact[1]==="s"?r.line===n:r.first<=n&&n<=r.last);
 }
 return rows.filter(r=>r.sourcePreview.toLowerCase().includes(q)||r.outputPreview.toLowerCase().includes(q));
}
export function originPage(rows,page,size=20){
 if(!positive(size)||size>100||!Number.isSafeInteger(page))return null;
 const pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.max(0,Math.min(pages-1,page));
 return {page:current,pages,rows:rows.slice(current*size,(current+1)*size)};
}

/** Coverage of the reported anchors, not a proof of source semantics. */
export function originCoverage(rows,output){
 const total=physicalRows(output).length;
 const anchors=new Set(),gaps=[];
 let mapped=0,next=1;
 for(const row of rows){
  anchors.add(row.line);
  if(row.first>next)gaps.push({first:next,last:row.first-1});
  mapped+=row.last-row.first+1;
  next=row.last+1;
 }
 if(next<=total)gaps.push({first:next,last:total});
 return {instructions:rows.length,anchors:anchors.size,mapped,total,unmapped:total-mapped,gaps};
}
export function originAnchorPage(rows,ordinal,size=20){
 if(!positive(ordinal)||!positive(size)||size>100)return null;
 const index=rows.findIndex(row=>row.ordinal===ordinal);
 return index<0?null:Math.floor(index/size);
}
