#!/usr/bin/env node
/**
 * iOS 软键盘弹出/收起布局模拟验证脚本（Windows 本机可执行）。
 *
 * 原理：用 Chromium 移动设备模拟 iPhone 视口，通过 addInitScript 覆写
 * window.visualViewport 为可控模拟器，手动派发 resize/scroll 事件模拟
 * iOS Safari 软键盘弹出、视口上推、键盘收起后 offsetTop 残留等场景，
 * 断言 --seen-vv-height / --seen-vv-offset-top 与聊天页布局是否跟随收缩，
 * 并输出每个场景的截图供人工复核。
 *
 * 注意：本脚本验证布局与同步逻辑，不能替代 iOS Safari 真机键盘行为验证。
 *
 * 用法：node scripts/verify-ios-keyboard.mjs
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

/** 静态资源 MIME 映射，保证 dist 产物被浏览器正确解析 */
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

/**
 * 加载 playwright：优先脚本内依赖，其次环境变量 PLAYWRIGHT_MODULE，
 * 最后回退到本机工作区已安装的 playwright，便于不改动前端依赖直接运行。
 */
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
  throw new Error("未找到 playwright，请 npm install playwright 或设置 PLAYWRIGHT_MODULE");
}

/** 启动 dist 临时静态服务，支持 Vue Router history 回退 */
function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(distDir, urlPath);
      // 防目录穿越；不存在或为目录时回退到 index.html
      if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {"Content-Type": MIME_TYPES[ext] || "application/octet-stream"});
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({server, port: server.address().port});
    });
  });
}

