import {DateUtil} from "./date-util.ts";

/**
 * 本地缓存键：用户选择的展示时区（IANA 时区名；空字符串表示跟随设备时区）。
 */
const TIME_ZONE_STORAGE_KEY = "seen-time-zone";

/**
 * 时区工具：负责设备时区探测、用户偏好本地缓存与按用户时区格式化展示时间。
 * <p>
 * 约定（详见 seen-backend/TIMEZONE.md）：服务端时间统一为 UTC 绝对时刻，
 * 展示层默认跟随设备时区，用户可在设置页指定 IANA 时区（与 `user.time_zone` 同步）。
 *
 * @author 池老师
 */
export class TimeZoneUtil {
  /**
   * 探测当前设备的 IANA 时区（如 Asia/Shanghai）。
   *
   * @returns IANA 时区名，探测失败回退 UTC
   */
  static detectDeviceTimeZone(): string {
    try {
      // 浏览器/Node 均支持通过 Intl 读取运行环境时区
      return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      // 极端环境不支持 Intl 时回退 UTC，保证展示不报错
      return "UTC";
    }
  }

  /**
   * 校验是否为合法 IANA 时区名（拒绝 +08:00 这类纯偏移）。
   *
   * @param timeZone 待校验时区名
   * @returns 是否合法
   */
  static isValidTimeZone(timeZone?: string | null): boolean {
    const text = (timeZone ?? "").trim();
    // 空值、纯偏移（+08:00）与非 IANA 缩写（CST 等）均不合法
    if (!text || text.startsWith("+") || text.startsWith("-")) {
      return false;
    }
    // IANA 时区名形如 Region/City，UTC 单独放行；避免 Intl 把缩写当成合法时区
    if (text !== "UTC" && !text.includes("/")) {
      return false;
    }
    try {
      // 用 Intl 构造验证时区是否被运行时数据库识别
      new Intl.DateTimeFormat("en-US", {timeZone: text});
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 规范化时区偏好：合法返回 IANA 名，空或非法返回空字符串（跟随设备）。
   *
   * @param timeZone 时区名
   * @returns 规范化后的时区名
   */
  static normalize(timeZone?: string | null): string {
    const text = (timeZone ?? "").trim();
    // 仅接受合法 IANA 时区名，其余一律回落为跟随设备
    return TimeZoneUtil.isValidTimeZone(text) ? text : "";
  }

  /**
   * 读取本地缓存的用户时区偏好（空字符串表示跟随设备）。
   *
   * @returns 缓存的 IANA 时区名或空字符串
   */
  static getSavedTimeZone(): string {
    try {
      // Node 单测环境无 localStorage，直接按跟随设备处理
      if (typeof localStorage === "undefined") {
        return "";
      }
      return TimeZoneUtil.normalize(localStorage.getItem(TIME_ZONE_STORAGE_KEY));
    } catch {
      // 隐私模式等禁用存储场景下回退跟随设备
      return "";
    }
  }

  /**
   * 保存用户时区偏好到本地缓存。
   *
   * @param timeZone 时区名，空表示跟随设备
   * @returns 规范化后实际保存的值
   */
  static saveTimeZone(timeZone?: string | null): string {
    const normalized = TimeZoneUtil.normalize(timeZone);
    try {
      // Node 单测环境无 localStorage 时跳过持久化
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(TIME_ZONE_STORAGE_KEY, normalized);
      }
    } catch {
      // 存储失败不影响当前页面展示
    }
    return normalized;
  }

  /**
   * 获取当前生效的展示时区：用户指定优先，否则跟随设备。
   *
   * @returns IANA 时区名
   */
  static getDisplayTimeZone(): string {
    return TimeZoneUtil.getSavedTimeZone() || TimeZoneUtil.detectDeviceTimeZone();
  }

  /**
   * 是否处于「跟随设备时区」模式。
   *
   * @returns 是否跟随设备
   */
  static isFollowDevice(): boolean {
    return TimeZoneUtil.getSavedTimeZone() === "";
  }

  /**
   * 按当前生效的展示时区格式化服务端时间。
   *
   * @param value 服务端时间（带 Z / 带偏移 / 无偏移 UTC 字符串，时间戳或 Date）
   * @param pattern dayjs 格式串，默认中文年月日时分秒
   * @returns 格式化后的字符串
   */
  static formatDateTime(
    value: string | number | Date,
    pattern = "YYYY年M月D日 H时m分s秒"
  ): string {
    return DateUtil.formatInZone(value, TimeZoneUtil.getDisplayTimeZone(), pattern);
  }
}
