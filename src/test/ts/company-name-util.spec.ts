import {describe, expect, it} from "vitest";
import {CompanyNameUtil} from "../../main/ts/util/consumer/company-name-util";

/**
 * 公司名称联想工具单元测试。
 *
 * @author 池老师
 */
describe("company-name-util.ts", () => {
    // 验证空白与全角空格归一化
    it("归一化空白字符", () => {
        // 全角空格、不换行空格与连续空白都应合并为单空格并去除首尾空白
        expect(CompanyNameUtil.normalize("  北京\u3000某某\u00A0  科技  ")).toEqual("北京 某某 科技");
        // 空值返回空字符串
        expect(CompanyNameUtil.normalize(null)).toEqual("");
        expect(CompanyNameUtil.normalize(undefined)).toEqual("");
    });

    // 验证未输入时不触发联想
    it("未输入不做联想", () => {
        // 空字符串、纯空白都不需要联想
        expect(CompanyNameUtil.shouldSuggest("")).toEqual(false);
        expect(CompanyNameUtil.shouldSuggest("   ")).toEqual(false);
        expect(CompanyNameUtil.shouldSuggest(null)).toEqual(false);
        // 有内容才联想
        expect(CompanyNameUtil.shouldSuggest("中建")).toEqual(true);
    });

    // 验证联想请求参数构造
    it("构造联想查询参数", () => {
        // 未输入返回 null，调用方据此不发请求
        expect(CompanyNameUtil.buildSuggestParams(" ")).toBeNull();
        // 有效输入去除首尾空白后作为 keyword
        expect(CompanyNameUtil.buildSuggestParams(" 中建三局 ")).toEqual({keyword: "中建三局"});
    });

    // 验证收录请求参数构造
    it("构造收录请求参数", () => {
        // 空公司名不上报
        expect(CompanyNameUtil.buildRecordParams("")).toBeNull();
        // 有效公司名归一化后作为 companyName
        expect(CompanyNameUtil.buildRecordParams(" 某某\u3000有限公司 ")).toEqual({companyName: "某某 有限公司"});
    });
});
