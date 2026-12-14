import test from "node:test";
import assert from "node:assert/strict";
import {startUpdateNotifications,notificationCandidate,START_DELAY_MS,CHECK_INTERVAL_MS} from "../src/update-notifications.js";
import {readyToCheck,validCheckReply,validOffer,validProgress,manualDownloadGuide} from "../src/update-reply.js";

const status={app_version:"1.0.0",installed_channel:"stable",target:"windows-x86_64-nsis",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:true};
const offer={ok:true,available:true,code:"UPDATE_AVAILABLE",channel:"stable",current_version:"1.0.0",update:{version:"1.0.1",notes:"Release notes",published_at:null,size_bytes:1024,sha256:"a".repeat(64)}};
function harness(overrides={}){
 const calls=[],notices=[],timers=new Map(),storage=new Map();let id=0;
 const stop=startUpdateNotifications({enabled:true,invoke:async(cmd,args)=>{calls.push([cmd,args]);return cmd==="update_center_status"?status:offer;},
 schedule:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},cancel:id=>timers.delete(id),
 readLast:channel=>storage.get(channel)??null,writeLast:(channel,version)=>storage.set(channel,version),
 onAvailable:n=>notices.push(n),visible:()=>true,...overrides});
 return {calls,notices,timers,storage,stop,async tick(){const [id,t]=timers.entries().next().value;timers.delete(id);await t.fn();return t.delay;}};
}
test("offline default and browser preview schedule nothing",()=>{
 for(const args of [{enabled:false},{invoke:undefined}]){
  const h=harness(args);assert.equal(h.timers.size,0);assert.deepEqual(h.calls,[]);h.stop();
 }
});
test("every native capability gate is required before checking the feed",async()=>{
 for(const key of ["supported","updater_configured","package_qualified","automatic_checks_enabled","installed_channel","target","app_version"]){
  const calls=[];const h=harness({invoke:async cmd=>{calls.push(cmd);return {...status,[key]:false};}});
  assert.equal(await h.tick(),START_DELAY_MS);assert.deepEqual(calls,["update_center_status"]);assert.deepEqual(h.notices,[]);h.stop();
 }
});
test("one notice per version and channel, no installation and bounded repeat",async()=>{
 const h=harness();assert.equal(await h.tick(),START_DELAY_MS);assert.deepEqual(h.notices,[{channel:"stable",version:"1.0.1"}]);
 assert.equal(await h.tick(),CHECK_INTERVAL_MS);assert.equal(h.notices.length,1);assert.deepEqual(h.calls.map(x=>x[0]),["update_center_status","check_for_update","update_center_status","check_for_update"]);h.stop();assert.equal(h.timers.size,0);
});
test("channel and current-version mismatch or malformed result is rejected",()=>{
 for(const result of [{...offer,channel:"beta"},{...offer,current_version:"0.9.9"},{...offer,available:false},{...offer,update:{version:"1.0.1-beta.1"}},{...offer,update:{version:"javascript:alert(1)"}},{...offer,update:{version:"1.0.0"}}])assert.equal(notificationCandidate(status,result),null);
 assert.deepEqual(notificationCandidate({...status,installed_channel:"beta",app_version:"1.1.0-beta.1"},{...offer,channel:"beta",current_version:"1.1.0-beta.1",update:{...offer.update,version:"1.1.0-beta.2"}}),{channel:"beta",version:"1.1.0-beta.2"});
});
test("hidden window skips calls, offline failure schedules retry",async()=>{
 const h=harness({visible:()=>false});await h.tick();assert.deepEqual(h.calls,[]);h.stop();
 const f=harness({invoke:async()=>{throw Error("offline");}});await f.tick();assert.deepEqual(f.notices,[]);assert.equal([...f.timers.values()][0].delay,CHECK_INTERVAL_MS);f.stop();
});
test("disable during pending check discards stale response and stops timer",async()=>{
 let resolve,begin;const started=new Promise(r=>begin=r);
 const h=harness({invoke:async cmd=>{if(cmd==="update_center_status")return status;return new Promise(r=>{resolve=r;begin();});}});
 const pending=h.tick();await started;h.stop();resolve(offer);await pending;assert.deepEqual(h.notices,[]);assert.equal(h.timers.size,0);
});
test("persisted notification is not replayed after restart",async()=>{
 const h=harness({readLast:()=>"1.0.1"});await h.tick();assert.deepEqual(h.notices,[]);h.stop();
});

