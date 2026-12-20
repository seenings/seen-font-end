<template>
  <!-- 通用协议弹层：展示 Markdown 协议全文；consent 模式提供「同意并开启」按钮，view 模式仅查看 -->
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      safe-area-inset-bottom
      :style="{ height: '78%' }"
      @update:show="onUpdateShow"
  >
    <div class="agreement-popup">
      <!-- 标题栏 -->
      <div class="agreement-popup__header">
        <div class="agreement-popup__title">{{ title }}</div>
        <van-icon name="cross" class="agreement-popup__close" @click="close"/>
      </div>

      <!-- 协议正文：独立滚动，使用安全渲染后的 Markdown 内容 -->
      <div class="agreement-popup__body">
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div class="agreement-popup__markdown" v-html="agreementHtml"></div>
      </div>

      <!-- 底栏：开启前需同意，仅查看时只展示关闭按钮 -->
      <div class="agreement-popup__footer">
        <template v-if="mode === 'consent'">
          <van-button round plain block :disabled="confirmLoading" @click="close">暂不同意</van-button>
          <van-button round type="primary" block :loading="confirmLoading" @click="onAgree">同意并开启</van-button>
        </template>
        <van-button v-else round type="primary" block @click="close">我知道了</van-button>
      </div>
    </div>
  </van-popup>
</template>

<script lang="ts" setup>
import {computed} from "vue";
import {renderMarkdown} from "../../ts/util/consumer/markdown-util.ts";
// 直接引入内置的 Markdown 协议原文，随前端打包，离线也能查看
import interpretAgreementRaw from "../../resources/chat-interpret-privacy-agreement.md?raw";

/**
 * 组件属性：显示状态、用途、标题与 Markdown 原文。
 */
const props = withDefaults(defineProps<{
  /**
   * 弹层是否显示
   */
  show: boolean;
  /**
   * consent：开启前同意协议；view：仅查看协议
   */
  mode?: "consent" | "view";
  /**
   * 弹层标题
   */
  title?: string;
  /**
   * 协议 Markdown 原文
   */
  markdown?: string;
  /**
   * 同意按钮是否处于提交中（防止重复点击）
   */
  confirmLoading?: boolean;
}>(), {
  // 默认仅查看模式
  mode: "view",
  // 默认展示解读隐私保护协议标题
  title: "对话古文解读隐私保护协议",
  // 默认展示解读隐私保护协议原文
  markdown: interpretAgreementRaw,
  // 默认不在提交中
  confirmLoading: false,
});

/**
 * 组件事件：双向绑定显示状态，以及用户同意协议。
 */
const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "agree"): void;
}>();

// 协议 Markdown 渲染为安全 HTML
const agreementHtml = computed(() => renderMarkdown(props.markdown));

/**
 * 关闭弹层。
 */
const close = () => {
  // 通知父组件隐藏弹层
  emit("update:show", false);
};

/**
 * 处理弹层自身显示状态变化（点击遮罩等）。
 *
 * @param value 新的显示状态
 */
const onUpdateShow = (value: boolean) => {
  // 透传给父组件
  emit("update:show", value);
};

/**
 * 用户点击「同意并开启」。
 */
const onAgree = () => {
  // 通知父组件记录同意并开启功能
  emit("agree");
};
</script>

<style scoped>
/* 整体纵向布局 */
.agreement-popup {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fffdf8;
  color: #3f2a16;
}

/* 标题栏 */
.agreement-popup__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px 12px;
  border-bottom: 1px solid rgba(138, 90, 43, 0.14);
  background: #f8f2e6;
}

/* 标题文字 */
.agreement-popup__title {
  font-size: 16px;
  font-weight: 600;
  color: #6b4423;
}

/* 关闭图标 */
.agreement-popup__close {
  padding: 2px;
  font-size: 20px;
  color: #9b866f;
}

/* 正文滚动区：独立滚动，阻止滚动链传递 */
.agreement-popup__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 12px 18px 16px;
}

/* Markdown 正文排版 */
.agreement-popup__markdown {
  font-size: 14px;
  line-height: 1.75;
  color: #4a3623;
  word-break: break-word;
}

/* Markdown 中的标题 */
.agreement-popup__markdown :deep(h2) {
  margin: 4px 0 10px;
  font-size: 17px;
  text-align: center;
  color: #6b4423;
}

.agreement-popup__markdown :deep(h3) {
  margin: 16px 0 6px;
  font-size: 15px;
  color: #6b4423;
}

.agreement-popup__markdown :deep(h4) {
  margin: 12px 0 4px;
  font-size: 14px;
  color: #7a5c3e;
}

/* Markdown 中的段落 */
.agreement-popup__markdown :deep(p) {
  margin: 6px 0;
}

/* Markdown 中的列表 */
.agreement-popup__markdown :deep(ul),
.agreement-popup__markdown :deep(ol) {
  margin: 6px 0;
  padding-left: 20px;
}

/* 列表项间距 */
.agreement-popup__markdown :deep(li) {
  margin: 4px 0;
}

/* 引用块 */
.agreement-popup__markdown :deep(blockquote) {
  margin: 8px 0;
  padding: 6px 10px;
  border-left: 3px solid #b78c52;
  background: #f6efe0;
  color: #6b4423;
}

/* 分隔线 */
.agreement-popup__markdown :deep(hr) {
  margin: 14px 0;
  border: none;
  border-top: 1px solid rgba(138, 90, 43, 0.16);
}

/* 行内代码 */
.agreement-popup__markdown :deep(code) {
  padding: 0 4px;
  border-radius: 4px;
  background: rgba(180, 140, 80, 0.14);
  font-size: 13px;
}

/* 底栏 */
.agreement-popup__footer {
  display: flex;
  gap: 12px;
  padding: 10px 16px;
  border-top: 1px solid rgba(138, 90, 43, 0.14);
  background: #f8f2e6;
}

/* 底栏按钮等宽平分 */
.agreement-popup__footer :deep(.van-button) {
  flex: 1;
}
</style>