/** 收集断言结果，失败时汇总输出 */
const results = [];
function check(name, condition, detail) {
  results.push({name, ok: !!condition, detail});
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${detail ? "  |  " + detail : ""}`);
}

/** 读取当前页面视口与聊天页关键布局指标 */
async function readMetrics(page) {
  return page.evaluate(() => {
    const rootStyle = getComputedStyle(document.documentElement);
    const rect = (selector) => {
      const el = document.querySelector(selector);
      return el ? el.getBoundingClientRect() : null;
    };
    const inputBar = rect(".seen-chat-input-bar");
    const messages = rect(".seen-chat-messages");
    const app = rect("#app");
    const body = rect("body");
    return {
      vvHeight: window.visualViewport ? window.visualViewport.height : 0,
      vvOffsetTop: window.visualViewport ? window.visualViewport.offsetTop : 0,
      cssHeight: rootStyle.getPropertyValue("--seen-vv-height").trim(),
      cssOffsetTop: rootStyle.getPropertyValue("--seen-vv-offset-top").trim(),
      bodyTop: getComputedStyle(document.body).top,
      bodyHeight: body ? body.height : 0,
      bodyScrollHeight: document.body.scrollHeight,
      appHeight: app ? app.height : 0,
      inputBarTop: inputBar ? inputBar.top : 0,
      inputBarBottom: inputBar ? inputBar.bottom : 0,
      messagesHeight: messages ? messages.height : 0,
    };
  });
}

/** 设置模拟 visualViewport 并等待 rAF 同步到 CSS 变量 */
async function setVisualViewport(page, height, offsetTop) {
  await page.evaluate(({height, offsetTop}) => {
    window.__setMockVisualViewport({height, offsetTop});
  }, {height, offsetTop});
  await page.waitForTimeout(120);
  return readMetrics(page);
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
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1",
    });

    // 注入登录令牌与可控 visualViewport 模拟器（在进入页面脚本前执行）
    await context.addInitScript(() => {
      localStorage.setItem("seen-token", "mock-ios-keyboard-token");
      const vv = new EventTarget();
      const state = {
        height: window.innerHeight,
        width: window.innerWidth,
        offsetTop: 0,
        offsetLeft: 0,
        scale: 1,
        pageLeft: 0,
        pageTop: 0,
      };
      Object.keys(state).forEach((key) => {
        Object.defineProperty(vv, key, {get: () => state[key]});
      });
      Object.defineProperty(window, "visualViewport", {configurable: true, get: () => vv});
      window.__setMockVisualViewport = (patch) => {
        Object.assign(state, patch);
        // 依次派发 resize/scroll，覆盖 installVisualViewportSync 的监听路径
        vv.dispatchEvent(new Event("resize"));
        vv.dispatchEvent(new Event("scroll"));
      };
      // meta viewport 生效后真实 innerHeight 会变化，同步一次并触发 resize，
      // 避免模拟器停留在文档创建瞬间的 layout viewport 高度
      window.addEventListener("DOMContentLoaded", () => {
        window.__setMockVisualViewport({height: window.innerHeight, width: window.innerWidth});
      });
    });

    // 拦截后端接口，返回最小可用数据，避免 401 跳转与空指针
    await context.route("**/seen/**", async (route) => {
      const url = route.request().url();
      let data = null;
      if (url.includes("selfUserInfo")) {
        data = {userId: 10000010, mainPhotoId: null};
      } else if (url.includes("userIdToUserMainInfo")) {
        data = {1: {aliasName: "模拟好友", mainPhotoId: null}};
      } else if (url.includes("userIdToHistoryId")) {
        data = {1: []};
      } else if (url.includes("historyIdToRemoteChatMessage")) {
        data = [];
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({code: 200, message: "ok", data}),
      });
    });

    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/consumer/chat/ChatWindow?pageUserId=1`, {waitUntil: "networkidle"});
    await page.waitForSelector(".seen-chat-input-bar", {timeout: 10000});
    await page.waitForTimeout(150);

    // 场景 1：键盘收起初始态
    const initial = await readMetrics(page);
    await page.screenshot({path: path.join(outputDir, "00-initial.png")});
    check("初始态：#app 占满视口", Math.abs(initial.appHeight - 844) <= 2, `appHeight=${initial.appHeight}`);
    check("初始态：输入栏在可视区内", initial.inputBarBottom <= 846, `bottom=${initial.inputBarBottom}`);
    check("初始态：消息区高度大于 0", initial.messagesHeight > 0, `messagesHeight=${initial.messagesHeight}`);
    check("初始态：CSS 变量已同步", initial.cssHeight === "844px" && initial.cssOffsetTop === "0px",
        `${initial.cssHeight} / ${initial.cssOffsetTop}`);

    // 场景 2：软键盘弹出（高度收缩 336px）
    const open = await setVisualViewport(page, 508, 0);
    await page.screenshot({path: path.join(outputDir, "01-keyboard-open.png")});
    check("键盘弹出：CSS 高度同步", open.cssHeight === "508px" && open.cssOffsetTop === "0px",
        `${open.cssHeight} / ${open.cssOffsetTop}`);
    check("键盘弹出：#app 跟随收缩", Math.abs(open.appHeight - 508) <= 2, `appHeight=${open.appHeight}`);
    check("键盘弹出：输入栏贴键盘上沿可见", open.inputBarBottom <= 510, `bottom=${open.inputBarBottom}`);
    check("键盘弹出：消息区自动收缩", open.messagesHeight < initial.messagesHeight - 300,
        `${initial.messagesHeight} -> ${open.messagesHeight}`);
    check("键盘弹出：页面无溢出白屏", open.bodyScrollHeight <= 510, `bodyScrollHeight=${open.bodyScrollHeight}`);

    // 场景 3：键盘弹出且 visualViewport 上推（offsetTop=100）
    const offset = await setVisualViewport(page, 508, 100);
    await page.screenshot({path: path.join(outputDir, "02-keyboard-offset.png")});
    check("视口上推：offsetTop 已应用", offset.cssOffsetTop === "100px" && offset.bodyTop === "100px",
        `css=${offset.cssOffsetTop} bodyTop=${offset.bodyTop}`);
    // 可视区相对布局视口的范围是 [offsetTop, offsetTop + height]，即 [100, 608]
    check("视口上推：输入栏仍在可视区内",
        offset.inputBarBottom <= offset.vvOffsetTop + offset.vvHeight + 2 && offset.inputBarTop >= offset.vvOffsetTop - 2,
        `input=[${offset.inputBarTop}, ${offset.inputBarBottom}] visible=[${offset.vvOffsetTop}, ${offset.vvOffsetTop + offset.vvHeight}]`);

    // 场景 4：iOS 26 键盘收起后 offsetTop 残留（高度差 24px，低于 120px 阈值应忽略）
    const residual = await setVisualViewport(page, 820, 24);
    await page.screenshot({path: path.join(outputDir, "03-ios26-residual.png")});
    check("iOS 26 残留：offsetTop 被忽略", residual.cssOffsetTop === "0px" && residual.bodyTop === "0px",
        `css=${residual.cssOffsetTop} bodyTop=${residual.bodyTop}`);
    check("iOS 26 残留：布局跟随高度恢复", Math.abs(residual.appHeight - 820) <= 2, `appHeight=${residual.appHeight}`);

    // 场景 5：键盘完全收起
    const closed = await setVisualViewport(page, 844, 0);
    await page.screenshot({path: path.join(outputDir, "04-keyboard-closed.png")});
    check("键盘收起：恢复满屏", Math.abs(closed.appHeight - 844) <= 2 && closed.cssOffsetTop === "0px",
        `appHeight=${closed.appHeight} css=${closed.cssOffsetTop}`);
    check("键盘收起：消息区恢复高度", Math.abs(closed.messagesHeight - initial.messagesHeight) <= 2,
        `${open.messagesHeight} -> ${closed.messagesHeight} (初始 ${initial.messagesHeight})`);

    console.log(`\n截图输出目录：${outputDir}`);
    const failed = results.filter((item) => !item.ok);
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
  process.exitCode = 1;
});
