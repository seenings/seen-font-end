<template>
  <seen-blank-row/>
  <van-row>
    <van-col span="1"></van-col>
    <van-col span="4">
      <van-image
          v-if="userInfo"
          :src="
          PhotoUtil.firstImageUrl(
            photoIdToPhotoContentMap[userInfo.mainPhotoId]
          )
        "
          alt="设置页头像"
          fit="cover"
          height="4rem"
          width="4rem"
          @click="
          imagePreview(
            [
              PhotoUtil.firstImageUrl(
                photoIdToPhotoContentMap[userInfo.mainPhotoId]
              ),
            ],
            0
          )
        "
      >
        <!-- 头像加载失败时展示默认占位，避免裂图 -->
        <template #error>
          <div class="seen-image-fallback">
            <van-icon name="user-o" size="28"/>
          </div>
        </template>
      </van-image>
      <van-image
          v-else
          alt="welcome"
          fit="cover"
          height="4rem"
          src="/img/welcome.svg?url"
          width="4rem"
          @click="imagePreview(['/img/welcome.svg?url'], 0)"
      />
    </van-col>
    <van-col class="seen-left" span="8">
      <van-cell :title="userInfo ? userInfo.aliasName : '没有名'"/>
    </van-col>
    <van-col span="10">
      <van-row>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col :span="22">
          <van-button hairline icon="edit" plain @click="onClickEditInfo"
          >修改基本资料
          </van-button>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
    </van-col>
    <van-col :span="1" style="opacity: 0">空白列</van-col>
  </van-row>
  <van-row>
    <van-col span="24">
      <van-cell-group>
        <van-cell
            border
            class="seen-left"
            icon="user-o"
            is-link
            title="个人信息"
            value=""
            @click="onClickPersonIntroduce"
        />
        <van-cell
            border
            class="seen-left"
            icon="lock"
            is-link
            title="隐私与安全"
            value=""
            @click="showPrivacySecurity"
        />
        <!-- 对话古文解读开关：开启前需同意隐私协议，关闭后不再自动解读 -->
        <van-cell
            center
            border
            class="seen-left"
            icon="chat-o"
            :label="interpretEnabled ? '已开启：新消息到达后自动解读' : '已关闭：开启即同意解读隐私协议'"
            title="对话古文解读"
        >
          <template #right-icon>
            <van-switch
                :model-value="interpretEnabled"
                size="22"
                @update:model-value="onInterpretSwitch"
            />
          </template>
        </van-cell>
        <van-cell
            border
            class="seen-left"
            icon="clock-o"
            is-link
            title="时区"
            :value="timeZoneLabel"
            @click="showTimeZoneSheet = true"
        />
        <van-cell
            border
            class="seen-left"
            icon="share"
            is-link
            title="推荐给朋友"
            value=""
            @click="showShare = !showShare"
        />
        <van-cell
            border
            class="seen-left"
            icon="question"
            is-link
            title="关于"
            value=""
            @click="showAbout"
        />
        <van-cell
            border
            class="seen-left"
            icon="close"
            is-link
            style="color: darkred"
            title="注销登录"
            value=""
            @click="logout"
        />
      </van-cell-group>
    </van-col>
  </van-row>
  <van-share-sheet
      v-model:show="showShare"
      :options="options"
      title="立即分享给好友"
      @select="onSelect"
  />
  <main-page-bottom :height="40" title="底部栏" :active-name="bottomActiveName"></main-page-bottom>
  <van-dialog :show="qrShare" @confirm="qrShare=false" title="发送二维码图片给朋友">
    <div v-html="qrShareContent"></div>
  </van-dialog>
  <!-- 时区选择：跟随设备或指定 IANA 时区，保存到服务端 user.time_zone 与本地缓存 -->
  <van-action-sheet
      v-model:show="showTimeZoneSheet"
      :actions="timeZoneActions"
      cancel-text="取消"
      title="选择展示时区"
      @select="onSelectTimeZone"
  />
  <van-dialog
      v-model:show="showCustomTimeZoneDialog"
      show-cancel-button
      title="自定义 IANA 时区"
      @confirm="onConfirmCustomTimeZone"
  >
    <van-field
        id="custom-time-zone"
        autocomplete="off"
        v-model="customTimeZone"
        label="时区名"
        name="customTimeZone"
        placeholder="例如 America/New_York"
    />
  </van-dialog>
  <!-- 解读隐私协议弹层：开启解读前要求同意 -->
  <privacy-agreement-popup
      v-model:show="showAgreement"
      :confirm-loading="savingAgreement"
      mode="consent"
      title="对话古文解读隐私保护协议"
      @agree="onAgreeInterpretAgreement"
  />
