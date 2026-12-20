/**
 * 对话古文解读的本地设置：保存功能开关与隐私协议同意记录。
 * 数据仅写入当前设备浏览器的 localStorage，不上传服务端。
 *
 * @author 池老师
 */

/** 功能开关在本地存储中的键名 */
const INTERPRET_ENABLED_KEY = "seen-chat-interpret-enabled";
/** 协议同意记录在本地存储中的键名（保存已同意的协议版本号） */
const INTERPRET_AGREEMENT_KEY = "seen-chat-interpret-agreement-version";
/** 当前隐私协议版本号：协议内容变更时同步升级，旧同意记录随之失效需重新同意 */
export const INTERPRET_AGREEMENT_VERSION = "1.0";

/**
 * 判断对话古文解读功能是否已开启。
 * 必须同时满足「开关打开」且「已同意当前版本协议」才算真正开启。
 *
 * @return true 表示功能可用
 */
export const isInterpretEnabled = (): boolean => {
  // 读取开关状态，读取异常时按关闭处理，保证安全默认
  try {
    // 只有明确存过 "1" 才视为打开
    return localStorage.getItem(INTERPRET_ENABLED_KEY) === "1" && hasAgreedInterpretAgreement();
  } catch (e) {
    // 存储不可用时降级为关闭
    return false;
  }
};

/**
 * 保存对话古文解读功能的开关状态。
 *
 * @param enabled true 开启，false 关闭
 */
export const setInterpretEnabled = (enabled: boolean): void => {
  // 写入或移除开关标记，读取异常时忽略，避免影响设置页交互
  try {
    // 开启写 "1"，关闭直接移除键
    if (enabled) {
      localStorage.setItem(INTERPRET_ENABLED_KEY, "1");
    } else {
      localStorage.removeItem(INTERPRET_ENABLED_KEY);
    }
  } catch (e) {
    // 存储写入失败时静默处理
  }
};

/**
 * 读取本地已同意的协议版本号。
 *
 * @return 已同意的版本号，未同意时返回空串
 */
export const getAgreedInterpretAgreementVersion = (): string => {
  // 读取失败按未同意处理
  try {
    // 返回保存的版本号或空串
    return localStorage.getItem(INTERPRET_AGREEMENT_KEY) || "";
  } catch (e) {
    // 存储不可用时视为未同意
    return "";
  }
};

/**
 * 判断用户是否已同意当前版本的隐私协议。
 *
 * @return true 表示已同意当前版本
 */
export const hasAgreedInterpretAgreement = (): boolean => {
  // 版本号一致才视为有效同意，协议升级后自动要求重新同意
  return getAgreedInterpretAgreementVersion() === INTERPRET_AGREEMENT_VERSION;
};

/**
 * 记录用户已同意当前版本隐私协议。
 */
export const agreeInterpretAgreement = (): void => {
  // 保存当前协议版本号作为同意凭证
  try {
    // 写入当前版本号
    localStorage.setItem(INTERPRET_AGREEMENT_KEY, INTERPRET_AGREEMENT_VERSION);
  } catch (e) {
    // 存储写入失败时静默处理
  }
};

/**
 * 清除本地同意记录并关闭解读开关。
 * 用于服务端查询到当前用户实际未同意当前版本时，以服务端记录为准回退本地状态。
 */
export const clearInterpretAgreement = (): void => {
  // 移除同意版本与开关标记，读取异常时忽略
  try {
    // 清除协议同意记录
    localStorage.removeItem(INTERPRET_AGREEMENT_KEY);
    // 同步关闭解读开关
    localStorage.removeItem(INTERPRET_ENABLED_KEY);
  } catch (e) {
    // 存储不可用时静默处理
  }
};
