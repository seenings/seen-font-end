<template>
  <!-- 底部弹出层：只在点击「解读」后出现，关闭后聊天窗口状态完全不受影响 -->
  <van-popup
      :show="show"
      position="bottom"
      round
      teleport="body"
      safe-area-inset-bottom
      :style="{ height: '72%' }"
      @update:show="onUpdateShow"
  >
    <div class="chat-interpret">
      <!-- 标题栏 -->
      <div class="chat-interpret__header">
        <div class="chat-interpret__heading">
          <div class="chat-interpret__title">对话解读</div>
          <div class="chat-interpret__subtitle">
            引经据典 · 只读最近 {{ lines.length }} 条文字对话
          </div>
        </div>
        <van-icon name="cross" class="chat-interpret__close" @click="close"/>
      </div>

      <!-- 内容区：内部独立滚动，不带动聊天列表 -->
      <div class="chat-interpret__body">
        <!-- 加载中 -->
        <div v-if="loading" class="chat-interpret__state">
          <van-loading size="26px" vertical>正在引经据典…</van-loading>
          <div class="chat-interpret__state-tip">中文对话引古文，英文对话引英文古典，请稍候</div>
        </div>

        <!-- 失败重试 -->
        <div v-else-if="errorMessage" class="chat-interpret__state">
          <van-icon name="warning-o" size="30" color="#c09a63"/>
          <div class="chat-interpret__state-text">{{ errorMessage }}</div>
          <van-button size="small" round plain type="primary" @click="reload">
            重新尝试
          </van-button>
        </div>

        <!-- 解读结果 -->
        <template v-else-if="result">
          <!-- 整体解读 -->
          <div v-if="result.overall" class="chat-interpret__overall">
            <div class="chat-interpret__label">总览</div>
            <div class="chat-interpret__overall-text">{{ result.overall }}</div>
          </div>

          <!-- 逐条古文解读 -->
          <div
              v-for="(item, index) in result.items"
              :key="index"
              class="chat-interpret__card"
          >
            <!-- 古文原句 -->
            <div class="chat-interpret__quote">「{{ item.quote }}」</div>
            <!-- 出处：精确到篇与段 -->
            <div class="chat-interpret__source">{{ item.source }}</div>
            <!-- 对应的最近对话 -->
            <div class="chat-interpret__dialogue">
              <span class="chat-interpret__tag">{{ item.speaker || "对话" }}</span>
              <span class="chat-interpret__dialogue-text">{{ item.dialogue }}</span>
            </div>
            <!-- 白话释义 -->
            <div v-if="item.translation" class="chat-interpret__row">
              <span class="chat-interpret__row-label">释义</span>
              <span class="chat-interpret__row-text">{{ item.translation }}</span>
            </div>
            <!-- 潜台词与背后含义 -->
            <div v-if="item.interpretation" class="chat-interpret__row">
              <span class="chat-interpret__row-label">言外</span>
              <span class="chat-interpret__row-text">{{ item.interpretation }}</span>
            </div>
          </div>

          <!-- 模型判定对话过少等空结果 -->
          <div v-if="!result.overall && result.items.length === 0" class="chat-interpret__state">
            <div class="chat-interpret__state-text">暂无解读内容</div>
          </div>
        </template>
      </div>

      <!-- 底栏：模型署名与重新解读 -->
      <div class="chat-interpret__footer">
        <span class="chat-interpret__model">
          {{ result && result.modelName ? "由 " + result.modelName + " 解读" : "古文解读 · 仅供参考" }}
        </span>
        <van-button
            size="small"
            round
            plain
            type="primary"
            :loading="loading"
            @click="reload"
        >
          重新解读
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<script lang="ts" setup>
import type {ChatDialogueLine, ChatInterpretResult} from "../../ts/model/consumer/chat/chat-interpret.ts";

/**
 * 组件属性：显示状态、最近对话以及由聊天窗口统一管理的解读状态。
 * 新消息自动解读与弹层展示共用同一份数据，打开弹层即可直接看到结果。
 */
defineProps<{
  /**
   * 弹层是否显示
   */
  show: boolean;
  /**
   * 最近若干条文字对话（由聊天窗口按时间顺序整理）
   */
  lines: ChatDialogueLine[];
  /**
   * 是否正在请求大模型
   */
  loading: boolean;
  /**
   * 解读失败提示（空串表示无错误）
   */
  errorMessage: string;
  /**
   * 解读结果（未解读完成时为 null）
   */
  result: ChatInterpretResult | null;
}>();

/**
 * 组件事件：双向绑定显示状态，以及请求强制重新解读。
 */
const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "reload"): void;
}>();

/**
 * 关闭弹层。
 */
const close = () => {
  // 通知父组件收回弹层
  emit("update:show", false);
};