</template>
<script lang="ts" setup>
import {
  Cell as VanCell,
  CellGroup as VanCellGroup,
  Dialog as VanDialog,
  type ShareSheetOption,
  showImagePreview,
  showToast
} from "vant";
import {computed, onMounted, ref, watch} from "vue";
import {useRouter} from "vue-router";
import MainPageBottom from "../../../components/MainPageBottom.vue";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import {PathEnum, SeenRouterUtils} from "../../../../ts/router";

import type {AxiosResponse} from "axios";
import {envService} from "../../../../ts/config/sys/env";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import seenAxios from "../../../../ts/http/seen-axios.ts";
import type {PhotoContent} from "../../../../ts/model/consumer/photo/file.ts";
import {Sex} from "../../../../ts/model/consumer/user-info/Sex.ts";
import type {UserInfo} from "../../../../ts/model/consumer/user-info/UserInfo.ts";
import type {R,} from "../../../../ts/model/sys/api-result.ts";
import {StatusCode} from "../../../../ts/model/sys/api-result.ts";
import photoService from "../../../../ts/service/cosumer/photo/photo-service";
import loginService from "../../../../ts/service/cosumer/sys/login";
import PhotoUtil from "../../../../ts/util/consumer/photo/photo-util.ts";
import {API_PHOTO} from "../../../../ts/http/photo-service-api.ts";
import {API_CHAT} from "../../../../ts/http/chat-service-api.ts";
import PrivacyAgreementPopup from "../../../components/PrivacyAgreementPopup.vue";
import {
  agreeInterpretAgreement,
  clearInterpretAgreement,
  hasAgreedInterpretAgreement,
  INTERPRET_AGREEMENT_VERSION,
  isInterpretEnabled,
  setInterpretEnabled,
} from "../../../../ts/service/consumer/chat/interpret-setting.ts";
import {TimeZoneUtil} from "../../../../ts/util/time-zone-util.ts";

// 用户时区偏好（空字符串表示跟随设备时区）
const currentTimeZone = ref<string>(TimeZoneUtil.getSavedTimeZone());
// 时区选择面板显隐
const showTimeZoneSheet = ref(false);
// 自定义时区输入弹窗显隐
const showCustomTimeZoneDialog = ref(false);
// 自定义时区输入值
const customTimeZone = ref("");
// 常用 IANA 时区列表（覆盖常见用户分布与极端偏移）
const COMMON_TIME_ZONES = [
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Singapore",
  "Europe/London",
  "Europe/Paris",
  "America/New_York",
  "America/Los_Angeles",
  "UTC",
];
// 时区设置项展示文案：跟随设备时显示设备探测结果
const timeZoneLabel = computed(() =>
    currentTimeZone.value ? currentTimeZone.value : `跟随设备（${TimeZoneUtil.detectDeviceTimeZone()}）`
);
// 时区选择项：跟随设备、常用时区、自定义输入
const timeZoneActions = computed(() => {
  const deviceZone = TimeZoneUtil.detectDeviceTimeZone();
  return [
    {name: `跟随设备（${deviceZone}）`, value: ""},
    ...COMMON_TIME_ZONES.map((zone) => ({
      name: zone,
      value: zone,
      // 当前选中项高亮
      color: zone === currentTimeZone.value ? "#1989fa" : undefined,
    })),
    {name: "自定义 IANA 时区…", value: "__custom__"},
  ];
});

/**
 * 保存用户时区偏好：先写服务端，成功后更新本地缓存与页面展示。
 *
 * @param timeZone IANA 时区名，空字符串表示跟随设备
 */
const saveTimeZonePreference = (timeZone: string) => {
  const normalized = TimeZoneUtil.normalize(timeZone);
  // 非空但校验不通过时提示，避免把非法时区提交给服务端
  if (timeZone.trim() && !normalized) {
    showToast("时区不合法，请输入 IANA 时区名，例如 Asia/Shanghai");
    return;
  }
  seenAxios<R<boolean>>({
    ...API_BASIC_INFO.saveTimeZone,
    params: {timeZone: normalized},
  })
      .then((res) => {
        if (res.data && res.data.code === StatusCode.SUCCESS && res.data.data === true) {
          // 服务端保存成功后再更新本地缓存，保证多端一致
          TimeZoneUtil.saveTimeZone(normalized);
          currentTimeZone.value = normalized;
          // 同步当前用户信息中的时区字段
          if (userInfo.value) {
            userInfo.value.timeZone = normalized || null;
          }
          showToast(normalized ? `展示时区已设为 ${normalized}` : "已跟随设备时区");
        } else {
          showToast((res.data && res.data.msg) || "时区保存失败，请稍后重试");
        }
      })
      .catch(() => {
        showToast("时区保存失败，请检查网络后重试");
      });
};

