<template>
  <div class="seen-chat-window">
  <van-row class="seen-chat-header" title="标题栏">
    <van-col span="24">
      <van-nav-bar
          :title="toName"
          left-arrow
          left-text="返回"
          @click-left="onClickLeft"
      >
        <!-- 右侧入口：对话解读 + 信息，点击解读不改变原有聊天交互 -->
        <template #right>
          <div class="chat-nav-right">
            <!-- 仅在设置中开启解读功能后显示入口 -->
            <span
                v-if="interpretEnabled"
                class="chat-nav-action chat-nav-action--interpret"
                @click="onClickInterpret"
            >
              <span>解读</span>
              <!-- 自动解读已就绪且尚未查看时显示小红点 -->
              <i v-if="interpretUnread" class="chat-nav-dot"/>
            </span>
            <span class="chat-nav-action" @click="onClickRight">信息</span>
          </div>
        </template>
      </van-nav-bar>
    </van-col>
  </van-row>
  <van-row
      v-if="sortLocalChatMessages.length === 0"
      class="seen-chat-messages"
      style="opacity: 0"
      title="无聊天内容时"
  >
    空白行
  </van-row>
  <van-row v-else class="seen-chat-messages" title="聊天记录列表">
    <van-col
        id="chatRecordList"
        class="seen-chat-record-list"
        span="24"
    >
      <!--倒序-->
      <van-row
          v-for="(localChatMessage, index) in sortLocalChatMessages"
          :key="localChatMessage.remoteId ?? `local-${index}`"
          gutter="2"
      >
        <van-col :span="24">
          <van-row title="时间行">
            <van-col :span="8" style="opacity: 0">空白列</van-col>
            <van-col :span="8" class="seen-info-color seen-font-small">
              {{ getSendTime(localChatMessage) }}
            </van-col>
            <van-col :span="8" style="opacity: 0">空白列</van-col>
          </van-row>
          <van-row title="消息行">
            <!-- 元数据尚未取回：只显示占位，不预判左右与内容，避免闪一下「无法识别」 -->
            <template v-if="isMetadataPending(localChatMessage)">
              <van-col span="4" style="opacity: 0">空白列</van-col>
              <van-col span="1" style="opacity: 0">空白列</van-col>
              <van-col span="15" style="text-align: left">
                <span class="seen-msg-loading seen-back-info-color">
                  <i class="seen-msg-loading__dot"/><i class="seen-msg-loading__dot"/><i class="seen-msg-loading__dot"/>
                </span>
              </van-col>
              <van-col span="4" style="opacity: 0">空白列</van-col>
            </template>
            <template
                v-else-if="
                localChatMessage.remoteId === null
                  ? true
                  : remoteIdToSelfMap[localChatMessage.remoteId]
              "
            >
              <seen-self-sender-comp
                  v-model:voice-file="localChatMessage.file"
                  :content-type="localChatMessage.contentType"
                  :is-sending="isSending(localChatMessage)"
                  :load-failed="localChatMessage.loadFailed === true"
                  :loading="localChatMessage.loading === true"
                  :photo="{ url: getPhotoUrl(localChatMessage) }"
                  :self-image-url="
                  selfPhotoId
                    ? PhotoUtil.firstImageUrl(
                        photoIdToPhotoContentMap[selfPhotoId]
                      )
                    : ''
                "
                  :text="{ content: getText(localChatMessage) }"
                  @load-image="loadImage()"
              >
              </seen-self-sender-comp>
            </template>
            <template v-else>
              <seen-other-receiver-comp
                  v-model:voice-file=" localChatMessage.file"
                  :content-type="localChatMessage.contentType"
                  :load-failed="localChatMessage.loadFailed === true"
                  :loading="localChatMessage.loading === true"
                  :other-image-url="
                  toPhotoId
                    ? PhotoUtil.firstImageUrl(
                        photoIdToPhotoContentMap[toPhotoId]
                      )
                    : ''
                "
                  :photo="{ url: getPhotoUrl(localChatMessage) }"
                  :text="{ content: getText(localChatMessage) }"
                  @load-image="loadImage()"
              >
              </seen-other-receiver-comp>
            </template>
          </van-row>
          <seen-blank-row title="底部空白行"/>
        </van-col>
      </van-row>
      <seen-blank-row title="聊天记录底部行"/>
    </van-col>
  </van-row>
  <!-- 录音态面板：参考微信式交互，居中蓝色圆形麦克风 + 时长/声波 + 提示文案 -->
  <van-row v-if="voicePanelOpen" class="seen-voice-panel" title="录音面板">
    <van-col span="24" class="seen-voice-panel__body">
      <button
          :class="{'seen-voice-mic--recording': recording, 'seen-voice-mic--cancel': voiceSlideCancel}"
          aria-label="按住说话"
          class="seen-voice-mic seen-voice-mic--panel"
          type="button"
          @pointercancel.prevent="onVoicePointerUp(true, $event)"
          @pointerdown.prevent="onVoicePointerDown"
          @pointermove="onVoicePointerMove"
          @pointerup.prevent="onVoicePointerUp(false, $event)"
      >
        <!-- 麦克风图标：内联 SVG，避免依赖图标库缺失 mic 图标 -->
        <svg aria-hidden="true" fill="none" height="26" stroke="currentColor"
             stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="26">
          <rect height="12" rx="3" width="6" x="9" y="2"/>
          <path d="M5 10a7 7 0 0 0 14 0"/>
          <path d="M12 17v5"/>
          <path d="M8 22h8"/>
        </svg>
      </button>
      <div class="seen-voice-panel__status">
        <!-- 录音中展示动态声波，未开始录音时展示静态占位 -->
        <span :class="{'seen-voice-wave--playing': recording}" class="seen-voice-wave">
          <i/><i/><i/><i/>
        </span>
        <span class="seen-voice-panel__duration">{{ formatVoiceDuration(recordingSeconds) }}</span>
      </div>
      <!-- 移动端无空格/Esc：按触屏手势提示；上滑取消时切换取消提示 -->
      <div :class="{'seen-voice-panel__hint--cancel': voiceSlideCancel}" class="seen-voice-panel__hint">
        {{ voiceSlideCancel ? "松开手指取消发送" : voicePanelHint(touchPrimary) }}
      </div>
    </van-col>
  </van-row>
  <!-- 对方正在输入预览：实时展示对方输入框里的文字（SSE typing 事件） -->
  <van-row v-if="peerTypingText !== ''" aria-live="polite" class="seen-typing-preview" title="对方正在输入">
    <van-col span="24" class="seen-typing-preview__inner">
      <span class="seen-typing-preview__label">
        对方正在输入
        <span aria-hidden="true" class="seen-typing-preview__dots"><i/><i/><i/></span>
      </span>
      <div ref="peerTypingPreviewRef" class="seen-typing-preview__text">{{ peerTypingText }}</div>
    </van-col>
  </van-row>
  <van-row class="seen-chat-input-bar" title="聊天输入框">
    <van-col span="20">
      <van-row v-if="valueType === ContentType.TEXT">
        <van-col span="5">
          <van-icon name="chat-o" size="3rem" @click="changeValueType"/>
        </van-col>
        <van-col span="19">
          <van-field id="chat-input-text" v-model="currentInputText" name="chatInputText" autocomplete="off"
                     style="background-color: ghostwhite"
                     title="输入的文本内容" @keyup.enter="onEnterPress"
          />
        </van-col>
      </van-row>
      <van-row v-if="valueType === ContentType.IMAGE">
        <van-col span="5">
          <van-icon name="photo-o" size="3rem" @click="changeValueType"/>
        </van-col>
        <van-col span="19">
          <van-uploader
              ref="uploaderRef"
              v-model="imageFiles"
              :after-read="afterRead"
              :max-count="1"
              :max-size="20 * 1024 * 1024"
              style="width: 100%"
              @oversize="onOversize"
          >
            <van-button block icon="plus"> 添加图片</van-button>
          </van-uploader>
        </van-col>
      </van-row>
      <van-row v-if="valueType === ContentType.VOICE" class="seen-voice-entry-row">
        <van-col span="5">
          <van-icon name="volume-o" size="3rem" @click="changeValueType"/>
        </van-col>
        <van-col class="seen-voice-entry" span="19">
          <!-- 小圆麦克风入口：点击进入录音态；面板展开时改为状态文案，避免重复展示麦克风 -->
          <button
              v-if="!voicePanelOpen"
              aria-label="语音输入"
              class="seen-voice-mic seen-voice-mic--entry"
              type="button"
              @click="openVoicePanel"
          >
            <svg aria-hidden="true" fill="none" height="18" stroke="currentColor"
                 stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="18">
              <rect height="12" rx="3" width="6" x="9" y="2"/>
              <path d="M5 10a7 7 0 0 0 14 0"/>
              <path d="M12 17v5"/>
              <path d="M8 22h8"/>
            </svg>
          </button>
          <span class="seen-voice-entry__label">
            {{ voicePanelOpen ? voiceEntryLabel(touchPrimary, recording) : "点击麦克风说话" }}
          </span>
        </van-col>
      </van-row>
    </van-col>
    <van-col span="4">
      <van-button
          v-if="valueType === ContentType.TEXT"
          type="primary"
          @click="onSendClick"
      >发送
      </van-button>
      <van-button
          v-else-if="voicePanelOpen"
          type="default"
          @click="exitVoicePanel"
      >退出
      </van-button>
    </van-col>
  </van-row>

  <!-- 对话解读弹层：展示最近文字对话的古文解读，加载与结果状态由聊天窗口统一管理 -->
  <chat-interpret-popup
      v-model:show="showInterpret"
      :error-message="interpretErrorMessage"
      :lines="recentDialogueLines"
      :loading="interpretLoading"
      :result="interpretResult"
      @reload="onReloadInterpret"
  />
  </div>
