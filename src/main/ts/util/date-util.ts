import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import updateLocale from "dayjs/plugin/updateLocale";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

import zhCn from "dayjs/locale/zh-cn";

// 注册相对时间、本地化、UTC 与 IANA 时区插件（全球化时区处理依赖 UTC/时区插件）
dayjs.extend(relativeTime);
dayjs.extend(updateLocale);
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale(zhCn);
dayjs.updateLocale("en", {
  relativeTime: {
    future: "in %s",
    past: "%s ago",
    s: "a few seconds",
    m: "a minute",
    mm: "%d minutes",
    h: "an hour",
    hh: "%d hours",
    d: "a day",
    dd: "%d days",
    M: "a month",
    MM: "%d months",
    y: "a year",
    yy: "%d years",
  },
});
dayjs.updateLocale("zh-cn", {
  relativeTime: {
    future: "%s后",
    past: "%s前",
    s: "几秒",
    m: "一分钟",
    mm: "%d分钟",
    h: "一小时",
    hh: "%d小时",
    d: "一天",
    dd: "%d天",
    M: "一个月",
    MM: "%d月",
    y: "一年",
    yy: "%d年",
  },
});

/** 带时区偏移的日期时间字符串结尾：Z 或 ±HH:mm / ±HHmm */
const TIMEZONE_OFFSET_PATTERN = /([zZ]|[+-]\d{2}:?\d{2})$/;

export class DateUtil {
  /**
   * 根据当前时间获取字符串，分钟（服务端时间字符串会按 UTC 约定解析后再计算相对时间）
   * @param date  日期时间（Date 或服务端时间字符串）
   * @return 字符串
   */
  static fromNowByMinute(date: Date | string | number): string {
    // 统一解析：带偏移按绝对时刻，无偏移按 UTC，避免服务端 UTC 字符串被浏览器当本地时间
    return dayjs(DateUtil.parseServerDateTime(date)).fromNow();
  }

  /**
   * 根据日期获取中国日期时间（服务端时间字符串会按 UTC 约定解析后按本地时区展示）
   * @param date  日期时间（Date 或服务端时间字符串）
   */
  static dateToChinenseDateTime(date: Date | string | number): string {
    return dayjs(DateUtil.parseServerDateTime(date)).format("YYYY年M月D日 H时m分s秒");
  }

  /**
   * 根据日期获取中国日期
   * @param date 日期时间（Date 或服务端时间字符串；纯日期字符串按本地日历日解析）
   */
  static dateToChinenseDate(date: Date | string | number): string {
    // 纯日期字符串不做 UTC 换算，避免负偏移时区显示成前一天
    const parsed = typeof date === "string" ? DateUtil.parseDateOnly(date) : DateUtil.parseServerDateTime(date);
    return dayjs(parsed).format("YYYY年M月D日");
  }

  /**
   * 两个日期的差异，毫秒
   * @param firstDate 第一个日期
   * @param secondDate  第二个日期
   * @return 毫秒
   */
  static diff(firstDate: Date, secondDate: Date): number {
    return dayjs(firstDate).diff(dayjs(secondDate));
  }

  /**
   * 获取月份，实际的
   * @param date  日期
   */
  static getMonth(date: Date): number {
    return dayjs(date).month() + 1;
  }

  /**
   * 解析服务端返回的日期时间字符串（全球化时区约定，详见 seen-backend/TIMEZONE.md）。
   * <p>
   * 规则：带偏移（Z / ±HH:mm）的字符串按绝对时刻解析；无偏移的字符串视为 UTC 墙上时间，
   * 不再让浏览器按本地时区猜测，避免部署在 UTC 的服务端时间被东八区用户看快/看慢 8 小时。
   *
   * @param value 服务端时间（字符串 / 时间戳 / Date）
   * @returns 解析后的 Date，非法值返回 Invalid Date
   */
  static parseServerDateTime(value: string | number | Date): Date {
    // Date 直接拷贝，避免外部修改引用
    if (value instanceof Date) {
      return new Date(value.getTime());
    }
    // 数字按毫秒时间戳解析
    if (typeof value === "number") {
      return new Date(value);
    }
    // 去除空白后为空字符串时返回非法日期，交给调用方判空
    const text = value.trim();
    if (!text) {
      return new Date(NaN);
    }
    // 已带时区偏移：按绝对时刻解析
    if (TIMEZONE_OFFSET_PATTERN.test(text)) {
      return new Date(text);
    }
    // 无偏移字符串：按 UTC 墙上时间解释（服务端约定存储与传输均为 UTC 语义）
    return dayjs.utc(text).toDate();
  }

