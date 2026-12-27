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
