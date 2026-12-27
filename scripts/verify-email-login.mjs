#!/usr/bin/env node
/**
 * 登录页邮箱验证码注册/登录模拟验证脚本。
 *
 * 基于 dist 产物启动临时静态服务，用 Chromium 打开移动端登录页：
 * 验证页面已移除「使用验证码登录」短信开关、手机号可直接登录；
 * 切换到邮箱验证码登录后校验邮箱为空/格式错误拦截、发送验证码携带邮箱并进入倒计时、
 * 验证码为空拦截、登录请求携带邮箱/验证码ID/验证码并保存令牌。
 *
 * 用法：node scripts/verify-email-login.mjs
 * @author 池老师
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createRequire} from "node:module";

const require = createRequire(import.meta.url);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");
const distDir = path.join(projectRoot, "dist");
const outputDir = path.join(projectRoot, "test-output", "ios-keyboard");

/** 静态资源 MIME 映射 */
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

/** 加载 playwright（优先项目依赖，其次本机已安装路径） */
function loadPlaywright() {
  const candidates = [
    "playwright",
    process.env.PLAYWRIGHT_MODULE,
    "C:/Users/chixu/IdeaProjects/astra-e2e/node_modules/playwright",
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // 继续尝试下一个候选路径
    }
  }
  throw new Error("未找到 playwright");
}

/** 启动 dist 临时静态服务 */
function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(distDir, urlPath);
      if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, "index.html");
      }
      res.writeHead(200, {"Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream"});
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({server, port: server.address().port}));
  });
}