</template>

<script lang="ts" setup>
import {computed, nextTick, onMounted, onUnmounted, toRaw, type Ref, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";

import {useNow} from "@vueuse/core";
import {type UploaderFileListItem, type UploaderInstance} from "vant";
import {showDialog, showNotify, showToast} from "vant";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import SeenOtherReceiverComp from "../../../components/SeenOtherReceiverComp.vue";
import ChatInterpretPopup from "../../../components/ChatInterpretPopup.vue";
import type {ChatDialogueLine} from "../../../../ts/model/consumer/chat/chat-interpret.ts";
import {isInterpretEnabled} from "../../../../ts/service/consumer/chat/interpret-setting.ts";
import {
  buildDialogueKey,
  useChatInterpret,
} from "../../../../ts/service/consumer/chat/use-chat-interpret.ts";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import {API_CHAT} from "../../../../ts/http/chat-service-api.ts";
import {API_PHOTO} from "../../../../ts/http/photo-service-api.ts";
import {API_VOICE} from "../../../../ts/http/voice-service-api.ts";
import type RemoteChatMessage from "../../../../ts/model/consumer/chat/RemoteChatMessage";
import {
  ContentType,
  type ContentTypeValue,
  type LocalChatMessage,
  type Voice,
} from "../../../../ts/model/consumer/chat/chat.ts";
import type {UserInfo} from "../../../../ts/model/consumer/user-info/UserInfo.ts";
import type {UserMainInfo} from "../../../../ts/model/consumer/user-info/UserMainInfo.ts";
import {type R, StatusCode} from "../../../../ts/model/sys/api-result.ts";
import {PathEnum, SeenRouterUtils} from "../../../../ts/router";
import {DateUtil} from "../../../../ts/util/date-util.ts";
import SeenSelfSenderComp from "../../../components/SeenSelfSenderComp.vue";
import seenAxios from "../../../../ts/http/seen-axios.ts";
import type {PhotoContent} from "../../../../ts/model/consumer/photo/file.ts";
import photoService from "../../../../ts/service/cosumer/photo/photo-service";
import PhotoUtil from "../../../../ts/util/consumer/photo/photo-util.ts";
import {MediaUtil} from "../../../../ts/util/media-util.ts";
import {VoiceUtil} from "../../../../ts/util/voice-util.ts";
import {
  formatVoiceDuration,
  isTouchPrimaryVoiceInput,
  isVoiceEndKey,
  isVoiceExitKey,
  isVoiceSlideCancel,
  isVoiceStartKey,
  voiceEntryLabel,
  voicePanelHint,
} from "../../../../ts/util/voice-input.ts";
import {
  createTypingDraftScheduler,
  parseTypingDraftEvent,
  TYPING_DRAFT_PREVIEW_EXPIRE_MS,
} from "../../../../ts/util/typing-draft.ts";
import {envService} from "../../../../ts/config/sys/env";
import {ajaxService} from "../../../../ts/config/sys/ajax";

const route = useRoute();

const pageUserId = Number(route.query.pageUserId);
if (pageUserId == null) {
  showNotify({type: "danger", message: "页面访问异常"});
}
const router = useRouter();

//自己的头像
const selfPhotoId = ref<number>();
//对方的头像
const toPhotoId = ref<number>();
//对方的名字
const toName = ref("");
//自己的id
const selfId = ref(0);
//发送框文本消息
const currentInputText = ref("");
// 对方正在输入的文字草稿（来自 SSE typing 事件，展示在输入栏上方）
const peerTypingText = ref("");
// 对方输入预览容器引用：草稿较长时自动滚动到底部显示最新输入
const peerTypingPreviewRef = ref<HTMLElement | null>(null);
// 对方输入预览过期定时器：对方停止输入超过阈值后自动隐藏，避免残留
let peerTypingExpireTimer: ReturnType<typeof setTimeout> | null = null;

const historyIdToRemoteChatMessageMap = ref<Record<number, RemoteChatMessage>>(
    {}
);
//1 文本，2 图片，3 语音
const valueType: Ref<number> = ref<ContentTypeValue>(ContentType.TEXT);
// 预先设置一个变量来存MediaRecorder实例
let mediaRecorder: MediaRecorder;
// 保存当前麦克风流引用，停止/出错/离开页面时释放设备
let mediaStream: MediaStream | null = null;
// 是否正在申请麦克风（防止重复点击并发创建多个录音器）
const startingVoice = ref(false);
const audioFile = ref<File>();
let currentVoice: Voice = {
  id: 0,
  url: "",
  blankText: "",
};
const recordingStartedAt = ref(0);
const recordingNow = useNow();
const recordingSeconds = computed(() =>
    recordingStartedAt.value
        ? Math.max(0, Math.floor((recordingNow.value.getTime() - recordingStartedAt.value) / 1000))
        : 0
);

const recording = ref(false);
// 是否以触屏为主：移动端无空格键与 Esc 键，提示与手势需与桌面端区分
const hasMatchMedia = typeof window !== "undefined" && typeof window.matchMedia === "function";
const touchPrimary = ref(isTouchPrimaryVoiceInput({
  coarsePointer: hasMatchMedia ? window.matchMedia("(pointer: coarse)").matches : false,
  finePointer: hasMatchMedia ? window.matchMedia("(pointer: fine)").matches : false,
}));
// 录音面板是否展开：桌面按住空格说话，移动端按住圆按钮说话
const voicePanelOpen = ref(false);
// 是否正在取消录音：Esc / 点击退出 / 上滑取消时置位，onstop 中据此丢弃音频、不上传
let cancelingVoice = false;
// 当前按住录音圆按钮的指针 ID，配合 Pointer Capture 避免手指微移丢失事件
let voicePointerId: number | null = null;
// 触屏按下时的起始 Y 坐标，用于上滑取消判定
let voicePointerStartY = 0;
// 手指上滑超过阈值时为 true，松开后取消发送
const voiceSlideCancel = ref(false);
// 麦克风授权尚未完成时用户已松手/退出：授权成功后立即停止录音器，避免后台常驻
let voicePendingRelease = false;
const onOversize = () => {
  showToast("文件大小不能超过 20mb");
};
const imageFiles = ref<UploaderFileListItem[]>([]);
const uploaderRef = ref<UploaderInstance | null>(null);
// 给 Vant Uploader 内部的 file input 补齐标识与 autocomplete，避免浏览器表单字段告警
const syncUploaderInputAttributes = () => {
  const root = uploaderRef.value?.$el;
  if (!(root instanceof Element)) {
    return;
  }
  const input = root.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) {
    return;
  }
  if (!input.id) {
    input.id = "chat-image-file";
  }
  if (!input.name) {
    input.name = "chatImage";
  }
  if (!input.autocomplete) {
    input.autocomplete = "off";
  }
};
const remoteIdToSelfMap = computed(() => {
  let data: Record<number, boolean> = {};
  localChatMessages.value.map((localChatMessage) => {
    let remoteId = localChatMessage.remoteId;
    if (remoteId === null) {
      return null;
    } else {
      const remoteChatMessage = historyIdToRemoteChatMessageMap.value[remoteId];
      data[remoteId] = remoteChatMessage
          ? remoteChatMessage.fromUserId === selfId.value
          : true;
    }
  });
  return data;
});
/**
 * 消息元数据是否尚未取回：占位消息只带 remoteId，类型与内容都还没到。
 * 此时只显示加载占位，不能提前按左右或「无法识别」渲染。
 */
