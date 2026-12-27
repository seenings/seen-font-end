<script lang="ts" setup>
import {useViewportSize} from "../../ts/util/consumer/viewport-size.ts";
import {showImagePreview, showToast} from "vant";
import {computed, onMounted, reactive, ref, watch} from "vue";
import {ContentType, type ContentTypeValue} from "../../ts/model/consumer/chat/chat.ts";
import PhotoUtil from "../../ts/util/consumer/photo/photo-util.ts";
import {MediaUtil} from "../../ts/util/media-util.ts";

const {width} = useViewportSize();
const fontSize = 16;
const fontHeight = ref(22.5);
const maxTextLength = ref(
    Math.floor((((((width.value - 16) * 15) / 24) * 20) / 24 - 8) / fontSize)
);
const photoWidth = ref(((width.value - 16) * 4) / 24);

const photoChatWidth = ref(((((width.value - 16) * 15) / 24) * 20) / 24);

export interface Props {
  selfImageUrl: string;
  contentType: ContentTypeValue;
  isSending: boolean;
  photo?: {
    url: string;
  };
  text?: {
    content: string;
  };
  /**
   * 是否仍在加载：消息内容尚未取回时为 true，显示加载占位而非「无法识别」
   */
  loading?: boolean;
  /**
   * 是否加载失败：类型已知但内容取回失败时为 true
   */
  loadFailed?: boolean;
}

const props = defineProps<Readonly<Props>>();

/**
 * 将「加载中 / 加载失败 / 无法识别 / 各消息类型」收敛成一个视图状态，
 * 确保只有真正不支持的消息类型才会显示「无法识别的消息类型」。
 */
const viewState = computed<"loading" | "failed" | "unknown" | "text" | "image" | "voice">(() => {
  // 加载中优先：远端元数据或内容未到，先显示占位
  if (props.loading) {
    return "loading";
  }
  // 已明确失败：与无法识别区分开
  if (props.loadFailed) {
    return "failed";
  }
  // 文本消息：有文本载荷即可渲染
  if (props.contentType === ContentType.TEXT) {
    return props.text ? "text" : "failed";
  }
  // 图片消息：需要拿到可用的图片地址
  if (props.contentType === ContentType.IMAGE) {
    return props.photo && props.photo.url ? "image" : "failed";
  }
  // 语音消息：需要拿到语音文件
  if (props.contentType === ContentType.VOICE) {
    return voiceFile.value != null ? "voice" : "failed";
  }
  // 其余类型（含 VIDEO 等暂未支持的类型）才是真正的无法识别
  return "unknown";
});
const emits = defineEmits<{
  (e: 'loadImage'): void
}>();

const loadImage = () => {
  emits('loadImage')
}
const onPhotoView = () => {
  if (props.photo) {
    const url = props.photo.url;
    showImagePreview({
      closeable: true,
      images: [url],
    });
  }
};
const voiceFile = defineModel<File | null>("voiceFile")
const voice = reactive<{ url: string, seconds: number }>({url: '', seconds: 0});
watch(voiceFile, (newVal) => {
  if (newVal != null && props.contentType === ContentType.VOICE) {
    console.log("解析声音,类型" + props.contentType)
    const voiceUrl = PhotoUtil.fileToUrl(newVal);
    voice.url = voiceUrl;
    urlToSeconds(voiceUrl)
  } else {
    voice.seconds = 0;
    voice.url = "";
  }
})

const urlToSeconds = (voiceUrl: string) => {
  // 仅解码音频获取时长，无需申请麦克风权限（原实现调用 getUserMedia 会在非 HTTPS 环境崩溃并弹授权）
  MediaUtil.audioDurationFromUrl(voiceUrl).then((seconds) => {
    voice.seconds = seconds;
  });
}
onMounted(() => {
  if (voiceFile.value != null && props.contentType === ContentType.VOICE) {
    console.log("解析声音,类型" + props.contentType)
    const voiceUrl = PhotoUtil.fileToUrl(voiceFile.value);
    voice.url = voiceUrl;
    urlToSeconds(voiceUrl)
  }
})
const playing = ref<boolean>(false);
let audioElement: HTMLAudioElement;
const play = (voice: { url: string; seconds: number }) => {
  if (playing.value === true) {
    audioElement.pause();
    playing.value = false;
    return
  }
  if (!voice.url) {
    showToast("录音尚未加载完成");
    return;
  }
  playing.value = true;
  audioElement = new Audio(voice.url);
  // 播放失败（音频损坏/自动播放被拦截）时复位状态并提示，避免一直显示播放中
  const onPlayFailed = () => {
    if (!playing.value) {
      return;
    }
    playing.value = false;
    showToast("录音播放失败");
  };
  audioElement.onerror = onPlayFailed;
  audioElement.onended = function () {
    playing.value = false;
  };
  // play() 返回 Promise，被拒绝时同样需要复位
  audioElement.play().catch(onPlayFailed);
};
const contentToLines = (content: string): boolean => {
  return maxTextLength.value - content?.length >= 0;
};
const contentToSingleSpan = (content: string) => {
  return !contentToLines(content)
      ? 20
      : Math.max(20, content?.length * maxTextLength.value * 20 + 1);
};
const isSendingToSpan = (isSending: boolean): number => {
  return isSending ? 2 : 0;
};
/**
 * voice面板的占位
 * @param min 最小值
 * @param actual  实际值
 * @param max 最大值
 */
