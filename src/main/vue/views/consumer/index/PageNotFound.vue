<template>
  <van-row>
    <van-col span="4" style="opacity: 0">空白列</van-col>
    <van-col span="16">您的觅友已走丢</van-col>
    <van-col span="4" style="opacity: 0">空白列</van-col>
  </van-row>
  <van-row>
    <van-col span="4" style="opacity: 0">空白列</van-col>
    <van-col span="16">
      <van-button @click="toHome">3秒后跳转到主页</van-button>
    </van-col>
    <van-col span="4" style="opacity: 0">空白列</van-col>
  </van-row>
</template>

<script lang="ts" setup>
import { onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { PathEnum, SeenRouterUtils } from "../../../../ts/router";

const router = useRouter();
const route = useRoute();
// 兜底路由匹配到的原始路径，仅用于调试排查
const pathMatch = route.params.pathMatch;
console.log(pathMatch);
// 跳转到欢迎页（3 秒自动执行或点击按钮立即执行）
const toHome = () => {
  SeenRouterUtils.toPage(router, PathEnum.Welcome, {});
};
// 定时跳转定时器引用，避免重复跳转
const timer = setTimeout(() => {
  toHome();
}, 3000);
// 组件卸载时清理定时器，避免离开页面后仍触发跳转
onBeforeUnmount(() => {
  clearTimeout(timer);
});
</script>

<style scoped></style>
