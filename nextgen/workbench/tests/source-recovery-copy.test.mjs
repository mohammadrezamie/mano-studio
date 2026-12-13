import test from "node:test";
import assert from "node:assert/strict";
import {RECOVERY_LIMIT,recoveryKey,recoveryBytes,createRecoveryCopy,decodeRecoveryCopy,readRecoveryCopy,changeRecoveryCopy,sameRecoverySource} from "../src/source-recovery-copy.js";
const modes=["auto","timed"],draft={source:"AC ← 0\n; فارسی 🔬\n?",mode:"timed",sourceName:"درس.rtl"};
function memory(){
 const data=new Map();
 return {data,getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
}
test("Exact incomplete Unicode source, mode, filename and local kind round trip",()=>{
 const copy=createRecoveryCopy("rtl",draft,modes,123);
 assert.deepEqual(decodeRecoveryCopy(JSON.stringify(copy),"rtl",modes),copy);
 assert.equal(sameRecoverySource(copy,draft),true);
 assert.equal(recoveryBytes("A←🔬"),8);
 assert.equal(recoveryBytes("\ud800"),3);
 assert.equal(recoveryBytes("a".repeat(RECOVERY_LIMIT)),RECOVERY_LIMIT);
 assert.equal(createRecoveryCopy("rtl",{...draft,source:"é".repeat(RECOVERY_LIMIT/2)},modes,0).source.length,RECOVERY_LIMIT/2);
 assert.equal(createRecoveryCopy("rtl",{...draft,source:"é".repeat(RECOVERY_LIMIT/2)+"a"},modes,0),null);
 assert.equal(createRecoveryCopy("rtl",{...draft,source:""},modes,0).source,"");
 assert.equal(createRecoveryCopy("cpu",{source:"HLT",mode:128,sourceName:""},[32,128],0).mode,128);
});
test("Reject unrelated kind, malformed schema, modes, paths, huge data and dates",()=>{
 const copy=createRecoveryCopy("rtl",draft,modes,123);
 for(const bad of [{...copy,version:2},{...copy,kind:"asm"},{...copy,mode:"unknown"},{...copy,source:0},{...copy,sourceName:"a/b.rtl"},{...copy,sourceName:"a\\b"},{...copy,sourceName:".."},{...copy,sourceName:"\0"},{...copy,savedAt:-1},{...copy,savedAt:8640000000000001},{...copy,extra:true}]){
  assert.equal(decodeRecoveryCopy(JSON.stringify(bad),"rtl",modes),null);
 }
 for(const bad of [null,"", "{", "[]","null"," ".repeat(7*RECOVERY_LIMIT)])assert.equal(decodeRecoveryCopy(bad,"rtl",modes),null);
 assert.throws(()=>recoveryKey("other"));
 const raw=JSON.stringify(copy);
 assert.equal(decodeRecoveryCopy(" "+raw,"rtl",modes),null);
 assert.equal(decodeRecoveryCopy(raw.replace('"version":1','"version":1,"version":1'),"rtl",modes),null);
});
test("Explicit compare-before-change, independent kinds and corrupt data not overwritten",()=>{
 const storage=memory(),key=recoveryKey("rtl"),copy=createRecoveryCopy("rtl",draft,modes,1);
 assert.equal(readRecoveryCopy(storage,"rtl",modes).status,"missing");
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,null,copy),"ok");
 const saved=readRecoveryCopy(storage,"rtl",modes);
 assert.equal(saved.status,"ready");
 assert.equal(readRecoveryCopy(storage,"asm",modes).status,"missing");
 const newer=createRecoveryCopy("rtl",{...draft,source:"S ← 0"},modes,2);
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,null,newer),"conflict");
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,saved.raw,newer),"ok");
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,saved.raw,null),"conflict");
 assert.equal(readRecoveryCopy(storage,"rtl",modes).copy.source,"S ← 0");
 storage.setItem(key,"broken");
 assert.equal(readRecoveryCopy(storage,"rtl",modes).status,"invalid");
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,"broken",copy),"invalid");
 assert.equal(storage.getItem(key),"broken");
 assert.equal(changeRecoveryCopy(storage,"rtl",modes,"broken",null),"ok");
 assert.equal(readRecoveryCopy(storage,"rtl",modes).status,"missing");
});
test("Quota and read failures retain old copy and never claim success",()=>{
 const storage=memory(),copy=createRecoveryCopy("rtl",draft,modes,1);
 changeRecoveryCopy(storage,"rtl",modes,null,copy);
 const before=storage.getItem(recoveryKey("rtl"));
 const deny={...storage,setItem(){throw Error("quota")},removeItem(){throw Error("denied")}};
 assert.equal(changeRecoveryCopy(deny,"rtl",modes,before,{...copy,source:"new"}),"unavailable");
 assert.equal(changeRecoveryCopy(deny,"rtl",modes,before,null),"unavailable");
 assert.equal(storage.getItem(recoveryKey("rtl")),before);
 assert.equal(readRecoveryCopy({getItem(){throw Error("denied")}},"rtl",modes).status,"unavailable");
 assert.equal(changeRecoveryCopy({...storage,setItem(){} },"rtl",modes,before,{...copy,source:"new"}),"unavailable");
});