const results = [];
function check(name, condition, detail) {
  results.push({name, ok: !!condition});
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${detail ? "  |  " + detail : ""}`);
}

/** 轮询等待条件成立 */
async function waitFor(checkFn, timeoutMs = 4000, intervalMs = 80) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkFn()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return false;
}

async function main() {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error("未找到 dist/index.html，请先执行 npm run build");
  }
  fs.mkdirSync(outputDir, {recursive: true});
  const {chromium} = loadPlaywright();
  const {server, port} = await startStaticServer();
  const browser = await chromium.launch({headless: true});
  try {
    const context = await browser.newContext({
      viewport: {width: 390, height: 844},
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    // 收集发送验证码、手机号登录与邮箱登录请求，供断言请求参数
    const sendEmailCodeUrls = [];
    const phoneLoginBodies = [];
    const emailLoginBodies = [];
    // 统一 mock 后端接口：发送验证码返回 codeId=654321，邮箱登录返回令牌与用户编号
    await context.route(/\/seen\//, async (route) => {
      const url = route.request().url();
      if (url.includes("/public-v1/login/email/send-code")) {
        sendEmailCodeUrls.push(url);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({code: 1, msg: "ok", data: 654321}),
        });
        return;
      }
      if (url.includes("/public-v1/login/email")) {
        try {
          emailLoginBodies.push(JSON.parse(route.request().postData() || "null"));
        } catch {
          emailLoginBodies.push(null);
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {"seen-token": "mock-email-token"},
          body: JSON.stringify({code: 1, msg: "ok", data: 10000011}),
        });
        return;
      }
      if (url.includes("/public-v1/login/phone")) {
        try {
          phoneLoginBodies.push(JSON.parse(route.request().postData() || "null"));
        } catch {
          phoneLoginBodies.push(null);
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {"seen-token": "mock-phone-token"},
          body: JSON.stringify({code: 1, msg: "ok", data: 10000010}),
        });
        return;
      }
      let data = null;
      if (url.includes("self-time-zone")) data = "";
      else if (url.includes("save-time-zone")) data = true;
      else if (url.includes("user-id-to-basic-info")) {
        data = {
          10000010: {graduated: 1, sex: 1, birthYear: 1995, education: 1},
          10000011: {graduated: 1, sex: 1, birthYear: 1995, education: 1},
        };
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({code: 1, msg: "ok", data}),
      });
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/consumer/LoginPage`, {waitUntil: "networkidle"});
    await page.waitForSelector("#login-phone");

    // 1. 页面已移除「使用验证码登录」短信开关与短信验证码输入框
    const smsSwitchCount = await page.locator(".seen-sms-login-switch").count();
    const smsTextCount = await page.getByText("使用验证码登录").count();
    const smsFieldCount = await page.locator("#login-sms-code").count();
    check("已移除短信验证码登录开关：无开关、无短信验证码输入框",
        smsSwitchCount === 0 && smsTextCount === 0 && smsFieldCount === 0,
        `switch=${smsSwitchCount} text=${smsTextCount} field=${smsFieldCount}`);
    const tabsVisible = await page.getByText("邮箱验证码登录").isVisible();
    check("登录方式切换：展示「手机号登录」与「邮箱验证码登录」页签", tabsVisible);

    // 2. 切换到邮箱验证码登录：展示邮箱输入框、验证码输入框与发送按钮
    await page.getByText("邮箱验证码登录").click();
    const emailTabShown = await waitFor(async () =>
        (await page.locator("#login-email").count()) === 1
        && (await page.locator("#login-email-code").count()) === 1
        && (await page.getByRole("button", {name: "发送验证码"}).count()) === 1);
    check("邮箱页签：展示邮箱、验证码输入框与发送验证码按钮", emailTabShown);

    // 3. 邮箱为空点击发送验证码：提示补全且不发请求
    await page.getByRole("button", {name: "发送验证码"}).click();
    const emptyEmailToast = await waitFor(async () => ((await page.locator("body").innerText()) || "").includes("请输入邮箱"), 1500);
    check("邮箱为空：提示请输入邮箱且不调用发送接口", emptyEmailToast && sendEmailCodeUrls.length === 0,
        `sendCalls=${sendEmailCodeUrls.length}`);

    // 4. 邮箱格式错误点击发送验证码：提示格式错误且不发请求
    await page.locator("#login-email").fill("not-an-email");
    await page.getByRole("button", {name: "发送验证码"}).click();
    const invalidEmailToast = await waitFor(async () => ((await page.locator("body").innerText()) || "").includes("请输入正确的邮箱"), 1500);
    check("邮箱格式错误：提示请输入正确的邮箱且不调用发送接口", invalidEmailToast && sendEmailCodeUrls.length === 0,
        `sendCalls=${sendEmailCodeUrls.length}`);

    // 5. 填写合法邮箱发送验证码：请求携带归一化邮箱，返回 codeId 后进入倒计时
    await page.locator("#login-email").fill("  TestUser@Example.COM ");
    await page.getByRole("button", {name: "发送验证码"}).click();
    const sent = await waitFor(() => sendEmailCodeUrls.length === 1);
    const sendUrl = sendEmailCodeUrls[0] || "";
    check("发送验证码：请求携带归一化后的邮箱",
        sent && sendUrl.includes("email=testuser%40example.com"), sendUrl);
    const countdownShown = await waitFor(async () =>
        (await page.locator(".van-count-down").count()) >= 1 && await page.locator(".van-count-down").first().isVisible(), 1500);
    const emailDisabled = await page.locator("#login-email").isDisabled();
    const codeEnabled = !(await page.locator("#login-email-code").isDisabled());
    check("发送验证码后：展示倒计时并锁定邮箱、启用验证码输入", countdownShown && emailDisabled && codeEnabled,
        `countdown=${countdownShown} emailDisabled=${emailDisabled} codeEnabled=${codeEnabled}`);
    await page.screenshot({path: path.join(outputDir, "login-email-01-countdown.png")});

    // 6. 未填验证码点击登录/注册：提示输入验证码且不发登录请求
    await page.locator("#login-submit").click();
    const emptyCodeToast = await waitFor(async () => ((await page.locator("body").innerText()) || "").includes("请输入邮箱验证码"), 1500);
    check("验证码为空：提示请输入邮箱验证码且不调用登录接口",
        emptyCodeToast && emailLoginBodies.length === 0, `loginCalls=${emailLoginBodies.length}`);

    // 7. 填写 6 位验证码登录：请求携带邮箱、验证码 ID 与验证码，并保存令牌
    await page.locator("#login-email-code").fill("123456");
    await page.locator("#login-submit").click();
    const emailLoginSent = await waitFor(() => emailLoginBodies.length === 1);
    const emailBody = emailLoginBodies[0] || {};
    check("邮箱验证码登录/注册：请求携带邮箱、验证码 ID 与验证码",
        emailLoginSent && emailBody.email === "testuser@example.com"
        && Number(emailBody.codeId) === 654321 && Number(emailBody.code) === 123456,
        JSON.stringify(emailBody));
    const emailTokenSaved = await page.evaluate(() => localStorage.getItem("seen-token"));
    check("邮箱登录成功：保存服务端返回的登录令牌", emailTokenSaved === "mock-email-token",
        `token=${emailTokenSaved}`);

    // 8. 重新进入登录页：手机号页签直接手机号登录（不提交短信验证码），保存令牌
    await page.evaluate(() => localStorage.removeItem("seen-token"));
    await page.goto(`http://127.0.0.1:${port}/consumer/LoginPage`, {waitUntil: "networkidle"});
    await page.waitForSelector("#login-phone");
    await page.locator("#login-phone").fill("15521200861");
    await page.locator("#login-submit").click();
    const phoneLoginSent = await waitFor(() => phoneLoginBodies.length === 1);
    const phoneBody = phoneLoginBodies[0] || {};
    check("手机号直接登录：请求仅携带手机号（空短信验证码）",
        phoneLoginSent && phoneBody.phone === "15521200861"
        && phoneBody.smsCode === "" && (phoneBody.smsId === "" || phoneBody.smsId === undefined),
        JSON.stringify(phoneBody));
    const phoneTokenSaved = await page.evaluate(() => localStorage.getItem("seen-token"));
    check("手机号登录成功：保存服务端返回的登录令牌", phoneTokenSaved === "mock-phone-token",
        `token=${phoneTokenSaved}`);

    const failed = results.filter((item) => !item.ok);
    console.log(`\n截图输出目录：${outputDir}`);
    console.log(`结果：共 ${results.length} 项断言，通过 ${results.length - failed.length} 项，失败 ${failed.length} 项`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
