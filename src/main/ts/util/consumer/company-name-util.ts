/**
 * 公司名称输入联想工具：负责关键字归一化与请求参数构造，纯函数便于单元测试。
 *
 * @author 池老师
 */
export class CompanyNameUtil {
    /**
     * 联想请求去抖间隔（毫秒）
     */
    static readonly SUGGEST_DEBOUNCE_MILLIS = 250;

    /**
     * 归一化文本：统一不换行空格与全角空格，合并连续空白并去除首尾空白。
     *
     * @param value 原始文本
     * @returns 归一化后的文本；入参为空返回空字符串
     */
    static normalize(value?: string | null): string {
        // 空值直接返回空字符串，避免调用方反复判空
        if (value === null || value === undefined) {
            return "";
        }
        // 将不换行空格与全角空格统一为普通空格，再合并连续空白并去除首尾空白
        return value
            .replace(/[\u00A0\u3000]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    /**
     * 判断是否需要触发联想：未输入或仅空白时不做匹配。
     *
     * @param keyword 输入框内容
     * @returns 需要联想返回 true
     */
    static shouldSuggest(keyword?: string | null): boolean {
        // 归一化后仍有内容才需要请求后端
        return CompanyNameUtil.normalize(keyword).length > 0;
    }

    /**
     * 构造联想接口查询参数；未输入时返回 null，表示不发起请求。
     *
     * @param keyword 输入框内容
     * @returns 查询参数或 null
     */
    static buildSuggestParams(keyword?: string | null): { keyword: string } | null {
        // 归一化关键字
        const normalized = CompanyNameUtil.normalize(keyword);
        // 空关键字不发起联想
        if (normalized.length === 0) {
            return null;
        }
        // 返回接口所需参数
        return {keyword: normalized};
    }

    /**
     * 构造收录接口查询参数；公司名为空时返回 null。
     *
     * @param companyName 用户确认的公司名称
     * @returns 查询参数或 null
     */
    static buildRecordParams(companyName?: string | null): { companyName: string } | null {
        // 归一化公司名称
        const normalized = CompanyNameUtil.normalize(companyName);
        // 空名称不上报
        if (normalized.length === 0) {
            return null;
        }
        // 返回接口所需参数
        return {companyName: normalized};
    }
}
