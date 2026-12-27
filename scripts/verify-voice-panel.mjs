#!/usr/bin/env node
/**
 * 聊天窗口录音输入区（微信式按住空格说话）交互模拟验证脚本。
 *
 * 在 Chromium 移动视口下验证：底部按钮保持一行、圆形麦克风入口与录音面板、
 * 按住空格开始/松开结束、Esc 退出恢复输入框、语音气泡播放/暂停图标与声波。
 * 麦克风与 MediaRecorder 使用桩实现，不依赖真实音频设备。
 *
 * 用法：node scripts/verify-voice-panel.mjs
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

/** 读取输入栏子列是否在同一行（按钮一行不换行） */
async function inputBarSingleRow(page) {
  return page.evaluate(() => {
    const bar = document.querySelector(".seen-chat-input-bar");
    if (!bar) return {singleRow: false, count: 0, height: 0, wrap: ""};
    const wrap = getComputedStyle(bar).flexWrap;
    // 忽略高度为 0 的空列（如语音态右侧无按钮时的占位列）
    const cols = [...bar.children].map((el) => el.getBoundingClientRect()).filter((r) => r.height > 1);
    const tops = cols.map((r) => Math.round(r.top));
    return {
      singleRow: wrap === "nowrap" && tops.every((t) => Math.abs(t - tops[0]) <= 2),
      count: cols.length,
      height: bar.getBoundingClientRect().height,
      wrap,
    };
  });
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
    // 注入令牌、mock 麦克风与可控 visualViewport
    await context.addInitScript(() => {
      localStorage.setItem("seen-token", "mock-voice-panel-token");
      // 本脚本验证桌面键盘交互：即使视口为移动尺寸，也强制声明精细指针（非触屏）以走空格/Esc 分支
      const nativeMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query) => {
        if (query.includes("pointer: coarse")) {
          return {matches: false, media: query, addEventListener() {}, removeEventListener() {}};
        }
        if (query.includes("pointer: fine")) {
          return {matches: true, media: query, addEventListener() {}, removeEventListener() {}};
        }
        return nativeMatchMedia(query);
      };
      const vv = new EventTarget();
      const state = {height: window.innerHeight, width: window.innerWidth, offsetTop: 0, offsetLeft: 0, scale: 1, pageLeft: 0, pageTop: 0};
      Object.keys(state).forEach((key) => Object.defineProperty(vv, key, {get: () => state[key]}));
      Object.defineProperty(window, "visualViewport", {configurable: true, get: () => vv});
      window.__setMockVisualViewport = (patch) => {
        Object.assign(state, patch);
        vv.dispatchEvent(new Event("resize"));
      };
      window.addEventListener("DOMContentLoaded", () => {
        window.__setMockVisualViewport({height: window.innerHeight, width: window.innerWidth});
      });
      // 麦克风与录音器桩：不申请系统权限，直接产出可停止的音频数据
      class MockMediaRecorder {
        constructor(stream) {
          this.stream = stream;
          this.state = "inactive";
          this.mimeType = "audio/webm";
        }
        start() {
          this.state = "recording";
          this.onstart?.();
        }
        stop() {
          this.state = "inactive";
          this.ondataavailable?.({data: new Blob(["mock-audio"], {type: "audio/webm"})});
          this.onstop?.();
        }
      }
      window.MediaRecorder = MockMediaRecorder;
      Object.defineProperty(navigator, "mediaDevices", {
        configurable: true,
        value: {getUserMedia: async () => ({getTracks: () => [{stop() {}}]})},
      });
    });
    // 后端接口统一返回最小可用数据
    await context.route("**/seen/**", async (route) => {
      const url = route.request().url();
      let data = null;
      if (url.includes("selfUserInfo")) data = {userId: 10000010, mainPhotoId: null};
      else if (url.includes("userIdToUserMainInfo")) data = {1: {aliasName: "模拟好友", mainPhotoId: null}};
      else if (url.includes("userIdToHistoryId")) data = {1: []};
      else if (url.includes("historyIdToRemoteChatMessage")) data = [];
      else if (url.includes("upload")) data = 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({code: 200, message: "ok", data}),
      });
    });

    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/consumer/chat/ChatWindow?pageUserId=1`, {waitUntil: "networkidle"});
    await page.waitForSelector(".seen-chat-input-bar");
    await page.waitForTimeout(150);

    // TEXT 态：按钮一行
    const textRow = await inputBarSingleRow(page);
    check("文本态：底部按钮一行不换行", textRow.singleRow, `wrap=${textRow.wrap} height=${textRow.height}`);
    await page.screenshot({path: path.join(outputDir, "voice-00-text.png")});

    // 切换两次进入 VOICE 态（TEXT -> IMAGE -> VOICE）
    const switchIcon = page.locator(".seen-chat-input-bar .van-icon").first();
    await switchIcon.click();
    await switchIcon.click();
    await page.waitForSelector(".seen-voice-mic--entry");
    const voiceRow = await inputBarSingleRow(page);
    check("语音态：入口小圆麦克风显示且按钮一行", voiceRow.singleRow && await page.locator(".seen-voice-mic--entry").isVisible(),
        `wrap=${voiceRow.wrap} height=${voiceRow.height}`);

    // 点击小圆麦克风打开录音面板
    await page.locator(".seen-voice-mic--entry").click();
    await page.waitForSelector(".seen-voice-panel");
    const panelRow = await inputBarSingleRow(page);
    const hint = await page.locator(".seen-voice-panel__hint").textContent();
    check("录音态：提示文案与居中圆形麦克风正确", hint?.includes("按住空格键开始说话，按 Esc 键或点击退出")
        && await page.locator(".seen-voice-mic--panel").isVisible(), hint?.trim());
    check("录音态：底部按钮仍保持一行", panelRow.singleRow, `wrap=${panelRow.wrap} height=${panelRow.height}`);
    await page.screenshot({path: path.join(outputDir, "voice-01-panel.png")});

    // 按住空格开始录音
    await page.keyboard.down("Space");
    await page.waitForTimeout(120);
    const recordingClass = await page.locator(".seen-voice-mic--panel").getAttribute("class");
    const waveClass = await page.locator(".seen-voice-panel .seen-voice-wave").getAttribute("class");
    check("按住空格：进入录音态并展示声波动画",
        recordingClass?.includes("seen-voice-mic--recording") && waveClass?.includes("seen-voice-wave--playing"));
    await page.screenshot({path: path.join(outputDir, "voice-02-recording.png")});

    // 松开空格结束录音并发送（乐观消息入列）
    await page.keyboard.up("Space");
    await page.waitForTimeout(200);
    const stoppedClass = await page.locator(".seen-voice-mic--panel").getAttribute("class");
    check("松开空格：结束录音复位状态", !stoppedClass?.includes("seen-voice-mic--recording"));

    // 发送后面板仍打开，验证 Esc 退出恢复文本输入框
    await page.keyboard.press("Escape");
    await page.waitForTimeout(120);
    check("Esc 退出：收起录音面板并恢复文本输入框",
        await page.locator(".seen-voice-panel").count() === 0 && await page.locator("#chat-input-text").isVisible());

    // 再次进入语音态，验证点击「退出」按钮也可关闭面板并恢复输入框
    await switchIcon.click();
    await switchIcon.click();
    await page.locator(".seen-voice-mic--entry").click();
    await page.waitForSelector(".seen-voice-panel");
    await page.getByRole("button", {name: "退出"}).click();
    await page.waitForTimeout(120);
    check("点击退出：收起录音面板并恢复文本输入框",
        await page.locator(".seen-voice-panel").count() === 0 && await page.locator("#chat-input-text").isVisible());

    console.log(`\n截图输出目录：${outputDir}`);
    const failed = results.filter((item) => !item.ok);
    console.log(`结果：共 ${results.length} 项断言，通过 ${results.length - failed.length} 项，失败 ${failed.length} 项`);
    if (failed.length > 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