const isMetadataPending = (localChatMessage: LocalChatMessage): boolean => {
  // 本地乐观消息（remoteId 为 null）本身带有完整内容，不属于元数据加载中
  if (localChatMessage.remoteId === null) {
    return false;
  }
  // 还没有对应的远端消息元数据即视为加载中
  return !historyIdToRemoteChatMessageMap.value[localChatMessage.remoteId];
};
const getSendTime = (localChatMessage: LocalChatMessage): string => {
  return DateUtil.fromNowByMinute(localChatMessage.sendTime);
};
const afterRead = (items: UploaderFileListItem | UploaderFileListItem[]) => {
  let files: UploaderFileListItem[];
  if (Array.isArray(items)) {
    files = items;
  } else {
    files = [items];
  }
  let file: UploaderFileListItem | undefined = files[0];
  let photoFile: File;
  if (!file || !file.file) {
    showToast("文件有问题");
    return;
  } else {
    photoFile = file.file;
  }
  file.status = "uploading";
  //放到聊天列表
  const localChatMessage: LocalChatMessage = {
    remoteId: null,
    contentType: ContentType.IMAGE,
    text: "",
    file: photoFile,
    sendTime: new Date(),
  };
  localChatMessages.value.push(localChatMessage);
  //清理聊天框
  onInputClear();
  //上传照片
  uploadPhoto(photoFile).then((photoId) => {
    //发送照片消息
    sendPhotoMessage(photoId).then((remoteId: number) => {
      // 收敛乐观消息：若 SSE 已推送同 ID 则丢弃本地那条，避免重复显示
      finalizeOptimisticMessage(localChatMessage, remoteId);
      historyIdToRemoteChatMessage([remoteId]);
    });
  });
};
const uploadPhoto = (file: File): Promise<number> => {
  const formData = new FormData();
  formData.append("file", file);
  return seenAxios<R<number>>({
    ...API_PHOTO.uploadPhoto,
    data: formData,
  }).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      return res.data.data;
    } else {
      throw new Error("照片上传失败");
    }
  });
};

const onVoiceStart = () => {
  // 新一轮录音开始时清除上一次的取消与提前松手标记
  cancelingVoice = false;
  voicePendingRelease = false;
  // 前置能力检测：非 HTTPS 环境 navigator.mediaDevices 为 undefined，直接访问会抛同步 TypeError
  const support = MediaUtil.checkRecordingSupport();
  if (!support.supported) {
    showDialog({message: support.message});
    return;
  }
  // 正在申请或已在录音时忽略重复点击
  if (recording.value || startingVoice.value) {
    return;
  }
  startingVoice.value = true;
  navigator.mediaDevices
      .getUserMedia({audio: true})
      .then((stream: MediaStream) => {
        let chunks: Blob[] = [];
        // 记录流引用，供停止/异常时释放麦克风
        mediaStream = stream;
        mediaRecorder = new MediaRecorder(stream);
        // 录音开始事件监听（即调用 mediaRecorder.start()时会触发该事件）
        mediaRecorder.onstart = () => {
          recordingStartedAt.value = Date.now();
          chunks = [];
          currentVoice = {
            id: 0,
            url: "",
            blankText: "",
          };
        };
        // 录音可用事件监听，发生于mediaRecorder.stop()调用后，mediaRecorder.onStop 前
        mediaRecorder.ondataavailable = (e: BlobEvent) => {
          chunks.push(e.data);
          console.log('耗时' + e.timeStamp)
        };
        mediaRecorder.onerror = () => {
          // 录音异常时复位状态并释放麦克风
          recordingStartedAt.value = 0;
          recording.value = false;
          MediaUtil.stopStream(mediaStream);
          mediaStream = null;
        };
        // 录音结束事件监听，发生在mediaRecorder.stop()和 mediaRecorder.ondataavailable 调用后
        mediaRecorder.onstop = () => {
          // 无论成功与否先释放麦克风占用
          MediaUtil.stopStream(mediaStream);
          mediaStream = null;
          // 取消录音（Esc / 点击退出）：丢弃已采集数据，不进入聊天列表也不上传
          if (cancelingVoice) {
            cancelingVoice = false;
            chunks = [];
            recordingStartedAt.value = 0;
            return;
          }
          // 未采集到有效数据（如刚启动即停止或中途异常）时不上传空文件
          if (chunks.length === 0) {
            recordingStartedAt.value = 0;
            return;
          }
          // 获取到录音的blob：按浏览器实际录制 MIME 封装（Chrome 为 webm/opus，Safari 为 mp4），硬编码 webm 会导致部分浏览器无法播放
          const recordedType = mediaRecorder.mimeType || "audio/webm";
          const blob: Blob = new Blob(chunks, {type: recordedType});
          // 将blob转换为file对象，扩展名与真实容器一致，便于浏览器与服务端正确识别
          audioFile.value = MediaUtil.audioFileFromBlob(blob);
          // 将blob转换为地址，一般用于页面上面的回显，这个url可以直接被 audio 标签使用
          const audioUrl = URL.createObjectURL(blob);
          // 先取录音时长再复位计时，避免复位后时长为 0
          const seconds = recordingSeconds.value;
          recordingStartedAt.value = 0;
          //2-10的空格
          let blankText = "  ";
          for (let i = 3; i < seconds && i < 10; i++) {
            blankText += " ";
          }
          currentVoice = {
            id: 0,
            url: audioUrl,
            blankText: blankText,
          };
          //放到聊天列表
          const localChatMessage: LocalChatMessage = {
            remoteId: null,
            contentType: ContentType.VOICE,
            text: "",
            file: audioFile.value,
            sendTime: new Date(),
          };
          localChatMessages.value.push(localChatMessage);
          // 录音消息高度随秒数变化，渲染完成后滚动到底部显示最新一条
          nextTick(() => {
            onChatRecordListEndChange();
          });
          //清理聊天框
          onInputClear();
          //上传录音
          uploadVoice(audioFile.value).then((res: number) => {
            //发送录音
            sendVoiceMessage(res).then((remoteId: number) => {
              // 收敛乐观消息：若 SSE 已推送同 ID 则丢弃本地那条，避免重复显示
              finalizeOptimisticMessage(localChatMessage, remoteId);
              nextTick(() => {
                onChatRecordListEndChange();
              });
              historyIdToRemoteChatMessage([remoteId]);
            });
          });
        };
        // 开始录音，状态与实际录制同步（原实现又在 finally 里重复 start，导致二次启动报错）
        mediaRecorder.start(60 * 1000);
        recording.value = true;
        // 授权期间用户已松手或退出：立即停止并丢弃录音，避免移动端短按后录音器后台常驻
        if (voicePendingRelease || cancelingVoice) {
          voicePendingRelease = false;
          cancelingVoice = true;
          onVoiceEnd();
        }
      })
      .catch((e) => {
        console.error(e);
        // 申请或初始化失败时复位状态并释放可能已拿到的麦克风流
        recording.value = false;
        recordingStartedAt.value = 0;
        cancelingVoice = false;
        voicePendingRelease = false;
        MediaUtil.stopStream(mediaStream);
        mediaStream = null;
        showDialog({message: MediaUtil.describeRecordingError(e)});
      })
      .finally(() => {
        // 仅清除「申请中」标记，不再触碰 mediaRecorder
        startingVoice.value = false;
      });
};
/** 打开录音面板：桌面按住空格说话，移动端按住圆按钮说话 */
const openVoicePanel = () => {
  voicePanelOpen.value = true;
  voiceSlideCancel.value = false;
};
/** 退出录音面板：若正在录音或申请麦克风则取消发送，并恢复文本输入框 */
const exitVoicePanel = () => {
  voicePanelOpen.value = false;
  voiceSlideCancel.value = false;
  voicePointerId = null;
  if (startingVoice.value || recording.value) {
    cancelingVoice = true;
    voicePendingRelease = true;
    onVoiceEnd();
  }
  valueType.value = ContentType.TEXT;
};
/** 圆按钮按下：开始录音（桌面与移动端统一走 Pointer Events，无需空格键） */
const onVoicePointerDown = (event: PointerEvent) => {
  if (!voicePanelOpen.value || recording.value || startingVoice.value) {
    return;
  }
  voicePointerId = event.pointerId;
  voicePointerStartY = event.clientY;
  voiceSlideCancel.value = false;
  // 捕获指针：移动端手指滑出圆按钮仍能收到 pointerup/pointercancel，避免误发送或卡住
  try {
    (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
  } catch {
    // 个别浏览器不支持指针捕获时忽略，仍按常规指针事件处理
  }
  onVoiceStart();
};
/** 圆按钮按住移动：触屏上滑超过阈值时进入取消发送状态 */
const onVoicePointerMove = (event: PointerEvent) => {
  if (voicePointerId !== event.pointerId || !recording.value) {
    return;
  }
  voiceSlideCancel.value = isVoiceSlideCancel(voicePointerStartY, event.clientY);
};
/** 圆按钮松开或取消：结束录音并发送；cancel / 上滑取消时仅丢弃音频 */
const onVoicePointerUp = (cancel = false, event?: PointerEvent) => {
  if (voicePointerId !== null && (!event || event.pointerId === voicePointerId)) {
    try {
      (event?.currentTarget as HTMLElement | null)?.releasePointerCapture?.(voicePointerId);
    } catch {
      // 指针已自动释放时忽略
    }
    voicePointerId = null;
  }
  const shouldCancel = cancel || voiceSlideCancel.value;
  voiceSlideCancel.value = false;
  // 授权期间松手：标记提前松手，待录音器启动后立即停止并释放麦克风
  if (!recording.value) {
    if (startingVoice.value) {
      voicePendingRelease = true;
      if (shouldCancel) {
        cancelingVoice = true;
      }
    }
    return;
  }
  onVoiceEnd(shouldCancel);
};
/** 空格按下开始录音、Esc 退出；仅桌面键盘可用，输入框聚焦时不劫持按键 */
const onVoiceKeyDown = (event: KeyboardEvent) => {
  if (!voicePanelOpen.value || touchPrimary.value) {
    return;
  }
  const tag = (document.activeElement?.tagName || "").toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA") {
    return;
  }
  if (isVoiceExitKey(event)) {
    event.preventDefault();
    exitVoicePanel();
    return;
  }
  if (isVoiceStartKey(event)) {
    event.preventDefault();
    onVoiceStart();
  }
};
/** 空格松开结束录音并发送（桌面快捷键） */
const onVoiceKeyUp = (event: KeyboardEvent) => {
  if (!voicePanelOpen.value || touchPrimary.value || !isVoiceEndKey(event)) {
    return;
  }
  event.preventDefault();
  // 授权期间松手：避免录音器启动后无人停止
  if (!recording.value) {
    if (startingVoice.value) {
      voicePendingRelease = true;
    }
    return;
  }
  onVoiceEnd();
};
/** 结束录音：markCancel 时仅丢弃音频不上传 */
const onVoiceEnd = (markCancel = false) => {
  if (markCancel) {
    cancelingVoice = true;
  }
  voiceSlideCancel.value = false;
  // 仅录音器存在且处于录制状态才 stop，避免未初始化或重复停止抛异常
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.stop();
  }
  recording.value = false;
};
const localChatMessages = ref<LocalChatMessage[]>([]);
/**
 * 按发送时间升序排列
 */
