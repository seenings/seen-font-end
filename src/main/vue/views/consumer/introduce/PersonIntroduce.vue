<template>
  <template v-if="!userNotFound">
  <van-row ref="personIntroduceMain">
    <van-col :span="24">
      <seen-blank-row :height="20" title="顶部空白"/>
      <van-row title="用户主页">
        <van-col :span="2" @click="onClickBack()">
          <van-icon name="arrow-left"/>
        </van-col>
        <van-col :span="20"> 用户主页</van-col>
        <van-col :span="2" style="opacity: 0">空白列</van-col>
      </van-row>
      <van-row title="头像">
        <van-col v-if="selfEdit" span="24">
          <van-row>
            <van-col span="18" style="opacity: 0">空白列</van-col>
            <van-col span="6" @click="onClickUploadPhoto">
              编辑
              <van-icon name="arrow"/>
            </van-col>
          </van-row>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col :span="22">
          <van-swipe :autoplay="3000" lazy-render>
            <van-swipe-item
                v-for="(image, index) in primayPhotoIds"
                :key="index"
                @click="imagePreviewByPrimary(index)"
            >
              <van-image
                  :alt="'写真' + index"
                  :height="(rate * 4 * 9) / 10"
                  :src="PhotoUtil.firstImageUrl(photoIdToPhotoContentMap[image])"
                  :width="(rate * 3 * 9) / 10"
                  fit="cover"
                  position="center"
              >
                <!-- 照片加载失败时展示默认占位，避免裂图 -->
                <template #error>
                  <div class="seen-image-fallback">
                    <van-icon name="user-o" size="36"/>
                  </div>
                </template>
              </van-image>
            </van-swipe-item>
          </van-swipe>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row :height="20" title="头像下方空白"/>
      <van-row title="基础资料">
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col :span="22">
          <van-row title="名字">
            <van-col
                :span="8"
                style="font-size: larger; font-weight: bold; text-align: left"
            >
              {{ userIntroduceInfo.aliasName }}
            </van-col>
            <van-col v-if="userIntroduceInfo.userAuthId === 1" :span="10">
              <van-icon class="seen-access-color" name="star"/>
              <label>{{ "已认证" }}</label>
            </van-col>
            <van-col v-if="userIntroduceInfo.userAuthId === 0" :span="10">
              <van-icon class="seen-danger-color" name="star"/>
              <label>{{ "未认证" }}</label>
            </van-col>
            <van-col span="6">
              <van-row v-if="selfEdit">
                <van-col :span="24" @click="onClickEditInfo()">
                  编辑
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="年龄，身高，体重">
            <van-col :span="2">
              <van-icon name="birthday-cake-o"/>
            </van-col>
            <van-col
                :span="8"
                style="text-align: left"
                @click="onClickEditIncompleteInfo"
            >
              {{
                userIntroduceInfo.birthYear ? userIntroduceInfo.birthYear + "年" : ""
              }}
              <label v-if="userIntroduceInfo.constellation">
                {{
                  "·" +
                  userIntroduceInfo.constellation
                }}
              </label>
              <label v-else class="seen-info-color">
                {{ selfEdit ? "请补充" : "对方未填写" }}
              </label>
            </van-col>
            <van-col
                :span="2"
                @click="onClickEditIncompleteInfo"
            >
              <van-icon name="manager-o"/>
            </van-col>
            <van-col
                :span="12"
                style="text-align: left"
                @click="onClickEditIncompleteInfo"
            >
              <label v-if="userIntroduceInfo.statureCm">
                {{
                  userIntroduceInfo.statureCm +
                  "CM" +
                  "·" +
                  userIntroduceInfo.weightKg +
                  "KG"
                }}
              </label>
              <label v-else class="seen-info-color">
                {{ selfEdit ? "请补充" : "对方未填写" }}
              </label>
            </van-col>
          </van-row>
          <van-row title="所在地">
            <van-col
                :span="2"
                @click="onClickEditIncompleteInfo"
            >
              <van-icon name="wap-home-o"/>
            </van-col>
            <van-col
                :span="22"
                style="text-align: left"
                @click="onClickEditIncompleteInfo"
            >
              <label v-if="userIntroduceInfo.currentResidenceCityName">
                {{
                  "现居" +
                  userIntroduceInfo.currentResidenceCityName +
                  "·" +
                  userIntroduceInfo.birthPlaceProvinceName +
                  userIntroduceInfo.birthPlaceCityName +
                  "人"
                }}
              </label>
              <label v-else class="seen-info-color">
                {{ selfEdit ? "请补充" : "对方未填写" }}
              </label>
            </van-col>
          </van-row>
          <van-row title="学历">
            <van-col
                :span="2"
                @click="onClickEditIncompleteInfo"
            >
              <van-icon name="desktop-o"/>
            </van-col>
            <van-col
                :span="22"
                style="text-align: left"
                @click="onClickEditIncompleteInfo"
            >
              {{ userIntroduceInfo.educationId >= 0 ? Education.key(userIntroduceInfo.educationId) : "" }}
              <label v-if="userIntroduceInfo.schoolName">
                {{
                  "·" + userIntroduceInfo.schoolName
                }}
              </label>
              <label v-else class="seen-info-color">
                {{ selfEdit ? "请补充" : "对方未填写" }}
              </label>
            </van-col>
          </van-row>
          <van-row title="工作">
            <van-col
                :span="2"
                @click="onClickEditIncompleteInfo"
            >
              <van-icon name="manager-o"/>
            </van-col>
            <van-col
                :span="22"
                style="text-align: left"
                @click="onClickEditIncompleteInfo"
            >
              <label v-if="userIntroduceInfo.workPositionName">
                {{
                  userIntroduceInfo.workPositionName +
                  "·" +
                  userIntroduceInfo.workCompanyName
                }}
              </label>
              <label v-else class="seen-info-color">
                {{ selfEdit ? "请补充" : "对方未填写" }}
              </label>
            </van-col>
          </van-row>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row :height="20"/>
      <van-row v-if="authInfo.totalValue !== 0" title="身份认证">
        <van-col :span="6"><p style="font-weight: bolder">身份认证</p></van-col>
        <van-col :span="10" style="opacity: 0">空白列</van-col>
        <van-col
            v-if="authInfo.totalValue >= 60"
            :span="8"
            class="seen-access-color"
        >
          <p>{{ "证件可信度" + authInfo.totalValue + "%" }}</p>
        </van-col>
        <van-col v-else :span="8" class="seen-danger-color">
          <p>{{ "证件可信度" + authInfo.totalValue + "%" }}</p>
        </van-col>
      </van-row>
      <seen-blank-row/>
      <van-row v-if="authInfo.totalValue !== 0" title="认证内容">
        <van-col :span="24">
          <van-row :gutter="2">
            <van-col :span="8">
              <van-row>
                <van-col :span="24">
                  <van-icon name="user-circle-o"/>
                </van-col>
              </van-row>
              <van-row>
                <van-col v-if="authInfo.identity" :span="24"
                >实名已认证
                </van-col>
                <van-col v-else :span="24" class="seen-danger-color"
                >实名未认证
                </van-col>
              </van-row>
            </van-col>
            <van-col :span="8">
              <van-row>
                <van-col :span="24">
                  <van-icon name="desktop-o"/>
                </van-col>
              </van-row>
              <van-row>
                <van-col v-if="authInfo.education" :span="24"
                >学历已认证
                </van-col>
                <van-col v-else :span="24" class="seen-danger-color"
                >学历未认证
                </van-col>
              </van-row>
            </van-col>
            <van-col :span="8">
              <van-row>
                <van-col :span="24">
                  <van-icon name="manager-o"/>
                </van-col>
              </van-row>
              <van-row>
                <van-col v-if="authInfo.work" :span="24">工作已认证</van-col>
                <van-col v-else :span="24" class="seen-danger-color"
                >工作未认证
                </van-col>
              </van-row>
            </van-col>
          </van-row>
        </van-col>
      </van-row>
      <seen-blank-row/>
      <van-row title="个人信息">
        <van-col :span="6">
          <p class="seen-font-bolder-weight">个人信息</p>
        </van-col>
        <van-col :span="18" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row :height="20" title="个人介绍前面空白"/>
      <van-row>
        <van-col
            v-for="(item, index) in personIntroduceData"
            :key="index"
            :span="24"
        >
          <van-row v-if="item.introduceContent || selfEdit" title="单个介绍">
            <van-col :span="1" style="opacity: 0">空白列</van-col>
            <van-col span="22">
              <van-row>
                <van-col :span="8" class="seen-left">
                  <van-tag :text-color="primaryColor" plain size="large">
                    {{ item.introduceTitle }}
                  </van-tag>
                </van-col>
                <van-col :span="12" style="opacity: 0">空白列</van-col>
                <van-col
                    v-if="selfEdit"
                    :span="4"
                    @click="onClickIntroduceEdit(item.introduceTypeId)"
                >
                  编辑
                  <van-icon name="arrow"/>
                </van-col>
                <van-col v-else span="4" style="opacity: 0">空白列</van-col>
              </van-row>
              <seen-blank-row/>
              <van-row>
                <van-col
                    v-if="!item.introduceContent"
                    :span="24"
                    class="seen-info-color"
                >
                  留下更多信息，让他人更好地了解自己。
                </van-col>
                <van-col
                    v-else
                    span="24"
                    style="white-space: pre-wrap; text-align: left"
                >
                  {{ item.introduceContent }}
                </van-col>
              </van-row>
              <seen-blank-row/>
              <van-row
                  v-for="(
                  photoIdValue, photoIndex
                ) in PhotoUtil.orderToPhotoIdToImageIds(item.orderToPhotoIdMap)"
                  :key="photoIndex"
                  title="内容写真"
                  @click="
                  imagePreview(
                    PhotoUtil.toImageUrls(
                      photoIdToPhotoContentMap,
                      item.orderToPhotoIdMap
                    ),
                    photoIndex
                  )
                "
              >
                <van-col :span="24">
                  <van-image
                      :alt="item.introduceTitle"
                      :src="
                      PhotoUtil.firstImageUrl(
                        photoIdToPhotoContentMap[photoIdValue]
                      )
                    "
                      :width="(wideRate * 9 * 8) / 10"
                      fit="cover"
                      position="center"
                  >
                    <!-- 照片加载失败时展示默认占位，避免裂图 -->
                    <template #error>
                      <div class="seen-image-fallback">
                        <van-icon name="user-o" size="36"/>
                      </div>
                    </template>
                  </van-image>
                </van-col>
              </van-row>
              <seen-blank-row/>
            </van-col>
            <van-col :span="1" style="opacity: 0">空白列</van-col>
          </van-row>
        </van-col>
      </van-row>
      <seen-blank-row :height="20" title="个人介绍下方空白"/>
      <van-row title="TA的标签">
        <van-col :span="6">
          <p class="seen-font-bolder-weight">TA的标签</p>
        </van-col>
        <van-col :span="12" style="opacity: 0">空白列</van-col>
        <van-col v-if="selfEdit" :span="6" @click="onClickEditTag()">
          编辑
          <van-icon name="arrow"/>
        </van-col>
        <van-col v-else :span="4" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row/>
      <van-row>
        <van-col :span="24">
          <van-row title="标签内容">
            <van-col :span="1" style="opacity: 0">空白列</van-col>
            <van-col v-if="tagNames" :span="22">
              <van-row>
                <van-col
                    v-for="(item, index) in tagNames"
                    :key="index"
                    :span="Math.max(5, item.length * 2)"
                    class="seen-left"
                >
                  <van-row>
                    <van-col span="24">
                      <van-tag
                          :color="primaryColor"
                          plain
                          round
                          size="large"
                          type="primary"
                      >
                        {{ item }}
                      </van-tag>
                    </van-col>
                  </van-row>
                  <seen-blank-row/>
                </van-col>
              </van-row>
            </van-col>
            <van-col v-else class="seen-info-color" span="22"
            >留下自己的标签，让他人更好地了解自己。
            </van-col>
            <van-col :span="1" style="opacity: 0">空白列</van-col>
          </van-row>
        </van-col>
      </van-row>
      <seen-blank-row title="底部空白"/>
    </van-col>
  </van-row>

  <van-sticky :container="personIntroduceMain" position="bottom">
    <van-row title="点赞">
      <van-col :span="20" style="opacity: 0">空白列</van-col>
      <van-col :span="4" @click="onClickThumb">
        <van-icon v-if="thumb" color="#ee0a24" name="star" size="40"/>
        <van-icon v-else name="star-o" size="40"/>
      </van-col>
    </van-row>
    <van-row title="关注">
      <van-col :span="20" style="opacity: 0">空白列</van-col>
      <van-col :span="4" @click="onClickFocus">
        <van-icon v-if="focus" color="#ee0a24" name="like" size="40"/>
        <van-icon v-else name="like-o" size="40"/>
      </van-col>
    </van-row>
    <van-row title="推给朋友和想认识TA">
      <van-col :span="2" style="opacity: 0">空白列</van-col>
      <van-col :span="10">
        <van-button
            class="seen-back-primary-color"
            icon="share-o"
            round
            @click="onClickShare()"
        >推给朋友
        </van-button>
      </van-col>
      <van-col :span="10">
        <van-button
            class="seen-back-primary-color seen-white-color"
            icon="eye-o"
            round
            @click="onClickAddFriend()"
        >
          想认识TA
        </van-button>
      </van-col>
      <van-col :span="2" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row :height="30"></seen-blank-row>
  </van-sticky>
  </template>
  <!-- 用户不存在时展示统一空状态，避免渲染假数据或 null 年 -->
  <van-empty v-else description="用户不存在" image="error">
    <van-button round type="primary" @click="onClickGoHome">返回主页</van-button>
  </van-empty>
  <van-action-sheet v-model:show="showCoinEnough" title="玫瑰花足够">
    <van-row>
      <van-col span="1" style="opacity: 0">空白列</van-col>
      <van-col span="22">
        <van-row title="名字">
          <van-col
              :span="8"
              style="font-size: larger; font-weight: bold; text-align: left"
          >
            {{ userIntroduceInfo.aliasName }}
          </van-col>
          <van-col v-if="userIntroduceInfo.userAuthId === 1" :span="16">
            <van-icon class="seen-access-color" name="star"/>
            <label>{{ "已认证" }}</label>
          </van-col>
          <van-col v-if="userIntroduceInfo.userAuthId === 0" :span="16">
            <van-icon class="seen-danger-color" name="star"/>
            <label>{{ "未认证" }}</label>
          </van-col>
        </van-row>
        <seen-blank-row/>
        <van-row>
          <van-col :span="6"></van-col>
          <van-col :span="12" style="text-align: center"
          >申请失败扣除一半玫瑰花
          </van-col>
          <van-col :span="6"></van-col>
        </van-row>
        <seen-blank-row/>
        <van-row title="申请按钮">
          <van-col :span="24">
            <van-button type="success" @click="onClickAdd"
            >{{ "申请成功扣减100朵玫瑰花" }}，{{ "立即申请" }}
            </van-button>
          </van-col>
        </van-row>
        <seen-blank-row/>
      </van-col>
      <van-col span="1" style="opacity: 0">空白列</van-col>
    </van-row>
  </van-action-sheet>
  <van-action-sheet v-model:show="showCoinNotEnough" title="玫瑰花不够">
    <van-row title="玫瑰花不足提示">
      <van-col :span="6" style="opacity: 0">空白列</van-col>
      <van-col :span="12">
        <van-button size="small" type="default"
        >玫瑰花不足，无法认识TA。
        </van-button>
      </van-col>
      <van-col :span="6" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row/>
    <seen-blank-row/>
    <van-row>
      <van-col :span="6" style="opacity: 0">空白列</van-col>
      <van-col :span="12">
        <van-button type="success" @click="onClickDoTask"
        >做任务获取玫瑰花
        </van-button>
      </van-col>
      <van-col :span="6" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row/>
  </van-action-sheet>
