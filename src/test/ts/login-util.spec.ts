import {describe, expect, it} from "vitest";
import {
  isValidEmailCode,
  isValidLoginEmail,
  LOGIN_EMAIL_MAX_LENGTH,
  normalizeLoginEmail,
} from "../../main/ts/util/login-util.ts";

/**
 * 登录页邮箱与验证码格式校验单元测试。
 * @author 池老师
 */
describe("登录页邮箱校验工具", () => {
  it("邮箱归一化去除首尾空白并转小写", () => {
    expect(normalizeLoginEmail("  User@Example.COM ")).toBe("user@example.com");
    expect(normalizeLoginEmail(null)).toBe("");
    expect(normalizeLoginEmail(undefined)).toBe("");
  });

  it("合法邮箱通过校验，非法格式与超长邮箱拒绝", () => {
    expect(isValidLoginEmail("user@example.com")).toBe(true);
    expect(isValidLoginEmail(" User.Name+tag@Sub.Example.CN ")).toBe(true);
    expect(isValidLoginEmail("")).toBe(false);
    expect(isValidLoginEmail("not-an-email")).toBe(false);
    expect(isValidLoginEmail("user@example")).toBe(false);
    expect(isValidLoginEmail("user name@example.com")).toBe(false);
    // 超过长度上限拒绝
    expect(isValidLoginEmail("a".repeat(LOGIN_EMAIL_MAX_LENGTH - 10) + "@example.com")).toBe(false);
  });

  it("邮箱验证码必须为 6 位数字", () => {
    expect(isValidEmailCode("123456")).toBe(true);
    expect(isValidEmailCode(" 123456 ")).toBe(true);
    expect(isValidEmailCode("12345")).toBe(false);
    expect(isValidEmailCode("1234567")).toBe(false);
    expect(isValidEmailCode("12ab56")).toBe(false);
    expect(isValidEmailCode("")).toBe(false);
  });
});
