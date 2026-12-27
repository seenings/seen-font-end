#!/usr/bin/env node
/**
 * 登录页「短信验证码登录开关已移除」回归验证脚本。
 *
 * 历史脚本用于验证「使用验证码登录」开关；按需求移除该页面选项后改为回归断言：
 * 登录页不再展示该开关与短信验证码输入框，手机号可直接登录并保存令牌；
 * 邮箱验证码注册/登录流程见 scripts/verify-email-login.mjs。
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
    // 收集手机号登录请求，供断言请求参数
    const loginBodies = [];
    // 统一 mock 后端接口：手机号登录返回令牌与用户编号
    await context.route(/\/seen\//, async (route) => {
      const url = route.request().url();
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
          body: JSON.stringify({code: 1, msg: "ok", data: 10000010}),
        });
        return;
      }
      let data = null;
      if (url.includes("self-time-zone")) data = "";
      else if (url.includes("save-time-zone")) data = true;
      else if (url.includes("user-id-to-basic-info")) {
        data = {10000010: {graduated: 1, sex: 1, birthYear: 1995, education: 1}};
      }
      await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, msg: "ok", data})});
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/consumer/LoginPage`, {waitUntil: "networkidle"});
    await page.waitForSelector("#login-phone");

    // 1. 页面不再展示「使用验证码登录」开关与短信验证码输入框
    const switchCount = await page.locator(".seen-sms-login-switch").count();
    const switchTextCount = await page.getByText("使用验证码登录").count();
    const smsFieldCount = await page.locator("#login-sms-code").count();
    check("已移除使用验证码登录开关与短信验证码输入框",
        switchCount === 0 && switchTextCount === 0 && smsFieldCount === 0,
        `switch=${switchCount} text=${switchTextCount} smsField=${smsFieldCount}`);

    // 2. 手机号直接登录：仅携带手机号（空短信验证码）并保存令牌
    await page.locator("#login-phone").fill("15521200861");
    await page.locator("#login-submit").click();
    const loginSent = await waitFor(() => loginBodies.length === 1);
    const body = loginBodies[0] || {};
    check("手机号直接登录：请求仅携带手机号与空短信验证码",
        loginSent && body.phone === "15521200861" && body.smsCode === "" && body.smsId === "",
        JSON.stringify(body));
    const tokenSaved = await page.evaluate(() => localStorage.getItem("seen-token"));
    check("手机号登录成功：保存服务端返回的登录令牌", tokenSaved === "mock-login-token", `token=${tokenSaved}`);

    const failed = results.filter((item) => !item.ok);
    console.log(`\n结果：共 ${results.length} 项断言，通过 ${results.length - failed.length} 项，失败 ${failed.length} 项`);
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