</template>

<script lang="ts" setup>
import {useViewportSize} from "../../../../ts/util/consumer/viewport-size.ts";
import {computed, type Ref, ref, watch} from "vue";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";

import {showImagePreview, showNotify, showToast} from "vant";
import {useRoute, useRouter} from "vue-router";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import {API_COIN} from "../../../../ts/http/coin-service-api.ts";
import {API_FRIEND} from "../../../../ts/http/friend-service-api.ts";
import {API_INTERACT_USER} from "../../../../ts/http/interact-user-service-api.ts";
import {API_LOGIN} from "../../../../ts/http/login-service-api.ts";
import seenAxios from "../../../../ts/http/seen-axios.ts";
import type {PhotoContent} from "../../../../ts/model/consumer/photo/file.ts";
import {Education} from "../../../../ts/model/consumer/school/Education.ts";
import type {UserIntroduceInfo} from "../../../../ts/model/consumer/user-info/BasicInfo.ts";
import type {PersonIntroduce, UserInfo} from "../../../../ts/model/consumer/user-info/UserInfo.ts";
import type {R} from "../../../../ts/model/sys/api-result.ts";
import {StatusCode} from "../../../../ts/model/sys/api-result.ts";
import {SeenRouterUtils} from "../../../../ts/router";
import photoService from "../../../../ts/service/cosumer/photo/photo-service";
import PhotoUtil from "../../../../ts/util/consumer/photo/photo-util.ts";
import {PathEnum} from "../../../../ts/router";
import {NavigatorUtil} from "../../../../ts/context/navigator-util.ts";

