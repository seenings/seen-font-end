#!/usr/bin/env node
/**
 * 登录页「使用验证码登录」开关模拟验证脚本。
 *
 * 基于 dist 产物启动临时静态服务，用 Chromium 打开移动端登录页：
 * 验证默认关闭时不展示验证码输入框与发送按钮；打开开关后展示输入框与发送按钮；
 * 发送验证码携带手机号并进入倒计时；关闭开关复位验证码与倒计时；登录请求携带手机号、
 * 验证码与验证码凭据并保存令牌。
 *
 * 用法：node scripts/verify-login-sms-switch.mjs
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
    // 收集发送验证码与登录请求，供断言请求参数
    const sendCodeUrls = [];
    const loginBodies = [];
    // 统一 mock 后端接口：发送验证码返回 smsId=654321，登录返回令牌与用户编号
    await context.route(/\/seen\/|\/rest-v1\//, async (route) => {
      const url = route.request().url();
      if (url.includes("/public-v1/login/send-code")) {
        sendCodeUrls.push(url);
        await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, message: "ok", data: 654321})});
        return;
      }
      if (url.includes("/public-v1/login/phone")) {
        try {
          loginBodies.push(JSON.parse(route.request().postData() || "null"));
        } catch {
          loginBodies.push(null);
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: {"seen-token": "mock-login-token"},
          body: JSON.stringify({code: 1, message: "ok", data: 10000010}),
        });
        return;
      }
      let data = null;
      if (url.includes("self-time-zone")) data = "";
      else if (url.includes("save-time-zone")) data = true;
      else if (url.includes("user-id-to-basic-info")) {
        data = {10000010: {graduated: 1, sex: 1, birthYear: 1995, education: 1}};
      }
      await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, message: "ok", data})});
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/consumer/LoginPage`, {waitUntil: "networkidle"});
    await page.waitForSelector("#login-phone");
    const smsSwitch = page.locator(".seen-sms-login-switch .van-switch");
    await smsSwitch.waitFor();

    // 1. 默认关闭：不显示验证码输入框与发送验证码按钮
    const initialSmsField = await page.locator("#login-sms-code").count();
    const initialSendButton = await page.getByRole("button", {name: "发送验证码"}).count();
    check("默认关闭：不展示短信验证码输入框与发送按钮", initialSmsField === 0 && initialSendButton === 0,
        `smsField=${initialSmsField} sendButton=${initialSendButton}`);
    await page.screenshot({path: path.join(outputDir, "login-01-switch-off.png")});

    // 2. 打开开关：展示验证码输入框与发送按钮
    await smsSwitch.click();
    const opened = await waitFor(async () =>
        (await page.locator("#login-sms-code").count()) === 1
        && (await page.getByRole("button", {name: "发送验证码"}).count()) === 1);
    check("开启开关：展示短信验证码输入框与发送验证码按钮", opened);
    await page.screenshot({path: path.join(outputDir, "login-02-switch-on.png")});

    // 3. 手机号为空时点击发送验证码：提示补全且不发请求
    await page.getByRole("button", {name: "发送验证码"}).click();
    const emptyPhoneToast = await waitFor(async () => ((await page.locator("body").innerText()) || "").includes("请输入手机号"), 1500);
    check("手机号为空：提示请输入手机号且不调用发送接口", emptyPhoneToast && sendCodeUrls.length === 0,
        `sendCodeCalls=${sendCodeUrls.length}`);

    // 4. 填写手机号并发送验证码：请求携带手机号，返回 smsId 后进入倒计时
    await page.locator("#login-phone").fill("15521200861");
    await page.getByRole("button", {name: "发送验证码"}).click();
    const sent = await waitFor(() => sendCodeUrls.length === 1);
    const sendUrl = sendCodeUrls[0] || "";
    check("发送验证码：请求携带手机号", sent && sendUrl.includes("phone=15521200861"), sendUrl);
    const countdownShown = await waitFor(async () =>
        (await page.locator(".van-count-down").count()) >= 1 && await page.locator(".van-count-down").first().isVisible(), 1500);
    check("发送验证码后：展示倒计时并禁用手机号输入、启用验证码输入", countdownShown
        && !(await page.locator("#login-sms-code").isDisabled())
        && await page.locator("#login-phone").isDisabled());

    // 5. 关闭开关：收起验证码输入并复位倒计时/验证码，手机号恢复可编辑
    await smsSwitch.click();
    const closedReset = await waitFor(async () =>
        (await page.locator("#login-sms-code").count()) === 0
        && !(await page.locator("#login-phone").isDisabled()), 1500);
    check("关闭开关：收起验证码输入、复位倒计时并恢复手机号可编辑", closedReset);
    // 再次开启：验证码已清空，发送按钮恢复可用
    await smsSwitch.click();
    await page.locator("#login-sms-code").waitFor();
    check("再次开启：验证码输入框为空且发送按钮恢复可用",
        (await page.locator("#login-sms-code").inputValue()) === ""
        && !(await page.getByRole("button", {name: "发送验证码"}).isDisabled()));

    // 6. 输入验证码登录：再次发送获取 smsId，登录请求携带手机号、验证码与 smsId，并保存令牌
    await page.getByRole("button", {name: "发送验证码"}).click();
    await waitFor(() => sendCodeUrls.length === 2);
    await page.locator("#login-sms-code").fill("123456");
    await page.getByRole("button", {name: "登录"}).click();
    const loginSent = await waitFor(() => loginBodies.length === 1);
    const body = loginBodies[0] || {};
    check("验证码登录：请求携带手机号、验证码与 smsId",
        loginSent && body.phone === "15521200861" && body.smsCode === "123456" && String(body.smsId) === "654321",
        JSON.stringify(body));
    const tokenSaved = await page.evaluate(() => localStorage.getItem("seen-token"));
    check("验证码登录成功：保存服务端返回的登录令牌", tokenSaved === "mock-login-token", `token=${tokenSaved}`);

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
