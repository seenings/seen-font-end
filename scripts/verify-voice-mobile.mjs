#!/usr/bin/env node
/**
 * 移动端录音与播放链路模拟验证脚本（真机等价场景）。
 *
 * 覆盖移动端没有空格键与 Esc 键时的交互：按住圆按钮说话、松开发送、上滑取消、
 * 点击退出；并用 Chromium 假音频设备执行真实的 getUserMedia + MediaRecorder，
 * 再以真实 WAV 音频验证语音气泡的播放、暂停与播放结束复位；同时覆盖权限拒绝
 * 与授权期间提前松手两种异常场景。
 *
 * 注意：脚本无法替代 iOS/Android 真机的系统权限弹窗与硬件麦克风，真机仍需人工确认。
 *
 * 用法：node scripts/verify-voice-mobile.mjs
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

/** 生成 0.6 秒 440Hz 单声道 16bit PCM WAV，供播放联动验证 */
function buildWav(seconds = 0.6, freq = 440, sampleRate = 44100) {
  const samples = Math.floor(seconds * sampleRate);
  const dataSize = samples * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);
  const amp = 0.2 * 32767;
  for (let i = 0; i < samples; i++) {
    buffer.writeInt16LE(Math.round(Math.sin((2 * Math.PI * freq * i) / sampleRate) * amp), 44 + i * 2);
  }
  return buffer;
}