const sortLocalChatMessages = computed(() => {
  let data = localChatMessages.value;
  return data.sort((a: LocalChatMessage, b: LocalChatMessage) => {
    if (a.sendTime && b.sendTime) {
      return a.sendTime.getTime() - b.sendTime.getTime();
    } else {
      return 0;
    }
  });
});
//是否不在服务器
const isSending = (localChatMessage: LocalChatMessage): boolean => {
  const remoteId = localChatMessage.remoteId;
  return !remoteId;
};

const changeValueType = () => {
  // 切换输入类型时先收起录音面板，正在录音则取消发送
  if (voicePanelOpen.value) {
    voicePanelOpen.value = false;
    voiceSlideCancel.value = false;
    voicePointerId = null;
    if (startingVoice.value || recording.value) {
      cancelingVoice = true;
      voicePendingRelease = true;
      onVoiceEnd();
    }
  }
  valueType.value = (valueType.value % 3) + 1;
};
const getText = (localChatMessage: LocalChatMessage): string => {
  const chatText = localChatMessage.text;
  return chatText ? chatText : "";
};
const getPhotoUrl = (localChatMessage: LocalChatMessage): string => {
  return PhotoUtil.fileToUrl(localChatMessage.file);
};

const uploadVoice = (file: File): Promise<number> => {
  const formData = new FormData();
  formData.append("file", file);
  return seenAxios<R<number>>({
    ...API_VOICE.uploadVoice,
    data: formData,
  }).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      let contentId = res.data.data;
      currentVoice.id = contentId;
      return contentId;
    } else {
      throw new Error("录音文件上传失败");
    }
  });
};
// 录音资源地址：参考照片模式，统一走后端文件内容接口并携带令牌
const voiceIdToResourceUrl = (voiceId: number): string => {
  if (!voiceId) {
    return "";
  }
  return VoiceUtil.withTokenQuery(
      API_VOICE.voiceIdToResources.url + "?voiceId=" + voiceId,
      envService.getClientTokenName(),
      envService.getClientToken()
  );
};
const textIdToChatText = (
    textIds: number[]
): Promise<Record<number, string>> => {
  const config = {
    ...API_BASIC_INFO.textIdToContent,
    data: textIds,
  };
  return seenAxios<R<Record<number, string>>>(config).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      return res.data.data;
    } else {
      throw new Error(res.data.msg);
    }
  });
};
const photoIdToPhotoContentMap = ref<Record<number, PhotoContent>>({});
watch(selfPhotoId, (newVal) => {
  if (newVal) {
    let photoId = newVal;
    photoService.photoIdToResourcesByCompress(photoId).then((res) => {
      if (
          !photoIdToPhotoContentMap.value[photoId] ||
          photoIdToPhotoContentMap.value[photoId].imageUrl === ""
      ) {
        photoIdToPhotoContentMap.value[photoId] = {...res};
      }
    });
    let photoUrl = photoService.photoIdToPhotoUrl(photoId);
    photoIdToPhotoContentMap.value[photoId] = {
      file: null,
      compressImageUrl: photoUrl,
      imageUrl: photoUrl,
      status: '下载成功'
    }
  }
});
watch(toPhotoId, (newVal) => {
  if (newVal) {
    let photoId = newVal;
    photoService.photoIdToResourcesByCompress(photoId).then((res) => {
      if (
          !photoIdToPhotoContentMap.value[photoId] ||
          photoIdToPhotoContentMap.value[photoId].imageUrl === ""
      ) {
        photoIdToPhotoContentMap.value[photoId] = {...res};
      }
    });
    let photoUrl = photoService.photoIdToPhotoUrl(photoId);
    photoIdToPhotoContentMap.value[photoId] = {
      file: null,
      compressImageUrl: photoUrl,
      imageUrl: photoUrl,
      status: '下载成功'
    }
  }
});
const getUserInfo = () => {
  const config = {
    ...API_BASIC_INFO.selfUserInfo,
  };
  seenAxios<R<UserInfo>>(config).then((res) => {
    if (res.data.code === StatusCode.SUCCESS.valueOf()) {
      let data = res.data.data;
      selfPhotoId.value = data.mainPhotoId;
      selfId.value = data.userId;
    }
  });
};
const userIdToUserMainInfo = () => {
  seenAxios<R<Record<number, UserMainInfo>>>({
    ...API_BASIC_INFO.userIdToUserMainInfo,
    data: [pageUserId],
  }).then((res) => {
    const userMainInfo = res.data.data[pageUserId];
    if (userMainInfo) {
      toName.value = userMainInfo.aliasName ? userMainInfo.aliasName : "无昵称";
      toPhotoId.value = userMainInfo.mainPhotoId;
    }
  });
};
/**
 * 根据用户ID获取聊天记录ID
 */
