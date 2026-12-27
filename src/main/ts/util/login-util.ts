/**
 * 登录页邮箱校验工具：与后端 EmailUtil 保持一致，前端先做格式校验减少无效请求。
 *
 * @author 池老师
 */

/** 邮箱格式：用户名@域名.后缀，限制常见字符 */
const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/** 邮箱最大长度：与后端数据库 email 字段 varchar(128) 对齐 */
export const LOGIN_EMAIL_MAX_LENGTH = 128;

/**
 * 归一化邮箱：去除首尾空白并转为小写，保证注册与登录命中同一账号。
 *
 * @param email 原始邮箱
 * @returns 归一化后的邮箱
 */
export const normalizeLoginEmail = (email?: string | null): string => {
  // 空值按空字符串处理，避免调用方反复判空
  return (email ?? "").trim().toLowerCase();
};

/**
 * 校验邮箱格式是否合法（会先归一化）。
 *
 * @param email 原始邮箱
 * @returns 合法返回 true
 */
export const isValidLoginEmail = (email?: string | null): boolean => {
  // 先归一化再去空白与大小写差异
  const normalized = normalizeLoginEmail(email);
  // 长度越界或格式不匹配均视为非法
  return normalized.length > 0
      && normalized.length <= LOGIN_EMAIL_MAX_LENGTH
      && EMAIL_PATTERN.test(normalized);
};

/**
 * 校验邮箱验证码格式：必须为 6 位数字。
 *
 * @param code 验证码输入
 * @returns 合法返回 true
 */
export const isValidEmailCode = (code?: string | null): boolean => {
  // 仅接受 6 位纯数字验证码
  return /^\d{6}$/.test((code ?? "").trim());
};
