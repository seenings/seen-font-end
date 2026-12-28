/**
 * 页面加载态协调器单测：覆盖骨架延迟显示、首批请求淡出、静态页跳过与超时兜底。
 *
 * @author 池老师
 */
import {afterEach, beforeEach, describe, expect, it, vi} from "vitest";
import {
    beginPageLoading,
    finishPageLoading,
    notifyRequestSettled,
    notifyRequestStarted,
    pageLoadingState,
    resolveSkeletonVariant
} from "../../main/ts/util/consumer/page-loading.ts";

describe("page-loading 页面加载态协调器", () => {
    beforeEach(() => {
        // 使用假定时器精确控制延迟显示、最小展示时长与超时兜底
        vi.useFakeTimers();
        finishPageLoading();
    });

    afterEach(() => {
        // 每个用例结束后清理状态并恢复真实定时器
        finishPageLoading();
        vi.useRealTimers();
    });

    it("路由版式映射：聊天列表/推荐卡片/个人主页/表单", () => {
        expect(resolveSkeletonVariant("/consumer/first/ChatList")).toBe("list");
        expect(resolveSkeletonVariant("/consumer/first/MainSwipe")).toBe("card");
        expect(resolveSkeletonVariant("/consumer/introduce/PersonIntroduce")).toBe("profile");
        expect(resolveSkeletonVariant("/consumer/chat/ChatWindow")).toBe("chat");
        expect(resolveSkeletonVariant("/consumer/info/EditBasicInformation")).toBe("form");
        expect(resolveSkeletonVariant("/consumer/anything/Else")).toBe("detail");
    });

    it("进入业务页后延迟显示骨架，首批请求完成后淡出", () => {
        beginPageLoading("/consumer/first/ChatList");
        // 立即检查：延迟窗口内尚未显示，避免闪烁
        expect(pageLoadingState.active).toBe(false);
        // 模拟页面发出两个首批请求
        notifyRequestStarted();
        notifyRequestStarted();
        // 等待延迟显示窗口
        vi.advanceTimersByTime(120);
        expect(pageLoadingState.active).toBe(true);
        // 第一个请求完成：仍有未结束请求，骨架保持
        notifyRequestSettled();
        expect(pageLoadingState.active).toBe(true);
        // 第二个请求完成：满足最小展示时长后淡出
        notifyRequestSettled();
        vi.advanceTimersByTime(240);
        expect(pageLoadingState.active).toBe(false);
    });

    it("快速请求在延迟窗口内完成时不显示骨架", () => {
        beginPageLoading("/consumer/first/MainSwipe");
        notifyRequestStarted();
        notifyRequestSettled();
        // 快请求直接结束，后续时间推进也不会再闪出骨架
        vi.advanceTimersByTime(300);
        expect(pageLoadingState.active).toBe(false);
    });

    it("静态页与登录页不触发骨架", () => {
        beginPageLoading("/consumer/sys/AboutSeen");
        vi.advanceTimersByTime(500);
        expect(pageLoadingState.active).toBe(false);
    });

    it("页面无请求或长连接时由超时兜底自动退出", () => {
        beginPageLoading("/consumer/first/ChatList");
        vi.advanceTimersByTime(120);
        expect(pageLoadingState.active).toBe(true);
        // 超过最大等待时间后即使没有请求结束也会退出
        vi.advanceTimersByTime(2600);
        expect(pageLoadingState.active).toBe(false);
    });
});