const voiceSpan = (min: number, actual: number, max: number): number => {
  if (actual < min) {
    return min;
  } else if (actual > max) {
    return max;
  } else {
    return actual;
  }
}
</script>

<template>
  <van-col span="4" style="opacity: 0" titile="发送者消息">空白列</van-col>
  <van-col span="15">
    <!-- 加载中：先显示占位气泡，避免误显示「无法识别的消息类型」 -->
    <van-row v-if="viewState === 'loading'" justify="end">
      <van-col :span="isSendingToSpan(isSending)">
        <van-icon v-if="isSending" color="red" name="replay"/>
      </van-col>
      <van-col span="10" style="text-align: right">
        <span class="seen-msg-loading seen-back-chat-color">
          <i class="seen-msg-loading__dot"/><i class="seen-msg-loading__dot"/><i class="seen-msg-loading__dot"/>
        </span>
      </van-col>
    </van-row>
    <!-- 加载失败：类型已知但内容取回失败 -->
    <van-row v-else-if="viewState === 'failed'" justify="end">
      <van-col :span="isSendingToSpan(isSending)">
        <van-icon v-if="isSending" color="red" name="replay"/>
      </van-col>
      <van-col class="seen-back-access-color seen-msg-failed" span="18" style="text-align: right">
        <!-- 语音资源 404/读取失败时明确提示录音加载失败，其余类型保留通用失败提示 -->
        {{ contentType === ContentType.VOICE ? "录音加载失败" : "消息加载失败" }}
      </van-col>
    </van-row>
    <!-- 图片消息 -->
    <van-row v-else-if="viewState === 'image' && photo" justify="end">
      <van-col :span="isSendingToSpan(isSending)">
        <van-icon v-if="isSending" color="red" name="replay"/>
      </van-col>
      <van-col
          :span="24 - isSendingToSpan(isSending)"
          style="text-align: right"
          @click="onPhotoView()"
      >
        <van-image :src="photo.url" :width="photoChatWidth" alt="聊天照片" @load="loadImage"/>
      </van-col>
    </van-row>
    <!-- 语音消息 -->
    <van-row v-else-if="viewState === 'voice' && voice">
      <van-col
          :span="24 - isSendingToSpan(isSending)   -voiceSpan(8,voice.seconds, 16)"
          style="opacity: 0"
      >空白列
      </van-col
      >
      <van-col :span="isSendingToSpan(isSending)">
        <van-icon v-if="isSending" color="red" name="replay"/>
      </van-col>
      <van-col
          :class="[playing ? 'playing' : 'played', 'seen-voice-bubble']"
          :span="voiceSpan(8,voice.seconds, 16)"
          :style="{
          padding: (photoWidth - fontHeight) / 2 + 'px 0',
        }"
          style="border: 0 solid; border-radius: 7px; text-align: center"
          @click="play(voice)"
      >
        <van-icon :name="playing ? 'pause-circle' : 'play-circle'"/>
        <span :class="{'seen-voice-wave--playing': playing}" class="seen-voice-wave">
          <i/><i/><i/><i/>
        </span>
        {{ voice.seconds > 0 ? voice.seconds + '"' : '…' }}
      </van-col>
    </van-row>
    <!-- 文本消息 -->
    <van-row v-else-if="viewState === 'text' && text" justify="end">
      <van-col :span="isSendingToSpan(isSending)">
        <van-icon v-if="isSending" color="red" name="replay"/>
      </van-col>
      <van-col
          v-if="text"
          :span="contentToSingleSpan(text.content)"
          :style="{
          padding: (photoWidth - fontHeight) / 2 + 'px 0',
        }"
          class="seen-back-chat-color"
          style="border: 0 solid; border-radius: 7px"
      >
        <van-row title="绿框">
          <van-col
              :class="contentToLines(text.content) ? 'seen-right' : 'seen-left'"
              span="24"
              style="padding: 0 8px"
          >
            {{ text.content }}
          </van-col>
        </van-row>
      </van-col>
    </van-row>
    <!-- 真正无法识别的消息类型（如暂未支持的视频等） -->
    <van-row v-else-if="viewState === 'unknown'" justify="end">
      <van-col class="seen-back-access-color seen-msg-unknown" span="24" style="text-align: right">
        无法识别的消息类型
      </van-col>
    </van-row>
    <van-row v-else>
      <van-col class="seen-back-access-color" span="24">
      </van-col>
    </van-row>
  </van-col>
  <van-col span="1" style="opacity: 0">空白列</van-col>
  <van-col span="4">
    <van-image
        :height="photoWidth"
        :src="selfImageUrl"
        :width="photoWidth"
        alt="发送方头像"
        fit="cover"
    />
  </van-col>
</template>

<style scoped>
.playing {
  background-color: var(--seen-info-color);
}

.played {
  background-color: var(--seen-chat-color);
}

/* 语音气泡：图标、声波与时长强制单行居中，避免窄气泡把时长挤到下一行 */
.seen-voice-bubble {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  justify-content: center;
  gap: 3px;
  white-space: nowrap;
  line-height: 1;
  box-sizing: border-box;
}

/* 播放图标与声波保持固定宽度不压缩，确保时长完整显示在同一行 */
.seen-voice-bubble :deep(.van-icon),
.seen-voice-bubble .seen-voice-wave {
  flex: 0 0 auto;
}

.seen-voice-bubble :deep(.van-icon) {
  font-size: 15px;
}
</style>
