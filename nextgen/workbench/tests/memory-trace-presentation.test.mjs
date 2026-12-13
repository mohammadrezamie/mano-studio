import test from "node:test";
import assert from "node:assert/strict";
import {cacheAddressFields,pagingAddressFields,ratio} from "../src/memory-trace-presentation.js";

test("all 4096 cache address/mapping combinations reconstruct the exact 10-bit word address",()=>{
 for(const ways of [1,2,4,8])for(let a=0;a<1024;a++){
  const fields=cacheAddressFields(a,ways);
  assert.equal(fields.tag+fields.set+fields.offset,fields.address);
  assert.equal(parseInt(fields.address,2),a);
  assert.equal(fields.set.length,Math.log2(8/ways));
  assert.equal(fields.offset.length,2);
 }
 assert.deepEqual(cacheAddressFields(0x3ff,1),{tag:"11111",set:"111",offset:"11",address:"1111111111"});
 assert.deepEqual(cacheAddressFields(0x3ff,8),{tag:"11111111",set:"",offset:"11",address:"1111111111"});
});
test("all 1024 page/frame combinations preserve the offset and physical frame",()=>{
 for(let a=0;a<256;a++)for(let f=0;f<4;f++){
  const fields=pagingAddressFields(a,f);
  assert.equal(parseInt(fields.vpn+fields.offset,2),a);
  assert.equal(fields.frame+fields.offset,fields.physical);
  assert.equal(parseInt(fields.physical,2),16*f+a%16);
 }
});
test("rates and addresses fail closed outside the model domain",()=>{
 for(const a of [-1,1024,0.5,NaN,null,"0"])assert.equal(cacheAddressFields(a,1),null);
 for(const w of [0,3,16,"1"])assert.equal(cacheAddressFields(0,w),null);
 for(const a of [-1,256,0.5,null])assert.equal(pagingAddressFields(a,0),null);
 for(const f of [-1,4,1.5,null])assert.equal(pagingAddressFields(0,f),null);
 for(const [n,d] of [[0,0],[-1,1],[2,1],[1,257],[1.5,2],["1",2]])assert.equal(ratio(n,d),null);
 assert.equal(ratio(0,1),0);assert.equal(ratio(1,1),1);assert.equal(ratio(1,4),.25);
});
