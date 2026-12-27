import {describe, expect, it} from "vitest";
import {
  computeVisualViewportStyle,
  VISUAL_VIEWPORT_HEIGHT_VAR,
  VISUAL_VIEWPORT_OFFSET_TOP_VAR,
} from "../../main/ts/util/visual-viewport.ts";

describe("visual-viewport 视觉视口计算", () => {
  it("CSS 变量名与全局样式保持一致", () => {
    expect(VISUAL_VIEWPORT_HEIGHT_VAR).toBe("--seen-vv-height");
    expect(VISUAL_VIEWPORT_OFFSET_TOP_VAR).toBe("--seen-vv-offset-top");
  });

  it("优先使用 visualViewport 的高度与偏移（iOS 软键盘弹出场景）", () => {
    expect(computeVisualViewportStyle(380, 420, 800)).toEqual({
      height: 380,
      offsetTop: 420,
    });
  });

  it("visualViewport 不可用时回退到 window.innerHeight", () => {
    expect(computeVisualViewportStyle(undefined, undefined, 800)).toEqual({
      height: 800,
      offsetTop: 0,
    });
  });

  it("过滤负数、0、NaN 等异常值", () => {
    expect(computeVisualViewportStyle(-1, -20, 800)).toEqual({
      height: 800,
      offsetTop: 0,
    });
    expect(computeVisualViewportStyle(Number.NaN, Number.NaN, Number.NaN)).toEqual({
      height: 0,
      offsetTop: 0,
    });
  });

  it("键盘收起后偏移归零并恢复完整高度", () => {
    expect(computeVisualViewportStyle(800, 0, 800)).toEqual({
      height: 800,
      offsetTop: 0,
    });
  });
});