const userIdToHistoryId = () => {
  const config = {
    ...API_CHAT.userIdToHistoryId,
    data: [pageUserId],
  };
  return ajaxService.request<Record<number, number[]>>(config).then((res) => {
    if (res.data[pageUserId])
      updateLocalIdToHistoryIdMap(res.data[pageUserId]);
  })
};
const updateLocalChatMessageByRemoteId = (
    localChatMessage: LocalChatMessage
) => {
  if (localChatMessage.remoteId === null) {
    return;
  }
  localChatMessages.value = localChatMessages.value.map((item) => {
    if (item.remoteId === localChatMessage.remoteId) {
      return localChatMessage;
    } else {
      return item;
    }
  });
};
/**
 * 把远端消息ID统一归一化为数字。
 * SSE 推送的 event.data 是字符串（如 "123"），历史接口返回的是数字（如 123），
 * 若不做归一化，同一个消息会被 Set / === 判定为两条不同的消息而重复显示。
 * @param raw 原始ID（数字或字符串）
 * @return 合法的正整数ID，非法值返回 null
 */
const normalizeRemoteId = (raw: unknown): number | null => {
  // 数字直接使用，字符串先转数字
  const value = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  // 过滤 NaN、空串、0 与负数
  return Number.isFinite(value) && value > 0 ? value : null;
};

/**
 * 清空对方正在输入预览并取消过期定时器。
 */
const clearPeerTyping = () => {
  // 收起预览文案
  peerTypingText.value = "";
  // 取消尚未触发的过期定时器，避免重复/残留
  if (peerTypingExpireTimer !== null) {
    clearTimeout(peerTypingExpireTimer);
    peerTypingExpireTimer = null;
  }
};

/**
 * 处理 SSE typing 事件：只展示当前聊天对象（pageUserId）的草稿，空文本表示对方已清空。
 * @param event SSE typing 事件
 */
const onPeerTypingDraftEvent: EventListener = (event) => {
  // EventSource 自定义事件数据为 JSON 字符串，解析并过滤非当前聊天对象
  const rawData = (event as MessageEvent).data;
  const text = parseTypingDraftEvent(
      typeof rawData === "string" ? rawData : String(rawData ?? ""),
      pageUserId
  );
  // 非法事件或非当前聊天对象的草稿直接忽略，避免其他会话串入
  if (text === null) {
    return;
  }
  // 空草稿表示对方已删空输入框：立即隐藏预览
  if (text === "") {
    clearPeerTyping();
    return;
  }
  // 更新实时预览文字
  peerTypingText.value = text;
  // 重新计算过期时间：对方持续输入则刷新，停止输入超过阈值后自动隐藏
  if (peerTypingExpireTimer !== null) {
    clearTimeout(peerTypingExpireTimer);
  }
  peerTypingExpireTimer = setTimeout(() => {
    peerTypingExpireTimer = null;
    peerTypingText.value = "";
  }, TYPING_DRAFT_PREVIEW_EXPIRE_MS);
  // 长草稿滚动到底部，优先展示最新输入的文字
  nextTick(() => {
    const el = peerTypingPreviewRef.value;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  });
};

/**
 * 输入草稿发送器：首字立即推送、持续输入按节流合并，空串通知对方清空预览。
 * 网络异常静默忽略，不打断正常聊天输入。
 */
const typingDraftScheduler = createTypingDraftScheduler((text) => {
  // 页面参数非法时不推送草稿
  if (!Number.isFinite(pageUserId) || pageUserId <= 0) {
    return;
  }
  seenAxios<R<boolean>>({
    ...API_CHAT.pushTypingDraft,
    data: {
      toUserId: pageUserId,
      text,
    },
  }).catch(() => {
    // 草稿同步属于实时辅助能力，网络失败不影响正常发送消息
  });
});

/**
 * 本地聊天记录按 remoteId 去重。
 * 同一个远端消息可能经由「历史列表查询」「SSE 实时推送」两条路径进入，
 * 且两条路径的 ID 类型可能不同（数字/字符串），不归一化去重会出现两条
 * 内容/头像/时间完全相同的消息。
 * remoteId 为 null 的是尚未落库的乐观消息，必须保留（用引用隔离）。
 */
const dedupeLocalChatMessages = () => {
  // 记录已经出现过的归一化ID
  const seen = new Set<number>();
  localChatMessages.value = localChatMessages.value.filter((item) => {
    // 乐观消息必须保留
    if (item.remoteId === null) return true;
    // 归一化；非法ID不参与去重，避免误删
    const normalizedId = normalizeRemoteId(item.remoteId);
    if (normalizedId === null) return true;
    // 已出现过则丢弃重复项
    if (seen.has(normalizedId)) return false;
    seen.add(normalizedId);
    return true;
  });
};

/**
 * 发送成功后收敛乐观消息：
 * 若 SSE 已抢先推送同一条消息（服务端先于 HTTP 响应推 SSE），
 * 则丢弃乐观插入的那条、保留 SSE 那条，避免同一条消息显示两次。
 */
const finalizeOptimisticMessage = (
    optimistic: LocalChatMessage,
    remoteId: number
) => {
  const list = localChatMessages.value;
  // 数组元素是 Vue 响应式 Proxy，与原始对象 !==，需用 toRaw 比较
  const optimisticRaw = toRaw(optimistic);
  const optimisticIdx = list.findIndex((item) => toRaw(item) === optimisticRaw);
  if (optimisticIdx < 0) {
    dedupeLocalChatMessages();
    return;
  }
  const sseIdx = list.findIndex(
      (item, idx) => idx !== optimisticIdx && item.remoteId === remoteId
  );
  if (sseIdx >= 0) {
    list.splice(optimisticIdx, 1);
  } else {
    list.splice(optimisticIdx, 1, {...optimistic, remoteId});
  }
  dedupeLocalChatMessages();
};

/**
 * 把指定远端消息标记为加载失败：用于元数据缺失或请求失败，
 * 避免占位消息永远停留在加载态，也避免误显示为「无法识别的消息类型」。
 * @param remoteId 远端消息ID
 */
const markMetadataLoadFailed = (remoteId: number) => {
  // 只处理仍处于加载中的消息，已成功渲染的不受影响
  const target = localChatMessages.value.find((item) => item.remoteId === remoteId);
  if (!target || !target.loading) {
    return;
  }
  // 结束加载并标记失败，由组件显示「消息加载失败」
  target.loading = false;
  target.loadFailed = true;
};
/**
 * 更新ID对应列表
 * @param historyIds  聊天记录ID作为数据
 * @param fromNewMessage 是否来自 SSE 实时推送的新消息（用于触发自动解读）
 */
