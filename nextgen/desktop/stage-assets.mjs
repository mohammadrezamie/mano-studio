import {mkdir,copyFile,readFile,writeFile,rm} from "node:fs/promises";
import {resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
const root=dirname(fileURLToPath(import.meta.url)),dist=resolve(root,"dist");
await rm(dist,{recursive:true,force:true});
for(const name of ["index.html","style.css","app.mjs","engine.mjs","vendor/logicflow/wire-path.mjs","vendor/logicflow/LICENSE"]){
 const target=resolve(dist,name);
 await mkdir(dirname(target),{recursive:true});
 await copyFile(resolve(root,"../prototype",name),target);
}
// Only acknowledge native smoke readiness after the real model and DOM have rendered.
await writeFile(resolve(dist,"desktop-ready.mjs"),'const result=document.querySelector("#result"); const observer=new MutationObserver(ready); function ready(){if(result?.dataset.engine==="rust" && result.textContent.includes("SUM = 0") && result.textContent.includes("CARRY = 0") && document.querySelectorAll(".wire").length===6){observer.disconnect();window.__TAURI__?.core.invoke("frontend_ready").catch(console.error);}} observer.observe(result,{attributes:true,childList:true,subtree:true});ready();\n');
const index=resolve(dist,"index.html");
await writeFile(index,(await readFile(index,"utf8")).replace("</body>",'<script type="module" src="desktop-ready.mjs"></script></body>'));
// Original generated 32x32 icon for this packaging-only preview, not final brand art.
const w=32,h=32,maskStride=4,bytes=40+w*h*4+maskStride*h;
const dib=Buffer.alloc(bytes);dib.writeUInt32LE(40,0);dib.writeInt32LE(w,4);dib.writeInt32LE(h*2,8);dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14);dib.writeUInt32LE(w*h*4,20);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=40+(y*w+x)*4;let mark=(x>=6&&x<=9||x>=22&&x<=25||Math.abs(x-15.5)+Math.abs(y-18)<4)&&y>=7&&y<=24;dib[i]=mark?216:60;dib[i+1]=mark?230:40;dib[i+2]=mark?120:24;dib[i+3]=255;}
const hdr=Buffer.alloc(22);hdr.writeUInt16LE(1,2);hdr.writeUInt16LE(1,4);hdr[6]=w;hdr[7]=h;hdr.writeUInt16LE(1,10);hdr.writeUInt16LE(32,12);hdr.writeUInt32LE(bytes,14);hdr.writeUInt32LE(22,18);
await mkdir(resolve(root,"src-tauri/icons"),{recursive:true});await writeFile(resolve(root,"src-tauri/icons/icon.ico"),Buffer.concat([hdr,dib]));
