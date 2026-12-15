// Read-only evidence classifier. Recognition is not approval.
export function classifyTerms(text){
 const plain=String(text??"").replace(/\u00a0/g," ").replace(/\s+/g," ").trim();
 const start=plain.search(/MICROSOFT SOFTWARE LICENSE TERMS/i),content=start>=0?plain.slice(start):plain;
 const flags={heading:start>=0,runtime:/MICROSOFT EDGE WEBVIEW2 RUNTIME/i.test(content),fixed:/MICROSOFT EDGE WEBVIEW2 RUNTIME\s*\(\s*FIXED VERSION\s*\)/i.test(content),distributable:/DISTRIBUTABLE CODE/i.test(content),notice:/REQUIRED NOTICES TO END USERS/i.test(content),smartScreen:/SmartScreen/i.test(content)};
 return {flags,recognized:flags.heading&&flags.runtime&&!flags.fixed&&flags.distributable&&flags.notice,plausible:flags.heading||flags.runtime&&flags.distributable};
}
export function officialOrigin(address){
 try{const u=new URL(address);return u.protocol==="https:"&&/(^|\.)microsoft(?:edge)?\.com$/i.test(u.hostname)&&!u.username&&!u.password;}catch{return false;}
}
export function blockDownload(address,method){
 try{const u=new URL(address);return !["GET","HEAD","OPTIONS"].includes(method)||u.protocol!=="https:"||/\.(exe|msi|cab|zip|msix|msixbundle|appx)(?:$|\/)/i.test(u.pathname)||/^(go\.microsoft\.com|msedge\.api\.cdp\.microsoft\.com)$/i.test(u.hostname)||/(^|\.)(download\.microsoft\.com|delivery\.mp\.microsoft\.com|windowsupdate\.com)$/i.test(u.hostname);}catch{return true;}
}
