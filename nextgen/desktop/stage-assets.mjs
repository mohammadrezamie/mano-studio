import {mkdir,copyFile,readFile,writeFile,rm,cp,readdir} from "node:fs/promises";
import {createHash} from "node:crypto";
import {resolve,dirname,join} from "node:path";
import {fileURLToPath} from "node:url";
import {writeInstallerArt} from "./installer-art.mjs";
import {generateBrandIcons} from "./brand-icons.mjs";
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
await mkdir(notices,{recursive:true});
// Preserve the Rust notice bundle generated from Cargo sources by the release
// workflow. Tauri invokes this staging script again as beforeBuildCommand.
await rm(resolve(notices,"npm"),{recursive:true,force:true});
// If a Rust notice bundle is present, never package it against a different Cargo.lock.
try {
 const rustIndex=JSON.parse(await readFile(resolve(notices,"rust/index.json"),"utf8"));
 const cargoLock=await readFile(resolve(root,"src-tauri/Cargo.lock"));
 const lockHash=createHash("sha256").update(cargoLock.toString("utf8").replace(/\\r\\n/g,"\\n")).digest("hex");
 if(rustIndex.cargo_lock_sha256_lf!==lockHash)throw Error("Rust third-party notice bundle is stale; regenerate it from the current Cargo.lock");
} catch(error) {
 if(error.code!=="ENOENT")throw error;
}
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
// The selected SVG is the only source of the native icon.
await generateBrandIcons(root);

// Generate original installer art during the existing offline staging step.
await writeInstallerArt(resolve(root,"src-tauri/icons"));