  /**
   * 按指定 IANA 时区格式化时间（默认按设备本地时区展示的场景用 dateToChinenseDateTime）。
   *
   * @param value 服务端时间（字符串 / 时间戳 / Date）
   * @param timeZone IANA 时区名，例如 Asia/Shanghai、America/New_York
   * @param pattern dayjs 格式串，默认中文年月日时分秒
   * @returns 格式化字符串，非法时间返回空串
   */
  static formatInZone(
      value: string | number | Date,
      timeZone: string,
      pattern = "YYYY年M月D日 H时m分s秒"
  ): string {
    // 先按服务端约定解析出绝对时刻
    const date = DateUtil.parseServerDateTime(value);
    // 非法时间不参与格式化，直接返回空串
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    try {
      // 按目标时区展示，DST 由时区数据库处理
      return dayjs(date).tz(timeZone).format(pattern);
    } catch {
      // 时区名非法时回退到设备本地时区，避免页面渲染报错
      return dayjs(date).format(pattern);
    }
  }

  /**
   * 将本地时间转为 UTC ISO 字符串（带 Z）提交给服务端，避免传无偏移的本地串。
   *
   * @param date 本地时间
   * @returns ISO-8601 UTC 字符串
   */
  static toUtcIso(date: Date): string {
    return date.toISOString();
  }

  /**
   * 构造「纯日期」对应的本地 Date（如生日、入职日）。
   * <p>
   * 禁止使用 {@code new Date("1999-01-01")}：ISO 纯日期字符串在 JS 中按 UTC 解析，
   * 美洲等负偏移时区会显示成前一天；用年月日构造可固定为当地零点。
   *
   * @param year 年
   * @param month 月（1-12）
   * @param day 日
   * @returns 当地零点的 Date
   */
  static createLocalDate(year: number | string, month: number | string, day: number | string): Date {
    // 月份从 0 开始，需要减 1
    return new Date(Number(year), Number(month) - 1, Number(day));
  }

  /**
   * 格式化纯日期为 YYYY-MM-DD（取本地年月日字段，绝不经 UTC 换算，避免跨日）。
   *
   * @param date 纯日期
   * @returns YYYY-MM-DD 字符串，非法日期返回空串
   */
  static formatDateOnly(date: Date): string {
    // 非法日期不格式化
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    // 两位补零工具
    const pad = (value: number) => `${value}`.padStart(2, "0");
    // 用本地字段拼接，避免 toISOString 在东八区把日期减一天
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  /**
   * 解析纯日期（YYYY-MM-DD）为本地零点的 Date；非纯日期字符串与 Date 走通用解析。
   * <p>
   * 禁止直接 {@code new Date("1999-01-01")}：ISO 纯日期按 UTC 解析，美洲等负偏移时区会变成前一天。
   *
   * @param value 纯日期字符串（YYYY-MM-DD）或时间值
   * @returns 解析后的 Date
   */
  static parseDateOnly(value: string | Date): Date {
    // Date 直接拷贝，避免外部修改引用
    if (value instanceof Date) {
      return new Date(value.getTime());
    }
    // 去空白后为空按非法日期处理
    const text = (value ?? "").trim();
    if (!text) {
      return new Date(NaN);
    }
    // 非纯日期（带时间/偏移）按绝对时刻规则解析
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return DateUtil.parseServerDateTime(text);
    }
    // 拆分年月日并按本地零点构造，避免跨时区少一天
    const [year, month, day] = text.split("-").map(Number);
    return DateUtil.createLocalDate(year, month, day);
  }
}
