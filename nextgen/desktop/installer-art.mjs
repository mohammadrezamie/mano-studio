// Generate deterministic NSIS 24-bit artwork from the canonical IC/M geometry.
import {mkdir,readFile,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {brandSvg,brandPixel} from "./brand-geometry.mjs";
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function bmp(w,h,wide){
 const stride=(w*3+3)&~3,offset=54,buf=Buffer.alloc(offset+stride*h);
 buf.write("BM",0);buf.writeUInt32LE(buf.length,2);buf.writeUInt32LE(offset,10);
 buf.writeUInt32LE(40,14);buf.writeInt32LE(w,18);buf.writeInt32LE(h,22);
 buf.writeUInt16LE(1,26);buf.writeUInt16LE(24,28);buf.writeUInt32LE(stride*h,34);
 const size=wide?Math.round(h*.78):Math.round(w*.73);
 const ox=wide?Math.round(h*.15):Math.round((w-size)/2),oy=wide?Math.round((h-size)/2):Math.round(h*.075);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const background=mix([16,29,48],[38,58,79],(x/w+y/h)/2);
  const color=[0,0,0];
  for(const dy of [.25,.75])for(const dx of [.25,.75]){
   const sample=brandPixel((x+dx-ox)*200/size,(y+dy-oy)*200/size)??background;
   for(let c=0;c<3;c++)color[c]+=sample[c]/4;
  }
  const [r,g,b]=color.map(clamp),i=offset+(h-1-y)*stride+x*3;
  buf[i]=b;buf[i+1]=g;buf[i+2]=r;
 }
 return buf;
}
export async function writeInstallerArt(directory,source){
 if(await readFile(source,"utf8").then(s=>s.replace(/\r\n/g,"\n"))!==brandSvg())throw Error("Installer and workbench logo geometry differ");
 await mkdir(directory,{recursive:true});
 for(const [name,w,h,wide] of [["header.bmp",150,57,true],["sidebar.bmp",164,314,false]]){
  const bytes=bmp(w,h,wide);
  if(bytes.readUInt32LE(2)!==bytes.length||bytes.readInt32LE(18)!==w||bytes.readInt32LE(22)!==h||bytes.readUInt16LE(28)!==24)throw Error("Invalid installer bitmap");
  await writeFile(join(directory,name),bytes);
 }
}
