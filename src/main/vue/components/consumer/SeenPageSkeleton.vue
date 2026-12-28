<script lang="ts" setup>
/**
 * 统一页面骨架屏：数据到达前按页面形态展示柔和的占位内容，
 * 避免空白页、散落图标与未填字段带来的生硬观感。
 *
 * @author 池老师
 */
import type {SeenSkeletonVariant} from "../../../ts/util/consumer/page-loading.ts";

defineProps<{
    /** 是否显示骨架 */
    active: boolean;
    /** 骨架版式 */
    variant: SeenSkeletonVariant;
}>();
</script>

<template>
    <transition name="seen-sk">
        <div v-if="active" class="seen-sk-root" role="status" aria-live="polite">
            <!-- 顶部轻量加载提示：明确告知用户正在获取数据 -->
            <div class="seen-sk-tip">
                <span class="seen-sk-spinner" aria-hidden="true"/>
                <span>正在加载内容…</span>
            </div>

            <!-- 列表型：聊天列表、申请记录等 -->
            <div v-if="variant === 'list'" class="seen-sk-body">
                <div v-for="row in 7" :key="row" class="seen-sk-list-item">
                    <div class="seen-sk-avatar"/>
                    <div class="seen-sk-lines">
                        <div class="seen-sk-line seen-sk-line--title"/>
                        <div class="seen-sk-line seen-sk-line--sub"/>
                    </div>
                    <div class="seen-sk-line seen-sk-line--meta"/>
                </div>
            </div>

            <!-- 卡片型：推荐滑动页 -->
            <div v-else-if="variant === 'card'" class="seen-sk-body seen-sk-card">
                <div class="seen-sk-photo"/>
                <div class="seen-sk-line seen-sk-line--title"/>
                <div class="seen-sk-line seen-sk-line--sub"/>
                <div class="seen-sk-line seen-sk-line--sub seen-sk-line--short"/>
                <div class="seen-sk-divider"/>
                <div class="seen-sk-line seen-sk-line--sub"/>
                <div class="seen-sk-line seen-sk-line--sub seen-sk-line--short"/>
            </div>

            <!-- 资料型：个人主页、好友资料 -->
            <div v-else-if="variant === 'profile'" class="seen-sk-body">
                <div class="seen-sk-photo seen-sk-photo--profile"/>
                <div class="seen-sk-line seen-sk-line--title"/>
                <div v-for="row in 5" :key="row" class="seen-sk-profile-row">
                    <div class="seen-sk-badge"/>
                    <div class="seen-sk-line seen-sk-line--sub"/>
                </div>
                <div class="seen-sk-divider"/>
                <div v-for="row in 3" :key="'block-' + row" class="seen-sk-card-block"/>
            </div>

            <!-- 会话型：聊天窗口 -->
            <div v-else-if="variant === 'chat'" class="seen-sk-body seen-sk-chat">
                <div class="seen-sk-line seen-sk-line--title seen-sk-chat__header"/>
                <div class="seen-sk-bubble seen-sk-bubble--left"/>
                <div class="seen-sk-bubble seen-sk-bubble--right"/>
                <div class="seen-sk-bubble seen-sk-bubble--left seen-sk-bubble--long"/>
                <div class="seen-sk-bubble seen-sk-bubble--right"/>
                <div class="seen-sk-bubble seen-sk-bubble--left"/>
                <div class="seen-sk-chat__footer">
                    <div class="seen-sk-line seen-sk-line--sub"/>
                </div>
            </div>

            <!-- 表单型：资料编辑、设置页 -->
            <div v-else-if="variant === 'form'" class="seen-sk-body">
                <div class="seen-sk-line seen-sk-line--title"/>
                <div v-for="row in 6" :key="row" class="seen-sk-form-row">
                    <div class="seen-sk-line seen-sk-line--label"/>
                    <div class="seen-sk-line seen-sk-line--field"/>
                </div>
                <div class="seen-sk-divider"/>
                <div v-for="row in 3" :key="'form2-' + row" class="seen-sk-form-row">
                    <div class="seen-sk-line seen-sk-line--label"/>
                    <div class="seen-sk-line seen-sk-line--field"/>
                </div>
            </div>

            <!-- 通用详情型兜底 -->
            <div v-else-if="variant === 'detail'" class="seen-sk-body">
                <div class="seen-sk-line seen-sk-line--title"/>
                <div class="seen-sk-line seen-sk-line--sub"/>
                <div class="seen-sk-divider"/>
                <div v-for="row in 6" :key="row" class="seen-sk-line seen-sk-line--sub"/>
            </div>

            <!-- 居中型兜底 -->
            <div v-else class="seen-sk-body seen-sk-center">
                <div class="seen-sk-avatar seen-sk-avatar--large"/>
                <div class="seen-sk-line seen-sk-line--title"/>
                <div class="seen-sk-line seen-sk-line--sub"/>
            </div>
        </div>
    </transition>
