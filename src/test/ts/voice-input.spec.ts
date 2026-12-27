import {describe, expect, it} from "vitest";
import {
  formatVoiceDuration,
  isVoiceEndKey,
  isVoiceExitKey,
  isVoiceStartKey,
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
});