test("closing and reopening a dialog does not reset the automatic check budget",async()=>{
 let next=0;const shared={now:()=>1000,readNextCheck:()=>next,writeNextCheck:value=>{next=value;}};
 const h=harness(shared);await h.tick();assert.equal(h.calls.length,2);h.stop();
 const resumed=harness(shared);assert.equal([...resumed.timers.values()][0].delay,CHECK_INTERVAL_MS);await resumed.tick();assert.deepEqual(resumed.calls,[]);resumed.stop();
});

test("manual and automatic checks share strict monotonic version and full offer validation",()=>{
 const valid=offer.update;
 for(const version of ["0.9.9","1.0.0","1.0.0-beta.2","01.0.2","1.0.1+build","18446744073709551616.0.0"]){
  const reply={...offer,update:{...valid,version}};
  assert.equal(validCheckReply(status,reply),false,version);
  assert.equal(notificationCandidate(status,reply),null,version);
 }
 for(const change of [{size_bytes:0},{size_bytes:512*1024*1024+1},{size_bytes:1.5},{sha256:"bad"},{notes:null},{published_at:42}]){
  const reply={...offer,update:{...valid,...change}};
  assert.equal(validCheckReply(status,reply),false);
  assert.equal(notificationCandidate(status,reply),null);
 }
 assert.equal(validOffer({...valid,version:"1.10.0"},"stable","1.9.9"),true);
 assert.equal(validOffer({...valid,version:"1.9.9"},"stable","1.10.0"),false);
 assert.equal(validOffer({...valid,version:"1.1.0-beta.10"},"beta","1.1.0-beta.9"),true);
 assert.equal(validOffer({...valid,version:"1.1.0-beta.9"},"beta","1.1.0-beta.10"),false);
 assert.equal(validOffer({...valid,version:"1.2.0-beta.1"},"beta","1.1.9-beta.100"),true);
 for(const target of ["portable","linux",null,undefined])assert.equal(readyToCheck({...status,target},"stable"),false);
 assert.equal(validCheckReply(status,{...offer,available:false,code:"UP_TO_DATE",update:null}),true);
 assert.equal(validCheckReply(status,{...offer,available:false,code:"UP_TO_DATE"}),false);
});
test("progress must describe the active exact-size candidate and complete verified phases",()=>{
 const p={phase:"download",downloaded:512,total:1024};
 assert.equal(validProgress(p,1024),true);
 assert.equal(validProgress(p,null),false);
 for(const change of [{total:2048},{downloaded:-1},{downloaded:1025},{downloaded:0.5},{phase:"other"},{phase:"verifying"},{phase:"installing"}]){
  assert.equal(validProgress({...p,...change},1024),false);
 }
 assert.equal(validProgress({...p,phase:"verifying",downloaded:1024},1024),true);
 assert.equal(validProgress({...p,phase:"installing",downloaded:1024},1024),true);
});

test("manual guide is fixed, installed-channel only and never a download offer",()=>{
 const url="https://github.com/mohammadrezamie/mano-studio/blob/main/docs/DOWNLOADS.md";
 assert.equal(manualDownloadGuide(status),null);
 for(const gate of ["updater_configured","package_qualified"]){
  const disabled={...status,[gate]:false,external_url:"https://invalid.example/"};
  assert.deepEqual(manualDownloadGuide(disabled),{channel:"stable",url});
  assert.equal(readyToCheck(disabled,"stable"),false);
 }
 assert.deepEqual(manualDownloadGuide({...status,installed_channel:"beta",app_version:"1.1.0-beta.3",package_qualified:false}),{channel:"beta",url});
 for(const bad of [null,{}, {...status,supported:false}, {...status,target:"portable"}, {...status,installed_channel:"preview"}, {...status,installed_channel:"beta"}, {...status,app_version:"1.0.0\n"}])assert.equal(manualDownloadGuide(bad),null);
});
test("frontend version range matches native unsigned 32-bit components",()=>{
 for(const version of ["4294967296.0.0","1.4294967296.0","1.0.4294967296","1.0.1\n"])assert.equal(validOffer({...offer.update,version},"stable","1.0.0"),false);
 assert.equal(validOffer({...offer.update,version:"4294967295.0.0"},"stable","1.0.0"),true);
 assert.equal(validOffer({...offer.update,version:"1.1.0-beta.4294967296"},"beta","1.1.0-beta.1"),false);
 assert.equal(validOffer({...offer.update,version:"1.1.0-beta.4294967295"},"beta","1.1.0-beta.1"),true);
});
