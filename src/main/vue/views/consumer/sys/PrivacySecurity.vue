<template>
  <go-back/>
  <!-- 隐私与安全：两个并列的协议入口，点击后以弹层展示对应 Markdown 协议全文 -->
  <div class="privacy-security">
    <van-cell-group>
      <!-- 原有隐私保护指引摘要 -->
      <van-cell
          border
          class="seen-left privacy-security__cell"
          icon="shield-o"
          is-link
          label="信息收集、信息保护、第三方处理与个人信息管理"
          title="转觅隐私保护指引"
          @click="openPrivacyGuide"
      />
      <!-- 对话古文解读隐私保护协议 -->
      <van-cell
          border
          class="seen-left privacy-security__cell"
          icon="chat-o"
          is-link
          label="解读功能的收集范围、使用目的、第三方处理与用户权利"
          title="对话古文解读隐私保护协议"
          @click="openInterpretAgreement"
      />
    </van-cell-group>
  </div>
  <!-- 通用协议弹层：view 模式仅展示全文与关闭按钮 -->
  <privacy-agreement-popup
      v-model:show="showAgreement"
      :markdown="agreementMarkdown"
      :title="agreementTitle"
      mode="view"
  />
</template>

<script lang="ts" setup>
import {ref} from "vue";
import GoBack from "../../../components/GoBack.vue";
import PrivacyAgreementPopup from "../../../components/PrivacyAgreementPopup.vue";
// 内置隐私保护指引摘要 Markdown 原文
import privacySecurityRaw from "../../../../resources/privacy-security.md?raw";
// 内置对话古文解读隐私保护协议 Markdown 原文
import interpretAgreementRaw from "../../../../resources/chat-interpret-privacy-agreement.md?raw";

// 协议弹层是否显示
const showAgreement = ref(false);
// 当前弹层标题
const agreementTitle = ref("转觅隐私保护指引");
// 当前弹层 Markdown 内容
const agreementMarkdown = ref(privacySecurityRaw);

/**
 * 打开「转觅隐私保护指引」弹层。
 */
const openPrivacyGuide = () => {
  // 设置标题与内容后打开弹层
  agreementTitle.value = "转觅隐私保护指引";
  agreementMarkdown.value = privacySecurityRaw;
  showAgreement.value = true;
};

/**
 * 打开「对话古文解读隐私保护协议」弹层。
 */
const openInterpretAgreement = () => {
  // 设置标题与内容后打开弹层
  agreementTitle.value = "对话古文解读隐私保护协议";
  agreementMarkdown.value = interpretAgreementRaw;
  showAgreement.value = true;
};
</script>

<style scoped>
/* 页面留白，避免紧贴返回栏 */
.privacy-security {
  padding-top: 8px;
}

/* 两个协议入口保持一致的点击热区与圆角卡片观感 */
.privacy-security__cell {
  padding-top: 14px;
  padding-bottom: 14px;
}
</style>
