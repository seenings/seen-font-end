// @vitest-environment node
import {afterEach, describe, expect, it} from "vitest";
import {TimeZoneUtil} from "../../main/ts/util/time-zone-util";

/**
 * 时区工具测试：设备时区探测、IANA 校验、本地偏好缓存与按指定时区格式化。
 *
 * @author 池老师
 */
describe("time-zone-util 用户时区偏好", () => {
  // 每个用例后清理替身，避免相互影响
  afterEach(() => {
    delete (globalThis as {localStorage?: unknown}).localStorage;
  });

  it("detectDeviceTimeZone 返回非空 IANA 时区", () => {
    const zone = TimeZoneUtil.detectDeviceTimeZone();
    expect(typeof zone).toBe("string");
    expect(zone.length).toBeGreaterThan(0);
    // 探测结果应能通过 IANA 校验
    expect(TimeZoneUtil.isValidTimeZone(zone)).toBe(true);
  });

  it("isValidTimeZone 接受 IANA 名称并拒绝偏移与非法值", () => {
    expect(TimeZoneUtil.isValidTimeZone("Asia/Shanghai")).toBe(true);
    expect(TimeZoneUtil.isValidTimeZone("America/New_York")).toBe(true);
    expect(TimeZoneUtil.isValidTimeZone("Pacific/Kiritimati")).toBe(true);
    expect(TimeZoneUtil.isValidTimeZone("UTC")).toBe(true);
    expect(TimeZoneUtil.isValidTimeZone("+08:00")).toBe(false);
    expect(TimeZoneUtil.isValidTimeZone("-05:00")).toBe(false);
    expect(TimeZoneUtil.isValidTimeZone("CST")).toBe(false);
    expect(TimeZoneUtil.isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(TimeZoneUtil.isValidTimeZone("")).toBe(false);
    expect(TimeZoneUtil.isValidTimeZone(null)).toBe(false);
  });

  it("normalize 将空白或非法时区归一为空（跟随设备）", () => {
    expect(TimeZoneUtil.normalize(" Asia/Shanghai ")).toBe("Asia/Shanghai");
    expect(TimeZoneUtil.normalize(null)).toBe("");
    expect(TimeZoneUtil.normalize(" +08:00 ")).toBe("");
    expect(TimeZoneUtil.normalize("Invalid/Zone")).toBe("");
  });

  it("无 localStorage 时默认跟随设备时区", () => {
    expect(TimeZoneUtil.getSavedTimeZone()).toBe("");
    expect(TimeZoneUtil.isFollowDevice()).toBe(true);
    expect(TimeZoneUtil.getDisplayTimeZone()).toBe(TimeZoneUtil.detectDeviceTimeZone());
  });

  it("saveTimeZone 持久化合法时区并影响展示时区", () => {
    // 构造最小 localStorage 替身
    const store = new Map<string, string>();
    (globalThis as {localStorage?: unknown}).localStorage = {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    };
    // 保存合法时区后应优先于设备时区
    expect(TimeZoneUtil.saveTimeZone("America/New_York")).toBe("America/New_York");
    expect(TimeZoneUtil.getSavedTimeZone()).toBe("America/New_York");
    expect(TimeZoneUtil.isFollowDevice()).toBe(false);
    expect(TimeZoneUtil.getDisplayTimeZone()).toBe("America/New_York");
    // 保存非法时区回落为跟随设备
    expect(TimeZoneUtil.saveTimeZone("+08:00")).toBe("");
    expect(TimeZoneUtil.isFollowDevice()).toBe(true);
  });

  it("formatDateTime 按当前生效时区格式化同一 UTC 时刻", () => {
    const store = new Map<string, string>();
    (globalThis as {localStorage?: unknown}).localStorage = {
      getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    };
    // 上海 UTC+8
    TimeZoneUtil.saveTimeZone("Asia/Shanghai");
    expect(TimeZoneUtil.formatDateTime("2026-12-25T03:45:59Z", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-25 11:45:59");
    // 纽约 12 月冬令时 UTC-5，跨日前一天
    TimeZoneUtil.saveTimeZone("America/New_York");
    expect(TimeZoneUtil.formatDateTime("2026-12-25T03:45:59Z", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-24 22:45:59");
    // +14 时区
    TimeZoneUtil.saveTimeZone("Pacific/Kiritimati");
    expect(TimeZoneUtil.formatDateTime("2026-12-25T03:45:59Z", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-25 17:45:59");
    // -11 时区
    TimeZoneUtil.saveTimeZone("Pacific/Pago_Pago");
    expect(TimeZoneUtil.formatDateTime("2026-12-25T03:45:59Z", "YYYY-MM-DD HH:mm:ss")).toBe("2026-12-24 16:45:59");
  });
});
