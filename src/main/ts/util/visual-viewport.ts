/**
 * 视觉视口同步工具。
 *
 * iOS Safari 弹出软键盘时，visualViewport 的高度会缩小并产生 offsetTop，
 * 而 position: fixed 的元素仍按 layout viewport 定位，容易被顶出可视区域形成白屏。
 * 这里把 visualViewport 的真实高度与偏移同步到 CSS 变量，
 * 由全局样式驱动 body / #app 的高度与顶部偏移，使聊天页等固定底栏页面始终贴着键盘上沿。
 */

/** 可视区域高度 CSS 变量名 */
export const VISUAL_VIEWPORT_HEIGHT_VAR = "--seen-vv-height";

/** 可视区域相对布局视口的顶部偏移 CSS 变量名 */
export const VISUAL_VIEWPORT_OFFSET_TOP_VAR = "--seen-vv-offset-top";

export interface VisualViewportMetrics {
  /** 真实可视高度（px） */
  height: number;
  /** 可视视口相对布局视口的顶部偏移（px） */
  offsetTop: number;
}

/**
 * 计算需要写入 CSS 变量的视口尺寸，过滤异常值。
 * 供单元测试直接验证计算逻辑，不依赖浏览器环境。
 *
 * @param visualHeight visualViewport.height
 * @param visualOffsetTop visualViewport.offsetTop
 * @param fallbackHeight 无 visualViewport 时的回退高度（window.innerHeight）
 */
export const computeVisualViewportStyle = (
    visualHeight?: number,
    visualOffsetTop?: number,
    fallbackHeight?: number
): VisualViewportMetrics => {
  const isValidPositive = (value?: number): value is number =>
      typeof value === "number" && Number.isFinite(value) && value > 0;

  const height = isValidPositive(visualHeight)
      ? visualHeight
      : isValidPositive(fallbackHeight)
          ? fallbackHeight
          : 0;
  const offsetTop = isValidPositive(visualOffsetTop) ? visualOffsetTop : 0;
  return {height, offsetTop};
};

/** 判定软键盘是否弹出的高度差阈值（px），过滤 iOS 26 键盘收起后约 24px 的残留差 */
const KEYBOARD_MIN_HEIGHT = 120;

/**
 * 读取当前视觉视口尺寸。
 * 仅在软键盘弹出时应用 offsetTop，避免 iOS 26 键盘收起后 offsetTop 未复位造成固定元素错位。
 */
const readMetrics = (): VisualViewportMetrics => {
  const visual = typeof window !== "undefined" ? window.visualViewport : null;
  const layoutHeight = typeof window !== "undefined" ? window.innerHeight : undefined;
  const keyboardOpen = !!visual && !!layoutHeight && layoutHeight - visual.height > KEYBOARD_MIN_HEIGHT;
  return computeVisualViewportStyle(
      visual?.height,
      keyboardOpen ? visual.offsetTop : 0,
      layoutHeight
  );
};

/**
 * 安装视觉视口同步，返回清理函数。
 * 监听 visualViewport 的 resize/scroll 与 window 的 resize/orientationchange，
 * 使用 requestAnimationFrame 合并同一帧内的多次触发。
 */
export function installVisualViewportSync(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }
  const root = document.documentElement;
  let frame = 0;

  const apply = () => {
    frame = 0;
    const {height, offsetTop} = readMetrics();
    root.style.setProperty(VISUAL_VIEWPORT_HEIGHT_VAR, `${Math.round(height)}px`);
    root.style.setProperty(VISUAL_VIEWPORT_OFFSET_TOP_VAR, `${Math.round(offsetTop)}px`);
  };

  const schedule = () => {
    if (frame) {
      return;
    }
    frame = window.requestAnimationFrame(apply);
  };

  const onVisualViewportResize = () => schedule();

  apply();
  const visual = window.visualViewport;
  visual?.addEventListener("resize", onVisualViewportResize);
  visual?.addEventListener("scroll", schedule);
  window.addEventListener("resize", schedule);
  window.addEventListener("orientationchange", schedule);

  return () => {
    if (frame) {
      window.cancelAnimationFrame(frame);
    }
    visual?.removeEventListener("resize", onVisualViewportResize);
    visual?.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    window.removeEventListener("orientationchange", schedule);
  };
}

export default installVisualViewportSync;