const updateLocalIdToHistoryIdMap = (rawHistoryIds: Array<number | string>, fromNewMessage = false) => {
  // 入口先去重，避免历史查询与 SSE 推送带回相同 ID 时重复显示
  dedupeLocalChatMessages();
  // 归一化为数字并去重、过滤非法ID，保证与列表中的 remoteId 类型一致
  const historyIds: number[] = Array.from(
      new Set(
          rawHistoryIds
              .map((rawId) => normalizeRemoteId(rawId))
              .filter((id): id is number => id !== null)
      )
  );
  const existingRemoteIds = new Set(
      localChatMessages.value
          .map((item) => normalizeRemoteId(item.remoteId))
          .filter((id): id is number => id !== null)
  );
  // 记录本次真正新增的ID，用于只对新增消息触发自动解读
  const addedRemoteIds = new Set<number>();
  historyIds.forEach((remoteId) => {
    // 已存在的 ID 直接跳过，不再重复填充
    if (!existingRemoteIds.has(remoteId)) {
      existingRemoteIds.add(remoteId);
      addedRemoteIds.add(remoteId);
      //先填充空白，后续获取远端数据后填充；loading 标记避免被误判成「无法识别的消息」
      localChatMessages.value.push({
        remoteId: remoteId,
        contentType: ContentType.NONE,
        text: "",
        file: null,
        sendTime: new Date(),
        loading: true,
        loadFailed: false,
      });
    }
  });
  if (historyIds.length === 0) {
    return;
  }
  nextTick(() => {
    onChatRecordListEndChange();
  });
  historyIdToRemoteChatMessage(historyIds).then((res) => {
    historyIds.forEach((n) => {
      let remoteId = n;
      const remoteChatMessage = res[remoteId];
      if (remoteChatMessage) {
        // 已知类型还需要单独下载内容（文本、语音、图片），下载期间保持加载态
        const contentType: ContentTypeValue = remoteChatMessage.contentTypeId;
        const needFetchContent = contentType === ContentType.TEXT
            || contentType === ContentType.VOICE
            || contentType === ContentType.IMAGE;
        // 更新本地聊天记录
        let localChatMessage: LocalChatMessage = {
          remoteId: remoteId,
          contentType: contentType,
          text: "",
          file: null,
          // 服务端时间为 UTC 语义，统一走工具解析，避免带偏移/无偏移字符串被浏览器按本地时区误读
          sendTime: DateUtil.parseServerDateTime(remoteChatMessage.sendTime),
          loading: needFetchContent,
          loadFailed: false,
        };
        updateLocalChatMessageByRemoteId(localChatMessage);
        switch (localChatMessage.contentType) {
          case ContentType.TEXT:
            let textId = remoteChatMessage.contentId;
            textIdToChatText([textId]).then((res) => {
              // 更新本地聊天记录
              if (res[textId]) {
                localChatMessage.text = res[textId];
              } else {
                // 接口成功但没有内容：按加载失败处理，与无法识别区分
                localChatMessage.loadFailed = true;
              }
              localChatMessage.loading = false;
              updateLocalChatMessageByRemoteId(localChatMessage);
              // 仅本次真正新增的实时文字消息才触发自动解读，回放的历史消息不重复解读
              if (fromNewMessage && addedRemoteIds.has(remoteId)) {
                scheduleAutoInterpret();
              }
            }).catch(() => {
              // 拉取文本失败：结束加载并提示加载失败
              localChatMessage.loading = false;
              localChatMessage.loadFailed = true;
              updateLocalChatMessageByRemoteId(localChatMessage);
            });
            break;
          case ContentType.VOICE:
            let voiceId = remoteChatMessage.contentId;
            // 参考照片模式：直接请求后端语音资源接口并携带令牌，响应已由 MinIO 输出
            const voiceUrl = voiceIdToResourceUrl(voiceId);
            fetch(voiceUrl)
                .then((response) => {
                  // 401/404 等非 2xx 响应体是错误 JSON，不能当音频内容，否则会出现「能点播放但没声音」
                  if (!response.ok) {
                    throw new Error(`语音文件下载失败：${response.status}`);
                  }
                  return response.blob(); // 返回Blob对象表示文件内容
                })
                .then((blob) => {
                  // 保留响应 MIME 类型创建 File，避免 blob URL 无类型导致无法播放
                  localChatMessage.file = MediaUtil.audioFileFromBlob(blob);
                  localChatMessage.loading = false;
                  updateLocalChatMessageByRemoteId(localChatMessage);
                })
                .catch(() => {
                  // 语音文件下载失败
                  localChatMessage.loading = false;
                  localChatMessage.loadFailed = true;
                  updateLocalChatMessageByRemoteId(localChatMessage);
                });
            break;
          case ContentType.IMAGE:
            let photoUrl = photoService.photoIdToPhotoUrl(remoteChatMessage.contentId);
            // 更新本地聊天记录
            fetch(photoUrl).then((res: Response) => {
              return res.blob();
            }).then((blob) => {
              localChatMessage.file = new File([blob], 'image');
              localChatMessage.loading = false;
              updateLocalChatMessageByRemoteId(localChatMessage);
            }).catch(() => {
              // 图片下载失败
              localChatMessage.loading = false;
              localChatMessage.loadFailed = true;
              updateLocalChatMessageByRemoteId(localChatMessage);
            });
            break;
          default:
            // 未知类型（含暂未支持的视频等）：元数据已到即可结束加载，由组件显示无法识别
            localChatMessage.loading = false;
            updateLocalChatMessageByRemoteId(localChatMessage);
            break;
        }
      } else {
        // 接口没有返回这条消息的元数据：标记加载失败
        markMetadataLoadFailed(remoteId);
      }
    });
  }).catch(() => {
    // 元数据请求整体失败：所有占位消息都标记为加载失败
    historyIds.forEach((remoteId) => markMetadataLoadFailed(remoteId));
  });
};
/**
 * 根据聊天内容ID获取聊天内容
 * @param historyIds  聊天内容ID
 */
const historyIdToRemoteChatMessage = (
    historyIds: number[]
): Promise<Record<number, RemoteChatMessage>> => {
  const config = {
    ...API_CHAT.historyIdToRemoteChatMessage,
    data: historyIds,
  };
  return seenAxios<R<Record<number, RemoteChatMessage>>>(config).then((res) => {
    let data = res.data.data;
    historyIds.forEach((historyId) => {
      if (data[historyId])
        historyIdToRemoteChatMessageMap.value[historyId] = data[historyId];
    });
    return res.data.data;
  });
};
watch(ref(pageUserId), () => {
  userIdToHistoryId();
});
const onEnterPress = () => {
  if (valueType.value === ContentType.TEXT) {
    onSendClick();
  }
}
const onSendClick = () => {
  // 去除首尾空白后再校验，避免纯空格文本产生无内容的空白气泡
  const text = currentInputText.value.trim();
  if (text === "") {
    showNotify({type: "warning", message: "没有聊天消息"});
    return;
  }
  //放到聊天列表
  const localChatMessage: LocalChatMessage = {
    remoteId: null,
    contentType: ContentType.TEXT,
    text: text,
    file: null,
    sendTime: new Date(),
  };
  localChatMessages.value.push(localChatMessage);
  // 自己新发出的文字消息同样视为新消息：开启解读时自动解读最新对话
  scheduleAutoInterpret();
  nextTick(() => {
    onChatRecordListEndChange();
  });
  //清理聊天框
  onInputClear();
  // 发送消息后立即通知对方清空正在输入预览，避免与正式消息并存
  typingDraftScheduler.clear();
  //上传和发送文本
  sendChatTextMessage(text).then((remoteId: number) => {
    // 收敛乐观消息：若 SSE 已推送同 ID 则丢弃本地那条，避免重复显示
    finalizeOptimisticMessage(localChatMessage, remoteId);
    nextTick(() => {
      onChatRecordListEndChange();
    });
    historyIdToRemoteChatMessage([remoteId]);
  }).catch((error: Error) => {
    // 发送失败时移除本地乐观消息并提示用户，避免留下发送成功的假气泡
    removeOptimisticMessage(localChatMessage);
    showNotify({type: "danger", message: error.message || "消息发送失败"});
  });
};
/**
 * 从本地消息列表中移除指定的乐观消息（用于发送失败回滚）。
 * @param optimistic 待移除的本地乐观消息
 */
