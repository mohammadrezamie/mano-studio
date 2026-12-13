import test from "node:test";
import assert from "node:assert/strict";
import {readAgreement,storeAgreement,agreementKey,nativeAgreementContext} from "../src/evergreen-agreement.js";
test("review state requires exact full text and separates channels",()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(readAgreement(storage,"stable","terms"),false);
 assert.equal(storeAgreement(storage,"stable","terms"),true);
 assert.equal(readAgreement(storage,"stable","terms"),true);
 assert.equal(readAgreement(storage,"stable","terms changed"),false);
 assert.equal(readAgreement(storage,"beta","terms"),false);
 assert.equal(storeAgreement(storage,"beta","terms changed"),true);
 assert.equal(readAgreement(storage,"stable","terms"),true);
 assert.equal(storeAgreement(storage,"stable",""),false);
 assert.throws(()=>agreementKey("preview"));
});
test("storage failure or nonpersistent write fails closed",()=>{
 const deny={getItem(){throw Error("denied")},setItem(){throw Error("denied")}};
 assert.equal(readAgreement(deny,"stable","terms"),false);
 assert.equal(storeAgreement(deny,"stable","terms"),false);
 assert.equal(storeAgreement({getItem:()=>null,setItem(){} },"stable","terms"),false);
});
test("ordinary browser and spoofed origin are not native contexts",()=>{
 for(const [n,p,h] of [[true,"http:","tauri.localhost"],[true,"https:","tauri.localhost"],[true,"tauri:","localhost"]])assert.equal(nativeAgreementContext(n,p,h),true);
 for(const [n,p,h] of [[false,"http:","tauri.localhost"],[true,"http:","127.0.0.1"],[true,"http:","tauri.localhost.example"],[true,"file:",""]])assert.equal(nativeAgreementContext(n,p,h),false);
});