const results = [];
function check(name, condition, detail) {
  results.push({name, ok: !!condition});
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${detail ? "  |  " + detail : ""}`);
}

/** 轮询等待条件成立（用于等待异步录音/上传/播放状态） */
async function waitFor(checkFn, timeoutMs = 4000, intervalMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await checkFn()) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  return false;
}

/** 读取语音气泡内图标、声波与时长是否在同一行（flex 不换行且垂直居中） */
async function voiceBubbleSingleRow(page) {
  return page.evaluate(() => {
    const bubble = document.querySelector("#chatRecordList .seen-voice-bubble");
    if (!bubble) return {ok: false, detail: "未找到语音气泡"};
    const css = getComputedStyle(bubble);
    const icon = bubble.querySelector(".van-icon");
    const wave = bubble.querySelector(".seen-voice-wave");
    // 找到时长文本节点（非空文本）
    const textNode = [...bubble.childNodes].find((node) => node.nodeType === Node.TEXT_NODE && (node.textContent || "").trim());
    if (!icon || !wave || !textNode) return {ok: false, detail: "气泡内容缺失"};
    const range = document.createRange();
    range.selectNodeContents(textNode);
    const textRect = range.getBoundingClientRect();
    const iconRect = icon.getBoundingClientRect();
    const waveRect = wave.getBoundingClientRect();
    const centerOf = (rect) => rect.top + rect.height / 2;
    const drift = Math.max(
      Math.abs(centerOf(iconRect) - centerOf(textRect)),
      Math.abs(centerOf(waveRect) - centerOf(textRect))
    );
    // 同一行判定：不换行、垂直中心偏差小且时长未溢出气泡底部
    const oneLine = css.flexWrap === "nowrap" && css.whiteSpace === "nowrap" && drift <= 4
      && textRect.bottom <= bubble.getBoundingClientRect().bottom + 1;
    return {ok: oneLine, detail: `flexWrap=${css.flexWrap} whiteSpace=${css.whiteSpace} drift=${drift.toFixed(1)}`};
  });
}

/** 读取输入栏子列是否在同一行（按钮一行不换行） */
async function inputBarSingleRow(page) {
  return page.evaluate(() => {
    const bar = document.querySelector(".seen-chat-input-bar");
    if (!bar) return {singleRow: false, count: 0, height: 0, wrap: ""};
    const wrap = getComputedStyle(bar).flexWrap;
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

/**
 * 创建移动端触屏上下文并打开聊天页。
 * @param mode "allow" 真实假设备麦克风 | "deny" 模拟拒绝授权 | "slow" 授权延迟 300ms（验证提前松手）
 */
async function openMobilePage(browser, port, wavBuffer, mode = "allow", collect) {
  const context = await browser.newContext({
    viewport: {width: 390, height: 844},
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  await context.grantPermissions(["microphone"], {origin: `http://127.0.0.1:${port}`});
  await context.addInitScript(({mode}) => {
    localStorage.setItem("seen-token", "mock-voice-mobile-token");
    // 显式声明触屏主输入：coarse=true、fine=false，覆盖 Chromium 模拟设备的默认值
    const nativeMatchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      if (query.includes("pointer: coarse")) {
        return {matches: true, media: query, addEventListener() {}, removeEventListener() {}};
      }
      if (query.includes("pointer: fine")) {
        return {matches: false, media: query, addEventListener() {}, removeEventListener() {}};
      }
      return nativeMatchMedia(query);
    };
    // 统计真实麦克风申请次数、按场景注入拒绝/延迟，并记录未释放音轨数
    const stats = {getUserMediaCalls: 0, activeTracks: 0, deniedCalls: 0};
    window.__voiceStats = stats;
    const mediaDevices = navigator.mediaDevices;
    if (mediaDevices && typeof mediaDevices.getUserMedia === "function") {
      const origGetUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);
      mediaDevices.getUserMedia = async (constraints) => {
        if (mode === "deny") {
          stats.deniedCalls++;
          throw new DOMException("Permission denied", "NotAllowedError");
        }
        stats.getUserMediaCalls++;
        if (mode === "slow") {
          // 模拟授权弹窗尚未处理：延迟 300ms 再返回音轨
          await new Promise((resolve) => setTimeout(resolve, 300));
        }
        const stream = await origGetUserMedia(constraints);
        stream.getTracks().forEach((track) => {
          stats.activeTracks++;
          let stopped = false;
          const origStop = track.stop.bind(track);
          track.stop = () => {
            if (!stopped) {
              stopped = true;
              stats.activeTracks--;
            }
            origStop();
          };
        });
        return stream;
      };
    }
  }, {mode});
  // 统一 mock 后端接口（含带 /seen 前缀与网关直连的 /rest-v1 路径）：语音资源 77 返回真实 WAV
  await context.route(/\/seen\/|\/rest-v1\//, async (route) => {
    const url = route.request().url();
    if (url.includes("voice-id-to-resources")) {
      if (url.includes("voiceId=77")) {
        await route.fulfill({
          status: 200,
          contentType: "audio/wav",
          headers: {"Cache-Control": "no-store"},
          body: wavBuffer,
        });
      } else {
        await route.fulfill({status: 404, contentType: "application/json", body: JSON.stringify({code: 404, message: "not found", data: null})});
      }
      return;
    }
    if (url.includes("/sse-v1/")) {
      // 不建立长连接，避免脚本结束时挂起
      await route.fulfill({status: 200, contentType: "text/event-stream", body: ": connected\n\n"});
      return;
    }
    let data = null;
    if (url.includes("/self-user-info")) data = {userId: 10000010, mainPhotoId: null};
    else if (url.includes("/user-id-to-user-main-info")) data = {1: {aliasName: "模拟好友", mainPhotoId: null}};
    else if (url.includes("/user-id-to-history-id")) data = {1: [501]};
    else if (url.includes("/history-id-to-remote-chat-message")) {
      data = {
        // 501：对方历史语音，走 REST 资源接口加载真实 WAV，用于验证远端语音的播放效果
        501: {id: 501, contentTypeId: 3, contentId: 77, fromUserId: 1, sendTime: "2026-12-27T11:00:00+08:00", sent: true, toUserId: 10000010},
        // 6001：本次移动端录制的语音发送后的远端记录
        6001: {id: 6001, contentTypeId: 3, contentId: 77, fromUserId: 10000010, sendTime: "2026-12-27T12:00:00+08:00", sent: true, toUserId: 1},
      };
    } else if (url.includes("send-voice-message")) data = 6001;
    else if (url.includes("/voice/voice/upload")) data = 77;
    await route.fulfill({status: 200, contentType: "application/json", body: JSON.stringify({code: 1, message: "ok", data})});
  });

  const page = await context.newPage();
  if (collect) {
    page.on("request", (request) => collect(request.url()));
  }
  const cdp = await context.newCDPSession(page);
  await page.goto(`http://127.0.0.1:${port}/consumer/chat/ChatWindow?pageUserId=1`, {waitUntil: "networkidle"});
  await page.waitForSelector(".seen-chat-input-bar");
  await page.waitForTimeout(120);
  return {context, page, cdp};
}

