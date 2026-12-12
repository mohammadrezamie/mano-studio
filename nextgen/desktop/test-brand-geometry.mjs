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
 const fixtures=[[0,0,null],[68,34,[189,208,221]],[72,90,[228,240,248]],[100,82,[17,37,60]],[141,35,[131,213,237]],[153,110,[37,69,97]],[60,64,[17,37,60]]];
 for(const [x,y,expected] of fixtures)assert.deepEqual(brandPixel(x,y),expected);
 for(let y=0;y<200;y++)for(let x=0;x<200;x++){const p=brandPixel(x+.5,y+.5);assert.ok(p===null||p.length===3&&p.every(v=>Number.isInteger(v)&&v>=0&&v<=255));}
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
