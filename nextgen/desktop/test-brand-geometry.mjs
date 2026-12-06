import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {brandSvg,brandPixel} from "./brand-geometry.mjs";
import {writeInstallerArt} from "./installer-art.mjs";
const source=fileURLToPath(new URL("../workbench/src/brand.svg",import.meta.url));
test("app SVG and installer share exact geometry",async()=>{
 assert.equal((await readFile(source,"utf8")).replace(/\r\n/g,"\n"),brandSvg());
 assert.equal(brandPixel(0,0),null);
 assert.deepEqual(brandPixel(69,30),[131,148,159]);
 assert.deepEqual(brandPixel(75,85),[227,233,235]);
 assert.deepEqual(brandPixel(100,75),[16,24,32]);
 assert.deepEqual(brandPixel(170.41,60.97),[101,184,192]);
});
test("deterministic installer header/sidebar, reject stale source",async()=>{
 const root=await mkdtemp(join(tmpdir(),"mano-brand-"));
 try{
  await writeInstallerArt(root,source);
  const first=await Promise.all(["header.bmp","sidebar.bmp"].map(f=>readFile(join(root,f))));
  await writeInstallerArt(root,source);
  const second=await Promise.all(["header.bmp","sidebar.bmp"].map(f=>readFile(join(root,f))));
  assert.deepEqual(first,second);
  for(const [i,w,h] of [[0,150,57],[1,164,314]]){
   assert.equal(first[i].toString("ascii",0,2),"BM");
   assert.equal(first[i].readInt32LE(18),w);
   assert.equal(first[i].readInt32LE(22),h);
  }
  const bad=join(root,"bad.svg");
  await writeFile(bad,"<svg/>");
  await assert.rejects(writeInstallerArt(root,bad),/geometry differ/);
 }finally{await rm(root,{recursive:true,force:true});}
});
