import test from "node:test";
import assert from "node:assert/strict";
import {startUpdateNotifications,notificationCandidate,START_DELAY_MS,CHECK_INTERVAL_MS} from "../src/update-notifications.js";

const status={app_version:"1.0.0",installed_channel:"stable",supported:true,updater_configured:true,package_qualified:true,automatic_checks_enabled:true};
const offer={ok:true,available:true,code:"UPDATE_AVAILABLE",channel:"stable",current_version:"1.0.0",update:{version:"1.0.1"}};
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
 for(const key of ["supported","updater_configured","package_qualified","automatic_checks_enabled","installed_channel"]){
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
 assert.deepEqual(notificationCandidate({...status,installed_channel:"beta",app_version:"1.1.0-beta.1"},{...offer,channel:"beta",current_version:"1.1.0-beta.1",update:{version:"1.1.0-beta.2"}}),{channel:"beta",version:"1.1.0-beta.2"});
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
