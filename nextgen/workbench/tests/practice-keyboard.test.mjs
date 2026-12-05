import test from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";

test("Foundation practice keeps keyboard focus and reports when progress cannot be saved", async () => {
  const url = "http://127.0.0.1:4175";
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4175", "--strictPort"], {stdio: "ignore"});
  let browser;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 80 && !ready; attempt++) {
      try { ready = (await fetch(url)).ok; } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(ready, "Workbench preview did not start");
    browser = await chromium.launch();
    for (const language of ["en", "fa"]) {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(lang => {
        localStorage.setItem("mano.lang", lang);
        localStorage.setItem("mano.learn.foundation.v1", "4");
        const setItem = Storage.prototype.setItem;
        window.practiceWritesBlocked = true;
        Storage.prototype.setItem = function(key, value) {
          if (key === "mano.learn.foundation.v1" && window.practiceWritesBlocked) throw new DOMException("Test quota", "QuotaExceededError");
          return setItem.call(this, key, value);
        };
      }, language);
      await page.goto(url);
      await page.getByRole("button", {name: language === "en" ? "Skip tour" : "رد کردن راهنما"}).click();
      await page.getByRole("button", {name: language === "en" ? "Learn" : "آموزش", exact: true}).first().click();
      const press = async key => page.keyboard.press(key);
      const focus = expected => page.waitForFunction(value => document.activeElement?.getAttribute("data-testid") === value, expected);
      await page.getByTestId("practice-option-0").focus();
      await press("Enter");
      for (let index = 0; index < 4; index++) await press("Tab");
      await focus("practice-check");
      await press("Enter");
      await focus("practice-retry");
      await press("Enter");
      await focus("practice-option-0");
      await press("Tab");
      await focus("practice-option-1");
      await press("Enter");
      for (let index = 0; index < 3; index++) await press("Tab");
      await press("Enter");
      await focus("practice-next");
      await press("Enter");
      await focus("practice-reset");
      assert.equal(await page.getByTestId("practice-progress").textContent(), "5/5");
      assert.match(await page.getByTestId("practice-storage-warning").textContent(), language === "en" ? /Progress could not be saved/ : /ذخیره نشد/);
      await page.getByTestId("nav-rtl").click();
      await page.getByRole("button", {name: language === "en" ? "Learn" : "آموزش", exact: true}).first().click();
      assert.equal(await page.getByTestId("practice-progress").textContent(), "5/5", "A blocked write must not erase progress on navigation");
      assert.equal(await page.getByTestId("practice-storage-warning").count(), 1);
      assert.equal(await page.evaluate(() => localStorage.getItem("mano.learn.foundation.v1")), "4");
      await page.getByTestId("practice-reset").focus();
      await press("Enter");
      await focus("practice-option-0");
      assert.equal(await page.getByTestId("practice-progress").textContent(), "0/5");
      await page.getByTestId("nav-rtl").click();
      await page.getByRole("button", {name: language === "en" ? "Learn" : "آموزش", exact: true}).first().click();
      assert.equal(await page.getByTestId("practice-progress").textContent(), "0/5", "An unsaved reset also survives navigation");
      await page.evaluate(() => {window.practiceWritesBlocked = false;});
      await page.getByTestId("practice-option-2").click();
      await page.getByTestId("practice-check").click();
      await page.getByTestId("practice-next").click();
      assert.equal(await page.getByTestId("practice-progress").textContent(), "1/5");
      assert.equal(await page.getByTestId("practice-storage-warning").count(), 0);
      assert.equal(await page.evaluate(() => localStorage.getItem("mano.learn.foundation.v1")), "1");
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser?.close();
    server.kill();
  }
});

test("Chapter 3 assessment restores keyboard focus after submit and retake", async () => {
  const url = "http://127.0.0.1:4175";
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4175", "--strictPort"], {stdio: "ignore"});
  let browser;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 80 && !ready; attempt++) {
      try { ready = (await fetch(url)).ok; } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(ready, "Workbench preview did not start");
    browser = await chromium.launch();
    for (const language of ["en", "fa"]) {
      const page = await browser.newPage();
      await page.addInitScript(lang => localStorage.setItem("mano.lang", lang), language);
      await page.goto(url);
      await page.getByRole("button", {name: language === "en" ? "Skip tour" : "رد کردن راهنما"}).click();
      await page.getByRole("button", {name: language === "en" ? "Learn" : "آموزش", exact: true}).first().click();
      for (const choice of ["repr-q-0-1", "repr-q-1-2", "repr-q-2-0"]) {
        await page.getByTestId(choice).focus();
        await page.keyboard.press("Enter");
      }
      await page.getByTestId("repr-submit").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.getByTestId("repr-score").textContent(), "3/3");
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "repr-score");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      assert.equal(await page.getByTestId("repr-score").count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "repr-q-0-0");
      assert.equal(await page.getByTestId("repr-best").textContent(), "3/3");
      await page.close();
    }
  } finally {
    await browser?.close();
    server.kill();
  }
});

test("Half-adder assessment keeps keyboard focus through submit and retake", async () => {
  const url = "http://127.0.0.1:4175";
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", "4175", "--strictPort"], {stdio: "ignore"});
  let browser;
  try {
    let ready = false;
    for (let attempt = 0; attempt < 80 && !ready; attempt++) {
      try { ready = (await fetch(url)).ok; } catch {}
      if (!ready) await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(ready, "Workbench preview did not start");
    browser = await chromium.launch();
    for (const language of ["en", "fa"]) {
      const page = await browser.newPage();
      await page.addInitScript(lang => localStorage.setItem("mano.lang", lang), language);
      await page.goto(url);
      await page.getByRole("button", {name: language === "en" ? "Skip tour" : "رد کردن راهنما"}).click();
      await page.getByRole("button", {name: language === "en" ? "Learn" : "آموزش", exact: true}).first().click();
      for (const choice of ["half-q-0-2", "half-q-1-1", "half-q-2-0"]) {
        await page.getByTestId(choice).focus();
        await page.keyboard.press("Enter");
      }
      await page.getByTestId("half-submit").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.getByTestId("half-score").textContent(), "3/3");
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "half-score",
                   "Submitting must move focus to the score instead of the document body");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      assert.equal(await page.getByTestId("half-score").count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-testid")), "half-q-0-0");
      assert.equal(await page.getByTestId("half-best").textContent(), "3/3");
      await page.close();
    }
  } finally {
    await browser?.close();
    server.kill();
  }
});
