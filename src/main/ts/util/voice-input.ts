/**
 * 录音输入区交互判定工具（微信式「按住空格说话」）。
 *
 * 抽离键盘事件与时长格式化的纯逻辑，便于 Vitest 单元测试；
 * 不依赖 DOM、Vue 或 Vant，ChatWindow.vue 直接复用。
 * @author 池老师
 */

/** 键盘事件最小结构，兼容 KeyboardEvent 与测试桩对象 */
export interface VoiceKeyEventLike {
  code?: string;
  key?: string;
  repeat?: boolean;
  preventDefault?: () => void;
}

/** 判断是否为「开始录音」的空格按下事件（忽略长按产生的重复 keydown） */
export const isVoiceStartKey = (event: VoiceKeyEventLike): boolean =>
    (event.code === "Space" || event.key === " ") && !event.repeat;

/** 判断是否为「结束录音」的空格松开事件 */
export const isVoiceEndKey = (event: VoiceKeyEventLike): boolean =>
    event.code === "Space" || event.key === " ";

/** 判断是否为「退出录音面板」的 Esc 键 */
export const isVoiceExitKey = (event: VoiceKeyEventLike): boolean =>
    event.code === "Escape" || event.key === "Escape";

/** 将录音秒数格式化为 m:ss，供录音面板与语音气泡复用 */
export const formatVoiceDuration = (seconds: number): string => {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
};

/** 输入能力最小结构，兼容 window.matchMedia 与单元测试桩 */
export interface VoicePointerEnvLike {
  /** 是否粗指针（触屏为主） */
  coarsePointer?: boolean;
  /** 是否存在精细指针（鼠标/触控板） */
  finePointer?: boolean;
}

/** 判断是否为触屏主输入：移动端没有空格键与 Esc 键，交互与提示必须与桌面区分 */
export const isTouchPrimaryVoiceInput = (env: VoicePointerEnvLike): boolean =>
    Boolean(env.coarsePointer) && !env.finePointer;

/** 录音面板提示文案：移动端按触屏手势说明，桌面端保留空格/Esc 快捷键 */
export const voicePanelHint = (touchPrimary: boolean): string =>
    touchPrimary
        ? "按住圆按钮说话，松开发送；上滑取消，点击退出"
        : "按住空格键开始说话，按 Esc 键或点击退出";

/** 语音入口状态文案：面板展开时展示当前操作方式 */
export const voiceEntryLabel = (touchPrimary: boolean, recording: boolean): string => {
  if (touchPrimary) {
    return recording ? "正在录音，松开按钮发送" : "按住圆按钮开始说话";
  }
  return recording ? "正在录音，松开空格发送" : "按住空格键开始说话";
};

/** 触屏上滑取消发送的位移阈值（px） */
export const VOICE_SLIDE_CANCEL_THRESHOLD = 80;

/** 判断手指是否上滑超过取消阈值 */
export const isVoiceSlideCancel = (
    startY: number,
    currentY: number,
    threshold = VOICE_SLIDE_CANCEL_THRESHOLD,
): boolean => startY - currentY >= threshold;
