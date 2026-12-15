import test from "node:test";
import assert from "node:assert/strict";
import {classifyTerms,officialOrigin,blockDownload} from "./review-webview2-terms.js";
const text="MICROSOFT SOFTWARE LICENSE TERMS\nMICROSOFT EDGE WEBVIEW2\n RUNTIME\n DISTRIBUTABLE CODE\n REQUIRED NOTICES TO END USERS\n SmartScreen";
test("recognizes complete section markers despite wrapping, not fixed or partial",()=>{
 assert.equal(classifyTerms(text).recognized,true);
 assert.equal(classifyTerms(text.replace(" RUNTIME"," RUNTIME (FIXED VERSION)")).recognized,false);
 assert.equal(classifyTerms(text.replace("REQUIRED NOTICES TO END USERS","")).recognized,false);
 assert.equal(classifyTerms("Microsoft Edge WebView2 Runtime download").recognized,false);
 assert.equal(classifyTerms(text).flags.smartScreen,true);
});
test("official HTTPS origin is exact or genuine subdomain",()=>{
 for(const u of ["https://developer.microsoft.com/a","https://www.microsoftedge.com/a"])assert.equal(officialOrigin(u),true);
 for(const u of ["http://microsoft.com","https://microsoft.com.evil.example","https://evil.example/?microsoft.com","https://microsoft.com@evil.example","https://x@microsoft.com","about:blank"])assert.equal(officialOrigin(u),false);
});
test("block executable and archive transfer and non-read methods",()=>{
 for(const u of ["https://example.com/a.EXE?q=1","https://go.microsoft.com/fwlink/?id=1","https://msedge.api.cdp.microsoft.com/a","https://download.microsoft.com/a","https://x.delivery.mp.microsoft.com/a","https://example.com/x.msixbundle","http://example.com/a"])assert.equal(blockDownload(u,"GET"),true);
 for(const m of ["POST","PUT","DELETE","PATCH"])assert.equal(blockDownload("https://developer.microsoft.com/a",m),true);
 assert.equal(blockDownload("https://developer.microsoft.com/en-us/microsoft-edge/webview2/","GET"),false);
});
