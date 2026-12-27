<template>
  <van-row>
    <van-col span="24" style="text-align: center">登录页</van-col>
  </van-row>
  <seen-blank-row :height="(height - 150) / 2"/>
  <van-row style="min-height: 150px">
    <van-col span="24">
      <!-- 登录方式切换：手机号直接登录 / 邮箱验证码注册与登录 -->
      <van-tabs v-model:active="loginMode" class="seen-login-tabs" shrink>
        <van-tab name="phone" title="手机号登录"/>
        <van-tab name="email" title="邮箱验证码登录"/>
      </van-tabs>
      <!-- 手机号登录：直接使用手机号登录（不做短信验证码校验） -->
      <van-row v-if="loginMode === 'phone'">
        <van-col span="24">
          <van-field
              id="login-phone"
              v-model="data.phone"
              autocomplete="tel"
              label="手机号"
              name="phone"
              placeholder="请输入手机号"
              required
          />
        </van-col>
      </van-row>
      <!-- 邮箱验证码注册/登录：首次登录自动注册，已注册邮箱直接登录 -->
      <van-row v-else>
        <van-col span="24">
          <van-field
              id="login-email"
              v-model="emailData.email"
              :disabled="!emailData.sendCodeBefore"
              autocomplete="email"
              label="邮箱"
              name="email"
              placeholder="请输入邮箱"
              required
          />
          <van-field
              id="login-email-code"
              v-model="emailData.code"
              :disabled="emailData.sendCodeBefore"
              :placeholder="emailData.codeDesc"
              autocomplete="one-time-code"
              center
              clearable
              label="邮箱验证码"
              maxlength="6"
              name="emailCode"
              required
          >
            <template #button>
              <!-- 倒计时与发送按钮横向排列，按钮文字不换行 -->
              <div class="seen-send-code-wrap">
                <van-count-down
                    v-show="!emailData.sendCodeBefore"
                    ref="countDown"
                    :auto-start="false"
                    :time="data.time"
                    class="seen-send-code-countdown"
                    format="ss秒"
                    @finish="onFinish"
                />
                <van-button
                    :disabled="!emailData.sendCodeBefore"
                    class="seen-send-code-btn"
                    size="small"
                    type="primary"
                    @click="sendEmailCode"
                >发送验证码
                </van-button>
              </div>
            </template>
          </van-field>
        </van-col>
      </van-row>
      <van-row>
        <van-col span="24" style="opacity: 0">1</van-col>
      </van-row>
      <van-row>
        <van-col span="24" style="text-align: center">
          <van-button id="login-submit" type="primary" @click="onLoginClick">
            {{ loginMode === "email" ? "登录 / 注册" : "登录" }}
          </van-button>
        </van-col>
      </van-row>
    </van-col>
  </van-row>
</template>

