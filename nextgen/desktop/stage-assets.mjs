import {mkdir,copyFile,readFile,writeFile,rm,cp,readdir} from "node:fs/promises";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {writeInstallerArt} from "./installer-art.mjs";
const root=dirname(fileURLToPath(import.meta.url)),dist=resolve(root,"dist"),workbench=resolve(root,"../workbench");
const built=resolve(workbench,"dist");
await readFile(resolve(built,"index.html"),"utf8"); // fail closed: do not fall back to the old prototype
await rm(dist,{recursive:true,force:true});
await cp(built,dist,{recursive:true});
const index=resolve(dist,"index.html");
const html=await readFile(index,"utf8");
if(!html.includes("</body>"))throw Error("Workbench entry is missing body");
await writeFile(index,html.replace("</body>",'<script type="module" src="./desktop-ready.mjs"></script></body>'));
await copyFile(resolve(root,"desktop-ready.mjs"),resolve(dist,"desktop-ready.mjs"));

// Preserve notices from every resolved production npm package, plus adopted source.
const notices=resolve(root,"src-tauri/notices");
await rm(notices,{recursive:true,force:true});
await mkdir(notices,{recursive:true});
const lock=JSON.parse(await readFile(resolve(workbench,"package-lock.json"),"utf8"));
const inventory=[];
for(const [path,meta] of Object.entries(lock.packages)){
 if(!path||meta.dev===true)continue;
 if(!path.startsWith("node_modules/")||path.split("/").includes(".."))throw Error("Unexpected lock path: "+path);
 const dir=resolve(workbench,path);
 const manifest=JSON.parse(await readFile(join(dir,"package.json"),"utf8"));
 const licenseFiles=(await readdir(dir,{withFileTypes:true})).filter(f=>f.isFile()&&/^(license|licence|copying|notice)([._-].*)?$/i.test(f.name));
 if(!licenseFiles.some(f=>/^(license|licence|copying)/i.test(f.name)))throw Error("Missing license file: "+manifest.name);
 const target=resolve(notices,"npm",path);
 await mkdir(target,{recursive:true});
 for(const f of licenseFiles)await copyFile(join(dir,f.name),join(target,f.name));
 inventory.push({name:manifest.name,version:manifest.version,license:manifest.license,files:licenseFiles.map(f=>f.name),path});
}
await copyFile(resolve(root,"../prototype/vendor/logicflow/LICENSE"),resolve(notices,"LogicFlow-LICENSE.txt"));
await copyFile(resolve(root,"../../LICENSE"),resolve(notices,"Mano-Studio-LICENSE.txt"));
await writeFile(resolve(notices,"adopted-source.txt"),"LogicFlow wirePath, MIT, commit 79a81cf3c2c6b0dd5e7579097b18b13db35a605c, shared/renderer/wire-path.js\nhttps://github.com/HybridzDynamics/logicflow/blob/79a81cf3c2c6b0dd5e7579097b18b13db35a605c/shared/renderer/wire-path.js\n");
await writeFile(resolve(notices,"npm-production-inventory.json"),JSON.stringify(inventory,null,2)+"\n");
// These are frontend notices only, not a complete native redistribution clearance.
// Original generated 32x32 icon for this packaging-only preview, not final brand art.
const w=32,h=32,maskStride=4,bytes=40+w*h*4+maskStride*h;
const dib=Buffer.alloc(bytes);dib.writeUInt32LE(40,0);dib.writeInt32LE(w,4);dib.writeInt32LE(h*2,8);dib.writeUInt16LE(1,12);dib.writeUInt16LE(32,14);dib.writeUInt32LE(w*h*4,20);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){let i=40+(y*w+x)*4;let mark=(x>=6&&x<=9||x>=22&&x<=25||Math.abs(x-15.5)+Math.abs(y-18)<4)&&y>=7&&y<=24;dib[i]=mark?216:60;dib[i+1]=mark?230:40;dib[i+2]=mark?120:24;dib[i+3]=255;}
const hdr=Buffer.alloc(22);hdr.writeUInt16LE(1,2);hdr.writeUInt16LE(1,4);hdr[6]=w;hdr[7]=h;hdr.writeUInt16LE(1,10);hdr.writeUInt16LE(32,12);hdr.writeUInt32LE(bytes,14);hdr.writeUInt32LE(22,18);
await mkdir(resolve(root,"src-tauri/icons"),{recursive:true});await writeFile(resolve(root,"src-tauri/icons/icon.ico"),Buffer.concat([hdr,dib]));

// Generate original installer art during the existing offline staging step.
await writeInstallerArt(resolve(root,"src-tauri/icons"));
