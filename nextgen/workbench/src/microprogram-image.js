export const fields=[["NOP","ADD","CLRAC","INCAC","DRTAC","DRTAR","PCTAR","WRITE"],["NOP","SUB","OR","AND","READ","ACTDR","INCDR","PCTDR"],["NOP","XOR","COM","SHL","SHR","INCPC","ARTPC","RESERVED"],["U","I","S","Z"],["JMP","CALL","RET","MAP"]];
export function encode(v){
 if(!Array.isArray(v)||v.length!==6||Array.from(v).some((n,i)=>!Number.isInteger(n)||n<0||n>[7,7,7,3,3,127][i]))throw Error("MICRO_FIELD");
 return v[0]*131072+v[1]*16384+v[2]*2048+v[3]*512+v[4]*128+v[5];
}
export function decode(w){
 if(!Number.isInteger(w)||w<0||w>=1048576)throw Error("MICRO_WORD");
 return [w>>>17,(w>>>14)&7,(w>>>11)&7,(w>>>9)&3,(w>>>7)&3,w&127];
}
export function parseImage(text,addressLimit,wordLimit){
 if(typeof text!=="string"||text.length>65536)throw Error("MICRO_LIMIT");
 const out=[],seen=new Set();
 for(const [index,raw] of text.split(/\r?\n/).entries()){
  const row=raw.split("#")[0].trim();if(!row)continue;
  const m=/^([0-9a-f]{1,4})\s*:\s*([0-9a-f]{1,5})$/i.exec(row);
  if(!m)throw Error("MICRO_IMAGE:"+String(index+1));
  const a=parseInt(m[1],16),w=parseInt(m[2],16);
  if(a>=addressLimit||w>=wordLimit||seen.has(a))throw Error("MICRO_IMAGE:"+String(index+1));
  seen.add(a);out.push([a,w]);
 }return out;
}
export const hex=(n,width=2)=>n.toString(16).toUpperCase().padStart(width,"0");
export const demoControl=[[64,[6,0,0,0,0,65]],[65,[0,4,5,0,0,66]],[66,[5,0,0,0,3,0]],[0,[0,0,0,1,1,80]],[1,[0,4,0,0,0,2]],[2,[1,0,0,0,0,64]],[80,[0,4,0,0,0,81]],[81,[5,0,0,0,2,0]]].map(([a,f])=>hex(a)+":"+hex(encode(f),5)).join("\n");
export const demoMemory="000:0100\n001:8101\n100:0005\n101:0102\n102:0007";
