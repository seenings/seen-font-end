import {describe, expect, it} from "vitest";
import {AdminDivisionUtil} from "../../main/ts/util/consumer/admin-division-util.ts";
import type {CascaderString} from "../../main/ts/model/sys/option.ts";

const newTree: CascaderString[] = [
  {t: "北京市", v: "110000", c: [
    {t: "东城区", v: "110101", c: []},
    {t: "西城区", v: "110102", c: []},
  ]},
];
// 旧版自增 ID 树
const legacyTree: CascaderString[] = [
  {t: "北京市", v: "1", c: [{t: "东城区", v: "11", c: []}]},
];

describe("AdminDivisionUtil 新旧行政区划兼容", () => {
  it("空代码视为旧数据", () => {
    expect(AdminDivisionUtil.isLegacyAddress(null)).toBe(true);
    expect(AdminDivisionUtil.isLegacyAddress([])).toBe(true);
    expect(AdminDivisionUtil.isLegacyAddress(["110000"])).toBe(true);
    expect(AdminDivisionUtil.isLegacyAddress(["110000", "110101"])).toBe(false);
  });

  it("仅新版数据可用且存在旧地址时提示升级", () => {
    expect(AdminDivisionUtil.shouldPromptUpgrade(true, null, ["110000", "110101"])).toBe(true);
    expect(AdminDivisionUtil.shouldPromptUpgrade(false, null, null)).toBe(false);
    expect(AdminDivisionUtil.shouldPromptUpgrade(true, ["110000", "110101"], ["110000", "110101"])).toBe(false);
  });

  it("展示文本优先新版代码，缺失时回退旧版树", () => {
    expect(AdminDivisionUtil.displayAddress(["110000", "110101"], ["1", "11"], newTree, legacyTree)).toBe("北京市～东城区");
    expect(AdminDivisionUtil.displayAddress(null, ["1", "11"], newTree, legacyTree)).toBe("北京市～东城区");
  });

  it("提交代码仅在新版值有效时覆盖，否则保留原代码", () => {
    expect(AdminDivisionUtil.buildSubmitCodes(["110000", "110102"], ["110000", "110101"])).toEqual(["110000", "110102"]);
    expect(AdminDivisionUtil.buildSubmitCodes(["1", "11"], ["110000", "110101"])).toEqual(["110000", "110101"]);
    expect(AdminDivisionUtil.buildSubmitCodes(null, null)).toBeNull();
  });
});
