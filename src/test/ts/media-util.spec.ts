// @vitest-environment node
import {afterEach, describe, expect, it, vi} from "vitest";
import {MediaUtil} from "../../main/ts/util/media-util";

/**
 * 录音与音频工具测试：能力检测兜底、错误文案归一、流释放与音频时长解析。
 *
 * @author 池老师
 */
describe("media-util 录音异常兜底", () => {
  afterEach(() => {
    // 清理可能注入的音频全局替身，避免用例相互影响
    delete (globalThis as {AudioContext?: unknown}).AudioContext;
    vi.unstubAllGlobals();
  });

  it("非安全上下文（无 mediaDevices）应判定不支持并提示 HTTPS", () => {
    const result = MediaUtil.checkRecordingSupport({
      hasMediaDevices: false,
      hasGetUserMedia: false,
      hasMediaRecorder: true,
      isSecureContext: false,
    });
    expect(result.supported).toBe(false);
    expect(result.message).toContain("HTTPS");
  });

  it("能力齐全时应判定支持录音", () => {
    const result = MediaUtil.checkRecordingSupport({
      hasMediaDevices: true,
      hasGetUserMedia: true,
      hasMediaRecorder: true,
      isSecureContext: true,
    });
    expect(result.supported).toBe(true);
    expect(result.message).toBe("");
  });

  it("缺少 MediaRecorder 时应判定不支持并提示更换浏览器", () => {
    const result = MediaUtil.checkRecordingSupport({
      hasMediaDevices: true,
      hasGetUserMedia: true,
      hasMediaRecorder: false,
      isSecureContext: true,
    });
    expect(result.supported).toBe(false);
    expect(result.message).toContain("不支持录音");
  });

  it("detectRecordingEnv 在 node 环境应返回不支持，不抛同步异常", () => {
    // node 环境没有完整媒体接口，检测本身不能抛出 TypeError
    const env = MediaUtil.detectRecordingEnv();
    expect(env.hasMediaDevices).toBe(false);
    expect(MediaUtil.checkRecordingSupport(env).supported).toBe(false);
  });

  it("describeRecordingError 按异常名给出对应提示", () => {
    expect(MediaUtil.describeRecordingError({name: "NotAllowedError"})).toContain("权限被拒绝");
    expect(MediaUtil.describeRecordingError({name: "NotFoundError"})).toContain("未检测到");
    expect(MediaUtil.describeRecordingError({name: "NotReadableError"})).toContain("占用");
    // 未知异常与 null 均应落到兜底文案
    expect(MediaUtil.describeRecordingError(new Error("boom"))).toContain("录音启动失败");
    expect(MediaUtil.describeRecordingError(null)).toContain("录音启动失败");
  });

  it("stopStream 应停止全部音轨并容忍空值", () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    // 构造仅含 getTracks 的替身流即可
    const stream = {getTracks: () => [{stop: stopA}, {stop: stopB}]} as unknown as MediaStream;
    MediaUtil.stopStream(stream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
    // 空值安全
    expect(() => MediaUtil.stopStream(null)).not.toThrow();
    expect(() => MediaUtil.stopStream(undefined)).not.toThrow();
  });

  it("audioDurationFromUrl 无 AudioContext 时返回 0", async () => {
    await expect(MediaUtil.audioDurationFromUrl("blob:demo")).resolves.toBe(0);
  });

  it("audioDurationFromUrl 解码成功返回向上取整秒数并关闭上下文", async () => {
    const close = vi.fn().mockResolvedValue(undefined);
    const decodeAudioData = vi.fn().mockResolvedValue({duration: 2.3});
    // 注入最小 AudioContext 替身
    (globalThis as {AudioContext?: unknown}).AudioContext = class {
      decodeAudioData = decodeAudioData;
      close = close;
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({arrayBuffer: () => Promise.resolve(new ArrayBuffer(8))}));
    await expect(MediaUtil.audioDurationFromUrl("blob:demo")).resolves.toBe(3);
    expect(decodeAudioData).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("audioDurationFromUrl 解码失败返回 0 且仍关闭上下文", async () => {
    const close = vi.fn().mockResolvedValue(undefined);
    (globalThis as {AudioContext?: unknown}).AudioContext = class {
      decodeAudioData = vi.fn().mockRejectedValue(new Error("decode failed"));
      close = close;
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({arrayBuffer: () => Promise.resolve(new ArrayBuffer(8))}));
    await expect(MediaUtil.audioDurationFromUrl("blob:demo")).resolves.toBe(0);
    expect(close).toHaveBeenCalledTimes(1);
  });
});
