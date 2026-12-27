import {onBeforeUnmount, onMounted, ref} from "vue";

/**
 * 视口尺寸变化的最小阈值（px）。
 * 手机浏览器在滚动时会收起/展开地址栏，导致 innerHeight 变化几十像素，
 * 进而引发布局重算、页面"上下乱动"。这里把这类小幅变化直接忽略。
 */
const IGNORABLE_DELTA = 120;

/**
 * 读取当前真实视口尺寸：优先 visualViewport，其次 window.innerWidth/Height。
 */
const readViewport = (): { width: number; height: number } => {
  const visual = window.visualViewport;
  if (visual) {
    return {width: visual.width, height: visual.height};
  }
  return {width: window.innerWidth, height: window.innerHeight};
};

/**
 * 稳定的视口尺寸 Hook（替代 @vant/use 的 useWindowSize）。
 *
 * 与 useWindowSize 的区别：
 * 1. 只有当宽/高变化超过 IGNORABLE_DELTA 时才更新，过滤地址栏收缩带来的抖动；
 * 2. 优先使用 visualViewport，软键盘弹出/收起时能拿到真实可视区域；
 * 3. 返回结构与 useWindowSize 一致（{ width, height }），可直接平替。
 */
export function useViewportSize() {
  // 初始值即真实视口，避免首帧用错尺寸
  const initial = readViewport();
  const width = ref(initial.width);
  const height = ref(initial.height);

  /**
   * 尺寸变化处理。
   * @param force 为 true 时忽略阈值强制刷新（用于屏幕旋转）
   */
  const onResize = (force = false) => {
    const next = readViewport();
    // 高度方向：过滤地址栏收缩的小幅抖动，保留键盘弹出等大幅变化
    if (force || Math.abs(next.height - height.value) >= IGNORABLE_DELTA) {
      height.value = next.height;
    }
    // 宽度方向：同样走阈值，旋转屏幕时宽度变化必然超过阈值
    if (force || Math.abs(next.width - width.value) >= IGNORABLE_DELTA) {
      width.value = next.width;
    }
  };

  // 旋转屏幕结束后强制刷新一次
  const onOrientationChange = () => onResize(true);
  // 包装一层，避免 resize 事件对象被当成 force 参数；具名函数便于卸载时移除
  const onVisualViewportResize = () => onResize();
  const onWindowResize = () => onResize();

  onMounted(() => {
    // visualViewport 的 resize 比 window resize 更精准，优先监听
    window.visualViewport?.addEventListener("resize", onVisualViewportResize);
    window.addEventListener("resize", onWindowResize);
    window.addEventListener("orientationchange", onOrientationChange);
  });

  onBeforeUnmount(() => {
    window.visualViewport?.removeEventListener("resize", onVisualViewportResize);
    window.removeEventListener("resize", onWindowResize);
    window.removeEventListener("orientationchange", onOrientationChange);
  });

  return {width, height};
}

export default useViewportSize;