const removeOptimisticMessage = (optimistic: LocalChatMessage) => {
  // 数组元素是 Vue 响应式 Proxy，需用 toRaw 与原始对象比对
  const optimisticRaw = toRaw(optimistic);
  // 按引用定位乐观消息下标，避免误删同文本的其他消息
  const idx = localChatMessages.value.findIndex((item) => toRaw(item) === optimisticRaw);
  if (idx >= 0) {
    // 发送失败则撤回本地占位消息
    localChatMessages.value.splice(idx, 1);
  }
};
//输入框清空
const onInputClear = () => {
  currentInputText.value = "";
  currentVoice = {
    id: 0,
    url: "",
    blankText: "",
  };
  imageFiles.value = [];
};
const sendChatTextMessage = (text: string): Promise<number> => {
  const config = {
    ...API_CHAT.sendChatTextMessage,
    params: {
      toUserId: pageUserId,
    },
    data: {
      value: text,
    },
  };
  return seenAxios<R<number>>(config).then((res) => {
    // 服务端返回业务失败码时抛出错误，由调用方回滚乐观消息
    if (res.data.code !== StatusCode.SUCCESS) {
      throw new Error(res.data.msg || "消息发送失败");
    }
    // 发送成功则带回服务端分配的聊天记录ID
    return res.data.data;
  });
};
const sendPhotoMessage = (photoId: number): Promise<number> => {
  const config = {
    ...API_CHAT.sendPhotoMessage,
    params: {
      photoId,
      toUserId: pageUserId,
    },
  };
  return seenAxios<R<number>>(config).then((res) => {
    return res.data.data;
  });
};
const sendVoiceMessage = (voiceId: number): Promise<number> => {
  return seenAxios<R<number>>({
    ...API_CHAT.sendVoiceMessage,
    params: {
      voiceId,
      toUserId: pageUserId,
    },
  }).then((res) => {
    return res.data.data;
  });
};
const onChatRecordListEndChange = () => {
  const elementById = document.querySelector("#chatRecordList");
  if (elementById) {
    elementById.scrollTop = elementById.scrollHeight - elementById.clientHeight;
  }
};
nextTick(() => {
  onChatRecordListEndChange();
});
const onClickLeft = () => {
  router.go(-1);
};
const onClickRight = () => {
  SeenRouterUtils.toPage(router, PathEnum.PersonIntroduce, {
    pageUserId: pageUserId,
  });
};

// ===== 对话解读 =====
// 解读弹层是否显示
const showInterpret = ref(false);
// 解读功能是否已开启（设置页开关 + 已同意隐私协议，默认关闭）
const interpretEnabled = ref<boolean>(isInterpretEnabled());
// 自动解读已就绪但用户尚未查看时的小红点标记
const interpretUnread = ref(false);
// 自动解读防抖定时器：短时间连续到达多条消息时合并为一次请求
let autoInterpretTimer: ReturnType<typeof setTimeout> | null = null;
// 统一管理解读加载态、错误与结果缓存，自动解读与弹层共用
const {
  loading: interpretLoading,
  errorMessage: interpretErrorMessage,
  result: interpretResult,
  lastKey: interpretLastKey,
  interpret: requestInterpret,
} = useChatInterpret();
// 每次最多解读的最近文字对话条数：只解读最近的对话，不提交整段历史
const INTERPRET_RECENT_LINES = 12;

/**
 * 判断消息是否由本人发送（与消息行模板的判断逻辑保持一致）。
 *
 * @param localChatMessage 本地消息
 * @return true 表示本人发送
 */
const isSelfMessage = (localChatMessage: LocalChatMessage): boolean => {
  // 未落库的乐观消息都是本人刚发出的
  if (localChatMessage.remoteId === null) {
    return true;
  }
  // 已落库消息按发送人映射判断
  return !!remoteIdToSelfMap.value[localChatMessage.remoteId];
};

/**
 * 最近一段文字对话：按时间升序取最后若干条非空文字消息。
 */
const recentDialogueLines = computed<ChatDialogueLine[]>(() => {
  return sortLocalChatMessages.value
      .filter((localChatMessage) => localChatMessage.contentType === ContentType.TEXT)
      .map((localChatMessage) => ({
        speaker: isSelfMessage(localChatMessage) ? "我" : "对方",
        content: (localChatMessage.text || "").trim(),
      }))
      .filter((line) => line.content.length > 0)
      .slice(-INTERPRET_RECENT_LINES);
});

/**
 * 立即请求解读当前最近对话。
 *
 * @param force true 表示忽略缓存强制重新解读
 */
const runInterpret = (force: boolean) => {
  // 没有文字对话时不请求
  if (recentDialogueLines.value.length === 0) {
    return;
  }
  // 交给统一状态发起请求（内部带缓存复用与并发去重）
  requestInterpret(recentDialogueLines.value, force);
};

/**
 * 新消息到达后自动解读：仅在功能开启且已同意协议时生效，短延迟合并连续消息。
 */
const scheduleAutoInterpret = () => {
  // 功能未开启（或未同意协议）时不自动解读
  if (!interpretEnabled.value) {
    return;
  }
  // 清除上一次尚未触发的定时器，实现防抖
  if (autoInterpretTimer !== null) {
    clearTimeout(autoInterpretTimer);
  }
  // 稍作等待，让同一批连续到达的消息合并成一次解读
  autoInterpretTimer = setTimeout(() => {
    // 触发后清空定时器引用
    autoInterpretTimer = null;
    // 定时器触发时再次确认功能仍处于开启状态
    if (!interpretEnabled.value) {
      return;
    }
    // 背景发起解读，不打断聊天交互
    runInterpret(false);
  }, 300);
};

/**
 * 自动解读成功后，若弹层未打开则标记小红点提示可查看。
 */
watch(interpretResult, (value) => {
  // 没有结果时无需处理
  if (!value) {
    return;
  }
  // 弹层打开时用户已直接看到结果，不显示红点
  if (showInterpret.value) {
    interpretUnread.value = false;
    return;
  }
  // 仅当结果对应当前最新对话时标记未读，避免旧结果误提示
  interpretUnread.value = interpretLastKey.value === buildDialogueKey(recentDialogueLines.value);
});

/**
 * 点击导航栏「解读」：打开底部弹层并确保当前对话已有解读结果。
 * 只切换弹层显示状态，不改动消息列表、输入框内容与 SSE 连接。
 */
const onClickInterpret = () => {
  // 功能关闭（例如在设置中被关闭）时提示去设置开启
  if (!interpretEnabled.value) {
    showToast("请先在设置中开启对话古文解读");
    return;
  }
  // 最近没有文字对话时给出提示，不打开弹层
  if (recentDialogueLines.value.length === 0) {
    showToast("最近没有可解读的文字对话");
    return;
  }
  // 先收起输入法，避免键盘遮挡底部弹层
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  // 查看后清除未读红点
  interpretUnread.value = false;
  // 打开弹层：已有自动解读结果则直接展示，没有则复用缓存逻辑发起请求
  showInterpret.value = true;
  runInterpret(false);
};

/**
 * 弹层内点击「重新解读 / 重新尝试」：忽略缓存强制刷新。
 */
