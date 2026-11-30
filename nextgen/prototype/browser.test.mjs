import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,mkdir} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
const types={".html":"text/html",".mjs":"text/javascript",".css":"text/css"};
const files=new Set(["index.html","app.mjs","engine.mjs","style.css","vendor/logicflow/wire-path.mjs"]);
test("real browser: first-run language, circuit state, dragging and pin wiring", async()=>{
  const server=createServer(async(req,res)=>{
    const name=req.url==="/"?"index.html":req.url.slice(1);
    if(!files.has(name)){res.writeHead(404);res.end();return;}
    try{const body=await readFile(new URL(name,import.meta.url));res.writeHead(200,{"Content-Type":types[name.slice(name.lastIndexOf("."))]+"; charset=utf-8"});res.end(body);}catch{res.writeHead(500);res.end();}
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const url="http://127.0.0.1:"+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true});
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(url);
    await page.locator("#wizard[open]").waitFor();
    await page.locator('[data-lang="fa"]').click();
    assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
    await page.locator("#next").click();
    await page.locator("#back").click();
    await page.locator("#skip").click();
    await page.reload();
    assert.equal(await page.locator("#wizard").getAttribute("open"),null);
    assert.equal(await page.locator("html").getAttribute("lang"),"fa");
    await page.locator("#language").click();
    await page.locator('[data-lang="en"]').click();
    await page.locator("#next").click();
    assert.equal(await page.locator("html").getAttribute("lang"),"en");
    await page.locator("#tour").click();
    await page.locator("#wizard[open]").waitFor();
    await page.locator("#skip").click();
    assert.match(await page.locator("#result").textContent(),/SUM = 0.*CARRY = 0/);
    await page.locator('[data-node="A"] rect').click();
    assert.match(await page.locator("#result").textContent(),/SUM = 1.*CARRY = 0/);
    await page.locator('[data-node="B"] rect').click();
    assert.match(await page.locator("#result").textContent(),/SUM = 0.*CARRY = 1/);
    const wire=page.locator(".wire").first(),before=await wire.getAttribute("d");
    const rect=page.locator('[data-node="X"] rect');
    const box=await rect.boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
    await page.mouse.down();await page.mouse.move(box.x+box.width/2+40,box.y+box.height/2+45,{steps:8});await page.mouse.up();
    assert.notEqual(await wire.getAttribute("d"),before);
    assert.match(await page.locator("#result").textContent(),/SUM = 0.*CARRY = 1/);
    await page.locator("#undo").click();assert.equal(await wire.getAttribute("d"),before);
    await page.locator("#clear").click();
    await page.locator("#palette button").filter({hasText:/^INPUT$/}).click();
    await page.locator("#palette button").filter({hasText:/^PROBE$/}).click();
    await page.locator("[data-out]").click();
    await page.locator("[data-in]").click();
    assert.equal(await page.locator(".wire").count(),1);
    assert.match(await page.locator("#result").textContent(),/ = 0/);
    await page.locator('[data-node="N1"] rect').click();
    assert.match(await page.locator("#result").textContent(),/ = 1/);
    await page.locator("#reset").click();
    await mkdir("visual-evidence",{recursive:true});
    await page.screenshot({path:"visual-evidence/gen2-browser-en.png"});
    assert.deepEqual(errors,[]);
  }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