/** 切换到语音输入态并打开录音面板 */
async function enterVoicePanel(page) {
  const switchIcon = page.locator(".seen-chat-input-bar .van-icon").first();
  await switchIcon.click();
  await switchIcon.click();
  await page.waitForSelector(".seen-voice-mic--entry");
  await page.locator(".seen-voice-mic--entry").click();
  await page.waitForSelector(".seen-voice-panel");
  await page.waitForSelector(".seen-voice-mic--panel");
}

/** 读取录音圆按钮中心坐标（CSS 像素，供 CDP 触摸事件使用） */
async function micCenter(page) {
  const box = await page.locator(".seen-voice-mic--panel").boundingBox();
  if (!box) throw new Error("未找到录音圆按钮");
  return {x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2)};
}

/** 派发触摸按下事件（经浏览器转为 Pointer Events pointerType=touch） */
async function touchStart(cdp, point) {
  await cdp.send("Input.dispatchTouchEvent", {type: "touchStart", touchPoints: [{x: point.x, y: point.y, id: 1}]});
}

/** 派发触摸移动事件 */
async function touchMove(cdp, point) {
  await cdp.send("Input.dispatchTouchEvent", {type: "touchMove", touchPoints: [{x: point.x, y: point.y, id: 1}]});
}

/** 派发触摸抬起事件 */
async function touchEnd(cdp) {
  await cdp.send("Input.dispatchTouchEvent", {type: "touchEnd", touchPoints: []});
}

