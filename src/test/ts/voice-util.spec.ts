// @vitest-environment node
import {describe, expect, it} from "vitest";
import {VoiceUtil} from "../../main/ts/util/voice-util";

/**
 * 语音资源地址工具测试：相对地址补全、令牌参数追加与已有查询参数合并。
 *
 * @author 池老师
 */
describe("voice-util 语音资源地址", () => {
  it("相对地址补全基准地址并追加 seen-token 参数", () => {
    const result = new URL(VoiceUtil.withTokenQuery("/seen/voice-v1/a.webm", "seen-token", "jwt-1"));
    expect(result.pathname).toBe("/seen/voice-v1/a.webm");
    expect(result.searchParams.get("seen-token")).toBe("jwt-1");
  });

  it("已有查询参数时合并而非覆盖", () => {
    const result = new URL(VoiceUtil.withTokenQuery("/seen/voice-v1/a.webm?x=1", "seen-token", "jwt-1"));
    expect(result.searchParams.get("x")).toBe("1");
    expect(result.searchParams.get("seen-token")).toBe("jwt-1");
  });

  it("令牌为空时不追加参数", () => {
    const result = new URL(VoiceUtil.withTokenQuery("/seen/voice-v1/a.webm", "seen-token", ""));
    expect(result.searchParams.has("seen-token")).toBe(false);
  });

  it("绝对地址原样保留域名", () => {
    const result = new URL(VoiceUtil.withTokenQuery("https://example.com/seen/voice-v1/a.webm", "seen-token", "jwt"));
    expect(result.origin).toBe("https://example.com");
    expect(result.searchParams.get("seen-token")).toBe("jwt");
  });
});