/**
 * 处理弹层自身的显示状态变化（点击遮罩、返回手势等）。
 *
 * @param value 新的显示状态
 */
const onUpdateShow = (value: boolean) => {
  // 透传给父组件
  emit("update:show", value);
};

/**
 * 请求父组件忽略缓存重新解读当前对话。
 */
const reload = () => {
  // 由聊天窗口统一发起请求，保证状态与自动解读一致
  emit("reload");
};
</script>

<style scoped>
/* 整体：仿古书页配色，纵向弹性布局 */
.chat-interpret {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: #fbf7ee;
  color: #4a3623;
  font-family: "Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", serif;
}

/* 标题栏 */
.chat-interpret__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 16px 10px;
  background: #f5eddd;
  border-bottom: 1px solid rgba(138, 90, 43, 0.16);
}

/* 标题文字 */
.chat-interpret__title {
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 2px;
  color: #6b4423;
}

/* 副标题：最近条数说明 */
.chat-interpret__subtitle {
  margin-top: 3px;
  font-size: 12px;
  color: #9b866f;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
}

/* 关闭按钮 */
.chat-interpret__close {
  padding: 2px;
  font-size: 20px;
  color: #9b866f;
}

/* 内容滚动区：独立滚动，阻止滚动链传递 */
.chat-interpret__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 12px 14px 16px;
  /* 允许长按复制解读中的古文与出处 */
  user-select: text;
  -webkit-user-select: text;
}

/* 加载/错误等状态区 */
.chat-interpret__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 16px;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
}

/* 状态提示文字 */
.chat-interpret__state-tip {
  font-size: 12px;
  color: #9b866f;
}

.chat-interpret__state-text {
  font-size: 14px;
  color: #7a5c3e;
  text-align: center;
  line-height: 1.6;
}

/* 整体解读块 */
.chat-interpret__overall {
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 10px;
  background: linear-gradient(135deg, #f3e9d4 0%, #fbf5e8 100%);
  border: 1px solid rgba(180, 140, 80, 0.25);
}

/* 小标签 */
.chat-interpret__label {
  display: inline-block;
  margin-bottom: 6px;
  padding: 1px 8px;
  font-size: 11px;
  line-height: 18px;
  color: #8a6a48;
  background: rgba(180, 140, 80, 0.16);
  border-radius: 9px;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
}

/* 整体解读正文 */
.chat-interpret__overall-text {
  font-size: 15px;
  line-height: 1.75;
  color: #3f2a16;
}

/* 单条古文解读卡片 */
.chat-interpret__card {
  margin-bottom: 12px;
  padding: 14px 14px 12px;
  border-radius: 10px;
  background: #fffdf8;
  border: 1px solid rgba(160, 120, 70, 0.18);
  border-left: 3px solid #b78c52;
  box-shadow: 0 2px 6px rgba(107, 68, 35, 0.06);
}

/* 古文原句 */
.chat-interpret__quote {
  font-size: 18px;
  line-height: 1.7;
  color: #35220f;
  letter-spacing: 0.5px;
}

/* 出处：右对齐 */
.chat-interpret__source {
  margin-top: 4px;
  font-size: 13px;
  line-height: 1.6;
  color: #8a6a48;
  text-align: right;
}

/* 出处前缀书名号由后端一并给出，这里不做额外拼接 */

/* 对应的对话 */
.chat-interpret__dialogue {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: #f6efe0;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
}

/* 发言人小胶囊 */
.chat-interpret__tag {
  flex: none;
  padding: 0 6px;
  font-size: 11px;
  line-height: 20px;
  color: #fff;
  background: #b78c52;
  border-radius: 4px;
}

/* 对话原句文字 */
.chat-interpret__dialogue-text {
  font-size: 14px;
  line-height: 1.6;
  color: #5a432c;
  word-break: break-word;
}

/* 释义/言外两行 */
.chat-interpret__row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-top: 8px;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
}

/* 行内标签 */
.chat-interpret__row-label {
  flex: none;
  margin-top: 1px;
  padding: 0 5px;
  font-size: 11px;
  line-height: 18px;
  color: #8a6a48;
  background: rgba(180, 140, 80, 0.14);
  border-radius: 4px;
}

/* 行内正文 */
.chat-interpret__row-text {
  font-size: 14px;
  line-height: 1.7;
  color: #4a3623;
  word-break: break-word;
}

/* 底栏 */
.chat-interpret__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-top: 1px solid rgba(138, 90, 43, 0.14);
  background: #f8f2e6;
}

/* 模型署名：小字，说明来源 */
.chat-interpret__model {
  font-size: 12px;
  color: #9b866f;
  font-family: system-ui, -apple-system, "PingFang SC", sans-serif;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