const onReloadInterpret = () => {
  // 没有文字对话时给出提示
  if (recentDialogueLines.value.length === 0) {
    showToast("最近没有可解读的文字对话");
    return;
  }
  // 强制重新请求解读
  runInterpret(true);
};
const eventSourceByTwoChat = new EventSource(
    "/seen/sse-v1/chat/two-chat/receive" +
    "?" +
    envService.getClientTokenName() +
    "=" +
    envService.getClientToken()
);
eventSourceByTwoChat.onmessage = function (event) {
  doMessage(event.data);
};
// 监听对方正在输入草稿事件（命名事件 typing，与默认消息ID推送事件分离）
eventSourceByTwoChat.addEventListener("typing", onPeerTypingDraftEvent);
// 组件卸载时关闭 SSE，避免反复进出聊天页累积多条连接导致消息重复推送
onUnmounted(() => {
  eventSourceByTwoChat.close();
  // 移除输入草稿监听，避免卸载后仍处理事件
  eventSourceByTwoChat.removeEventListener("typing", onPeerTypingDraftEvent);
  // 离开页面时通知对方清空正在输入预览，并释放节流定时器
  typingDraftScheduler.clear();
  typingDraftScheduler.dispose();
  clearPeerTyping();
  // 卸载时移除全局键盘监听，避免离开聊天页后空格仍触发录音
  window.removeEventListener("keydown", onVoiceKeyDown);
  window.removeEventListener("keyup", onVoiceKeyUp);
  // 离开页面时若仍在录音，停止录音器并释放麦克风，避免后台占用与卸载后继续上传
  cancelingVoice = true;
  // 授权尚未完成时卸载：待授权返回后立即停止录音器，避免后台常驻
  voicePendingRelease = true;
  if (mediaRecorder && mediaRecorder.state !== "inactive") {
    mediaRecorder.onstop = null;
    mediaRecorder.stop();
  }
  MediaUtil.stopStream(mediaStream);
  mediaStream = null;
  recording.value = false;
  // 清理尚未触发的自动解读定时器，避免离开页面后继续请求
  if (autoInterpretTimer !== null) {
    clearTimeout(autoInterpretTimer);
    autoInterpretTimer = null;
  }
});
/**
 * 处理刚接收的新消息
 * @param rawHistoryId SSE 推送的原始消息ID（EventSource 给出的是字符串）
 */
const doMessage = (rawHistoryId: string) => {
  // 归一化为数字，与历史接口返回的ID保持同一类型，避免同一消息被当成两条
  const newHistoryId = normalizeRemoteId(rawHistoryId);
  if (newHistoryId === null) {
    return;
  }
  // 对方新消息已到达，清空正在输入预览，避免正式消息与草稿同时显示
  clearPeerTyping();
  // 来自 SSE 的新消息标记为实时消息，文字内容取回后自动触发解读
  updateLocalIdToHistoryIdMap([newHistoryId], true);
};
const loadImage = () => {
  nextTick(() => {
    onChatRecordListEndChange();
  });
}
// 切到图片输入时上传组件才通过 v-if 渲染，渲染后同步其内部 input 属性
watch(valueType, async () => {
  await nextTick();
  syncUploaderInputAttributes();
});
// 输入文字变化时按节流把草稿实时推送给对方；仅文本输入态生效
watch(currentInputText, (text) => {
  if (valueType.value !== ContentType.TEXT) {
    return;
  }
  typingDraftScheduler.schedule(text);
});
// 切换输入类型：离开文字态清空对方预览，切回文字态且仍有内容时重新同步草稿
watch(valueType, (type) => {
  if (type === ContentType.TEXT) {
    if (currentInputText.value.trim() !== "") {
      typingDraftScheduler.schedule(currentInputText.value);
    }
    return;
  }
  typingDraftScheduler.clear();
});
onMounted(() => {
  syncUploaderInputAttributes();
  getUserInfo();
  userIdToUserMainInfo();
  userIdToHistoryId();
  // 注册录音态的空格 / Esc 全局键盘监听
  window.addEventListener("keydown", onVoiceKeyDown);
  window.addEventListener("keyup", onVoiceKeyUp);
});
</script>
<style>
/* 聊天页改为纵向弹性布局：头部与输入栏固定，消息区自适应剩余可视高度；
 * 软键盘弹出时 #app 跟随 visualViewport 收缩，消息区自动收缩而不会被顶出可视区 */
.seen-chat-window {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.seen-chat-header,
.seen-chat-input-bar {
  flex: 0 0 auto;
  min-height: 50px;
}

/* 底部操作栏始终单行，不换行、不错位 */
.seen-chat-input-bar {
  flex-wrap: nowrap;
  align-items: center;
}

/* 对方正在输入预览：固定在输入栏上方，随 SSE typing 事件实时刷新 */
.seen-typing-preview {
  flex: 0 0 auto;
  background-color: var(--seen-white-color);
  border-top: 1px solid var(--seen-info-color);
}

.seen-typing-preview__inner {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 12px;
}

.seen-typing-preview__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  line-height: 1;
  color: var(--seen-primary-color);
}

.seen-typing-preview__dots {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.seen-typing-preview__dots i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background-color: var(--seen-primary-color);
  opacity: 0.3;
  animation: seen-typing-blink 1.2s ease-in-out infinite;
}

.seen-typing-preview__dots i:nth-child(2) {
  animation-delay: 0.2s;
}

.seen-typing-preview__dots i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes seen-typing-blink {
  0%, 100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}

/* 草稿正文：保留换行与空格，超长时限制高度并滚动到底部展示最新输入 */
.seen-typing-preview__text {
  font-size: 0.875rem;
  line-height: 1.4;
  color: var(--seen-text-color, #323233);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 5.6em;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

/* 录音面板：微信式居中圆形麦克风 + 时长/声波 + 提示文案 */
.seen-voice-panel {
  flex: 0 0 auto;
  background-color: var(--seen-white-color);
  border-top: 1px solid var(--seen-info-color);
}

.seen-voice-panel__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 16px 10px;
}

/* 圆形蓝色麦克风按钮：面板内大圆，输入栏入口小圆 */
.seen-voice-mic {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background-color: var(--seen-primary-color);
  color: var(--seen-white-color);
  cursor: pointer;
  /* 触屏按住拖动时禁用浏览器滚动/长按菜单，保证能收到 pointermove 做上滑取消 */
  touch-action: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
}

.seen-voice-mic--panel {
  width: 64px;
  height: 64px;
}

.seen-voice-mic--entry {
  width: 36px;
  height: 36px;
}

.seen-voice-mic--recording {
  animation: seen-voice-pulse 1.2s ease-in-out infinite;
}

/* 上滑取消态：圆按钮切为危险色并停止脉冲，明确松手即取消发送 */
.seen-voice-mic--cancel {
  background-color: var(--seen-danger-color);
  animation: none;
}

@keyframes seen-voice-pulse {
  0%, 100% {
    box-shadow: 0 0 0 0 rgba(67, 125, 232, 0.5);
  }
  50% {
    box-shadow: 0 0 0 10px rgba(67, 125, 232, 0);
  }
}

.seen-voice-entry-row {
  align-items: center;
}

.seen-voice-entry {
  display: flex;
  align-items: center;
  gap: 8px;
}

.seen-voice-entry__label {
  font-size: 0.875rem;
  color: var(--seen-info-color);
}

.seen-voice-panel__status {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 20px;
  color: var(--seen-primary-color);
  font-size: 0.875rem;
  line-height: 1;
  white-space: nowrap;
}

/* 录音面板内的声波与时长固定一行，不被挤压缩或换行 */
.seen-voice-panel__status .seen-voice-wave,
.seen-voice-panel__duration {
  flex: 0 0 auto;
}

.seen-voice-panel__hint {
  font-size: 0.8125rem;
  color: var(--seen-info-color);
  text-align: center;
}

/* 上滑取消提示：用危险色强调「松开手指取消发送」 */
.seen-voice-panel__hint--cancel {
  color: var(--seen-danger-color);
}

.seen-chat-messages {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.seen-chat-record-list {
  flex: 1 1 auto;
  width: 100%;
  min-height: 0;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

.van-uploader__wrapper {
  display: block;
}

/* 导航栏右侧入口组：解读 + 信息 */
.chat-nav-right {
  display: flex;
  align-items: center;
  gap: 14px;
  white-space: nowrap;
}

/* 单个入口：颜色与 Vant 导航栏文字一致，并加大点击热区 */
.chat-nav-action {
  padding: 6px 2px;
  font-size: 14px;
  line-height: 1;
  color: var(--van-nav-bar-text-color, #1989fa);
  cursor: pointer;
}

/* 解读入口：相对定位用于悬挂未读小红点 */
.chat-nav-action--interpret {
  position: relative;
  display: inline-flex;
  align-items: center;
}

/* 自动解读就绪未读小红点 */
.chat-nav-dot {
  position: absolute;
  top: 2px;
  right: -5px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #ee0a24;
}

/* 点击反馈 */
.chat-nav-action:active {
  opacity: 0.6;
}
</style>