async function main() {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error("未找到 dist/index.html，请先执行 npm run build");
  }
  fs.mkdirSync(outputDir, {recursive: true});
  const wavBuffer = buildWav();
  const {chromium} = loadPlaywright();
  const {server, port} = await startStaticServer();
  const browser = await chromium.launch({
    headless: true,
    args: [
      // 使用 Chromium 内置假音频设备与自动授权：执行真实 getUserMedia + MediaRecorder，而非纯桩
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  try {
    // ===== 场景 A：授权允许 → 真实录音 → 上传发送 → 播放/暂停/结束复位 → 上滑取消 → 退出 =====
    let uploadCalls = 0;
    let sendCalls = 0;
    let voiceResourceCalls = 0;
    const mainEnv = await openMobilePage(browser, port, wavBuffer, "allow", (url) => {
      if (url.includes("/voice/voice/upload")) uploadCalls++;
      if (url.includes("send-voice-message")) sendCalls++;
      if (url.includes("voice-id-to-resources")) voiceResourceCalls++;
    });
    {
      const {page, cdp} = mainEnv;
      // 历史语音消息：从 REST 接口加载真实 WAV（voiceId=77），验证远端语音资源与播放联动
      const historyLoaded = await waitFor(async () =>
        voiceResourceCalls >= 1
        && (await page.locator("#chatRecordList .seen-voice-wave").count()) === 1
        && ((await page.locator("#chatRecordList").textContent()) || "").includes('1"'), 5000);
      check("历史语音：从 REST 加载真实 WAV 并展示时长", historyLoaded, `voiceResourceCalls=${voiceResourceCalls}`);
      const bubbleRow = await voiceBubbleSingleRow(page);
      check("语音气泡：图标、声波与时长保持一行", bubbleRow.ok, bubbleRow.detail);
      // 顶部留白回归：外壳只保留系统安全区占位，不再渲染空导航栏，聊天标题栏紧贴可视区顶部
      const topLayout = await page.evaluate(() => {
        const header = document.querySelector(".seen-chat-window .seen-chat-header");
        const safeAreaHeight = document.querySelector(".seen-safe-area-top")?.getBoundingClientRect().height ?? -1;
        return {
          headerTop: header ? Math.round(header.getBoundingClientRect().top) : -1,
          safeAreaHeight: Math.round(safeAreaHeight),
          emptyNavCount: document.querySelectorAll("#app > .van-nav-bar").length,
        };
      });
      check("聊天窗口顶部无多余留白：标题栏紧贴可视区顶部且无空导航栏",
          topLayout.headerTop === topLayout.safeAreaHeight && topLayout.safeAreaHeight === 0 && topLayout.emptyNavCount === 0,
          JSON.stringify(topLayout));
      await enterVoicePanel(page);
      const hintText = (await page.locator(".seen-voice-panel__hint").textContent())?.trim() || "";
      check("移动端提示：不依赖空格键与 Esc，改为触屏手势说明",
        !hintText.includes("空格") && !hintText.includes("Esc") && hintText.includes("按住圆按钮") && hintText.includes("上滑取消") && hintText.includes("点击退出"),
        hintText);
      const row = await inputBarSingleRow(page);
      check("移动端录音态：底部按钮保持一行", row.singleRow, `wrap=${row.wrap} height=${row.height}`);

      // 真实长按录音：真实 getUserMedia（假音频设备）+ MediaRecorder
      const center = await micCenter(page);
      await touchStart(cdp, center);
      const recordingStarted = await waitFor(async () =>
        await page.evaluate(() => window.__voiceStats.getUserMediaCalls === 1 && window.__voiceStats.activeTracks === 1)
        && (await page.locator(".seen-voice-mic--recording").count()) === 1
        && (await page.locator(".seen-voice-panel .seen-voice-wave--playing").count()) === 1, 3000);
      check("触屏长按圆按钮：真实申请麦克风（授权允许）并进入录音态", recordingStarted);
      await page.waitForTimeout(500);
      const statsDuring = await page.evaluate(() => ({...window.__voiceStats}));
      await page.screenshot({path: path.join(outputDir, "mobile-01-recording.png")});

      // 松开发送：真实停止录音器、释放音轨、上传并发送
      await touchEnd(cdp);
      const sent = await waitFor(async () =>
        (await page.locator(".seen-voice-mic--recording").count()) === 0
        && (await page.evaluate(() => window.__voiceStats.activeTracks)) === 0
        && uploadCalls === 1 && sendCalls === 1
        && (await page.locator("#chatRecordList .seen-voice-wave").count()) === 2, 6000);
      const statsAfterSend = await page.evaluate(() => ({...window.__voiceStats}));
      check("松开圆按钮：录音结束、释放麦克风并上传发送语音", sent,
        `gum=${statsAfterSend.getUserMediaCalls} activeTracks=${statsAfterSend.activeTracks} upload=${uploadCalls} send=${sendCalls}`);
      check("录音期间音轨保持占用、发送后归零", statsDuring.activeTracks === 1 && statsAfterSend.activeTracks === 0);
      check("发送后聊天列表收敛为一条新语音（无重复气泡）",
        (await page.locator("#chatRecordList .seen-voice-wave").count()) === 2);

      // 播放效果：播放中展示暂停图标与声波，再暂停复位，再播放到结束自动复位
      const wave = page.locator("#chatRecordList .seen-voice-wave").first();
      await wave.click();
      const playing = await waitFor(async () =>
        (await page.locator("#chatRecordList .seen-voice-wave--playing").count()) === 1
        && (await page.locator("#chatRecordList .van-icon-pause-circle").count()) >= 1, 2000);
      check("播放语音：进入播放态（暂停图标 + 声波动画）", playing);
      await page.screenshot({path: path.join(outputDir, "mobile-02-playing.png")});

      await wave.click();
      const paused = await waitFor(async () =>
        (await page.locator("#chatRecordList .seen-voice-wave--playing").count()) === 0
        && (await page.locator("#chatRecordList .van-icon-play-circle").count()) >= 1, 2000);
      check("播放中再次点击：暂停并复位为播放图标", paused);

      await wave.click();
      const replayed = await waitFor(async () =>
        (await page.locator("#chatRecordList .seen-voice-wave--playing").count()) === 1, 2000);
      const endedReset = await waitFor(async () =>
        (await page.locator("#chatRecordList .seen-voice-wave--playing").count()) === 0
        && (await page.locator("#chatRecordList .van-icon-play-circle").count()) >= 1, 3000);
      check("播放至音频结束：自动复位播放态", replayed && endedReset);

      // 上滑取消：手指按住后上移 120px，进入取消态并松开丢弃音频
      const beforeUploads = uploadCalls;
      const beforeSends = sendCalls;
      const center2 = await micCenter(page);
      await touchStart(cdp, center2);
      await waitFor(async () => (await page.locator(".seen-voice-mic--recording").count()) === 1, 2000);
      await page.waitForTimeout(200);
      await touchMove(cdp, {x: center2.x, y: center2.y - 120});
      const cancelHintShown = await waitFor(async () =>
        (await page.locator(".seen-voice-mic--cancel").count()) === 1
        && ((await page.locator(".seen-voice-panel__hint").textContent()) || "").includes("松开手指取消发送"), 1500);
      check("触屏上滑：圆按钮进入取消态并提示松开手指取消发送", cancelHintShown);
      await page.screenshot({path: path.join(outputDir, "mobile-03-slide-cancel.png")});
      await touchEnd(cdp);
      const cancelled = await waitFor(async () =>
        (await page.locator(".seen-voice-mic--recording").count()) === 0
        && (await page.locator(".seen-voice-mic--cancel").count()) === 0
        && (await page.evaluate(() => window.__voiceStats.activeTracks)) === 0, 2500);
      await page.waitForTimeout(300);
      const cancelHintRestored = ((await page.locator(".seen-voice-panel__hint").textContent()) || "").includes("按住圆按钮");
      check("上滑松开：取消发送、不产生新上传/发送并释放麦克风",
        cancelled && cancelHintRestored && uploadCalls === beforeUploads && sendCalls === beforeSends,
        `upload=${uploadCalls} send=${sendCalls} activeTracks=${await page.evaluate(() => window.__voiceStats.activeTracks)}`);

      // 点击退出：收起面板并恢复文本输入框
      await page.getByRole("button", {name: "退出"}).click();
      await page.waitForTimeout(150);
      check("点击退出：收起录音面板并恢复文本输入框",
        (await page.locator(".seen-voice-panel").count()) === 0 && await page.locator("#chat-input-text").isVisible());
    }
    await mainEnv.context.close();

    // ===== 场景 B：麦克风权限被拒绝 → 明确提示并复位 =====
    const denyEnv = await openMobilePage(browser, port, wavBuffer, "deny");
    {
      const {page, cdp} = denyEnv;
      await enterVoicePanel(page);
      const center = await micCenter(page);
      await touchStart(cdp, center);
      await page.waitForTimeout(250);
      await touchEnd(cdp);
      const dialogShown = await waitFor(async () => (await page.locator(".van-dialog__message").count()) === 1, 2500);
      const message = (await page.locator(".van-dialog__message").textContent())?.trim() || "";
      check("权限被拒绝：弹出麦克风授权失败提示", dialogShown && message.includes("麦克风权限被拒绝"), message);
      await page.screenshot({path: path.join(outputDir, "mobile-04-permission-denied.png")});
      const statsDenied = await page.evaluate(() => ({...window.__voiceStats}));
      check("权限被拒绝：未进入录音态且不残留占用音轨",
        statsDenied.deniedCalls === 1 && statsDenied.activeTracks === 0
        && (await page.locator(".seen-voice-mic--recording").count()) === 0);
      await page.locator(".van-dialog__confirm").click();
      await page.getByRole("button", {name: "退出"}).click();
      await page.waitForTimeout(150);
      check("权限被拒绝后：可正常退出录音面板恢复输入框",
        (await page.locator(".seen-voice-panel").count()) === 0 && await page.locator("#chat-input-text").isVisible());
    }
    await denyEnv.context.close();

    // ===== 场景 C：授权弹窗期间提前松手 → 授权完成后立即停止并释放，不上传 =====
    let slowUploads = 0;
    let slowSends = 0;
    const slowEnv = await openMobilePage(browser, port, wavBuffer, "slow", (url) => {
      if (url.includes("/voice/voice/upload")) slowUploads++;
      if (url.includes("send-voice-message")) slowSends++;
    });
    {
      const {page, cdp} = slowEnv;
      await enterVoicePanel(page);
      const center = await micCenter(page);
      await touchStart(cdp, center);
      // 授权延迟 300ms，按下 80ms 后提前松手
      await page.waitForTimeout(80);
      await touchEnd(cdp);
      await page.waitForTimeout(700);
      const statsSlow = await page.evaluate(() => ({...window.__voiceStats}));
      const notStuck = (await page.locator(".seen-voice-mic--recording").count()) === 0
        && (await page.evaluate(() => window.__voiceStats.activeTracks)) === 0;
      check("授权期间提前松手：授权返回后立即停止并释放麦克风，不上传",
        statsSlow.getUserMediaCalls === 1 && notStuck && slowUploads === 0 && slowSends === 0,
        `gum=${statsSlow.getUserMediaCalls} activeTracks=${statsSlow.activeTracks} upload=${slowUploads} send=${slowSends}`);
    }
    await slowEnv.context.close();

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
