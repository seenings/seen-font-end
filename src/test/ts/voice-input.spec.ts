import {describe, expect, it} from "vitest";
import {
  formatVoiceDuration,
  isTouchPrimaryVoiceInput,
  isVoiceEndKey,
  isVoiceExitKey,
  isVoiceSlideCancel,
  isVoiceStartKey,
  VOICE_SLIDE_CANCEL_THRESHOLD,
  voiceEntryLabel,
  voicePanelHint,
} from "../../main/ts/util/voice-input.ts";

describe("录音输入区交互判定", () => {
  it("空格按下开始录音，长按重复事件被忽略", () => {
    expect(isVoiceStartKey({code: "Space", key: " ", repeat: false})).toBe(true);
    expect(isVoiceStartKey({code: "Space", key: " ", repeat: true})).toBe(false);
    expect(isVoiceStartKey({key: " "})).toBe(true);
    expect(isVoiceStartKey({code: "Enter", key: "Enter"})).toBe(false);
  });

  it("空格松开结束录音", () => {
    expect(isVoiceEndKey({code: "Space", key: " "})).toBe(true);
    expect(isVoiceEndKey({key: " "})).toBe(true);
    expect(isVoiceEndKey({code: "Escape", key: "Escape"})).toBe(false);
  });

  it("Esc 退出录音面板", () => {
    expect(isVoiceExitKey({code: "Escape", key: "Escape"})).toBe(true);
    expect(isVoiceExitKey({key: "Escape"})).toBe(true);
    expect(isVoiceExitKey({code: "Space", key: " "})).toBe(false);
  });

  it("时长格式化为 m:ss 并处理异常输入", () => {
    expect(formatVoiceDuration(0)).toBe("0:00");
    expect(formatVoiceDuration(5.9)).toBe("0:05");
    expect(formatVoiceDuration(65)).toBe("1:05");
    expect(formatVoiceDuration(-3)).toBe("0:00");
    expect(formatVoiceDuration(Number.NaN)).toBe("0:00");
  });

  it("触屏主输入判定：仅粗指针且无精细指针视为移动端", () => {
    expect(isTouchPrimaryVoiceInput({coarsePointer: true, finePointer: false})).toBe(true);
    // 带触屏的笔记本同时具备精细指针，仍按桌面处理
    expect(isTouchPrimaryVoiceInput({coarsePointer: true, finePointer: true})).toBe(false);
    expect(isTouchPrimaryVoiceInput({coarsePointer: false, finePointer: true})).toBe(false);
    expect(isTouchPrimaryVoiceInput({})).toBe(false);
  });

  it("录音面板提示按平台区分：移动端不依赖空格与 Esc", () => {
    const desktopHint = voicePanelHint(false);
    expect(desktopHint).toContain("空格键");
    expect(desktopHint).toContain("Esc");
    const touchHint = voicePanelHint(true);
    expect(touchHint).not.toContain("空格");
    expect(touchHint).not.toContain("Esc");
    expect(touchHint).toContain("按住圆按钮");
    expect(touchHint).toContain("上滑取消");
    expect(touchHint).toContain("点击退出");
  });

  it("语音入口状态文案按平台与录音状态切换", () => {
    expect(voiceEntryLabel(false, false)).toBe("按住空格键开始说话");
    expect(voiceEntryLabel(false, true)).toBe("正在录音，松开空格发送");
    expect(voiceEntryLabel(true, false)).toBe("按住圆按钮开始说话");
    expect(voiceEntryLabel(true, true)).toBe("正在录音，松开按钮发送");
  });

  it("触屏上滑超过阈值才取消发送", () => {
    expect(VOICE_SLIDE_CANCEL_THRESHOLD).toBe(80);
    expect(isVoiceSlideCancel(500, 500)).toBe(false);
    expect(isVoiceSlideCancel(500, 430)).toBe(false);
    expect(isVoiceSlideCancel(500, 420)).toBe(true);
    // 向下移动不触发取消
    expect(isVoiceSlideCancel(500, 600)).toBe(false);
    // 支持自定义阈值
    expect(isVoiceSlideCancel(500, 460, 30)).toBe(true);
  });
});