/**
 * 处理时区选择面板点击：自定义时打开输入弹窗，其余直接保存。
 */
const onSelectTimeZone = (action: {name: string; value?: string}) => {
  if (action.value === "__custom__") {
    // 打开自定义输入，默认填充当前生效时区
    customTimeZone.value = currentTimeZone.value || TimeZoneUtil.detectDeviceTimeZone();
    showCustomTimeZoneDialog.value = true;
    return;
  }
  saveTimeZonePreference(action.value ?? "");
};

/**
 * 确认自定义时区输入。
 */
const onConfirmCustomTimeZone = () => {
  saveTimeZonePreference(customTimeZone.value);
};

// 读取当前解读开关状态（默认关闭，需同意协议后开启）
const interpretEnabled = ref<boolean>(isInterpretEnabled());
// 协议弹层是否显示（仅用于开启前同意）
const showAgreement = ref(false);
// 是否正在提交协议同意记录到服务端
const savingAgreement = ref(false);

/**
 * 切换对话古文解读开关。
 * 关闭直接生效；开启时若未同意当前协议，先弹出协议待用户同意。
 *
 * @param value 目标开关状态
 */
const onInterpretSwitch = (value: boolean) => {
  // 关闭：直接关闭功能并提示
  if (!value) {
    setInterpretEnabled(false);
    interpretEnabled.value = false;
    showToast("已关闭对话古文解读");
    return;
  }
  // 已同意过当前版本协议：直接开启
  if (hasAgreedInterpretAgreement()) {
    setInterpretEnabled(true);
    interpretEnabled.value = true;
    showToast("已开启，新消息将自动解读");
    return;
  }
  // 尚未同意协议：弹出协议弹层，同意前保持关闭
  showAgreement.value = true;
};

/**
 * 用户同意隐私协议：先写入服务端时态存储，成功后再记录本地同意并开启解读功能。
 */
const onAgreeInterpretAgreement = () => {
  // 提交中禁止重复点击
  if (savingAgreement.value) {
    return;
  }
  // 进入提交态
  savingAgreement.value = true;
  // 调用后端保存同意记录
  seenAxios<R<boolean>>({
    ...API_CHAT.agreeInterpretAgreement,
    data: {agreementVersion: INTERPRET_AGREEMENT_VERSION},
  })
      .then((res) => {
        // 服务端保存成功才算同意完成
        if (res.data && res.data.code === StatusCode.SUCCESS && res.data.data === true) {
          // 记录当前协议版本的本地同意凭证
          agreeInterpretAgreement();
          // 打开解读开关
          setInterpretEnabled(true);
          interpretEnabled.value = true;
          // 关闭协议弹层并提示
          showAgreement.value = false;
          showToast("已开启，新消息将自动解读");
        } else {
          // 保存失败：保持弹层与关闭状态，提示原因
          showToast((res.data && res.data.msg) || "协议同意记录保存失败，请稍后重试");
        }
      })
      .catch(() => {
        // 网络异常：不开启功能，允许用户重试
        showToast("协议同意记录保存失败，请检查网络后重试");
      })
      .finally(() => {
        // 结束提交态
        savingAgreement.value = false;
      });
};

/**
 * 从服务端同步当前用户的协议同意状态，以服务端记录为准修正本地缓存。
 */
const syncInterpretAgreementFromServer = () => {
  // 查询当前版本协议是否已同意
  seenAxios<R<boolean>>({
    ...API_CHAT.interpretAgreementAgreed,
    data: {agreementVersion: INTERPRET_AGREEMENT_VERSION},
  })
      .then((res) => {
        // 只处理成功的查询结果
        if (!res.data || res.data.code !== StatusCode.SUCCESS) {
          return;
        }
        // 服务端已同意：补齐本地同意记录
        if (res.data.data === true) {
          if (!hasAgreedInterpretAgreement()) {
            agreeInterpretAgreement();
          }
          return;
        }
        // 服务端未同意：清除本地同意记录并关闭开关，避免本地与服务端不一致
        clearInterpretAgreement();
        interpretEnabled.value = false;
      })
      .catch(() => {
        // 网络异常时保留本地状态，不打断设置页使用
      });
};

