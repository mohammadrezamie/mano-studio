// Test-only CDP client for the exact installed WebView2 application.
// No storage writes or app source modifications; all changes use visible controls.
import {chromium} from "playwright";
import assert from "node:assert/strict";
const [port,mode]=process.argv.slice(2);
assert.match(port??"",/^\d{1,5}$/);assert.ok(+port>0&&+port<65536);
const defaults={lang:"en",theme:"dark",reduce:"false",motion:"true"};
const stable={lang:"en",theme:"dark",reduce:"true",motion:"true"};
const beta={lang:"fa",theme:"light",reduce:"false",motion:"false"};
const cases={
 "seed-stable":{before:defaults,after:stable,seed:true},
 "check-stable":{before:stable},
 "seed-beta":{before:defaults,after:beta,seed:true},
 "check-beta":{before:beta}
};
assert.ok(Object.hasOwn(cases,mode),"unknown test phase");
const spec=cases[mode];let browser;
try{
 const deadline=Date.now()+45000;
 while(!browser&&Date.now()<deadline){
  try{browser=await chromium.connectOverCDP("http://127.0.0.1:"+port,{timeout:2500});}
  catch{await new Promise(r=>setTimeout(r,500));}
 }
 assert.ok(browser,"installed WebView2 debugging endpoint unavailable");
 let page;
 while(!page&&Date.now()<deadline){
  for(const p of browser.contexts().flatMap(c=>c.pages())){
   if(await p.locator('[data-workbench="react"]').count().catch(()=>0)){page=p;break;}
  }
  if(!page)await new Promise(r=>setTimeout(r,300));
 }
 assert.ok(page,"installed workbench not found");
 await page.getByTestId("startup-splash").waitFor({state:"hidden",timeout:20000});
 const skip=page.getByTestId("startup-tour-skip");
 if(spec.seed){await skip.waitFor({state:"visible",timeout:10000});await skip.click();}
 else assert.equal(await skip.count(),0,"onboarding unexpectedly returned");
 async function check(expected){
  await page.waitForFunction(e=>{
   const d=document.documentElement;
   return d.lang===e.lang&&d.dir===(e.lang==="fa"?"rtl":"ltr")&&d.dataset.theme===e.theme&&d.dataset.reduce===e.reduce&&d.dataset.motion===e.motion&&localStorage.getItem("mano.tour")==="done"&&Object.entries(e).every(([k,v])=>localStorage.getItem("mano."+k)===v);
  },expected,{timeout:10000});
  assert.equal(await page.locator('[role="dialog"]').count(),0);
 }
 await check(spec.before);
 if(spec.seed){
  await page.getByRole("button",{name:"Settings",exact:true}).first().click();
  const dialog=page.locator('[role="dialog"]');await dialog.waitFor();
  if(spec.after.lang==="fa")await dialog.getByRole("button",{name:"فارسی",exact:true}).click();
  await dialog.getByRole("button",{name:spec.after.lang==="fa"?(spec.after.theme==="light"?"روشن":"تیره"):(spec.after.theme==="light"?"Light":"Dark"),exact:true}).click();
  await dialog.getByTestId("reduce-toggle").setChecked(spec.after.reduce==="true");
  await dialog.getByTestId("motion-toggle").setChecked(spec.after.motion==="true");
  await dialog.getByRole("button",{name:spec.after.lang==="fa"?"پایان":"Finish",exact:true}).click();
  await check(spec.after);
 }
 console.log(JSON.stringify({phase:mode,observed:spec.after??spec.before,passed:true}));
 // Do not close the WebView browser through CDP; the launcher closes the app
 // normally and waits for the process so storage can flush.
 process.exit(0);
}catch(error){console.error(String(error));process.exit(1);}
