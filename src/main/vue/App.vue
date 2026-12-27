<script lang="ts" setup>
import {computed} from "vue";
import {NumberKeyboard as VanNumberKeyboard} from "vant";
import {useRoute} from "vue-router";

document.title = "转觅";

const route = useRoute();

/**
 * 自带固定底栏 / 全屏展示的页面：交给页面自己分配高度，外层不再滚动。
 * 其余普通页面统一放进 .seen-page 滚动容器，模拟 App 内页效果。
 */
const fixedShellPages = ["WelcomePage", "MainSwipe", "ChatWindow", "LoginPage"];

// 用文件名后缀匹配，避免依赖具体路由前缀
const isFixedShell = computed(() =>
    fixedShellPages.some((name) => route.path.endsWith(name))
);
</script>
<template>
  <!-- 顶部安全区占位：只占系统安全区高度（刘海/状态栏），替代原空 van-nav-bar，消除页面顶部多余留白 -->
  <div aria-hidden="true" class="seen-safe-area-top"/>
  <!-- 页面容器：普通页面内部滚动，全屏/固定底栏页面不滚动 -->
  <main class="seen-page" :class="{ 'seen-page--fixed': isFixedShell }">
    <router-view/>
  </main>
  <!-- 开启底部安全区适配 -->
  <van-number-keyboard safe-area-inset-bottom/>
</template>
