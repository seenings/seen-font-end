import {describe, expect, it} from "vitest";
import {
  createTypingDraftScheduler,
  normalizeTypingDraft,
  parseTypingDraftEvent,
  TYPING_DRAFT_MAX_LENGTH,
  type TypingDraftTimerApi,
} from "../../main/ts/util/typing-draft.ts";

/** 可控假定时器：记录回调并按顺序推进，便于验证节流窗口 */
const createFakeTimers = () => {
  let nextId = 1;
  const tasks = new Map<number, { callback: () => void; delay: number }>();
  const api: TypingDraftTimerApi = {
    setTimeout: (callback, delay) => {
      const id = nextId++;
      tasks.set(id, {callback, delay});
      return id;
    },
    clearTimeout: (handle) => {
      tasks.delete(handle as number);
    },
  };
  /** 触发当前所有到期的定时器（一次推进一个窗口） */
  const runAll = () => {
    const entries = [...tasks.entries()];
    tasks.clear();
    entries.forEach(([, task]) => task.callback());
  };
  /** 当前等待中的定时器数量 */
  const size = () => tasks.size;
  /** 最近一次注册的定时器延迟 */
  const lastDelay = () => {
    const values = [...tasks.values()];
    return values.length > 0 ? values[values.length - 1].delay : null;
  };
  return {api, runAll, size, lastDelay};
};

describe("输入草稿归一化与事件解析", () => {
  it("去首尾空白并按最大长度截断，保留正文内部换行", () => {
    expect(normalizeTypingDraft("  你好  ")).toBe("你好");
    expect(normalizeTypingDraft("第一行\n第二行")).toBe("第一行\n第二行");
    expect(normalizeTypingDraft("   ")).toBe("");
    expect(normalizeTypingDraft(null)).toBe("");
    expect(normalizeTypingDraft(undefined)).toBe("");
    const longText = "a".repeat(TYPING_DRAFT_MAX_LENGTH + 10);
    expect(normalizeTypingDraft(` ${longText} `).length).toBe(TYPING_DRAFT_MAX_LENGTH);
  });

  it("仅接受当前聊天对象的 typing 事件并返回归一化文字", () => {
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: 1, text: " 你好 "}), 1)).toBe("你好");
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: "1", text: "在吗"}), 1)).toBe("在吗");
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: 1, text: "   "}), 1)).toBe("");
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: 1, text: null}), 1)).toBe("");
  });

  it("忽略非法 JSON、其他发送方与异常结构", () => {
    expect(parseTypingDraftEvent("", 1)).toBeNull();
    expect(parseTypingDraftEvent("not-json", 1)).toBeNull();
    expect(parseTypingDraftEvent("[]", 1)).toBeNull();
    expect(parseTypingDraftEvent("null", 1)).toBeNull();
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: 2, text: "别人"}), 1)).toBeNull();
    expect(parseTypingDraftEvent(JSON.stringify({text: "缺少来源"}), 1)).toBeNull();
    expect(parseTypingDraftEvent(JSON.stringify({fromUserId: 1, text: "你好"}), Number.NaN)).toBeNull();
  });
});

describe("输入草稿节流调度器", () => {
  it("首次输入立即发送，节流窗口内合并为最新文字", () => {
    const fake = createFakeTimers();
    const sent: string[] = [];
    const scheduler = createTypingDraftScheduler((text) => sent.push(text), 250, fake.api);
    scheduler.schedule("你");
    scheduler.schedule("你好");
    scheduler.schedule("你好呀");
    // 首次立即发送，窗口内只暂存最新值
    expect(sent).toEqual(["你"]);
    expect(fake.lastDelay()).toBe(250);
    // 窗口结束发送最新草稿并开启下一个窗口
    fake.runAll();
    expect(sent).toEqual(["你", "你好呀"]);
    expect(fake.size()).toBe(1);
    // 无新输入时窗口自然结束
    fake.runAll();
    expect(fake.size()).toBe(0);
    expect(sent).toEqual(["你", "你好呀"]);
  });

  it("相同内容不重复发送，清空时发送空串并取消待发送定时器", () => {
    const fake = createFakeTimers();
    const sent: string[] = [];
    const scheduler = createTypingDraftScheduler((text) => sent.push(text), 250, fake.api);
    scheduler.schedule("好");
    scheduler.schedule("好");
    fake.runAll();
    expect(sent).toEqual(["好"]);
    // 再次输入后清空：取消待发送内容并通知清空
    scheduler.schedule("好的");
    scheduler.schedule("   ");
    expect(sent).toEqual(["好", ""]);
    expect(fake.size()).toBe(0);
    // 未发送过任何非空草稿时清空不产生请求
    const emptySent: string[] = [];
    const emptyScheduler = createTypingDraftScheduler((text) => emptySent.push(text), 250, fake.api);
    emptyScheduler.schedule("");
    expect(emptySent).toEqual([]);
  });

  it("dispose 释放定时器且不再发送", () => {
    const fake = createFakeTimers();
    const sent: string[] = [];
    const scheduler = createTypingDraftScheduler((text) => sent.push(text), 250, fake.api);
    scheduler.schedule("a");
    scheduler.dispose();
    expect(fake.size()).toBe(0);
    fake.runAll();
    expect(sent).toEqual(["a"]);
  });
});
