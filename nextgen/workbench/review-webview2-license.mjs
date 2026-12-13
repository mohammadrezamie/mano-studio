// Read-only capture of the first-party license dialog. No acceptance or installer download.
import {chromium} from "playwright";
import {createHash} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
const url="https://developer.microsoft.com/en-us/microsoft-edge/webview2/";
const sha=b=>createHash("sha256").update(b).digest("hex");
const out=new URL("./official-license-evidence/",import.meta.url);
await mkdir(out,{recursive:true});
const browser=await chromium.launch();
let page;
const report={schema:1,source:url,phase:"open",official_terms_observed:false,acceptance_clicked:false,installer_downloaded:false,publication_approved:false};
try{
 const context=await browser.newContext({locale:"en-US",acceptDownloads:false});
 let downloads=0;
 await context.route("**/*",route=>{
  const u=new URL(route.request().url());
  if(/\.(exe|msi|cab|zip)(?:$|\/)/i.test(u.pathname)||/^(go\.microsoft\.com|msedge\.api\.cdp\.microsoft\.com)$/i.test(u.hostname))return route.abort();
  return route.continue();
 });
 page=await context.newPage();
 page.on("download",d=>{downloads++;void d.cancel().catch(()=>{});});
 await page.goto(url,{waitUntil:"domcontentloaded",timeout:60000});
 if(new URL(page.url()).hostname!=="developer.microsoft.com")throw Error("Unexpected initial origin");
 await page.getByText("Evergreen Standalone Installer",{exact:true}).waitFor({timeout:30000});
 // The official page contains other architecture controls. Find the exact visible
 // x64 text within the nearest exclusive Evergreen Standalone Installer card.
 // Never select by an unscoped ordinal or click an acceptance control.
 const candidates=page.getByText("x64",{exact:true}).filter({visible:true});
 const matches=[];
 report.visible_x64_count=await candidates.count();
 for(let i=0;i<report.visible_x64_count;i++){
  const info=await candidates.nth(i).evaluate(el=>{
   const action=el.closest("button,a,[role=button],[role=link]");
   if(!action)return null;
   const label=(action.innerText||"").trim();
   if(label!=="x64"||action.hasAttribute("download"))return null;
   let p=action;
   for(let depth=0;depth<10&&p;depth++,p=p.parentElement){
    const t=(p.innerText||"").trim();
    if(/Evergreen Standalone Installer/i.test(t)){
     if(/Fixed Version|Evergreen Bootstrapper/i.test(t))return null;
     if(!/x86/i.test(t)||!/ARM64/i.test(t)||!/offline/i.test(t))return null;
     return {depth,tag:action.tagName,label,context:t.slice(0,600)};
    }
   }
   return null;
  });
  if(info)matches.push({index:i,...info});
 }
 report.standalone_matches=matches;
 if(matches.length!==1)throw Error("Exclusive standalone x64 control not established");
 const target=candidates.nth(matches[0].index);
 report.phase="open-terms-only";
 await target.click({timeout:15000});
 // Only the architecture selection is activated. Never click any further button.
 let result;
 for(let i=0;i<40;i++){
  const frames=page.frames();
  for(const frame of frames){
   const address=frame.url();
   let host;try{host=new URL(address).hostname;}catch{continue;}
   if(!/(^|\.)microsoft\.com$/i.test(host)&&!/(^|\.)microsoftedge\.com$/i.test(host))continue;
   const body=await frame.locator("body").innerText({timeout:3000}).catch(()=>"");
   const marker=body.search(/MICROSOFT SOFTWARE LICENSE TERMS/i);
   if(marker<0)continue;
   const content=body.slice(marker);
   if(!/MICROSOFT EDGE WEBVIEW2 RUNTIME/i.test(content)||/MICROSOFT EDGE WEBVIEW2 RUNTIME\s*\(FIXED VERSION\)/i.test(content)||!/DISTRIBUTABLE CODE/i.test(content)||!/REQUIRED NOTICES TO END USERS/i.test(content))continue;
   result={address,content};break;
  }
  if(result)break;
  await page.waitForTimeout(500);
 }
 if(downloads)throw Error("Unexpected download attempted");
 if(!result)throw Error("Current official Evergreen terms not observed");
 if(result.content.length>100000)throw Error("Unexpected terms size");
 // Preserve a digest and section checks; exact text is a short-lived review artifact, not committed to the repository.
 const bytes=Buffer.from(result.content,"utf8");
 await writeFile(new URL("official-dialog-text.txt",out),bytes);
 report.phase="observed";report.official_terms_observed=true;
 report.terms_frame_url=result.address;report.capture_sha256=sha(bytes);report.capture_bytes=bytes.length;
 report.distributable_code_section=/DISTRIBUTABLE CODE/i.test(result.content);
 report.required_notice_section=/REQUIRED NOTICES TO END USERS/i.test(result.content);
 report.smart_screen_reference=/SmartScreen/i.test(result.content);
 report.review_required=true;
}catch(e){
 report.error=String(e.message).slice(0,500);process.exitCode=1;
}finally{
 await writeFile(new URL("report.json",out),JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify(report,null,2));await browser.close();
}
