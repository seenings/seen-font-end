/**
 * 页面加载态协调器：为 /consumer 下所有页面提供统一的骨架屏与平滑过渡控制。
 * 与 seen-axios 联动：路由进入后等待首批请求结束再淡出骨架，
 * 并带有延迟显示、最小展示时长与超时兜底，避免快速请求闪烁或长连接卡住加载态。
 *
 * @author 池老师
 */
import {reactive} from "vue";

/** 骨架屏版式类型：按页面形态选择更贴近真实结构的占位 */
export type SeenSkeletonVariant =
    | "list"
    | "card"
    | "profile"
    | "chat"
    | "form"
    | "detail"
    | "center";

/** 纯静态或自带完整首屏的页面：无需骨架，避免多余遮罩 */
const NO_SKELETON_PAGES = [
    "WelcomePage",
    "LoginPage",
    "AboutSeen",
    "PrivacySecurity",
    "PageNotFound"
];

/** 骨架延迟显示：请求很快返回时不展示骨架，避免一闪而过 */
const SHOW_DELAY_MS = 120;
/** 骨架最小展示时长：已经显示后保持一小段时间，避免视觉抖动 */
const MIN_SHOW_MS = 240;
/** 骨架最长等待：防止页面不发请求或长连接导致骨架常驻 */
const MAX_WAIT_MS = 2600;

/** 全局页面加载状态，供 App.vue 骨架组件消费 */
export const pageLoadingState = reactive({
    active: false,
    variant: "list" as SeenSkeletonVariant
});

/** 当前是否处于首次加载观察窗口 */
let observing = false;
/** 观察窗口内尚未结束的请求数量 */
let pendingRequests = 0;
/** 延迟显示定时器 */
let showTimer: ReturnType<typeof setTimeout> | null = null;
/** 超时兜底定时器 */
let timeoutTimer: ReturnType<typeof setTimeout> | null = null;
/** 最小展示时长定时器 */
let minShowTimer: ReturnType<typeof setTimeout> | null = null;
/** 骨架开始显示的时刻 */
let shownAt = 0;

/** 清理当前页面的所有定时器 */
function clearTimers(): void {
    if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
    }
    if (timeoutTimer !== null) {
        clearTimeout(timeoutTimer);
        timeoutTimer = null;
    }
    if (minShowTimer !== null) {
        clearTimeout(minShowTimer);
        minShowTimer = null;
    }
}

/** 按路由路径推断最贴近页面结构的骨架版式 */
export function resolveSkeletonVariant(path: string): SeenSkeletonVariant {
    if (path.endsWith("/MainSwipe")) {
        return "card";
    }
    if (path.endsWith("/ChatList")) {
        return "list";
    }
    if (path.endsWith("/ChatWindow")) {
        return "chat";
    }
    if (path.endsWith("/PersonIntroduce") || path.endsWith("/RecUserInfo") || path.endsWith("/SendUserInfo")) {
        return "profile";
    }
    if (path.endsWith("/EditBasicInformation") || path.endsWith("/EditPersonIntroduce")
        || path.endsWith("/EditTag") || path.endsWith("/EditUserPhoto")
        || path.endsWith("/SettingPage") || path.endsWith("/BasicInfo")) {
        return "form";
    }
    return "detail";
}

/** 路由进入时开启一次页面加载观察；静态页面直接跳过 */
export function beginPageLoading(path: string): void {
    clearTimers();
    pageLoadingState.active = false;
    observing = false;
    pendingRequests = 0;
    shownAt = 0;
    // 仅处理 consumer 业务页面，且跳过自带完整首屏的静态页面
    if (!path.startsWith("/consumer/")
        || NO_SKELETON_PAGES.some((name) => path.endsWith(name))) {
        return;
    }
    // 进入观察窗口并选定骨架版式
    observing = true;
    pageLoadingState.variant = resolveSkeletonVariant(path);
    // 延迟显示骨架：网络快时用户几乎无感
    showTimer = setTimeout(() => {
        showTimer = null;
        if (!observing) {
            return;
        }
        shownAt = Date.now();
        pageLoadingState.active = true;
    }, SHOW_DELAY_MS);
    // 超时兜底：即使没有请求或存在长连接，也保证骨架自动退出
    timeoutTimer = setTimeout(() => finishPageLoading(), MAX_WAIT_MS);
}

/** 请求开始：仅统计首次加载窗口内的业务请求 */
export function notifyRequestStarted(): void {
    if (observing) {
        pendingRequests += 1;
    }
}

/** 请求结束（成功或失败）：首批请求全部归零后淡出骨架 */
export function notifyRequestSettled(): void {
    if (!observing) {
        return;
    }
    pendingRequests = Math.max(0, pendingRequests - 1);
    if (pendingRequests > 0) {
        return;
    }
    // 请求在延迟显示前就已完成：取消尚未触发的骨架，保持页面干净
    if (showTimer !== null) {
        clearTimeout(showTimer);
        showTimer = null;
    }
    if (!pageLoadingState.active) {
        finishPageLoading();
        return;
    }
    // 已显示骨架时保证最小展示时长，避免闪烁
    const elapsed = Date.now() - shownAt;
    const wait = Math.max(0, MIN_SHOW_MS - elapsed);
    minShowTimer = setTimeout(() => finishPageLoading(), wait);
}

/** 立即结束页面加载态并清理定时器 */
export function finishPageLoading(): void {
    clearTimers();
    observing = false;
    pendingRequests = 0;
    pageLoadingState.active = false;
}