/**
 * 安全解析路由中的 pageUserId：缺失、NaN、非正数一律视为非法。
 * @param val 路由查询参数值
 * @returns 合法用户ID，非法时返回 NaN
 */
const parsePageUserId = (val: unknown): number => {
  // 兼容数组形式的重复查询参数，只取第一个值
  const raw = Array.isArray(val) ? val[0] : val;
  if (raw === undefined || raw === null || raw === "") {
    return NaN;
  }
  // 仅接受正整数且处于安全整数范围的用户ID
  const num = Number(raw);
  return Number.isSafeInteger(num) && num > 0 ? num : NaN;
};
/**
 * 判断当前页面用户ID是否合法。
 */
const isValidPageUserId = (): boolean => Number.isSafeInteger(pageUserId.value) && pageUserId.value > 0;

const primaryColor = ref("#437de8");
const personIntroduceMain = ref<Element>();
const route = useRoute();
const router = useRouter();
//对方的id
const pageUserId: Ref<number> = ref<number>(parsePageUserId(route.query.pageUserId));
// 用户不存在标记：为 true 时展示统一空状态，不渲染资料
const userNotFound = ref(false);

/**
 * 返回主页（替换当前历史记录，避免返回时再次进入非法页面）。
 */
const onClickGoHome = () => {
  router.replace({path: `/${PathEnum.Welcome}`});
};