</template>

<style scoped>
.seen-sk-root {
    position: fixed;
    inset: 0;
    z-index: 900;
    background: #ffffff;
    padding: calc(env(safe-area-inset-top, 0px) + 8px) 16px calc(env(safe-area-inset-bottom, 0px) + 16px);
    box-sizing: border-box;
    overflow: hidden;
}

.seen-sk-tip {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 8px 0 16px;
    color: #9095a0;
    font-size: 13px;
}

.seen-sk-spinner {
    width: 14px;
    height: 14px;
    border: 2px solid #e4e8f0;
    border-top-color: var(--seen-primary-color, #437de8);
    border-radius: 50%;
    animation: seen-sk-spin 0.8s linear infinite;
}

@keyframes seen-sk-spin {
    to {
        transform: rotate(360deg);
    }
}

.seen-sk-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

/* 骨架块统一使用柔和流光，贴近浅色 App 视觉 */
.seen-sk-avatar,
.seen-sk-line,
.seen-sk-photo,
.seen-sk-badge,
.seen-sk-bubble,
.seen-sk-card-block {
    background: linear-gradient(90deg, #f2f4f8 25%, #e8ecf3 50%, #f2f4f8 75%);
    background-size: 220% 100%;
    animation: seen-sk-shimmer 1.35s ease-in-out infinite;
    border-radius: 6px;
}

@keyframes seen-sk-shimmer {
    0% {
        background-position: 100% 0;
    }
    100% {
        background-position: -100% 0;
    }
}

.seen-sk-avatar {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    flex: 0 0 auto;
}

.seen-sk-avatar--large {
    width: 76px;
    height: 76px;
    margin: 40px auto 12px;
}

.seen-sk-list-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 6px 0;
}

.seen-sk-lines {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.seen-sk-line {
    height: 12px;
    width: 100%;
}

.seen-sk-line--title {
    height: 16px;
    width: 42%;
}

.seen-sk-line--sub {
    height: 11px;
    width: 78%;
}

.seen-sk-line--short {
    width: 52%;
}

.seen-sk-line--meta {
    width: 32px;
    height: 10px;
    flex: 0 0 auto;
}

.seen-sk-line--label {
    width: 24%;
    height: 13px;
    flex: 0 0 auto;
}

.seen-sk-line--field {
    flex: 1;
    height: 30px;
    border-radius: 8px;
}

.seen-sk-photo {
    width: 100%;
    height: 260px;
    border-radius: 12px;
}

.seen-sk-photo--profile {
    height: 300px;
}

.seen-sk-card {
    padding: 8px 4px;
}

.seen-sk-card-block {
    height: 54px;
    border-radius: 10px;
}

.seen-sk-divider {
    height: 1px;
    background: #eef0f4;
    margin: 6px 0;
}

.seen-sk-profile-row {
    display: flex;
    align-items: center;
    gap: 12px;
}

.seen-sk-badge {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    flex: 0 0 auto;
}

.seen-sk-form-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 6px 0;
}

.seen-sk-chat__header {
    width: 28%;
    margin: 0 auto 8px;
}

.seen-sk-bubble {
    height: 38px;
    border-radius: 12px;
    max-width: 72%;
}

.seen-sk-bubble--left {
    align-self: flex-start;
    width: 58%;
}

.seen-sk-bubble--right {
    align-self: flex-end;
    width: 46%;
}

.seen-sk-bubble--long {
    width: 70%;
    height: 56px;
}

.seen-sk-chat__footer {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: calc(env(safe-area-inset-bottom, 0px) + 16px);
    height: 40px;
    border-radius: 20px;
    padding: 14px 16px;
    box-sizing: border-box;
    background: #f7f8fa;
    border: 1px solid #eceef2;
}

.seen-sk-center {
    align-items: center;
    padding-top: 20px;
}

/* 骨架淡入淡出，避免加载完成瞬间突兀切换 */
.seen-sk-enter-active,
.seen-sk-leave-active {
    transition: opacity 0.22s ease;
}

.seen-sk-enter-from,
.seen-sk-leave-to {
    opacity: 0;
}
</style>
