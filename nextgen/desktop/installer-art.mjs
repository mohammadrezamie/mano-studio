// Original non-branded installer artwork: deterministic 24-bit BMPs for NSIS.
// No image libraries, fonts, network or platform-specific renderer required.
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function bmp(w,h,pixel){
 const stride=(w*3+3)&~3,offset=54,buf=Buffer.alloc(offset+stride*h);
 buf.write("BM",0);buf.writeUInt32LE(buf.length,2);buf.writeUInt32LE(offset,10);
 buf.writeUInt32LE(40,14);buf.writeInt32LE(w,18);buf.writeInt32LE(h,22);
 buf.writeUInt16LE(1,26);buf.writeUInt16LE(24,28);buf.writeUInt32LE(stride*h,34);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [r,g,b]=pixel((x+.5)/w,(y+.5)/h).map(clamp),i=offset+(h-1-y)*stride+x*3;
  buf[i]=b;buf[i+1]=g;buf[i+2]=r;
 }
 return buf;
}
function artwork(u,v,wide){
 // Calm deep ink and luminous static fields; no provisional logo geometry.
 const base=mix([13,20,29],[52,69,85],v);
 const glow=(x,y,s)=>Math.exp(-((u-x)**2+(v-y)**2)/s);
 const steel=glow(.12,.15,.22),bronze=glow(.92,.78,.18);
 let out=base.map((n,i)=>n+[25,36,45][i]*steel+[37,25,9][i]*bronze);
 // Fine grid and a few thin curved signal paths, restrained behind visual art.
 const gx=Math.abs(Math.sin(u*Math.PI*(wide?12:8))),gy=Math.abs(Math.sin(v*Math.PI*(wide?4:15)));
 const grid=(gx<.055||gy<.055)?0.035:0;
 out=mix(out,[151,204,238],grid);
 const curves=[.31,.48,.65].map((center,i)=>Math.abs(v-center-.085*Math.sin(2*Math.PI*(u+i*.13))));
 const d=Math.min(...curves);
 const strength=Math.max(0,1-d/(wide?.013:.0035))*(.16+.42*Math.sin(Math.PI*u)**2);
 out=mix(out,[198,168,118],strength);
 return out;
}
export async function writeInstallerArt(directory){
 await mkdir(directory,{recursive:true});
 for(const [name,w,h,wide] of [["header.bmp",150,57,true],["sidebar.bmp",164,314,false]]){
  const bytes=bmp(w,h,(u,v)=>artwork(u,v,wide));
  if(bytes.readUInt32LE(2)!==bytes.length||bytes.readInt32LE(18)!==w||bytes.readInt32LE(22)!==h||bytes.readUInt16LE(28)!==24)throw Error("Invalid installer bitmap");
  await writeFile(join(directory,name),bytes);
 }
}
