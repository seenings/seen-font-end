// @vitest-environment node
import {describe, expect, it} from "vitest";
import {DateUtil} from "../../main/ts/util/date-util";

/**
 * 日期工具时区行为测试：验证服务端时间解析、指定时区格式化与纯日期处理。
 *
 * @author 池老师
 */
describe("date-util 时区处理", () => {
  /**
   * 无偏移的服务端字符串应按 UTC 墙上时间解析，而不是浏览器本地时区。
   */
  it("parseServerDateTime 将无偏移字符串按 UTC 解析", () => {
    // 无偏移字符串代表服务端 UTC 时间
    const date = DateUtil.parseServerDateTime("2026-12-23T22:30:15");
    // 断言绝对时刻正确
    expect(date.toISOString()).toBe("2026-12-23T22:30:15.000Z");
  });

  /**
   * 带 Z 或时区偏移的字符串应按绝对时刻解析。
   */
  it("parseServerDateTime 正确解析带偏移字符串", () => {
    // 带 Z 的 UTC 字符串
    expect(DateUtil.parseServerDateTime("2026-12-23T22:30:15Z").toISOString()).toBe("2026-12-23T22:30:15.000Z");
    // 带 +08:00 偏移的字符串应换算到同一绝对时刻
    expect(DateUtil.parseServerDateTime("2026-12-24T06:30:15+08:00").toISOString()).toBe("2026-12-23T22:30:15.000Z");
  });

  /**
   * 空字符串、空值应返回非法日期，时间戳与 Date 直接透传。
   */
  it("parseServerDateTime 处理空值与 Date/时间戳", () => {
    // 空串返回非法日期
    expect(Number.isNaN(DateUtil.parseServerDateTime("   ").getTime())).toBe(true);
    // 时间戳原样解析
    expect(DateUtil.parseServerDateTime(0).toISOString()).toBe("1970-01-01T00:00:00.000Z");
    // Date 返回副本而非同一引用
    const source = new Date("2026-12-23T22:30:15Z");
    const copy = DateUtil.parseServerDateTime(source);
    expect(copy.getTime()).toBe(source.getTime());
    expect(copy).not.toBe(source);
  });

  /**
   * 指定时区格式化：同一时刻在上海与纽约显示不同本地时间。
   */
  it("formatInZone 按指定 IANA 时区格式化", () => {
    // 上海为 UTC+8，应为次日 06:30
    expect(DateUtil.formatInZone("2026-12-23T22:30:15Z", "Asia/Shanghai", "YYYY-MM-DD HH:mm")).toBe("2026-12-24 06:30");
    // 纽约为 UTC-5（12 月冬令时），应为当日 17:30
    expect(DateUtil.formatInZone("2026-12-23T22:30:15Z", "America/New_York", "YYYY-MM-DD HH:mm")).toBe("2026-12-23 17:30");
  });

  /**
   * 非法时间返回空串，非法时区回退本地格式化且不抛异常。
   */
  it("formatInZone 异常输入有兜底", () => {
    // 非法时间返回空串
    expect(DateUtil.formatInZone("not-a-date", "Asia/Shanghai")).toBe("");
    // 非法时区不抛错，返回非空格式化结果
    expect(DateUtil.formatInZone("2026-12-23T22:30:15Z", "Invalid/Zone", "YYYY").length).toBe(4);
  });

  /**
   * 纯日期按本地年月日构造与格式化，不因 UTC 解析而少一天。
   */
  it("createLocalDate 与 formatDateOnly 不受时区影响", () => {
    // 1999-01-01 当地零点
    const date = DateUtil.createLocalDate("1999", "1", "1");
    // 与本地构造的 Date 完全一致
    expect(date.getTime()).toBe(new Date(1999, 0, 1).getTime());
    // 格式化结果与输入一致，不会变成 1998-12-31
    expect(DateUtil.formatDateOnly(date)).toBe("1999-01-01");
    // 非法日期返回空串
    expect(DateUtil.formatDateOnly(new Date(NaN))).toBe("");
  });

  /**
   * 提交服务端时间应使用带 Z 的 UTC ISO 字符串。
   */
  it("toUtcIso 输出带 Z 的 ISO 字符串", () => {
    // 任意本地 Date 转 ISO 后均为带 Z 的 UTC 字符串
    expect(DateUtil.toUtcIso(new Date("2026-12-23T22:30:15Z"))).toBe("2026-12-23T22:30:15.000Z");
  });

  /**
   * parseDateOnly：纯日期字符串按本地日历日构造，带时间字符串按绝对时刻解析。
   */
  it("parseDateOnly 纯日期不跨日，带时间按绝对时刻解析", () => {
    // 纯日期构造为本地零点
    expect(DateUtil.formatDateOnly(DateUtil.parseDateOnly("1999-01-01"))).toBe("1999-01-01");
    // 带偏移的完整 ISO 时间按绝对时刻解析
    expect(DateUtil.parseDateOnly("2026-12-23T22:30:15Z").toISOString()).toBe("2026-12-23T22:30:15.000Z");
    // 空字符串返回非法日期
    expect(Number.isNaN(DateUtil.parseDateOnly("  ").getTime())).toBe(true);
  });

  /**
   * dateToChinenseDate 处理纯日期字符串时不因时区少一天。
   */
  it("dateToChinenseDate 纯日期字符串保持原日期", () => {
    // 服务端 LocalDate 序列化为 YYYY-MM-DD，按本地日历日展示
    expect(DateUtil.dateToChinenseDate("1999-01-01")).toBe("1999年1月1日");
  });

  /**
   * dateToChinenseDateTime 处理无偏移服务端字符串时按 UTC 解释（与 parseServerDateTime 一致）。
   */
  it("dateToChinenseDateTime 无偏移字符串按 UTC 解析", () => {
    // 服务端 UTC 时间 2026-12-23T22:30:15 在本机时区（测试环境 Asia/Shanghai）展示为次日 06:30:15
    const text = DateUtil.dateToChinenseDateTime("2026-12-23T22:30:15");
    // 直接按解析后的 Date 格式化作为预期，避免依赖测试机时区书写死断言
    const expected = DateUtil.dateToChinenseDateTime(DateUtil.parseServerDateTime("2026-12-23T22:30:15"));
    expect(text).toBe(expected);
    // 与带 Z 的同一时刻结果一致
    expect(text).toBe(DateUtil.dateToChinenseDateTime("2026-12-23T22:30:15Z"));
  });

  /**
   * fromNowByMinute 对无偏移服务端字符串按 UTC 解析（不是按本地时间误判为未来/过去 8 小时）。
   */
  it("fromNowByMinute 无偏移字符串按 UTC 解析", () => {
    // 取当前时刻的 UTC 无偏移字符串，按 UTC 解析后应为「几秒/一分钟内」而不是 8 小时后
    const now = new Date();
    const utcText = now.toISOString().slice(0, 19);
    const relative = DateUtil.fromNowByMinute(utcText);
    // 中文 locale 下不应出现「后」
    expect(relative.includes("后")).toBe(false);
  });
});
