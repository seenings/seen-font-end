/**
 * 聊天输入草稿实时同步工具：
 * 发送端把输入框文字节流推送给后端 SSE，接收端解析 typing 事件并归一化展示。
 * 本文件为纯逻辑实现，方便 Vitest 在 Node 环境直接覆盖。
 *
 * @author 池老师
 */
export const TYPING_DRAFT_MAX_LENGTH = 500;
export const TYPING_DRAFT_THROTTLE_MS = 250;
export const TYPING_DRAFT_PREVIEW_EXPIRE_MS = 6000;

/**
 * 归一化待同步的输入草稿：去首尾空白并按最大长度截断，规则与后端一致。
 *
 * @param text 原始输入文字
 * @returns 归一化后的草稿文字，空值返回空串
 */
export const normalizeTypingDraft = (text: string | null | undefined): string => {
  // 非字符串按清空草稿处理，避免异常数据进入推送
  if (typeof text !== "string") {
    return "";
  }
  // 去除首尾空白，保留正文内部换行与空格
  const trimmed = text.trim();
  // 超过最大长度截断，避免超长草稿占用带宽
  return trimmed.length > TYPING_DRAFT_MAX_LENGTH
      ? trimmed.slice(0, TYPING_DRAFT_MAX_LENGTH)
      : trimmed;
};

/**
 * 解析 SSE typing 事件数据：仅接受来自当前聊天对象的事件，返回归一化后的草稿文字。
 * 非法 JSON、非对象、来源不匹配返回 null；合法但空文本返回空串（表示清空预览）。
 *
 * @param raw                 SSE 事件 data 字符串
 * @param expectedFromUserId  当前聊天对象用户ID
 * @returns 归一化草稿文字；非法或非当前聊天对象返回 null
 */
export const parseTypingDraftEvent = (
    raw: string,
    expectedFromUserId: number
): string | null => {
  // 空数据直接忽略
  if (typeof raw !== "string" || raw.trim() === "") {
    return null;
  }
  let payload: unknown;
  try {
    // SSE 事件 data 为 JSON 字符串，解析失败视为非法事件
    payload = JSON.parse(raw);
  } catch {
    return null;
  }
  // 只接受普通对象，数组与 null 均忽略
  if (payload === null || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const record = payload as Record<string, unknown>;
  // 兼容数字与数字字符串形式的 fromUserId
  const fromUserId = typeof record.fromUserId === "number"
      ? record.fromUserId
      : typeof record.fromUserId === "string" && record.fromUserId.trim() !== ""
          ? Number(record.fromUserId)
          : Number.NaN;
  // 来源缺失、非有限数字或不是当前聊天对象时忽略，避免其他会话草稿串入
  if (!Number.isFinite(fromUserId) || !Number.isFinite(expectedFromUserId)
      || fromUserId !== expectedFromUserId) {
    return null;
  }
  // text 非字符串按空草稿处理，用于隐藏预览
  if (typeof record.text !== "string") {
    return "";
  }
  // 返回与发送端一致的归一化文字
  return normalizeTypingDraft(record.text);
};

/**
 * 定时器抽象：便于单元测试用假定时器验证节流与清理逻辑。
 */
export interface TypingDraftTimerApi {
  setTimeout(callback: () => void, delay: number): unknown;
  clearTimeout(handle: unknown): void;
}

/**
 * 输入草稿调度器：首次输入立即发送，持续输入按节流窗口合并，清空时发送空串。
 */
export interface TypingDraftScheduler {
  /**
   * 输入变化时调用：归一化后按节流策略推送草稿。
   */
  schedule(text: string): void;
  /**
   * 清空草稿：取消待发送定时器，并在已推送过非空草稿时通知接收方清空预览。
   */
  clear(): void;
  /**
   * 卸载时释放定时器，不再发送任何请求。
   */
  dispose(): void;
}

/**
 * 创建输入草稿调度器。
 *
 * @param sender  草稿发送函数（接收归一化后的文字，空串表示清空）
 * @param delayMs 节流窗口毫秒数
 * @param timers  定时器实现，默认使用全局 setTimeout / clearTimeout
 * @returns 可调度、清理与释放的调度器
 */
export const createTypingDraftScheduler = (
    sender: (text: string) => void,
    delayMs: number = TYPING_DRAFT_THROTTLE_MS,
    timers: TypingDraftTimerApi = {
      setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
      clearTimeout: (handle) => globalThis.clearTimeout(
          handle as ReturnType<typeof globalThis.setTimeout>
      ),
    }
): TypingDraftScheduler => {
  // 当前节流窗口定时器句柄，null 表示空闲
  let timer: unknown = null;
  // 节流窗口内最新待发送草稿，null 表示无待发送内容
  let pending: string | null = null;
  // 最近一次已发送的草稿，null 表示尚未发送过
  let lastSent: string | null = null;

  /**
   * 仅当草稿相对上次发送有变化时才发送，避免重复请求。
   */
  const emit = (text: string) => {
    if (text !== lastSent) {
      lastSent = text;
      sender(text);
    }
  };

  /**
   * 取消当前节流定时器。
   */
  const cancelTimer = () => {
    if (timer !== null) {
      timers.clearTimeout(timer);
      timer = null;
    }
  };

  /**
   * 节流窗口结束：若期间有新输入则发送最新草稿并开启下一个窗口。
   */
  const onTimer = () => {
    timer = null;
    if (pending !== null) {
      const next = pending;
      pending = null;
      emit(next);
      // 窗口内持续有输入时保持节流窗口，直到无新输入自然结束
      timer = timers.setTimeout(onTimer, delayMs);
    }
  };

  /**
   * 清空本地状态并在已发送过非空草稿时通知接收方清空预览。
   */
  const clear = () => {
    cancelTimer();
    pending = null;
    if (lastSent !== null && lastSent !== "") {
      lastSent = "";
      sender("");
    }
  };

  return {
    schedule(text: string) {
      const normalized = normalizeTypingDraft(text);
      // 输入框为空或仅剩空白：立即清空对方预览
      if (normalized === "") {
        clear();
        return;
      }
      // 空闲窗口：立即发送首字，开启节流窗口
      if (timer === null) {
        emit(normalized);
        timer = timers.setTimeout(onTimer, delayMs);
        return;
      }
      // 窗口内继续输入：只记录最新内容，窗口结束统一发送
      pending = normalized;
    },
    clear,
    dispose() {
      cancelTimer();
      pending = null;
    },
  };
};
