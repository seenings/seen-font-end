// @vitest-environment node
import {describe, expect, it} from "vitest";
import {ensureFormFieldIdentity} from "../../main/ts/util/form-field-util";

/** 模拟带 item() 的 NodeList 表单控件集合 */
const createContainer = (fields: Array<{id?: string; name?: string}>) => {
  return {
    querySelectorAll: () => ({
      item: (index: number) => fields[index] ?? null,
    }),
  } as unknown as Element;
};

/**
 * 表单字段标识补齐工具测试：缺失补齐、已有值不覆盖、越界与空容器兜底。
 *
 * @author 池老师
 */
describe("form-field-util 表单字段 id/name 补齐", () => {
  it("控件缺少 id 与 name 时应同时补齐", () => {
    const field: {id?: string; name?: string} = {};
    const container = createContainer([field]);
    expect(ensureFormFieldIdentity(container, "chat-image-file", "chatImage")).toBe(true);
    expect(field.id).toBe("chat-image-file");
    expect(field.name).toBe("chatImage");
  });

  it("已有 id 或 name 时不应覆盖", () => {
    const field = {id: "keep-id", name: ""};
    const container = createContainer([field]);
    expect(ensureFormFieldIdentity(container, "new-id", "newName")).toBe(true);
    expect(field.id).toBe("keep-id");
    expect(field.name).toBe("newName");
  });

  it("按 index 命中指定控件", () => {
    const first: {id?: string; name?: string} = {id: "first", name: "first"};
    const second: {id?: string; name?: string} = {};
    const container = createContainer([first, second]);
    expect(ensureFormFieldIdentity(container, "second-id", "secondName", 1)).toBe(true);
    expect(second.id).toBe("second-id");
    expect(second.name).toBe("secondName");
    expect(first.id).toBe("first");
  });

  it("容器为空或 index 越界时返回 false 且不抛错", () => {
    expect(ensureFormFieldIdentity(null, "id", "name")).toBe(false);
    expect(ensureFormFieldIdentity(createContainer([]), "id", "name")).toBe(false);
    expect(ensureFormFieldIdentity(createContainer([{}]), "id", "name", 2)).toBe(false);
  });
});