const selfEdit = ref(false);
const checkSelf = () => {
  const config = {
    ...API_LOGIN.checkSelf,
    params: {
      pageUserId: pageUserId.value,
    },
  };
  return seenAxios<R<boolean>>(config).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      selfEdit.value = res.data.data;
    }
  });
};
const onClickIntroduceEdit = (introduceTypeId: number) => {
  SeenRouterUtils.toPage(router, PathEnum.EditPersonIntroduce, {
    introduceTypeIndex: introduceTypeId,
  });
};
const primaryPhotoUrls = computed(() => {
  return PhotoUtil.toImageUrlsByPhotoId(
      photoIdToPhotoContentMap.value,
      primayPhotoIds.value
  );
});
const imagePreviewByPrimary = (startPosition: number) => {
  let photoId = primayPhotoIds.value[startPosition];
  if (photoId === undefined || photoIdToPhotoContentMap.value[photoId] === undefined) {
    console.error("照片ID不存在");
    return;
  }
  if (photoIdToPhotoContentMap.value[photoId].imageUrl !== "") {
    showImagePreview({
      images: primaryPhotoUrls.value,
      startPosition: startPosition,
      closeable: true,
      onChange: (index: number) => {
        imagePreviewByPrimary(index);
      },
    });
    return;
  } else {
    let photoUrl = photoService.photoIdToPhotoUrl(photoId);
    photoIdToPhotoContentMap.value[photoId] = {
      file: null,
      compressImageUrl: photoUrl,
      imageUrl: photoUrl,
      status: '下载成功'
    }
    showImagePreview({
      images: primaryPhotoUrls.value,
      startPosition: startPosition,
      closeable: true,
      onChange: (index: number) => {
        imagePreviewByPrimary(index);
      },
    });
    return;
  }
};
const imagePreview = (images: string[], startPosition: number) => {
  showImagePreview({
    images: images,
    startPosition: startPosition,
    closeable: true,
  });
};
const {width, height} = useViewportSize();
const wideRate = ref(Math.min(width.value / 9, height.value / 16));
const rate = ref(Math.min(width.value / 3, height.value / 4));
const onClickBack = () => {
  router.go(-1);
};
const onClickShare = () => {
  //推荐给朋友 TODO
  let href = document.location.href;
  console.log("href=" + href);
  NavigatorUtil.clipboardToWriteText(href).then(res => {
    if (res) {
      showToast("已复制到剪切板，粘贴给对方");
    }
  });
};
const showCoinEnough = ref<boolean>(false);
const showCoinNotEnough = ref<boolean>(false);
const onClickAddFriend = () => {
  //想认识TA，弹框
  onClickAddFriendBefore();
  checkEnough();
};
const checkEnough = () => {
  const config = {
    ...API_COIN.checkEnough,
  };
  seenAxios<R<boolean>>(config).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      showCoinEnough.value = res.data.data;
      showCoinNotEnough.value = !res.data.data;
    }
  });
};
const onClickAdd = () => {
  applyFriend();
};
const applyFriend = () => {
  const config = {
    ...API_FRIEND.applyFriend,
    params: {
      appliedUserId: pageUserId.value,
    },
  };
  seenAxios<R<boolean>>(config).then((res) => {
    if ((res.data.code) === StatusCode.SUCCESS) {
      if (res.data.data) {
        showNotify({type: "success", message: "发送消息成功"});
      } else {
        showNotify({type: "warning", message: res.data.msg});
      }
      showCoinEnough.value = false;
    }
  });
};

