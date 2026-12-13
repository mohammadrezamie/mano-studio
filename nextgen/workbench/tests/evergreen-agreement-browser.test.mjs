import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
import {readFile} from "node:fs/promises";
test("bilingual first-use review: decline, exact acceptance, refresh and separate channel",async()=>{
 const server=spawn(process.execPath,["node_modules/vite/bin/vite.js","--host","127.0.0.1","--port","4191","--strictPort"],{stdio:"ignore"});
 let browser;
 try{
  const url="http://127.0.0.1:4191/evergreen-review-fixture.html";
  let ready=false;for(let i=0;i<100;i++){try{ready=(await fetch(url)).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,200));}assert.ok(ready);
  browser=await chromium.launch();const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(url);const gate=page.getByTestId("evergreen-gate");await gate.waitFor();
  assert.equal(await page.getByTestId("review-workspace").count(),0);
  assert.equal(await page.getByTestId("evergreen-terms").textContent(),await readFile("src/evergreen-review.txt","utf8"));
  await page.getByRole("button",{name:"فارسی",exact:true}).click();
  assert.equal(await gate.getAttribute("dir"),"rtl");
  assert.match(await page.getByTestId("evergreen-notice").innerText(),/SmartScreen/);
  await page.keyboard.press("Escape");assert.equal(await gate.count(),1);
  await page.evaluate(()=>localStorage.setItem("fixture-document","unchanged"));
  await page.getByTestId("evergreen-decline").click();await page.getByTestId("evergreen-declined").waitFor();
  assert.equal(await page.getByTestId("review-workspace").count(),0);
  assert.equal(await page.evaluate(()=>localStorage.getItem("mano.evergreen.review.stable")),null);
  assert.equal(await page.evaluate(()=>localStorage.getItem("fixture-document")),"unchanged");
  await page.getByRole("button",{name:"بررسی دوباره"}).click();
  await page.getByTestId("evergreen-accept").click();await page.getByTestId("review-workspace").waitFor();
  await page.reload();await page.getByTestId("review-workspace").waitFor();
  await page.goto(url+"?channel=beta");await gate.waitFor();assert.equal(await page.getByTestId("review-workspace").count(),0);
  await page.evaluate(()=>localStorage.setItem("mano.evergreen.review.beta","obsolete"));
  await page.reload();await gate.waitFor();
  assert.equal(await page.getByTestId("review-workspace").count(),0);
 }finally{await browser?.close();server.kill();}
});
