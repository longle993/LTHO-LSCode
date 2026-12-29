import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const require = createRequire(resolve("artifacts/tooling/ui/package.json"));
const { chromium } = require("playwright");
const extensionPath = resolve(process.argv[2] ?? "artifacts/publish-webview/BrowserExtension/Chromium");
const token = "a".repeat(64);
const tickets = new Map();
const fixtureLogin = String.raw`<!doctype html><html><body>
  <label id="companyRow" hidden>Company <select id="LoginExtender_cboEntity"><option value=""></option></select></label>
  <label>User <input id="LoginExtender_txtUserName"></label>
  <label>Unit <select id="LoginExtender_cboUnit" disabled><option value=""></option></select></label>
  <label>Password <input id="LoginExtender_txtPassword" type="password"></label>
  <button id="LoginExtender_Ok">Nhận</button>
  <script>
    const user = document.getElementById("LoginExtender_txtUserName");
    const unit = document.getElementById("LoginExtender_cboUnit");
    const password = document.getElementById("LoginExtender_txtPassword");
    const submit = document.getElementById("LoginExtender_Ok");
    const classic = location.pathname.startsWith("/Classic/");
    let beforeFocus;
    user.addEventListener("focus", () => { beforeFocus = user.value; });
    if (classic) {
      document.getElementById("companyRow").hidden = false;
      user.value = "fixture-prefilled";
      user.focus();
      submit.disabled = true;
      setTimeout(() => {
        document.getElementById("LoginExtender_cboEntity").replaceChildren(new Option("Công ty", "0"));
        submit.disabled = false;
        user.focus();
      }, 300);
    }
    user.addEventListener("blur", () => {
      if (!user.value || (classic && (submit.disabled || beforeFocus === user.value))) return;
      window.unitRequests = (window.unitRequests ?? 0) + 1;
      submit.disabled = true;
      setTimeout(() => {
        unit.replaceChildren(new Option("Đơn vị A", classic ? "0" : "A"), new Option("Đơn vị B", "B"));
        unit.disabled = false;
        submit.disabled = false;
      }, 260);
    });
    submit.addEventListener("click", () => {
      window.submissions = (window.submissions || 0) + 1;
      window.submission = { user: user.value, unit: unit.value, password: password.value };
      const oldDialog = location.pathname.startsWith("/One/");
      const unrelated = location.pathname.startsWith("/OtherDialog/");
      if (oldDialog || classic || unrelated) setTimeout(() => {
        const dialog = document.createElement("div");
        dialog.id = oldDialog ? "LoginExtender_Attention" : "LoginExtender_backgroundElement";
        dialog.textContent = unrelated ? "Bạn có muốn lưu tùy chọn đăng nhập không?"
          : "Tài khoản của bạn đang được đăng nhập và sử dụng.";
        if (classic) {
          const question = document.createElement("div");
          question.textContent = "Bạn có muốn đóng không?";
          dialog.append(question);
        }
        const yes = document.createElement("button");
        yes.textContent = "Có";
        yes.onclick = () => {
          window.confirmed = (window.confirmed ?? 0) + 1;
          dialog.hidden = true;
        };
        const no = document.createElement("button");
        no.textContent = "Không";
        dialog.append(yes, no);
        document.body.append(dialog);
      }, classic ? 3400 : 150);
    });
  </script>
</body></html>`;

