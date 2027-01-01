import type {CascaderString} from "../../model/sys/option.ts";
import {CitiesUtils} from "../cities-util.ts";

/**
 * 行政区划新旧数据兼容工具：新版使用民政部 6 位归一化代码，旧版保留省/市自增 ID（池老师出品）。
 *
 * @author 池老师
 */
export const AdminDivisionUtil = {
  /**
   * 判断是否为旧版地址数据：无新版代码即视为旧数据，编辑页提示用户确认更新
   */
  isLegacyAddress(codes?: string[] | null): boolean {
    return !codes || codes.length < 2 || !codes[0] || !codes[1];
  },

  /**
   * 判断地址是否需要用户确认升级：新版数据可用且存在旧版地址
   */
  shouldPromptUpgrade(
      usingNewData: boolean,
      currentCodes?: string[] | null,
      birthCodes?: string[] | null
  ): boolean {
    return usingNewData && (AdminDivisionUtil.isLegacyAddress(currentCodes) || AdminDivisionUtil.isLegacyAddress(birthCodes));
  },

  /**
   * 展示地址文本：优先按新版代码从新版级联树解析，否则回退旧版 ID + 旧版树
   */
  displayAddress(
      codes: string[] | null | undefined,
      legacyValues: string[] | null | undefined,
      newTree: CascaderString[],
      legacyTree: CascaderString[]
  ): string {
    if (!AdminDivisionUtil.isLegacyAddress(codes) && newTree.length > 0) {
      const text = CitiesUtils.valuesToText(newTree, codes ?? []);
      if (text) {
        return text;
      }
    }
    return legacyValues && legacyValues.length > 0
        ? CitiesUtils.valuesToText(legacyTree, legacyValues)
        : "";
  },

  /**
   * 构造保存时提交的新版代码：仅当用户确实选择了新版地址时才带 code 字段
   */
  buildSubmitCodes(selectedCodes: string[] | null | undefined, originalCodes: string[] | null | undefined): string[] | null {
    // 仅接受 6 位民政部归一化代码，阻止旧版自增 ID 误写入新版列
    const validCodes = (values?: string[] | null): boolean =>
        !!values && values.length >= 2 && /^\d{6}$/.test(values[0]) && /^\d{6}$/.test(values[1]);
    if (validCodes(selectedCodes)) {
      return [...(selectedCodes ?? [])];
    }
    // 保留原有新版代码，避免编辑其他字段时误清空
    return validCodes(originalCodes) ? [...(originalCodes ?? [])] : null;
  },
};
