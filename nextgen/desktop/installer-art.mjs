// Deterministic 24-bit NSIS artwork using the selected Mano Studio circuit/ALU mark.
// No image libraries, fonts, network or platform-specific renderer required.
import {mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
const clamp=x=>Math.max(0,Math.min(255,Math.round(x)));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function bmp(w,h,pixel,withMark){
 const stride=(w*3+3)&~3,offset=54,buf=Buffer.alloc(offset+stride*h);
 buf.write("BM",0);buf.writeUInt32LE(buf.length,2);buf.writeUInt32LE(offset,10);
 buf.writeUInt32LE(40,14);buf.writeInt32LE(w,18);buf.writeInt32LE(h,22);
 buf.writeUInt16LE(1,26);buf.writeUInt16LE(24,28);buf.writeUInt32LE(stride*h,34);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const [r,g,b]=pixel((x+.5)/w,(y+.5)/h).map(clamp),i=offset+(h-1-y)*stride+x*3;
  buf[i]=b;buf[i+1]=g;buf[i+2]=r;
 }
 // Draw the exact selected Mano circuit/ALU mark as vector primitives.
 // The mark is deliberately compact in the NSIS header and larger in the sidebar.
 if(withMark){
  const scale=Math.min(w,h)*.70/174,ox=withMark==="header"?h*.16:(w-174*scale)/2,oy=withMark==="header"?(h-174*scale)/2:h*.045;
  const px=(x,y)=>[Math.round(ox+x*scale),Math.round(oy+y*scale)];
  const put=(x,y,color)=>{if(x<0||x>=w||y<0||y>=h)return;const i=offset+(h-1-y)*stride+x*3;buf[i]=color[2];buf[i+1]=color[1];buf[i+2]=color[0];};
  const line=(a,b,color,width=1)=>{const [x0,y0]=px(...a),[x1,y1]=px(...b),n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1),rad=Math.max(0,Math.floor(width/2));for(let k=0;k<=n;k++){const x=Math.round(x0+(x1-x0)*k/n),y=Math.round(y0+(y1-y0)*k/n);for(let dy=-rad;dy<=rad;dy++)for(let dx=-rad;dx<=rad;dx++)put(x+dx,y+dy,color);}};
  const rect=(x0,y0,x1,y1,color)=>{const a=px(x0,y0),b=px(x1,y1);for(let y=a[1];y<=b[1];y++)for(let x=a[0];x<=b[0];x++)put(x,y,color);};
  const roundRect=(x0,y0,x1,y1,radius,fill,edge,border=1)=>{
   const a=px(x0,y0),b=px(x1,y1),rr=radius*scale,bw=Math.max(1,border*scale);
   for(let y=a[1];y<=b[1];y++)for(let x=a[0];x<=b[0];x++){
    const cx=Math.max(a[0]+rr,Math.min(b[0]-rr,x)),cy=Math.max(a[1]+rr,Math.min(b[1]-rr,y));
    const distance=Math.hypot(x-cx,y-cy);if(distance>rr)continue;
    const inset=Math.min(x-a[0],b[0]-x,y-a[1],b[1]-y);
    put(x,y,inset<=bw||rr-distance<=bw?edge:fill);
   }
  };
  const pale=[211,225,233],steel=[130,158,175],gold=[198,168,118],goldHi=[240,219,181];
  // Match the selected Graphite Architecture identity: glass tile, two
  // register banks, a gold ALU and the output register.
  roundRect(0,0,174,174,39,[24,36,49],[120,138,153],1.6);
  roundRect(6,6,168,168,33,[24,36,49],[73,91,107],.8);
  roundRect(26,27,71,61,7,[65,88,107],[182,203,214],1.2);
  roundRect(103,27,148,61,7,[65,88,107],[182,203,214],1.2);
  roundRect(57,131,117,159,6,[65,88,107],[182,203,214],1.2);
  line([30,45],[19,45],steel,Math.max(1,scale*4));
  line([19,45],[19,135],steel,Math.max(1,scale*4));
  line([19,135],[35,153],steel,Math.max(1,scale*4));
  line([35,153],[139,153],steel,Math.max(1,scale*4));
  line([139,153],[155,135],steel,Math.max(1,scale*4));
  line([155,135],[155,45],steel,Math.max(1,scale*4));
  line([155,45],[144,45],steel,Math.max(1,scale*4));
  for(const [a,b] of [[[48,46],[75,46]],[[48,53],[75,53]],[[48,60],[75,60]],[[125,46],[152,46]],[[125,53],[152,53]],[[125,60],[152,60]],[[80,149],[120,149]],[[80,157],[120,157]]])line(a,b,pale,Math.max(1,scale*3));
  // Signal routing and the ALU datapath.
  for(const [a,b] of [[[61,68],[61,79]],[[61,79],[79,79]],[[79,79],[79,88]],[[139,68],[139,79]],[[139,79],[121,79]],[[121,79],[121,88]],[[100,123],[100,144]]])line(a,b,steel,Math.max(1,scale*4));
  const poly=[[57,87],[84,87],[100,99],[116,87],[143,87],[126,125],[74,125]];
  const pts=poly.map(p=>px(...p));for(let y=Math.min(...pts.map(p=>p[1]));y<=Math.max(...pts.map(p=>p[1]));y++)for(let x=Math.min(...pts.map(p=>p[0]));x<=Math.max(...pts.map(p=>p[0]));x++){let inside=false;for(let i=0,j=pts.length-1;i<pts.length;j=i++){const [xi,yi]=pts[i],[xj,yj]=pts[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;}if(inside)put(x,y,gold);}
  line([65,92],[83,92],goldHi,Math.max(1,scale*2));line([83,92],[100,105],goldHi,Math.max(1,scale*2));line([100,105],[117,92],goldHi,Math.max(1,scale*2));line([117,92],[135,92],goldHi,Math.max(1,scale*2));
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
  const bytes=bmp(w,h,(u,v)=>artwork(u,v,wide),wide?"header":"sidebar");
  if(bytes.readUInt32LE(2)!==bytes.length||bytes.readInt32LE(18)!==w||bytes.readInt32LE(22)!==h||bytes.readUInt16LE(28)!==24)throw Error("Invalid installer bitmap");
  await writeFile(join(directory,name),bytes);
 }
}