const bottomActiveName = ref<string>("设置");
const router = useRouter();
/**
 * 清理登录信息：先调用服务端注销（携带当前令牌），再清理本地状态并跳转登录页。
 */
const logout = () => {
  // 先通知服务端注销会话，失败也不阻塞本地退出
  loginService.clearLoginSession().catch(() => {
    // 服务端注销失败时忽略，继续清理本地登录态
  }).finally(() => {
    // 清除本地登录令牌
    envService.removeClientToken();
    // 清除本地对话解读开关与协议同意记录，避免影响下一个登录账号
    clearInterpretAgreement();
    // 统一跳转登录页（使用 replace 避免返回到设置页）
    router.replace({
      path: `/${PathEnum.Login}`,
    });
  });
};
const userInfo = ref<UserInfo>({
  userId: 0,
  aliasName: "",
  sex: Sex.MALE,
  mainPhotoId: 0,
});
const onClickEditInfo = () => {
  SeenRouterUtils.toPage(router, PathEnum.EditBasicInformation, {});
};
const photoIdToPhotoContentMap = ref<Record<number, PhotoContent>>({});
watch(userInfo, (newVal) => {
  if (newVal.mainPhotoId) {
    let photoId = userInfo.value.mainPhotoId;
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
const loadUserInfo = () => {
  seenAxios<R<UserInfo>>({
    ...API_BASIC_INFO.selfUserInfo,
  }).then((res: AxiosResponse<R<UserInfo>>) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      userInfo.value = res.data.data;
      // 以服务端时区偏好为准同步本地缓存（为空表示跟随设备时区）
      const serverTimeZone = TimeZoneUtil.normalize(res.data.data.timeZone);
      TimeZoneUtil.saveTimeZone(serverTimeZone);
      currentTimeZone.value = serverTimeZone;
    }
  });
};
const onClickPersonIntroduce = () => {
  SeenRouterUtils.toPage(router, PathEnum.PersonIntroduce, {
    pageUserId: userInfo.value?.userId,
  });
};
const showShare = ref(false);
const options = [
  [
    {name: "微信", icon: "wechat"},
    {name: "朋友圈", icon: "wechat-moments"},
    {name: "微博", icon: "weibo"},
    {name: "QQ", icon: "qq"},
  ],
  [
    {name: "复制链接", icon: "link"},
    //{name: "分享海报", icon: "poster"},
    {name: "二维码", icon: "qrcode"},
    //{name: "小程序码", icon: "weapp-qrcode"},
  ],
];
const qrShare = ref(false);
const qrShareContent = ref('');
const copyUrl = (url: string) => {
  const text = url;
  // 创建临时textarea
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}
const onSelect = (option: ShareSheetOption) => {
  let href: string;
  switch (option.name) {
    case "复制链接":
      href = document.location.origin;
      copyUrl(href);
      /* NavigatorUtil.clipboardToWriteText(href).then(b => {
        if (!b) {
          showDialog({
            title: '选中链接后复制',
            message: href,
            theme: 'round-button',
          }).then(() => {
            // on close
          });
        }
      });*/
      showShare.value = false;
      break;
    case "二维码":
      href = document.location.origin;
      seenAxios<Blob>({
        ...API_PHOTO.originUrlToStream,
        params: {
          originUrl: href,
        },
        responseType: "blob",
      }).then((res: AxiosResponse<Blob>) => {
        if (res.status === 204) {
          let msg = "远端服务器图片丢失";
          console.error(msg);
        }
        qrShare.value = true;
        res.data.text().then(text => {
          qrShareContent.value = text;
        })
        showShare.value = false;
      });
      break;
    default:
      showToast(option.name + "的接口未对接");
      showShare.value = false;
  }
};
const imagePreview = (images: string[], startPosition: number) => {
  showImagePreview({
    images: images,
    startPosition: startPosition,
    closeable: true,
  });
};
const showAbout = () => {
  SeenRouterUtils.toPage(router, PathEnum.AboutSeen);
};
const showPrivacySecurity = () => {
  SeenRouterUtils.toPage(router, PathEnum.PrivacySecurity);
};

onMounted(() => {
  loadUserInfo();
  // 进入设置页时以服务端记录校准协议同意状态
  syncInterpretAgreementFromServer();
});
</script>

<style scoped></style>