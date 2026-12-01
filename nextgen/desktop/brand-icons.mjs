// Build-time only: derive the native icon from the approved vector.
import {spawnSync} from "node:child_process";
import {mkdir,readFile,rm,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {createHash} from "node:crypto";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
export function verifyIcon(bytes){
 if(bytes.length<6||bytes.readUInt16LE(0)!==0||bytes.readUInt16LE(2)!==1)throw Error("Invalid ICO header");
 const count=bytes.readUInt16LE(4),end=6+16*count,sizes=new Set();
 if(count<6||end>bytes.length)throw Error("Invalid ICO directory");
 for(let i=0;i<count;i++){
  const p=6+16*i,w=bytes[p]||256,h=bytes[p+1]||256;
  const length=bytes.readUInt32LE(p+8),offset=bytes.readUInt32LE(p+12);
  if(w!==h||!length||offset<end||offset+length>bytes.length)throw Error("Invalid ICO image entry");
  sizes.add(w);
 }
 for(const size of [16,24,32,48,64,256])if(!sizes.has(size))throw Error("Missing ICO size "+size);
 return [...sizes].sort((a,b)=>a-b);
}
export async function generateBrandIcons(root){
 const source=join(root,"../workbench/src/brand.svg"),dir=join(root,"src-tauri/icons"),ico=join(dir,"icon.ico");
 await mkdir(dir,{recursive:true});
 // Remove stale placeholder so failed generation cannot masquerade as success.
 await rm(ico,{force:true});
 // Fixed relative arguments only. Windows npx is a .cmd shim.
 const run=spawnSync("npx",["--yes","@tauri-apps/cli@2.12.6","icon","../workbench/src/brand.svg","--output","src-tauri/icons"],{cwd:root,stdio:"inherit",shell:process.platform==="win32"});
 if(run.error||run.status!==0)throw Error("Brand icon generation failed: "+(run.error?.message??run.status));
 const bytes=await readFile(ico),sizes=verifyIcon(bytes);
 await writeFile(join(dir,"brand-icon-evidence.json"),JSON.stringify({source:"nextgen/workbench/src/brand.svg",generator:"@tauri-apps/cli@2.12.6",sourceSha256:sha(await readFile(source)),icoSha256:sha(bytes),sizes},null,2)+"\n");
}