const onClickAddFriendBefore = () => {
  //TODO
  //查看当前用户是否有头像照片
};
/**
 * 关注
 */
const onClickFocus = () => {
  focus.value = !focus.value;
  focusUser();
};
/**
 * 点赞
 */
const onClickThumb = () => {
  thumb.value = !thumb.value;
  thumbUser();
};
const tagNames = ref<string[]>([
  /*  "外冷内热",
    "犬系",
    "直率",
    "开朗积极",
    "独立",*/
]);

interface AuthInfo {
  /**
   * 认证总体可信度
   */
  totalValue: number;
  /**
   * 身份是否认证
   */
  identity: boolean;
  /**
   * 学历是否认证
   */
  education: boolean;
  /**
   * 工作是否认证
   */
  work: boolean;
}

const onClickUploadPhoto = () => {
  return router.push({
    path: `/${PathEnum.EditUserPhoto}`
  })
};
const authInfo = ref<AuthInfo>({
  education: false,
  totalValue: 0,
  identity: false,
  work: false,
});
const personIntroduceData = ref<PersonIntroduce[]>([]);
const photoIdToPhotoContentMap = ref<Record<number, PhotoContent>>({});
const primayPhotoIds: Ref<number[]> = ref([]);

const userIdToPrimaryPhotoId = () => {
  const config = {
    ...API_BASIC_INFO.userIdToPrimaryPhotoId,
    data: [pageUserId.value],
  };
  return seenAxios<R<Record<number, number[]>>>(config).then((res) => {
    primayPhotoIds.value = res.data.data[pageUserId.value]
        ? res.data.data[pageUserId.value]
        : [];
  });
};
const focusUser = () => {
  const config = {
    ...API_INTERACT_USER.focusUser,
    data: [pageUserId.value],
  };
  return seenAxios<R<Record<number, boolean>>>(config).then((res) => {
    if (res.data.data[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      return;
    }
    focus.value = res.data.data[pageUserId.value];
  });
};
const thumbUser = () => {
  const config = {
    ...API_INTERACT_USER.thumbUser,
    data: [pageUserId.value],
  };
  return seenAxios<R<Record<number, boolean>>>(config).then((res) => {
    if (res.data.data[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      return;
    }
    thumb.value = res.data.data[pageUserId.value];
  });
};
const userIdToPersonIntroduce = () => {
  const config = {
    ...API_BASIC_INFO.userIdToPersonIntroduce,
    data: [pageUserId.value],
  };
  seenAxios<R<Record<number, PersonIntroduce[]>>>(config).then((res) => {
    if (res.data.data[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      return;
    }
    personIntroduceData.value = res.data.data[pageUserId.value];
  });
};
const userIdToTagName = () => {
  const config = {
    ...API_BASIC_INFO.userIdToTagName,
    data: [pageUserId.value],
  };
  seenAxios<R<Record<number, string[]>>>(config).then((res) => {
    let data = res.data.data[pageUserId.value];
    tagNames.value = data ? data : [];
  });
};
const thumb = ref<boolean>(false);
const destUserIdToThumb = () => {
  const config = {
    ...API_BASIC_INFO.destUserIdToThumb,
    data: [pageUserId.value],
  };
  seenAxios<R<Record<number, boolean>>>(config).then((res) => {
    if (res.data.data[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      return;
    }
    thumb.value = res.data.data[pageUserId.value];
  });
};
const focus = ref<boolean>(false);
const destUserIdToFocus = () => {
  const config = {
    ...API_BASIC_INFO.destUserIdToFocus,
    data: [pageUserId.value],
  };
  seenAxios<R<Record<number, boolean>>>(config).then((res) => {
    if (res.data.data[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      return;
    }
    focus.value = res.data.data[pageUserId.value];
    loading.value = false;
  });
};
/**
 * 创建空白用户资料，避免接口失败或用户不存在时展示硬编码假数据。
 */
const emptyUserIntroduceInfo = (): UserIntroduceInfo => ({
  // 用户ID：0 表示尚未加载
  userId: 0,
  // 认证状态：-1 表示未知，不展示「已认证/未认证」标签
  userAuthId: -1,
  // 昵称与资料字段全部留空
  aliasName: "",
  currentResidenceCityName: "",
  birthPlaceProvinceName: "",
  birthPlaceCityName: "",
  birthYear: 0,
  constellation: "",
  weightKg: 0,
  statureCm: 0,
  // 学历：-1 表示未知，避免空白资料被渲染成「其他」
  educationId: -1,
  schoolName: "",
  workPositionName: "",
  workCompanyName: "",
});
const userIntroduceInfo = ref<UserIntroduceInfo>(emptyUserIntroduceInfo());
const userIdToUserIntroduceInfo = () => {
  const config = {
    ...API_BASIC_INFO.userIdToUserIntroduceInfo,
    data: [pageUserId.value],
  };
  seenAxios<R<Record<number, UserIntroduceInfo>>>(config).then((res) => {
    // 业务失败或响应中不存在该用户时，展示统一空状态并提示
    if (res.data.code !== StatusCode.SUCCESS || res.data.data?.[pageUserId.value] === undefined) {
      console.error(`用户信息不存在，用户ID${pageUserId.value}`)
      userNotFound.value = true;
      loading.value = false;
      userIntroduceInfo.value = emptyUserIntroduceInfo();
      showNotify({type: "warning", message: "用户不存在"});
      return;
    }
    userIntroduceInfo.value = res.data.data[pageUserId.value];
  }).catch(() => {
    // 请求异常时同样展示空状态，避免残留假数据或空白页
    userNotFound.value = true;
    loading.value = false;
    userIntroduceInfo.value = emptyUserIntroduceInfo();
    showNotify({type: "danger", message: "用户信息加载失败"});
  });
};
const onClickDoTask = () => {
  seenAxios<R<UserInfo>>(API_BASIC_INFO.selfUserInfo).then((res) => {
    if (res.data.code !== StatusCode.SUCCESS || !res.data.data?.userId) {
      showToast("获取个人信息失败");
      return;
    }
    showCoinNotEnough.value = false;
    return router.push({
      path: `/${PathEnum.PersonIntroduce}`,
      query: {pageUserId: res.data.data.userId},
    });
  });
};
const onClickEditInfo = () => {
  return SeenRouterUtils.toPage(router, PathEnum.EditBasicInformation, {});
};
const onClickEditIncompleteInfo = () => {
  if (selfEdit.value) {
    onClickEditInfo();
  }
};
const onClickEditTag = () => {
  SeenRouterUtils.toPage(router, PathEnum.EditTag, {});
};
const loading = ref(true);

const onRefresh = () => {
  // 非法用户ID不发起任何依赖该参数的请求
  if (!isValidPageUserId()) {
    return;
  }
  userNotFound.value = false;
  loading.value = true;
  userIdToPrimaryPhotoId();
  userIdToUserIntroduceInfo();
  userIdToPersonIntroduce();
  userIdToTagName();
  destUserIdToThumb();
  destUserIdToFocus();
  return checkSelf();
};
watch(
    () => route.query.pageUserId,
    (val) => {
      pageUserId.value = parsePageUserId(val);
      // 缺少或非法 pageUserId 时提示并替换到主页，避免 NaN 请求触发服务端异常
      if (!isValidPageUserId()) {
        console.error("页面访问异常：用户ID不存在");
        userNotFound.value = true;
        loading.value = false;
        userIntroduceInfo.value = emptyUserIntroduceInfo();
        showNotify({type: "danger", message: "用户不存在"});
        onClickGoHome();
        return;
      }
      onRefresh();
    },
    {immediate: true}
)
watch(primayPhotoIds, (newVal) => {
  let photoIds = newVal ? new Set(newVal) : [];
  photoIds.forEach((photoId) => {
    photoService.photoIdToResourcesByCompress(photoId).then((res) => {
      if (!photoIdToPhotoContentMap.value[photoId] ||
          photoIdToPhotoContentMap.value[photoId].imageUrl === "") {
        photoIdToPhotoContentMap.value[photoId] = {...res};
      }
    });
  });
  photoIds.forEach((photoId) => {
    let photoUrl = photoService.photoIdToPhotoUrl(photoId);
    photoIdToPhotoContentMap.value[photoId] = {
      file: null,
      compressImageUrl: photoUrl,
      imageUrl: photoUrl,
      status: '下载成功'
    }
  });
});
watch(
    () => personIntroduceData.value,
    (newVal) => {
      if (newVal) {
        let allIds = newVal
            .map((value) => {
              let keys: number[] = Object.keys(value.orderToPhotoIdMap).map(
                  (value) => Number(value)
              );
              let photoIds: (number | undefined)[] = keys.map((v) => {
                return value.orderToPhotoIdMap[v];
              });
              return photoIds;
            })
            .flatMap((value) => {
              return value;
            });
        allIds.forEach((photoId) => {
          if (photoId === undefined) {
            console.error("找不到照片ID")
            return;
          }
          photoService.photoIdToResourcesByCompress(photoId).then((res) => {
            if (!photoIdToPhotoContentMap.value[photoId] ||
                photoIdToPhotoContentMap.value[photoId].imageUrl === "") {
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
        });
        return {};
      }
      return {};
    }
);

</script>

<style scoped></style>
