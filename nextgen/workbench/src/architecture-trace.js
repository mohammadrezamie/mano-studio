/** Derived observations only; never recompute the native circuit. */
export function transitions(values){
 const edges=[];let rises=0,falls=0,flips=0;
 for(let i=1;i<values.length;i++){
  const a=values[i-1],b=values[i];if(a===b)continue;edges.push(i);
  if(a===0&&b===1)rises++;if(a===1&&b===0)falls++;
  let changed=a^b;while(changed){flips++;changed&=changed-1;}
 }
 return {edges,rises,falls,flips};
}
export function adjacentChange(edges,cursor,direction){
 if(direction===1)return edges.find(e=>e>cursor)??null;
 if(direction===-1){for(let i=edges.length-1;i>=0;i--)if(edges[i]<cursor)return edges[i];}
 return null;
}
export function traceWindow(length,cursor,size){
 const n=Math.max(1,Math.min(length,size));const start=Math.max(0,Math.min(length-n,Math.floor(cursor/n)*n));return {start,end:start+n};
}
export function signalText(value,width,radix){
 if(radix==="bin")return value.toString(2).padStart(width,"0");
 if(radix==="dec")return String(value);
 return value.toString(16).toUpperCase().padStart(Math.ceil(width/4),"0");
}
// IDs and port names come exclusively from the validated graph schema.
// Prefix hexadecimal/binary cells to avoid spreadsheet numeric coercion.
export function traceCsv(signals,frames,radix){
 const header=["edge",...signals.map(s=>s.label+" ("+s.width+"b)")];
 const rows=frames.map((f,i)=>[f.edge,...signals.map(s=>{
  const v=s.values[i];return (radix==="bin"?"0b":radix==="hex"?"0x":"")+signalText(v,s.width,radix);
 })]);
 return [header,...rows].map(row=>row.join(",")).join("\r\n")+"\r\n";
}
/** Exact directed cycle membership for at most 64 components. Edges into
 * state elements and RAM data/write-enable inputs are excluded by caller. */
export function cycleGroups(ids,edges){
 const outgoing=new Map(ids.map(id=>[id,[]]));
 for(const [a,b] of edges)outgoing.get(a)?.push(b);
 const reachable=new Map();
 for(const id of ids){
  const seen=new Set(),stack=[...(outgoing.get(id)??[])];
  while(stack.length){const v=stack.pop();if(seen.has(v))continue;seen.add(v);for(const n of outgoing.get(v)??[])if(!seen.has(n))stack.push(n);}
  reachable.set(id,seen);
 }
 const used=new Set(),groups=[];
 for(const a of ids){if(used.has(a)||!reachable.get(a).has(a))continue;
  const group=ids.filter(b=>reachable.get(a).has(b)&&reachable.get(b).has(a));group.forEach(b=>used.add(b));groups.push(group);
 }
 return groups;
}