async function listen() {
  const server = createServer((req, res) => {
    if (req.url === "/lscode-login/" + token) {
      const ticket = tickets.get(server);
      tickets.delete(server);
      res.writeHead(ticket ? 200 : 404, { "Content-Type": "application/json" });
      res.end(JSON.stringify(ticket ?? {}));
      return;
    }
    if (req.url === "/One/Main/Login.aspx") {
      res.writeHead(302, { Location: "/One/Main/login" });
      res.end();
      return;
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fixtureLogin);
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { server, base: "http://127.0.0.1:" + server.address().port };
}

const app = await listen();
const alternate = await listen();
let context;
try {
  context = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true,
    args: ["--disable-extensions-except=" + extensionPath, "--load-extension=" + extensionPath],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker", { timeout: 10000 });
  const popupUrl = new URL("./popup.html?settings=1", worker.url()).href;
  const loginUrl = (base, project) => base + "/" + project + "/Main/Login.aspx";
  const launchTicket = (url, stored) => {
    tickets.set(app.server, stored);
    return url + "#lscode-login=" + encodeURIComponent(app.base + "/lscode-login/" + token);
  };
  const page = context.pages()[0];
  page.on("console", line => {
    if (line.text().startsWith("LSCode - Tiện ích FAST:")) console.log(line.text());
  });
  page.on("pageerror", error => console.log(error.message));
  const one = loginUrl(app.base, "One");
  await context.addCookies([
    { name: "fixtureSession", value: "one", domain: "127.0.0.1", path: "/One" },
    { name: "fixtureSession", value: "other", domain: "127.0.0.1", path: "/Other" },
  ]);
  await page.goto(launchTicket(one, { loginUrl: one, username: "fixture-user", password: "fixture-pass" }));
  await page.waitForFunction(() => window.confirmed, undefined, { timeout: 10000 }).catch(async error => {
    const state = await page.evaluate(() => ({
      path: location.pathname, submissions: window.submissions ?? 0,
      unitLoaded: !document.getElementById("LoginExtender_cboUnit")?.disabled,
      userFilled: !!document.getElementById("LoginExtender_txtUserName")?.value,
    }));
    console.log("FAST fixture state:", state, "ticket redeemed:", !tickets.has(app.server));
    throw error;
  });
  assert.deepEqual(await page.evaluate(() => window.submission), { user: "fixture-user", unit: "A", password: "fixture-pass" });
  assert.equal(await page.evaluate(() => window.submissions), 1);
  const cookies = await context.cookies();
  assert.equal(cookies.some(cookie => cookie.name === "fixtureSession" && cookie.path === "/One"), false);
  assert.equal(cookies.some(cookie => cookie.name === "fixtureSession" && cookie.path === "/Other"), true);
  console.log("PASS one-use ticket waits for Đơn vị, submits once, confirms FAST dialog, and clears scoped cookies");

  const classic = loginUrl(app.base, "Classic");
  await page.goto(launchTicket(classic, { loginUrl: classic, username: "fixture-prefilled", password: "fixture-pass" }));
  await page.waitForFunction(() => window.submissions === 1, undefined, { timeout: 5000 });
  assert.equal(await page.evaluate(() => window.unitRequests), 1);
  assert.deepEqual(await page.evaluate(() => window.submission), { user: "fixture-prefilled", unit: "0", password: "fixture-pass" });
  await page.waitForFunction(() => window.confirmed === 1, undefined, { timeout: 6500 });
  assert.equal(await page.evaluate(() => window.submissions), 1);
  console.log("PASS Fast Accounting loads Đơn vị and confirms its separate session dialog even when it appears after three seconds");

  const otherDialog = loginUrl(app.base, "OtherDialog");
  await page.goto(launchTicket(otherDialog, { loginUrl: otherDialog, username: "fixture-user", password: "fixture-pass" }));
  await page.locator("#LoginExtender_backgroundElement")
    .filter({ hasText: "Bạn có muốn lưu tùy chọn đăng nhập không?" }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(() => window.confirmed ?? 0), 0);
  console.log("PASS a different FAST dialog with a Có button is left for manual review");

  const alias = loginUrl(alternate.base, "One");
  await page.goto(launchTicket(alias, {
    loginUrl: one, alternateLoginUrl: alias, username: "fixture-alt", password: "fixture-pass",
  }));
  await page.waitForFunction(() => window.submission?.user === "fixture-alt");
  await page.goto("about:blank");
  const rejected = page.waitForEvent("console", {
    predicate: line => line.text().includes("không thuộc Web Host"),
  });
  await page.goto(launchTicket(alias, { loginUrl: one, username: "fixture-user", password: "fixture-pass" }));
  await rejected;
  assert.equal(await page.locator("#LoginExtender_txtPassword").inputValue(), "");
  console.log("PASS configured alternate host is accepted, an unconfigured host with the same path is rejected");

  const popup = await context.newPage();
  popup.on("dialog", dialog => dialog.accept());
  await popup.goto(popupUrl);
  await popup.getByRole("button", { name: "Thêm hệ thống" }).click();
  await popup.locator("#siteLabel").fill("Hệ thống thử");
  await popup.locator("#host2").fill(app.base + "/Two/");
  await popup.locator("#host1").fill(alternate.base + "/Two/");
  await popup.locator("#siteUsername").fill("profile-user");
  await popup.locator("#sitePassword").fill("profile-pass");
  await popup.locator("#siteUnit").fill("Đơn vị B");
  await popup.locator("#siteAuto").uncheck();
  await popup.getByRole("button", { name: "Lưu", exact: true }).click();
  await popup.getByRole("button", { name: "Ghim Hệ thống thử" }).click();
  await popup.getByRole("button", { name: "Bỏ ghim Hệ thống thử" }).waitFor();
  await popup.getByRole("button", { name: "Nhân bản Hệ thống thử" }).click();
  assert.equal(await popup.locator("#sitePassword").inputValue(), "");
  await popup.getByRole("button", { name: "Lưu", exact: true }).click();
  await popup.getByRole("button", { name: "Xóa Hệ thống thử (bản sao)", exact: true }).click();
  await popup.getByRole("button", { name: "Xóa Hệ thống thử (bản sao)", exact: true }).waitFor({ state: "detached" });
  await popup.getByRole("searchbox").fill("không có");
  assert.equal(await popup.locator("#sites .system").count(), 0);
  await popup.getByRole("searchbox").clear();
  const saved = await worker.evaluate(() => chrome.storage.local.get(null));
  assert.doesNotMatch(JSON.stringify(saved), /profile-pass|fixture-pass/);
  assert.equal(saved.sites.length, 1);

  const opened = context.waitForEvent("page");
  await popup.getByRole("button", { name: "Mở Hệ thống thử bằng Web Host 1", exact: true }).click();
  const manual = await opened;
  await manual.waitForURL(loginUrl(alternate.base, "Two"));
  await manual.waitForFunction(() => document.getElementById("LoginExtender_txtPassword").value === "profile-pass" &&
    document.getElementById("LoginExtender_cboUnit").value === "B");
  assert.equal(await manual.locator("#LoginExtender_cboUnit").inputValue(), "B");
  assert.equal(await manual.evaluate(() => window.submissions ?? 0), 0);
  console.log("PASS site management, search, Host 1, manual fill, and session-only password storage");

  const clickToolbar = url => worker.evaluate(async url => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find(item => item.url === url);
    if (chrome.runtime.getManifest().action.default_popup || await chrome.action.getPopup({ tabId: tab.id }))
      throw new Error("The toolbar click is still intercepted by a popup");
    await handleAction(tab);
  }, url);
  const pageCount = context.pages().length;
  await context.addCookies([{ name: "oldFastSession", value: "stale", domain: "127.0.0.1", path: "/Two" }]);
  await clickToolbar(manual.url());
  await manual.waitForFunction(() => window.submissions === 1, undefined, { timeout: 8000 });
  assert.equal(await manual.evaluate(() => window.submission.unit), "B");
  assert.equal(context.pages().length, pageCount);
  const remainingCookies = await context.cookies();
  assert.equal(remainingCookies.some(cookie => cookie.name === "oldFastSession"), false);
  assert.equal(remainingCookies.some(cookie => cookie.name === "fixtureSession" && cookie.path === "/Other"), true);
  console.log("PASS the toolbar action clears old FAST cookies and logs in on the same tab without opening the manager");

  await manual.goto(alternate.base + "/Two/Default.aspx");
  await clickToolbar(manual.url());
  await manual.waitForURL(loginUrl(alternate.base, "Two"));
  await manual.waitForFunction(() => window.submissions === 1, undefined, { timeout: 8000 });
  assert.equal(await manual.evaluate(() => window.submission.user), "profile-user");
  console.log("PASS the toolbar action recognizes the saved FAST system from Default.aspx");

  const unknown = await context.newPage();
  const unknownUrl = loginUrl(app.base, "Unknown");
  await unknown.goto(unknownUrl);
  const tabId = await worker.evaluate(async url => {
    const tabs = await chrome.tabs.query({});
    return tabs.find(item => item.url === url).id;
  }, unknownUrl);
  const quick = await context.newPage();
  await quick.goto(new URL("./popup.html?mode=login&tab=" + tabId, worker.url()).href);
  await quick.locator("#loginUsername").fill("quick-user");
  await quick.locator("#loginPassword").fill("quick-pass");
  await quick.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await unknown.waitForFunction(() => window.submission?.user === "quick-user");
  assert.equal(await unknown.evaluate(() => window.submission.unit), "A");
  assert.equal(await manual.locator("#LoginExtender_txtUserName").inputValue(), "profile-user");
  console.log("PASS a new FAST system accepts credentials in the popup, isolated to its tab");
} finally {
  await context?.close();
  app.server.closeAllConnections();
  alternate.server.closeAllConnections();
  app.server.close();
  alternate.server.close();
}
