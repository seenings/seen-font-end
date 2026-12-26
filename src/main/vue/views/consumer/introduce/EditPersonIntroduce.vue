<template>
  <seen-blank-row title="顶部留白"/>
  <van-row title="编辑个人介绍">
    <van-col :span="2" @click="onClickBack()">
      <van-icon name="arrow-left"/>
    </van-col>
    <van-col :span="20">
      {{ title }}
    </van-col>
    <van-col :span="2" style="opacity: 0">空白列</van-col>
  </van-row>
  <van-row v-if="isIntroduceTypeValid" title="内容">
    <van-col :span="1" style="opacity: 0">空白列</van-col>
    <van-col :span="22">
      <van-row title="介绍标题">
        <van-col :span="8" style="text-align: left">
          <van-tag plain size="large" text-color="#8A38F5">
            {{ personIntroduce.introduceTitle }}
          </van-tag>
        </van-col>
        <van-col :span="16" style="opacity: 0">空白列</van-col>
      </van-row>
      <van-row title="介绍内容">
        <van-col :span="24">
          <van-field
              id="person-introduce-content"
              autocomplete="off"
              v-model="content"
              :placeholder="'请输入' + personIntroduce.introduceTitle"
              autosize
              label=""
              maxlength="800"
              name="personIntroduceContent"
              rows="5"
              show-word-limit
              style="white-space: pre-wrap; text-align: left"
              type="textarea"
          />
        </van-col>
      </van-row>
      <van-row title="介绍写真">
        <seen-photo-upload
            v-model:photo-ids="introducePhotoIds"
            :max="maxPhotoCount"
        />
      </van-row>
      <seen-blank-row title="留白"/>
      <van-row title="保存按钮">
        <van-col :span="4" style="opacity: 0">空白列</van-col>
        <van-col :span="16">
          <van-button round type="primary" @click="onClickSave"
          >保存
          </van-button>
        </van-col>
        <van-col :span="4" style="opacity: 0">空白列</van-col>
      </van-row>
    </van-col>
    <van-col :span="1" style="opacity: 0">空白列</van-col>
  </van-row>

  <!-- 参数非法时不渲染编辑表单，避免闪现空白内容 -->
  <van-empty v-if="!isIntroduceTypeValid" description="个人介绍类型无效"/>
  <seen-blank-row title="底部留白"/>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref} from "vue";
import type {ComputedRef} from "vue";
import {useRoute, useRouter} from "vue-router";
import {showToast} from "vant";

import type {OrderAndPhotoId} from "../../../../ts/model/consumer/introduce/introduce-photo-model.ts";

import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import SeenPhotoUpload from "../../../components/consumer/photo/SeenPhotoUpload.vue";
import {AJAX} from "../../../../ts/config";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import type {PersonIntroduce} from "../../../../ts/model/consumer/user-info/UserInfo.ts";
import {type R, StatusCode} from "../../../../ts/model/sys/api-result.ts";
import {PathEnum} from "../../../../ts/router";
import PhotoUtil from "../../../../ts/util/consumer/photo/photo-util.ts";
import seenAxios from "../../../../ts/http/seen-axios.ts";

const title = "编辑个人介绍";
document.title = title;
const route = useRoute();
const userRouter = useRouter();

// 合法的介绍类型索引，与后端 IntroduceTypeEnum 定义保持一致
const VALID_INTRODUCE_TYPE_INDEXES = [0, 1, 2, 3, 4, 5, 6];

/**
 * 解析路由中的介绍类型索引，仅接受合法非负整数字符串。
 *
 * @param raw 路由查询参数原始值
 * @returns 合法索引；缺失或非法时返回 undefined
 */
const parseIntroduceTypeIndex = (raw: unknown): number | undefined => {
  // 仅接受字符串形式的纯数字，避免 Number(undefined) 得到 NaN
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    return undefined;
  }
  // 转为数字并校验是否属于后端支持的介绍类型
  const index = Number(raw);
  return VALID_INTRODUCE_TYPE_INDEXES.includes(index) ? index : undefined;
};

// 解析介绍类型索引，非法时后续不发起任何依赖该参数的请求
const parsedIntroduceTypeIndex = parseIntroduceTypeIndex(route.query.introduceTypeIndex);
// 标记参数是否有效，供模板控制表单展示
const isIntroduceTypeValid = parsedIntroduceTypeIndex !== undefined;
// 使用默认值占位，仅有效时才用于请求与提交
const introduceTypeIndex = parsedIntroduceTypeIndex ?? 0;
const content = ref<string>("");
const onClickBack = () => {
  goBack();
};
const goBack = () => {
  userRouter.go(-1);
};

/**
 * 参数非法时返回上一页；没有站内历史记录时回退到欢迎页。
 */
const redirectWhenInvalid = () => {
  // 优先回退站内上一页，保持用户浏览上下文
  if (window.history.state?.back) {
    userRouter.back();
    return;
  }
  // 直接打开的外部链接没有站内历史，替换到欢迎页
  userRouter.replace({
    path: `/${PathEnum.Welcome}`,
  });
};

const onClickSave = () => {
  save();
};
const save = () => {
  // 参数非法时拦截保存，避免提交非法请求
  if (!isIntroduceTypeValid) {
    showToast("个人介绍类型无效");
    return;
  }
  const orderAndPhotoIds: OrderAndPhotoId[] = introducePhotoIds.value
      .filter((value) => value !== 0)
      .map((value, index) => {
        return {
          photoId: value,
          order: index + 1,
        };
      });
  const config = {
    ...API_BASIC_INFO.savePersonIntroduce,
    data: {
      introduceTypeIndex: introduceTypeIndex,
      introduceContent: content.value,
      orderAndPhotoIds: orderAndPhotoIds,
      max: maxPhotoCount.value,
    },
  };
  AJAX.request<boolean>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      goBack();
    }
  });
};
const personIntroduce = ref<PersonIntroduce>({
  introduceTitle: "",
  introduceContent: "",
  introduceTypeId: introduceTypeIndex,
  orderToPhotoIdMap: {},
});
const introduceTypeIndexToPersonIntroduce = () => {
  const config = {
    ...API_BASIC_INFO.introduceTypeIndexToPersonIntroduce,
    data: [introduceTypeIndex],
  };
  seenAxios<R<Record<number, PersonIntroduce>>>(config).then((res) => {
    // 成功且有对应数据时回填
    if ((res.data.code) === StatusCode.SUCCESS && res.data.data[introduceTypeIndex]) {
      personIntroduce.value = res.data.data[introduceTypeIndex];
      content.value = personIntroduce.value.introduceContent;
      return;
    }
    // 业务失败时提示并返回上一页，不展示空白表单
    if ((res.data.code) !== StatusCode.SUCCESS) {
      showToast(res.data.msg || "个人介绍加载失败");
      redirectWhenInvalid();
    }
  }).catch(() => {
    // 网络或服务异常时返回上一页，避免停留空白页面
    redirectWhenInvalid();
  });
};
//上传照片
const maxPhotoCount = ref<number>(9);
const introducePhotoIds: ComputedRef<number[]> = computed(() => {
  let data = personIntroduce.value.orderToPhotoIdMap;
  if (data) {
    return PhotoUtil.orderToPhotoIdToImageIds(data);
  } else {
    return [];
  }
});
onMounted(() => {
  // 参数非法：明确提示并返回上一页，不发起接口请求
  if (!isIntroduceTypeValid) {
    showToast("个人介绍类型无效");
    redirectWhenInvalid();
    return;
  }
  // 参数合法：加载对应介绍内容
  introduceTypeIndexToPersonIntroduce();
});
</script>

<style scoped></style>
