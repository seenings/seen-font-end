<template>
  <van-row>
    <van-col span="24" style="text-align: center">登录页</van-col>
  </van-row>
  <seen-blank-row :height="(height - 150) / 2"/>
  <van-row style="min-height: 150px">
    <van-col span="24">
      <van-row>
        <van-field
            id="login-phone"
            v-model="data.phone"
            autocomplete="tel"
            :disabled="!data.sendCodeBefore"
            label="手机号"
            name="phone"
            placeholder="请输入手机号"
            required
        />
        <!-- 验证码登录开关：默认关闭保持手机号直接登录，开启后展示验证码输入与发送按钮 -->
        <van-cell center class="seen-sms-login-switch" title="使用验证码登录">
          <template #right-icon>
            <van-switch
                aria-label="使用验证码登录"
                :model-value="smsLoginEnabled"
                size="22"
                @update:model-value="onSmsLoginSwitch"
            />
          </template>
        </van-cell>
        <van-field
            id="login-sms-code"
            autocomplete="one-time-code"
            v-if="smsLoginEnabled"
            v-model="data.smsCode"
            :disabled="data.sendCodeBefore"
            :placeholder="data.smsCodeDesc"
            center
            clearable
            label="短信验证码"
            maxlength="6"
            name="smsCode"
            required
        >
          <template #button>
            <van-row>
              <van-col
                  v-show="!data.sendCodeBefore"
                  :span="data.sendCodeBefore ? 0 : 8"
              >
                <van-count-down
                    ref="countDown"
                    :auto-start="false"
                    :time="data.time"
                    format="ss秒"
                    style="margin: 20% 1%"
                    @finish="onFinish"
                />
              </van-col>
              <van-col :span="data.sendCodeBefore ? 24 : 16">
                <van-button
                    :disabled="!data.sendCodeBefore"
                    size="small"
                    type="primary"
                    @click="sendCode"
                >发送验证码
                </van-button>
              </van-col>
            </van-row>
          </template>
        </van-field>
      </van-row>
      <van-row>
        <van-col span="24" style="opacity: 0">1</van-col>
      </van-row>
      <van-row>
        <van-col span="24" style="text-align: center">
          <van-button type="primary" @click="onLoginClick">登录</van-button>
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
  Cell as VanCell,
  Col as VanCol,
  CountDown as VanCountDown,
  Field as VanField,
  Row as VanRow,
  Switch as VanSwitch,
  showToast,
} from "vant";
import {ref} from "vue";
import {useRoute, useRouter} from "vue-router";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import {AJAX} from "../../../../ts/config";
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
 * 是否开启验证码登录：默认关闭（保持原有手机号直接登录），
 * 开启后展示短信验证码输入框与「发送验证码」按钮。
 */
const smsLoginEnabled = ref(false);
const data = ref({
  time: 60000, //60秒验证
  smsCode: !envService.isProd() ? "123456" : "",
  phone: envService.isLocal() ? "15521200861" : "",
  smsId: "",
  sendCodeBefore: true,
  smsCodeDesc: envService.isLocal() ? "输入123456" : "请输入短信验证码",
});
const onFinish = () => {
  showToast("倒计时结束");
  countDown.value.reset();
  data.value.sendCodeBefore = true;
};
const onLoginClick = () => {
  // 开启验证码登录时要求先填写验证码，避免空码提交
  if (smsLoginEnabled.value && !data.value.smsCode.trim()) {
    showToast("请输入短信验证码");
    return;
  }
  return login();
};
/**
 * 切换验证码登录开关：关闭时收起验证码输入并复位验证码与倒计时状态。
 *
 * @param enabled 开关新状态
 */
const onSmsLoginSwitch = (enabled: boolean) => {
  smsLoginEnabled.value = enabled;
  // 关闭开关：清空验证码与验证码凭据，停止倒计时并恢复手机号可编辑
  if (!enabled) {
    data.value.smsCode = "";
    data.value.smsId = "";
    data.value.sendCodeBefore = true;
    countDown.value?.reset?.();
  }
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
const login = () => {
  let loginPhone: Promise<number> = seenAxios<R<number>>({
    ...API_PUBLIC.loginPhone,
    data: {
      phone: data.value.phone,
      smsCode: data.value.smsCode,
      smsId: data.value.smsId,
    },
  }).then((res: AxiosResponse<R<number>>) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      // 请求成功后就我们的数据从response取出并使返回的promise实例的状态变为成功的
      const token: string = res.headers[envService.getClientTokenName()];
      if (token) {
        envService.setClientToken(token);
      }
      return res.data.data;
    }
    throw new Error(res.statusText);
  });
  return loginPhone.then((userId) => {
    // 登录成功后先同步设备/用户时区，再进入后续页面
    return syncTimeZoneAfterLogin().then(() => userId);
  }).then((userId) => {
    seenAxios<R<Record<number, BasicInfo>>>({
      ...API_LOGIN.userIdToBasicInfo,
      data: [userId],
    }).then((res: AxiosResponse<R<Record<number, BasicInfo>>>) => {
      if ((res.data.code) === StatusCode.SUCCESS) {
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

const sendCode = () => {
  // 手机号为空时不发请求，直接提示用户补全
  if (!data.value.phone.trim()) {
    showToast("请输入手机号");
    return;
  }
  const config = {
    ...API_PUBLIC.sendCode,
    params: {phone: data.value.phone},
  };
  AJAX.request<number>(config).then((res) => {
    data.value.sendCodeBefore = false;
    data.value.smsId = res.data + "";
    countDown.value.start();
  });
};
</script>

<style scoped></style>
