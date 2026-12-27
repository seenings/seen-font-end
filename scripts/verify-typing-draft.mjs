#!/usr/bin/env node
/**
 * 聊天输入草稿实时同步模拟验证脚本。
 *
 * 基于 dist 产物启动临时静态服务，用 Chromium 打开两个聊天页：
 * 发送端验证输入文字按节流推送到 /seen/sse-v1/chat/two-chat/typing（含清空与发送后清空）；
 * 接收端用可控 EventSource 桩派发 typing 事件，验证实时预览、来源过滤、更新、清空、
 * 过期自动隐藏与收到新消息后清空。
 *
 * 用法：node scripts/verify-typing-draft.mjs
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

/** 创建一个聊天页，注入令牌与可控 EventSource 桩，并统一拦截后端接口 */
async function openChatPage(browser, port, pageUserId, collectTyping) {
  const context = await browser.newContext({
    viewport: {width: 390, height: 844},
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  // 注入令牌与假 EventSource：暴露 __emitSse 供脚本主动派发服务端事件
  await context.addInitScript(() => {
    localStorage.setItem("seen-token", "mock-typing-token");
    class FakeEventSource extends EventTarget {
      constructor(url) {
        super();
        this.url = url;
        this.onmessage = null;
        // 记录实例供脚本派发事件
        window.__fakeEventSource = this;
      }

      close() {
        this.closed = true;
      }

      dispatchEvent(event) {
        // 模拟原生 EventSource 对 onmessage 属性的调用
        if (event.type === "message" && typeof this.onmessage === "function") {
          this.onmessage(event);
        }
        return super.dispatchEvent(event);
      }
    }
    window.EventSource = FakeEventSource;
    window.__emitSse = (eventName, data) => {
      const target = window.__fakeEventSource;
      if (!target) return false;
      target.dispatchEvent(new MessageEvent(eventName, {data}));
      return true;
    };
  });
  // 统一 mock 后端接口
  await context.route(/\/seen\/|\/rest-v1\//, async (route) => {
    const url = route.request().url();
    if (url.includes("/two-chat/typing")) {
      // 捕获输入草稿推送请求体
      let body = null;
      try {
        body = JSON.parse(route.request().postData() || "null");
      } catch {
        body = null;
      }
      collectTyping(body);
      await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, message: "ok", data: true})});
      return;
    }
    if (url.includes("/sse-v1/")) {
      // 正常情况下 EventSource 已被桩替换；此处兜底避免真实长连接挂起
      await route.fulfill({status: 200, contentType: "text/event-stream", body: ": connected\n\n"});
      return;
    }
    let data = null;
    if (url.includes("/self-user-info")) data = {userId: 10000010, mainPhotoId: null};
    else if (url.includes("/user-id-to-user-main-info")) data = {1: {aliasName: "模拟好友", mainPhotoId: null}, 10000010: {aliasName: "模拟自己", mainPhotoId: null}};
    else if (url.includes("/user-id-to-history-id")) data = {1: [], 10000010: []};
    else if (url.includes("/history-id-to-remote-chat-message")) {
      data = {
        9001: {id: 9001, contentTypeId: 1, contentId: 1, fromUserId: 10000010, sendTime: "2026-12-27T12:00:00+08:00", sent: true, toUserId: 1},
      };
    } else if (url.includes("/send-chat-text-message")) data = 9002;
    await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, message: "ok", data})});
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/consumer/chat/ChatWindow?pageUserId=${pageUserId}`, {waitUntil: "networkidle"});
  await page.waitForSelector(".seen-chat-input-bar");
  await page.waitForTimeout(120);
  return {context, page};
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
    // ===== 场景 A：发送端输入草稿推送 =====
    const typingRequests = [];
    const sendRequests = [];
    const senderEnv = await openChatPage(browser, port, 1, (body) => typingRequests.push(body));
    {
      const {page} = senderEnv;
      page.on("request", (request) => {
        if (request.url().includes("/send-chat-text-message")) {
          sendRequests.push(request.postDataJSON());
        }
      });
      const input = page.locator("#chat-input-text");
      // 首次输入：立即推送归一化草稿到当前聊天对象
      await input.fill("  你  ");
      const firstSent = await waitFor(() => typingRequests.length >= 1);
      check("发送端：首次输入立即推送归一化草稿",
        firstSent && typingRequests[0]?.toUserId === 1 && typingRequests[0]?.text === "你",
        JSON.stringify(typingRequests[0]));
      // 节流窗口内继续输入：不立即推送，窗口结束后合并为最新文字
      await input.fill("你好");
      await input.fill("你好呀");
      const countBeforeTimer = typingRequests.length;
      const merged = await waitFor(() => typingRequests.length >= 2, 1500);
      check("发送端：节流窗口内持续输入合并为最新草稿",
        countBeforeTimer === 1 && merged && typingRequests[1]?.text === "你好呀",
        JSON.stringify(typingRequests));
      // 清空输入框：立即推送空草稿通知对方隐藏预览
      await input.fill("");
      const cleared = await waitFor(() => typingRequests.length >= 3);
      check("发送端：清空输入框立即推送空草稿",
        cleared && typingRequests[typingRequests.length - 1]?.text === "",
        JSON.stringify(typingRequests[typingRequests.length - 1]));
      // 发送消息：先通知清空草稿，再发送正式消息
      await input.fill("正式消息");
      await waitFor(() => typingRequests.some((item) => item?.text === "正式消息"));
      const beforeSend = typingRequests.length;
      await page.getByRole("button", {name: "发送"}).click();
      const sentClear = await waitFor(() =>
        sendRequests.length === 1 && typingRequests.slice(beforeSend).some((item) => item?.text === ""), 2500);
      check("发送端：发送消息后清空草稿并正常发送文字消息", sentClear,
        `sendRequests=${JSON.stringify(sendRequests)} typingTail=${JSON.stringify(typingRequests.slice(beforeSend))}`);
    }

    // ===== 场景 B：接收端实时预览 =====
    const receiverEnv = await openChatPage(browser, port, 10000010, () => {});
    {
      const {page} = receiverEnv;
      const preview = page.locator(".seen-typing-preview");
      const previewText = page.locator(".seen-typing-preview__text");
      check("接收端：初始不显示正在输入预览", (await preview.count()) === 0);

      // 收到当前聊天对象的 typing 事件：展示标签与实时文字
      await page.evaluate(() => window.__emitSse("typing", JSON.stringify({fromUserId: 10000010, text: " 对方正在打字 "})));
      const shown = await waitFor(async () => (await preview.count()) === 1
        && ((await previewText.textContent()) || "") === "对方正在打字"
        && ((await page.locator(".seen-typing-preview__label").textContent()) || "").includes("对方正在输入"), 1500);
      check("接收端：typing 事件实时展示对方输入文字", shown);
      const box = await preview.boundingBox();
      const inputBox = await page.locator(".seen-chat-input-bar").boundingBox();
      check("接收端：预览位于输入栏上方且在可视区域内",
        !!box && !!inputBox && box.y + box.height <= inputBox.y + 1 && box.y >= 0,
        `preview=${JSON.stringify(box)} input=${JSON.stringify(inputBox)}`);
      await page.screenshot({path: path.join(outputDir, "typing-01-preview.png")});

      // 非当前聊天对象与非法事件必须忽略，不覆盖当前预览
      await page.evaluate(() => {
        window.__emitSse("typing", JSON.stringify({fromUserId: 2, text: "其他人的草稿"}));
        window.__emitSse("typing", "not-json");
        window.__emitSse("typing", JSON.stringify({text: "缺少来源"}));
      });
      await page.waitForTimeout(150);
      check("接收端：忽略非当前聊天对象与非法 typing 事件",
        ((await previewText.textContent()) || "") === "对方正在打字");

      // 新草稿实时更新预览文字
      await page.evaluate(() => window.__emitSse("typing", JSON.stringify({fromUserId: 10000010, text: "第一行\n第二行 更新了"})));
      const updated = await waitFor(async () =>
        ((await previewText.textContent()) || "") === "第一行\n第二行 更新了", 1500);
      check("接收端：新草稿实时更新预览文字（保留换行）", updated);
      const preWrap = await previewText.evaluate((el) => getComputedStyle(el).whiteSpace);
      check("接收端：预览文字保留换行展示", preWrap === "pre-wrap", preWrap);

      // 空草稿立即隐藏预览
      await page.evaluate(() => window.__emitSse("typing", JSON.stringify({fromUserId: 10000010, text: "   "})));
      const hidden = await waitFor(async () => (await preview.count()) === 0, 1500);
      check("接收端：收到空草稿立即隐藏预览", hidden);

      // 停止输入超过过期时间自动隐藏（6 秒）
      await page.evaluate(() => window.__emitSse("typing", JSON.stringify({fromUserId: 10000010, text: "输入中"})));
      await waitFor(async () => (await preview.count()) === 1, 1000);
      await page.waitForTimeout(6300);
      check("接收端：停止输入超过过期时间自动隐藏预览", (await preview.count()) === 0);

      // 收到新消息（默认 message 事件推送 historyId）后清空预览
      await page.evaluate(() => window.__emitSse("typing", JSON.stringify({fromUserId: 10000010, text: "马上发消息"})));
      await waitFor(async () => (await preview.count()) === 1, 1000);
      await page.evaluate(() => window.__emitSse("message", "9001"));
      const clearedByMessage = await waitFor(async () => (await preview.count()) === 0, 1500);
      check("接收端：收到新消息后清空正在输入预览", clearedByMessage);
    }
  } finally {
    await browser.close();
    server.close();
  }
  const failed = results.filter((item) => !item.ok);
  console.log(`\n结果：${results.length - failed.length}/${results.length} 项通过`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
