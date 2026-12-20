<script lang="ts" setup>
import {computed} from "vue";
import {NavBar as VanNavBar} from "vant";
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
  <!-- 开启顶部安全区适配 -->
  <van-nav-bar safe-area-inset-top/>
  <!-- 页面容器：普通页面内部滚动，全屏/固定底栏页面不滚动 -->
  <main class="seen-page" :class="{ 'seen-page--fixed': isFixedShell }">
    <router-view/>
  </main>
  <!-- 开启底部安全区适配 -->
  <van-number-keyboard safe-area-inset-bottom/>
</template>