<script lang="ts" setup>
import {useViewportSize} from "../../../../ts/util/consumer/viewport-size.ts";
import type {AxiosResponse} from "axios";
import {
  Button as VanButton,
  Col as VanCol,
  CountDown as VanCountDown,
  Field as VanField,
  Row as VanRow,
  Tab as VanTab,
  Tabs as VanTabs,
  showToast,
} from "vant";
import {ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import {API_LOGIN} from "../../../../ts/http/login-service-api.ts";
import {TimeZoneUtil} from "../../../../ts/util/time-zone-util.ts";
import {API_PUBLIC} from "../../../../ts/http/public-service-api.ts";
import seenAxios from "../../../../ts/http/seen-axios.ts";
import type {BasicInfo} from "../../../../ts/model/consumer/user-info/BasicInfo.ts";
import type {R} from "../../../../ts/model/sys/api-result.ts";
import {StatusCode} from "../../../../ts/model/sys/api-result.ts";
import {PathEnum, SeenRouterUtils} from "../../../../ts/router";
import {envService} from "../../../../ts/config/sys/env";
import {
  isValidEmailCode,
  isValidLoginEmail,
  normalizeLoginEmail,
} from "../../../../ts/util/login-util.ts";

const {height} = useViewportSize();

const router = useRouter();
const route = useRoute();

/**
 * 解析登录后的回跳地址，仅允许站内路径，避免开放重定向。
 *
 * @returns 合法的站内路径，非法或不存在时返回 undefined
 */
const resolveRedirect = (): string | undefined => {
  // 读取路由守卫写入的 redirect 参数
  const redirect = route.query.redirect;
  // 仅接受字符串类型参数
  if (typeof redirect !== "string" || redirect.length === 0) {
    return undefined;
  }
  // 必须以单个斜杠开头，排除 //evil.com 等协议相对地址
  if (!redirect.startsWith("/") || redirect.startsWith("//")) {
    return undefined;
  }
  // 回跳到登录页本身没有意义，直接忽略
  if (redirect.startsWith("/consumer/LoginPage")) {
    return undefined;
  }
  return redirect;
};

const countDown = ref();
/**
 * 当前登录方式：phone 手机号直接登录；email 邮箱验证码注册/登录。
 */
const loginMode = ref<string>("phone");
const data = ref({
  time: 60000, //60秒倒计时
  phone: envService.isLocal() ? "15521200861" : "",
});
/**
 * 邮箱验证码表单：sendCodeBefore=true 表示尚未发送验证码（可发送、邮箱可编辑、验证码输入禁用）。
 */
const emailData = ref({
  email: "",
  code: "",
  codeId: "",
  sendCodeBefore: true,
  codeDesc: "请输入邮箱验证码",
});
/**
 * 倒计时结束：恢复发送按钮并允许重新编辑邮箱。
 */
const onFinish = () => {
  showToast("倒计时结束");
  countDown.value?.reset?.();
  emailData.value.sendCodeBefore = true;
};
/**
 * 点击登录/注册按钮：按当前登录方式做前置校验后发起登录请求。
 */
const onLoginClick = () => {
  // 邮箱模式：依次校验邮箱、验证码凭据与 6 位验证码格式
  if (loginMode.value === "email") {
    if (!emailData.value.email.trim()) {
      showToast("请输入邮箱");
      return;
    }
    if (!isValidLoginEmail(emailData.value.email)) {
      showToast("请输入正确的邮箱");
      return;
    }
    if (!emailData.value.codeId) {
      showToast("请先获取邮箱验证码");
      return;
    }
    if (!emailData.value.code.trim()) {
      showToast("请输入邮箱验证码");
      return;
    }
    if (!isValidEmailCode(emailData.value.code)) {
      showToast("请输入6位数字邮箱验证码");
      return;
    }
    return login().catch(() => undefined);
  }
  // 手机号模式：手机号不能为空
  if (!data.value.phone.trim()) {
    showToast("请输入手机号");
    return;
  }
  return login().catch(() => undefined);
};
/**
 * 登录后同步用户时区：服务端已有时区则缓存到本地；
 * 服务端未设置时上报当前设备时区（登录/注册即记录用户时区）。
 *
 * @returns 同步完成（失败不阻断登录跳转）
 */
const syncTimeZoneAfterLogin = (): Promise<void> => {
  return seenAxios<R<string>>({
    ...API_BASIC_INFO.selfTimeZone,
  })
      .then((res: AxiosResponse<R<string>>) => {
        if (!res.data || res.data.code !== StatusCode.SUCCESS) {
          return;
        }
        // 服务端已有时区偏好：以服务端为准同步本地缓存
        if (res.data.data) {
          TimeZoneUtil.saveTimeZone(res.data.data);
          return;
        }
        // 服务端未设置：上报设备时区，后续业务日界统计按用户时区换算
        const deviceTimeZone = TimeZoneUtil.detectDeviceTimeZone();
        return seenAxios<R<boolean>>({
          ...API_BASIC_INFO.saveTimeZone,
          params: {timeZone: deviceTimeZone},
        }).then((saveRes: AxiosResponse<R<boolean>>) => {
          if (saveRes.data && saveRes.data.code === StatusCode.SUCCESS && saveRes.data.data === true) {
            TimeZoneUtil.saveTimeZone(deviceTimeZone);
          }
        });
      })
      .catch(() => {
        // 网络异常不阻断登录，本地保持跟随设备时区
      })
      .then(() => undefined);
};
/**
 * 发起登录：手机号模式走手机号直登接口；邮箱模式提交邮箱、验证码 ID 与验证码，
 * 首次登录由后端自动完成注册。
 */
const login = () => {
  let loginRequest: Promise<number>;
  if (loginMode.value === "email") {
    // 邮箱验证码注册/登录请求
    loginRequest = seenAxios<R<number>>({
      ...API_PUBLIC.loginEmail,
      data: {
        email: normalizeLoginEmail(emailData.value.email),
        codeId: Number(emailData.value.codeId),
        code: Number(emailData.value.code.trim()),
      },
    }).then((res: AxiosResponse<R<number>>) => {
      if (res.data.code === StatusCode.SUCCESS) {
        // 请求成功后就我们的数据从response取出并使返回的promise实例的状态变为成功的
        const token: string = res.headers[envService.getClientTokenName()];
        if (token) {
          envService.setClientToken(token);
        }
        return res.data.data;
      }
      // 业务失败（如验证码错误/过期）直接提示服务端返回的文案
      showToast(res.data.msg || "登录失败");
      throw new Error(res.data.msg || res.statusText);
    });
  } else {
    // 手机号直接登录请求：短信验证码功能默认关闭，提交空验证码与验证码凭据
    loginRequest = seenAxios<R<number>>({
      ...API_PUBLIC.loginPhone,
      data: {
        phone: data.value.phone.trim(),
        smsCode: "",
        smsId: "",
      },
    }).then((res: AxiosResponse<R<number>>) => {
      if (res.data.code === StatusCode.SUCCESS) {
        // 请求成功后就我们的数据从response取出并使返回的promise实例的状态变为成功的
        const token: string = res.headers[envService.getClientTokenName()];
        if (token) {
          envService.setClientToken(token);
        }
        return res.data.data;
      }
      // 业务失败直接提示服务端文案
      showToast(res.data.msg || "登录失败");
      throw new Error(res.data.msg || res.statusText);
    });
  }
  return loginRequest.then((userId) => {
    // 登录成功后先同步设备/用户时区，再进入后续页面
    return syncTimeZoneAfterLogin().then(() => userId);
  }).then((userId) => {
    seenAxios<R<Record<number, BasicInfo>>>({
      ...API_LOGIN.userIdToBasicInfo,
      data: [userId],
    }).then((res: AxiosResponse<R<Record<number, BasicInfo>>>) => {
      if (res.data.code === StatusCode.SUCCESS) {
        // 读取登录前被守卫拦截的目标地址
        const redirect = resolveRedirect();
        const basicInfo = res.data.data[userId];
        if (
            !basicInfo ||
            !basicInfo.graduated ||
            !basicInfo.sex ||
            !basicInfo.birthYear ||
            !basicInfo.education
        ) {
          // 资料未完善：先补全资料，同时把回跳地址继续透传
          SeenRouterUtils.toPage(router, PathEnum.BasicInfo, {
            userId: userId,
            ...(redirect ? {redirect} : {}),
          });
        } else if (redirect) {
          // 资料完整且有回跳地址：直接回到原目标页面
          router.replace(redirect);
        } else {
          // 默认进入主页
          SeenRouterUtils.toPage(router, PathEnum.MainSwipe, {});
        }
        return;
      }
      throw new Error(res.statusText);
    });
  });
};
/**
 * 发送邮箱验证码：校验邮箱格式后请求后端下发验证码并进入倒计时。
 */
const sendEmailCode = () => {
  // 邮箱为空时不发请求，直接提示用户补全
  if (!emailData.value.email.trim()) {
    showToast("请输入邮箱");
    return;
  }
  // 邮箱格式不合法时不发请求，避免浪费发信额度
  if (!isValidLoginEmail(emailData.value.email)) {
    showToast("请输入正确的邮箱");
    return;
  }
  const email = normalizeLoginEmail(emailData.value.email);
  seenAxios<R<number>>({
    ...API_PUBLIC.sendEmailCode,
    params: {email},
  }).then((res: AxiosResponse<R<number>>) => {
    if (res.data && res.data.code === StatusCode.SUCCESS) {
      // 发送成功：锁定邮箱与发送按钮，保存验证码 ID 并开始倒计时
      emailData.value.email = email;
      emailData.value.codeId = String(res.data.data ?? "");
      emailData.value.sendCodeBefore = false;
      countDown.value?.start?.();
      return;
    }
    // 业务失败（如发送频繁、达到上限）提示服务端文案
    showToast(res.data?.msg || "验证码发送失败");
  }).catch(() => {
    // 网络异常提示稍后重试，不进入倒计时
    showToast("验证码发送失败，请稍后重试");
  });
};
</script>

<style scoped>
/* 发送验证码区域：倒计时与按钮一行排列 */
.seen-send-code-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

/* 倒计时文本不换行 */
.seen-send-code-countdown {
  flex-shrink: 0;
  white-space: nowrap;
}

/* 发送按钮文字不换行并收窄内边距适配窄屏 */
.seen-send-code-btn {
  flex-shrink: 0;
  padding: 0 10px;
  white-space: nowrap;
}
</style>
