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
/** Convert one-based engine scalar columns to a browser UTF-16 span. */
export function sourceScalarSpan(row,line,column){
 // The engine consumes one document-initial BOM before numbering columns.
 let start=line===1&&row.startsWith("\uFEFF")?1:0;
 const width=at=>row.codePointAt(at)>0xffff?2:1;
 // Do not materialize the suffix after the target, even on a very long row.
 for(let index=1;index<column&&start<row.length;index++)start+=width(start);
 return {start,end:start<row.length?start+width(start):start};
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
const highSurrogate=c=>/^[\uD800-\uDBFF]$/.test(c);
const lowSurrogate=c=>/^[\uDC00-\uDFFF]$/.test(c);
function boundedPreview(text,around=0){
 if(text.length<=180)return text;
 let start=Math.max(0,around-40);
 if(start&&highSurrogate(text[start-1])&&lowSurrogate(text[start]))start--;
 let end=Math.min(text.length,start+180);
 if(end<text.length&&highSurrogate(text[end-1])&&lowSurrogate(text[end]))end--;
 return (start?"…":"")+text.slice(start,end)+(end<text.length?"…":"");
}
const toSearchRow=text=>({text,folded:text.toLowerCase()});
function matchedPreview(row,offset){
 // Most case folds preserve UTF-16 width. On an expanding fold (such as
 // U+0130), map the offset back to the original scalar, even when the match
 // starts inside its folded representation. Display the original spelling.
 if(row.folded.length===row.text.length)return boundedPreview(row.text,offset);
 let original=0,folded=0;
 for(const scalar of row.text){
  folded+=scalar.toLowerCase().length;
  if(offset<folded)break;
  original+=scalar.length;
 }
 return boundedPreview(row.text,original);
}
export function indexOrigins(rows,source,output){
 const src=physicalRows(source).map(toSearchRow),out=physicalRows(output).map(toSearchRow);
 const empty=toSearchRow("");
 // Reuse each anchor's folded row, even when guided expansion repeats it.
 // Validated output ranges are disjoint, so the slices hold each mapped row at most once.
 return rows.map(row=>({...row,sourcePreview:boundedPreview(src[row.line-1]?.text??""),outputPreview:boundedPreview(out[row.first-1]?.text??""),
  sourceSearch:src[row.line-1]??empty,outputSearch:out.slice(row.first-1,row.last)}));
}
export function filterOrigins(rows,query){
 const q=query.trim().toLowerCase();
 if(!q)return rows;
 const range=/^([so])\s*:\s*([0-9\u0660-\u0669\u06f0-\u06f9]+)(?:\s*[-–−]\s*([0-9\u0660-\u0669\u06f0-\u06f9]+))?$/u.exec(q);
 if(range){
  // Normalize only numeric coordinates, not literal Assembly/RTL previews.
  const numeral=value=>Number(value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>{
   const code=c.charCodeAt(0);
   return String(code-(code>=0x6f0?0x6f0:0x660));
  }));
  const first=numeral(range[2]),last=range[3]===undefined?first:numeral(range[3]);
  if(!positive(first)||!positive(last)||last<first)return [];
  return rows.filter(r=>range[1]==="s"?first<=r.line&&r.line<=last:r.first<=last&&first<=r.last);
 }
 const matches=[],sourceMatches=new Map();
 for(const row of rows){
  let anchorPreview=sourceMatches.get(row.sourceSearch);
  if(anchorPreview===undefined){
   const offset=row.sourceSearch.folded.indexOf(q);
   anchorPreview=offset<0?null:matchedPreview(row.sourceSearch,offset);
   sourceMatches.set(row.sourceSearch,anchorPreview);
  }
  const outputIndex=row.outputSearch.findIndex(part=>part.folded.includes(q));
  if(anchorPreview===null&&outputIndex<0)continue;
  const output=outputIndex<0?null:row.outputSearch[outputIndex];
  matches.push({...row,sourceMatch:anchorPreview!==null,
   sourceMatchPreview:anchorPreview??undefined,
   outputMatch:output?{line:row.first+outputIndex,preview:matchedPreview(output,output.folded.indexOf(q))}:undefined});
 }
 return matches;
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

/** Find existing unmapped ranges by an inclusive, localized output coordinate. */
export function filterOriginGaps(gaps,query){
 const q=query.trim();
 if(!q)return gaps;
 const m=/^([0-9\u0660-\u0669\u06f0-\u06f9]+)(?:\s*[-–−]\s*([0-9\u0660-\u0669\u06f0-\u06f9]+))?$/u.exec(q);
 if(!m)return [];
 const numeral=value=>Number(value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g,c=>{
  const code=c.charCodeAt(0);return String(code-(code>=0x6f0?0x6f0:0x660));
 }));
 const first=numeral(m[1]),last=m[2]===undefined?first:numeral(m[2]);
 if(!positive(first)||!positive(last)||last<first)return [];
 // Gaps are sorted and disjoint. Seek to the first possible intersection.
 let low=0,high=gaps.length;
 while(low<high){const mid=Math.floor((low+high)/2);if(gaps[mid].last<first)low=mid+1;else high=mid;}
 const result=[];
 for(let i=low;i<gaps.length&&gaps[i].first<=last;i++)result.push(gaps[i]);
 return result;
}
