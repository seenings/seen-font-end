<template>
  <seen-blank-row :height="30" title="顶部留白"/>
  <van-row :title="title">
    <van-col span="1" style="opacity: 0">空白列</van-col>
    <van-col span="22">
      <van-row>
        <van-col span="1" @click="onClickBack()">
          <van-icon name="arrow-left"/>
        </van-col>
        <van-col span="22">{{ title }}</van-col>
        <van-col span="1" style="opacity: 0">空白列</van-col>
      </van-row>
    </van-col>
    <van-col span="1" style="opacity: 0">空白列</van-col>
  </van-row>
  <van-row ref="editBasicInformationRef">
    <van-col span="1" style="opacity: 0">空白列</van-col>
    <van-col span="22">
      <van-row title="基本信息">
        <van-col :span="1">
          <van-icon name="label-o"/>
        </van-col>
        <van-col :span="12" class="seen-left" style="font-weight: bolder"
        >基本信息
        </van-col>
        <van-col :span="11" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row/>
      <van-row title="基本信息-">
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col span="22">
          <van-row title="呢称" @click="onClickAliasNameEdit()">
            <van-col :span="10" class="seen-left">昵称</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ basicInformation.aliasName }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="出生日期" @click="onClickBirthDateEdit()">
            <van-col :span="10" class="seen-left">出生日期</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    !basicInformation.birthDate
                        ? ""
                        : DateUtil.dateToChinenseDate(basicInformation.birthDate)
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="性别" @click="onClickSexEdit()">
            <van-col :span="10" class="seen-left">性别</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ basicInformation.sex === 1 ? "男" : "女" }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="身高" @click="onClickStatureEdit()">
            <van-col :span="10" class="seen-left">身高</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col v-if="basicInformation.stature" :span="23">
                  {{ basicInformation.stature + "cm" }}
                </van-col>
                <van-col v-else :span="23"></van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="体重" @click="onClickWeightEdit()">
            <van-col :span="10" class="seen-left">体重</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col v-if="basicInformation.weight" :span="23">
                  {{ basicInformation.weight + "kg" }}
                </van-col>
                <van-col v-else :span="23"></van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <!-- 旧版省市数据提醒：引导用户确认更新到民政部最新行政区划（池老师出品） -->
          <van-notice-bar
              v-if="showLegacyAddressConfirm"
              left-icon="info-o"
              color="#ad6800"
              background="#fff7e6"
              :scrollable="false"
              wrapable
          >
            <template #default>
              <span>您有旧版省市区数据，建议更新为民政部最新行政区划。</span>
              <span class="seen-upgrade-link" @click="onClickUpgradeLegacyAddress">去更新</span>
            </template>
          </van-notice-bar>
          <van-row title="现居住地" @click="onClickCurrentResidenceEdit()">
            <van-col :span="10" class="seen-left">现居住地</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    AdminDivisionUtil.displayAddress(
                        basicInformation.currentResidenceCodes,
                        basicInformation.currentResidence,
                        usingNewAdminDivision ? cascaderColumns.cities : [],
                        cascaderColumns.citiesLegacy
                    )
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="出生地" @click="onClickBirthPlaceEdit()">
            <van-col :span="10" class="seen-left">出生地</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    AdminDivisionUtil.displayAddress(
                        basicInformation.birthPlaceCodes,
                        basicInformation.birthPlace,
                        usingNewAdminDivision ? cascaderColumns.cities : [],
                        cascaderColumns.citiesLegacy
                    )
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="婚姻状况" @click="onClickMaritalStatusEdit()">
            <van-col :span="10" class="seen-left">婚姻状况</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ MaritalStatus.key(basicInformation.maritalStatus) }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
      <van-row title="教育与工作">
        <van-col :span="1">
          <van-icon name="label-o"/>
        </van-col>
        <van-col :span="12" class="seen-left" style="font-weight: bolder"
        >教育与工作
        </van-col>
        <van-col :span="11" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row/>
      <van-row title="教育与工作-">
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col span="22">
          <van-row title="最高学历" @click="onClickHighestEducationEdit()">
            <van-col :span="10" class="seen-left">最高学历</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ Education.key(educationAndWork.highestEducation) }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="毕业院校" @click="onClickHighestSchoolIdEdit()">
            <van-col :span="10" class="seen-left">毕业院校</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    CitiesUtils.valuesToText(
                        cascaderColumns.schools,
                        educationAndWork.highestSchoolIds
                    )
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="职位" @click="onClickWorkPositionEdit()">
            <van-col :span="10" class="seen-left">职位</van-col>
            <van-col :span="14" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    RecordUtils.valueToText(
                        columns.workPosition,
                        educationAndWork.workPositionId
                    )
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="公司" @click="onClickWorkCompanyEdit()">
            <van-col :span="12" class="seen-left">公司</van-col>
            <van-col :span="12" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ educationAndWork.workCompany }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
          <van-row title="年收入" @click="onClickAnnualIncomeIndexEdit()">
            <van-col :span="12" class="seen-left">年收入</van-col>
            <van-col :span="12" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{
                    RecordUtils.valueToText(
                        columns.yearIncome,
                        educationAndWork.annualIncomeIndex
                    )
                  }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
      <van-row title="联系信息">
        <van-col :span="1">
          <van-icon name="label-o"/>
        </van-col>
        <van-col :span="12" class="seen-left" style="font-weight: bolder"
        >联系信息
        </van-col>
        <van-col :span="11" style="opacity: 0">空白列</van-col>
      </van-row>
      <seen-blank-row/>
      <van-row title="联系信息-">
        <van-col :span="1" style="opacity: 0">空白列</van-col>
        <van-col span="22">
          <van-row title="手机号" @click="onClickPhoneNumberEdit()">
            <van-col :span="12" class="seen-left">手机号</van-col>
            <van-col :span="12" class="seen-right">
              <van-row>
                <van-col :span="23">
                  {{ contactInformation.photoNumber }}
                </van-col>
                <van-col :span="1">
                  <van-icon name="arrow"/>
                </van-col>
              </van-row>
            </van-col>
          </van-row>
          <seen-blank-row/>
        </van-col>
        <van-col :span="1" style="opacity: 0">空白列</van-col>
      </van-row>
    </van-col>
    <van-col span="1" style="opacity: 0">空白列</van-col>
  </van-row>
  <seen-blank-row title="底部留白"/>
  <van-sticky
      :container="editBasicInformationRef"
      position="bottom"
      title="保存按钮"
  >
    <van-row>
      <van-col :span="4" style="opacity: 0">空白列</van-col>
      <van-col :span="16">
        <van-button round type="primary" @click="onClickSave">保存</van-button>
      </van-col>
      <van-col :span="4" style="opacity: 0">空白列</van-col>
    </van-row>
  </van-sticky>
  <!--弹出框-->
  <van-popup
      v-model:show="showPicker.aliasName"
      closeable
      position="bottom"
      round
      title="别名"
      @close="showPicker.aliasName = false"
  >
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col span="2" style="opacity: 0">空白列</van-col>
      <van-col span="20">
        呢称
        <van-field
            id="edit-alias-name"
            autocomplete="off"
            v-model="editBasicInformation.aliasName"
            maxlength="20"
            name="aliasName"
            placeholder="请输入别名"
            show-word-limit
        ></van-field>
      </van-col>
      <van-col span="2" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col :span="24">
        <van-button round type="primary" @click="onClickAliasNameOk"
        >确定
        </van-button>
      </van-col>
    </van-row>
    <seen-blank-row/>
  </van-popup>
  <van-popup
      v-model:show="showPicker.birthDate"
      position="bottom"
      round
      title="出生年月日"
  >
    <van-date-picker
        v-model="editBasicInformation.birthDate"
        :min-date="minDate"
        title="选择年月日"
        type="date"
        @cancel="showPicker.birthDate = false"
        @confirm="onClickBirthDateOk"
    />
  </van-popup>
  <van-popup v-model:show="showPicker.sex" position="bottom" round title="性别">
    <van-picker
        v-model="editBasicInformation.sex"
        :columns="columns.sex"
        @cancel="showPicker.sex = false"
        @confirm="onClickSexOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.stature"
      closeable
      position="bottom"
      round
      title="身高"
      @close="showPicker.stature = false"
  >
    <seen-blank-row/>
    <van-row>
      <van-col span="24">身高</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col span="2" style="opacity: 0">空白列</van-col>
      <van-col span="20">
        <van-stepper
            ref="statureStepperRef"
            v-model="editBasicInformation.stature"
            :button-size="width / 8"
            :default-value="editBasicInformation.sex[0] === 1 ? 170 : 160"
            :input-width="width / 4"
            integer
            max="260"
            min="40"
        />
        厘米
      </van-col>
      <van-col span="2" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row title="保存按钮">
      <van-col :span="24">
        <van-button round type="primary" @click="onClickStatureOk"
        >保存
        </van-button>
      </van-col>
    </van-row>
    <seen-blank-row/>
  </van-popup>
  <van-popup
      v-model:show="showPicker.weight"
      closeable
      position="bottom"
      round
      title="体重"
      @close="showPicker.weight = false"
  >
    <seen-blank-row/>
    <van-row>
      <van-col span="24">体重</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col span="2" style="opacity: 0">空白列</van-col>
      <van-col span="20">
        <van-stepper
            ref="weightStepperRef"
            v-model="editBasicInformation.weight"
            :button-size="width / 8"
            :default-value="editBasicInformation.sex[0] === 1 ? 69 : 59"
            :input-width="width / 4"
            integer
            max="150"
            min="5"
        />
        公斤
      </van-col>
      <van-col span="2" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row title="保存按钮">
      <van-col :span="24">
        <van-button round type="primary" @click="onClickWeightOk"
        >保存
        </van-button>
      </van-col>
    </van-row>
    <seen-blank-row/>
  </van-popup>
  <van-popup
      v-model:show="showPicker.maritalStatus"
      position="bottom"
      round
      title="婚姻状况"
  >
    <van-picker
        v-model="editBasicInformation.maritalStatus"
        :columns="columns.maritalStatus"
        @cancel="showPicker.maritalStatus = false"
        @confirm="onClickMaritalStatusOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.currentResidence"
      position="bottom"
      round
      title="现居住地"
  >
    <van-picker
        v-model="editBasicInformation.currentResidence"
        :columns="cascaderColumns.cities"
        :columns-field-names="{
        text: 't',
        value: 'v',
        children: 'c',
      }"
        title="现居住地"
        @cancel="showPicker.currentResidence = false"
        @confirm="onClickCurrentResidenceOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.birthPlace"
      position="bottom"
      round
      title="出生地"
  >
    <van-picker
        v-model="editBasicInformation.birthPlace"
        :columns="cascaderColumns.cities"
        :columns-field-names="{
        text: 't',
        value: 'v',
        children: 'c',
      }"
        title="出生地"
        @cancel="showPicker.birthPlace = false"
        @confirm="onClickBirthPlaceOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.highestEducation"
      position="bottom"
      round
      title="学历"
  >
    <van-picker
        v-model="editEducationAndWork.highestEducation"
        :columns="columns.education"
        @cancel="showPicker.highestEducation = false"
        @confirm="onClickHighestEducationOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.highestSchoolId"
      position="bottom"
      round
      title="毕业院校"
  >
    <van-picker
        v-model="editEducationAndWork.highestSchoolIds"
        :columns="cascaderColumns.schools"
        :columns-field-names="{
        text: 't',
        value: 'v',
        children: 'c',
      }"
        title="毕业院校"
        @cancel="showPicker.highestSchoolId = false"
        @confirm="onClickHighestSchoolIdOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.workPosition"
      position="bottom"
      round
      title="职位"
  >
    <van-picker
        v-model="editEducationAndWork.workPositionId"
        :columns="columns.workPosition"
        @cancel="showPicker.workPosition = false"
        @confirm="onClickWorkPositionOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.annualIncomeIndex"
      position="bottom"
      round
      title="年收入"
  >
    <van-picker
        v-model="editEducationAndWork.annualIncomeIndex"
        :columns="columns.yearIncome"
        @cancel="showPicker.annualIncomeIndex = false"
        @confirm="onClickAnnualIncomeIndexOk"
    />
  </van-popup>
  <van-popup
      v-model:show="showPicker.workCompany"
      closeable
      position="bottom"
      round
      title="公司"
      @close="onClickWorkCompanyClose"
  >
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col span="2" style="opacity: 0">空白列</van-col>
      <van-col span="20">
        公司
        <van-field
            id="edit-work-company"
            autocomplete="off"
            v-model="editEducationAndWork.workCompany"
            maxlength="40"
            name="workCompany"
            placeholder="请输入公司名"
            show-word-limit
            @update:model-value="onWorkCompanyInput"
        ></van-field>
        <!-- 公司名称联想下拉：仅在用户输入关键字且后端返回匹配时展示 -->
        <div
            v-if="companySuggestions.length > 0"
            class="company-suggest-list"
            title="公司名称联想"
        >
          <div
              v-for="item in companySuggestions"
              :key="item"
              class="company-suggest-item"
              @click="onClickCompanySuggestion(item)"
          >{{ item }}
          </div>
        </div>
      </van-col>
      <van-col span="2" style="opacity: 0">空白列</van-col>
    </van-row>
    <seen-blank-row :height="40"/>
    <van-row>
      <van-col :span="24">
        <van-button round type="primary" @click="onClickWorkCompanyOk"
        >确定
        </van-button>
      </van-col>
    </van-row>
    <seen-blank-row/>
  </van-popup>
</template>

<script lang="ts" setup>
import {useViewportSize} from "../../../../ts/util/consumer/viewport-size.ts";
import {showToast} from "vant";
import {nextTick, onMounted, reactive, ref, watch} from "vue";
import {useRouter} from "vue-router";
import SeenBlankRow from "../../../components/SeenBlankRow.vue";
import {AJAX} from "../../../../ts/config";
import {API_BASIC_INFO} from "../../../../ts/http/basic-info-service-api.ts";
import {API_DICT} from "../../../../ts/http/dict-service-api.ts";
import {API_PUBLIC} from "../../../../ts/http/public-service-api.ts";
import {Education} from "../../../../ts/model/consumer/school/Education.ts";
import {
  MaritalStatus,
  UserUtils,
} from "../../../../ts/model/consumer/user-info/Sex.ts";
import {StatusCode} from "../../../../ts/model/sys/api-result.ts";
import type {CascaderString} from "../../../../ts/model/sys/option.ts";
import {CitiesUtils} from "../../../../ts/util/cities-util.ts";
import {AdminDivisionUtil} from "../../../../ts/util/consumer/admin-division-util.ts";
import {CompanyNameUtil} from "../../../../ts/util/consumer/company-name-util.ts";
import {SchoolUtils} from "../../../../ts/util/consumer/school/school-util.ts";
import {DateUtil} from "../../../../ts/util/date-util.ts";
import {MapUtils} from "../../../../ts/util/map-util.ts";
import {RecordUtils} from "../../../../ts/util/record-util.ts";

const title = "编辑基础资料";
document.title = title;
const router = useRouter();

const {width} = useViewportSize();
const editBasicInformationRef = ref<Element>();
const onClickSave = () => {
  save();
};
const basicInformation = ref<BasicInformation>({
  aliasName: "无昵称",
  birthDate: DateUtil.createLocalDate(1999, 1, 1),
  sex: 1,
  stature: 0,
  weight: 0,
  maritalStatus: MaritalStatus["未婚"],
  currentResidence: ["1", "1"],
  birthPlace: ["1", "1"],
  currentResidenceCodes: null,
  birthPlaceCodes: null,
});
const editBasicInformation = ref<EditBasicInformation>({
  aliasName: "无昵称",
  birthDate: ["1999", "1", "1"],
  sex: [],
  stature: 0,
  weight: 0,
  maritalStatus: [MaritalStatus["未婚"]],
  currentResidence: [],
  birthPlace: [],
});

interface EditBasicInformation {
  aliasName: string;
  birthDate: string[];
  sex: number[];
  stature: number;
  weight: number;
  /**
   * 现居地
   */
  currentResidence: string[];
  /**
   * 出生地
   */
  birthPlace: string[];
  /**
   * 婚姻状况
   */
  maritalStatus: number[];
}

const minDate = DateUtil.createLocalDate(1960, 1, 1);

interface BasicInformation {
  aliasName: string;
  birthDate: Date;
  sex: number;
  stature: number;
  weight: number;
  /**
   * 现居地
   */
  currentResidence: string[];
  /**
   * 出生地
   */
  birthPlace: string[];
  /**
   * 婚姻状况
   */
  maritalStatus: number;
  /**
   * 现居住地新版行政区划代码 [省码, 地/县码]，旧数据为 null
   */
  currentResidenceCodes?: string[] | null;
  /**
   * 出生地新版行政区划代码 [省码, 地/县码]，旧数据为 null
   */
  birthPlaceCodes?: string[] | null;
}

const educationAndWork = ref<EducationAndWork>({
  highestEducation: Education["学士"].valueOf(),
  highestSchoolIds: ["1", "1"],
  workPositionId: 1,
  workCompany: "xxx有限责任公司",
  annualIncomeIndex: "4",
});
const editEducationAndWork = ref<EditEducationAndWork>({
  highestEducation: [],
  highestSchoolIds: ["1", "1"],
  workPositionId: [1],
  workCompany: "xxx有限责任公司",
  annualIncomeIndex: [],
});
const contactInformation = ref<ContactInformation>({
  wechatNumber: "",
  photoNumber: "188****8888",
});

interface ContactInformation {
  wechatNumber: string;
  photoNumber: string;
}

interface EducationAndWork {
  highestEducation: number;
  highestSchoolIds: string[];
  workPositionId: number;
  workCompany: string;
  annualIncomeIndex: string;
}

interface EditEducationAndWork {
  highestEducation: number[];
  highestSchoolIds: string[];
  workPositionId: number[];
  workCompany: string;
  annualIncomeIndex: string[];
}

const statureStepperRef = ref<{ $el?: Element } | null>(null);
const weightStepperRef = ref<{ $el?: Element } | null>(null);
// 弹窗内步进器按需渲染，打开后给内部 input 补齐 id/name/autocomplete，避免浏览器表单字段告警
const syncStepperInputAttributes = (
    stepperRef: { value: { $el?: Element } | null },
    id: string,
    name: string
) => {
  const root = stepperRef.value?.$el;
  if (!(root instanceof Element)) {
    return;
  }
  const input = root.querySelector<HTMLInputElement>("input");
  if (!input) {
    return;
  }
  if (!input.id) {
    input.id = id;
  }
  if (!input.name) {
    input.name = name;
  }
  if (!input.autocomplete) {
    input.autocomplete = "off";
  }
};
const showPicker = reactive({
  birthDate: false,
  aliasName: false,
  sex: false,
  stature: false,
  weight: false,
  maritalStatus: false,
  highestEducation: false,
  highestSchoolId: false,
  workPosition: false,
  workCompany: false,
  annualIncomeIndex: false,
  currentResidence: false,
  birthPlace: false,
});
watch(
    () => showPicker.stature,
    async (show) => {
      if (!show) {
        return;
      }
      await nextTick();
      syncStepperInputAttributes(statureStepperRef, "edit-basic-stature", "stature");
    }
);
watch(
    () => showPicker.weight,
    async (show) => {
      if (!show) {
        return;
      }
      await nextTick();
      syncStepperInputAttributes(weightStepperRef, "edit-basic-weight", "weight");
    }
);
const onClickBirthDateEdit = () => {
  showPicker.birthDate = true;
  if (basicInformation.value.birthDate) {
    // 生日为纯日期，按本地日历日解析，避免 new Date("YYYY-MM-DD") 按 UTC 解析在负偏移时区少一天
    const date = DateUtil.parseDateOnly(basicInformation.value.birthDate);
    editBasicInformation.value.birthDate[0] = date.getFullYear() + "";
    editBasicInformation.value.birthDate[1] = DateUtil.getMonth(date) + "";
    editBasicInformation.value.birthDate[2] = date.getDate() + "";
  }
};
const onClickBirthDateOk = () => {
  showPicker.birthDate = false;
  // 生日是纯日期，用本地年月日构造，避免 ISO 字符串按 UTC 解析导致跨时区少一天
  basicInformation.value.birthDate = DateUtil.createLocalDate(
      editBasicInformation.value.birthDate[0],
      editBasicInformation.value.birthDate[1],
      editBasicInformation.value.birthDate[2]
  );
};
const onClickAliasNameEdit = () => {
  showPicker.aliasName = true;
  editBasicInformation.value.aliasName = basicInformation.value.aliasName;
};
const onClickAliasNameOk = () => {
  showPicker.aliasName = false;
  basicInformation.value.aliasName = editBasicInformation.value.aliasName;
};
const onClickHighestEducationEdit = () => {
  showPicker.highestEducation = true;
  editEducationAndWork.value.highestEducation[0] = Number(
      educationAndWork.value.highestEducation
  );
};
const onClickHighestEducationOk = () => {
  showPicker.highestEducation = false;
  educationAndWork.value.highestEducation = Number(
      editEducationAndWork.value.highestEducation[0]
  );
};
const onClickHighestSchoolIdEdit = () => {
  showPicker.highestSchoolId = true;
  editEducationAndWork.value.highestSchoolIds = educationAndWork.value
      .highestSchoolIds
      ? educationAndWork.value.highestSchoolIds
      : [];
};
const onClickHighestSchoolIdOk = () => {
  showPicker.highestSchoolId = false;
  educationAndWork.value.highestSchoolIds =
      editEducationAndWork.value.highestSchoolIds;
};
//工作岗位
const onClickWorkPositionEdit = () => {
  showPicker.workPosition = true;
  editEducationAndWork.value.workPositionId[0] = Number(
      educationAndWork.value.workPositionId
  );
};
const onClickWorkPositionOk = () => {
  showPicker.workPosition = false;
  educationAndWork.value.workPositionId = Number(
      editEducationAndWork.value.workPositionId[0]
  );
};
//性别
const onClickSexEdit = () => {
  showPicker.sex = true;
  editBasicInformation.value.sex[0] = basicInformation.value.sex;
};
const onClickSexOk = () => {
  showPicker.sex = false;
  if (editBasicInformation.value.sex[0])
    basicInformation.value.sex = editBasicInformation.value.sex[0];
};
//身高
const onClickStatureEdit = () => {
  showPicker.stature = true;
  editBasicInformation.value.stature = basicInformation.value.stature;
};
const onClickStatureOk = () => {
  showPicker.stature = false;
  basicInformation.value.stature = editBasicInformation.value.stature;
};
//体重
const onClickWeightEdit = () => {
  showPicker.weight = true;
  editBasicInformation.value.weight = basicInformation.value.weight;
};
const onClickWeightOk = () => {
  showPicker.weight = false;
  basicInformation.value.weight = editBasicInformation.value.weight;
};
// 新版行政区划加载状态与旧数据待更新标记（池老师出品）
const usingNewAdminDivision = ref(false);
const showLegacyAddressConfirm = ref(false);
const legacyAddressFields = ref<string[]>([]);
// 打开地址选择器：新版数据时用民政部代码树，旧数据待升级时给默认首项避免空选
const initAddressEditValue = (codes?: string[] | null, legacy?: string[]): string[] => {
  if (usingNewAdminDivision.value) {
    // 已有新版代码直接回填；旧数据进入新版选择器时预置首省首市，用户可直接确认更新
    if (AdminDivisionUtil.isLegacyAddress(codes)) {
      const first = cascaderColumns.cities[0];
      const second = first?.c?.[0];
      return first && second ? [first.v, second.v] : [];
    }
    return [...(codes ?? [])];
  }
  return [...(legacy ?? [])];
};
//现居地
const onClickCurrentResidenceEdit = () => {
  showPicker.currentResidence = true;
  editBasicInformation.value.currentResidence = initAddressEditValue(
      basicInformation.value.currentResidenceCodes,
      basicInformation.value.currentResidence
  );
};
const onClickCurrentResidenceOk = () => {
  showPicker.currentResidence = false;
  basicInformation.value.currentResidenceCodes = usingNewAdminDivision.value
      ? [...editBasicInformation.value.currentResidence]
      : null;
  if (!usingNewAdminDivision.value) {
    basicInformation.value.currentResidence = [...editBasicInformation.value.currentResidence];
  }
  refreshLegacyAddressConfirm();
};
//出生地
const onClickBirthPlaceEdit = () => {
  showPicker.birthPlace = true;
  editBasicInformation.value.birthPlace = initAddressEditValue(
      basicInformation.value.birthPlaceCodes,
      basicInformation.value.birthPlace
  );
};
const onClickBirthPlaceOk = () => {
  showPicker.birthPlace = false;
  basicInformation.value.birthPlaceCodes = usingNewAdminDivision.value
      ? [...editBasicInformation.value.birthPlace]
      : null;
  if (!usingNewAdminDivision.value) {
    basicInformation.value.birthPlace = [...editBasicInformation.value.birthPlace];
  }
  refreshLegacyAddressConfirm();
};
// 重新计算是否仍有旧版地址待更新
const refreshLegacyAddressConfirm = () => {
  legacyAddressFields.value = [
    ...(AdminDivisionUtil.isLegacyAddress(basicInformation.value.currentResidenceCodes) ? ["currentResidence"] : []),
    ...(AdminDivisionUtil.isLegacyAddress(basicInformation.value.birthPlaceCodes) ? ["birthPlace"] : []),
  ];
  showLegacyAddressConfirm.value = AdminDivisionUtil.shouldPromptUpgrade(
      usingNewAdminDivision.value,
      basicInformation.value.currentResidenceCodes,
      basicInformation.value.birthPlaceCodes
  );
};
// 点击「去更新」：打开第一个待更新地址的选择器
const onClickUpgradeLegacyAddress = () => {
  if (legacyAddressFields.value.includes("currentResidence")) {
    onClickCurrentResidenceEdit();
  } else if (legacyAddressFields.value.includes("birthPlace")) {
    onClickBirthPlaceEdit();
  }
};
//婚姻状况
const onClickMaritalStatusEdit = () => {
  showPicker.maritalStatus = true;
  console.log("基础信息：" + JSON.stringify(basicInformation.value))
  editBasicInformation.value.maritalStatus[0] =
      basicInformation.value.maritalStatus;
};
const onClickMaritalStatusOk = () => {
  showPicker.maritalStatus = false;
  if (editBasicInformation.value.maritalStatus[0] !== undefined) {
    basicInformation.value.maritalStatus =
        editBasicInformation.value.maritalStatus[0];
  }
};
//公司名称联想候选列表、请求序号（用于丢弃过期响应）与去抖定时器
const companySuggestions = ref<string[]>([]);
let companySuggestSeq = 0;
let companySuggestTimer: ReturnType<typeof setTimeout> | null = null;
//取消待触发的联想请求并清空候选列表
const clearCompanySuggestions = () => {
  // 存在未触发的去抖定时器时取消
  if (companySuggestTimer !== null) {
    clearTimeout(companySuggestTimer);
    companySuggestTimer = null;
  }
  // 序号自增使在途响应失效
  companySuggestSeq++;
  // 清空下拉候选
  companySuggestions.value = [];
};
//请求公司名称联想：关键字为空时直接清空且不发请求
const loadCompanySuggestions = (keyword: string) => {
  // 构造查询参数，空关键字返回 null
  const params = CompanyNameUtil.buildSuggestParams(keyword);
  if (!params) {
    // 未输入不做任何匹配请求
    clearCompanySuggestions();
    return;
  }
  // 记录本次请求序号
  const seq = ++companySuggestSeq;
  // 发起联想查询，失败时不弹全局错误提示
  AJAX.request<string[]>({...API_BASIC_INFO.suggestCompanyName, params}, "none")
      .then((res) => {
        // 仅接受最新一次请求的响应，避免慢响应覆盖新输入
        if (seq !== companySuggestSeq) {
          return;
        }
        // 成功且为数组时展示候选，否则展示空列表
        companySuggestions.value =
            res.code === StatusCode.SUCCESS && Array.isArray(res.data) ? res.data : [];
      })
      .catch(() => {
        // 请求失败时清空候选，不打断用户输入
        if (seq === companySuggestSeq) {
          companySuggestions.value = [];
        }
      });
};
//输入框内容变化：未输入立即清空，有输入则去抖后请求联想
const onWorkCompanyInput = (value: string) => {
  // 取消上一次待触发请求
  if (companySuggestTimer !== null) {
    clearTimeout(companySuggestTimer);
    companySuggestTimer = null;
  }
  // 未输入不做联想
  if (!CompanyNameUtil.shouldSuggest(value)) {
    clearCompanySuggestions();
    return;
  }
  // 等待用户停止输入后再请求，减少无效调用
  companySuggestTimer = setTimeout(() => {
    companySuggestTimer = null;
    loadCompanySuggestions(value);
  }, CompanyNameUtil.SUGGEST_DEBOUNCE_MILLIS);
};
//点击联想项：回填输入框并收起候选列表
const onClickCompanySuggestion = (item: string) => {
  // 回填公司名称
  editEducationAndWork.value.workCompany = item;
  // 清空候选
  clearCompanySuggestions();
};
//上报用户确认的公司名称：词库不存在时后端写入 Redis 并异步落库 MySQL
const recordUserCompanyName = (companyName: string) => {
  // 构造查询参数，空名称不上报
  const params = CompanyNameUtil.buildRecordParams(companyName);
  if (!params) {
    return;
  }
  // 静默上报，失败不影响用户保存基础资料
  AJAX.request<boolean>({...API_BASIC_INFO.recordCompanyName, params}, "none").catch(() => {
  });
};
//公司
const onClickWorkCompanyEdit = () => {
  showPicker.workCompany = true;
  editEducationAndWork.value.workCompany = educationAndWork.value.workCompany;
  // 打开弹窗时清空上次候选
  clearCompanySuggestions();
};
//关闭公司弹窗：清理联想状态
const onClickWorkCompanyClose = () => {
  showPicker.workCompany = false;
  clearCompanySuggestions();
};
const onClickWorkCompanyOk = () => {
  // 关闭弹窗并清空候选
  onClickWorkCompanyClose();
  // 归一化并校验公司名称
  const companyName = CompanyNameUtil.normalize(editEducationAndWork.value.workCompany);
  // 回填输入框与展示值
  editEducationAndWork.value.workCompany = companyName;
  educationAndWork.value.workCompany = companyName;
  // 上报确认的公司名称
  recordUserCompanyName(companyName);
};
//年收入
const onClickAnnualIncomeIndexEdit = () => {
  showPicker.annualIncomeIndex = true;
  editEducationAndWork.value.annualIncomeIndex[0] =
      educationAndWork.value.annualIncomeIndex + "";
};
const onClickAnnualIncomeIndexOk = () => {
  showPicker.annualIncomeIndex = false;
  if (editEducationAndWork.value.annualIncomeIndex[0])
    educationAndWork.value.annualIncomeIndex =
        editEducationAndWork.value.annualIncomeIndex[0];
};
const onClickPhoneNumberEdit = () => {
  showToast({
    type: "text",
    message: "手机号认证过后不能修改",
  });
};

const columns = reactive<
    Record<string, { value: string | number; text: string | number }[]>
>({
  workPosition: [],
  yearIncome: [],
  maritalStatus: MapUtils.mapToPickerOption(UserUtils.toMaritalStatuss()),
  sex: [
    {value: 1, text: "男"},
    {value: 2, text: "女"},
  ],
  education: MapUtils.mapToPickerOption(SchoolUtils.toEducations()),
});
const cascaderColumns = reactive<Record<string, CascaderString[]>>({
  cities: [],
  citiesLegacy: [],
  schools: [],
});
const dictWorkPosition = () => {
  const config = {
    ...API_DICT.dictWorkPosition,
  };
  AJAX.request<Record<number, string>>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      columns.workPosition = RecordUtils.recordToPickerOption(res.data);
    }
  });
};
const dictYearIncome = () => {
  const config = {
    ...API_DICT.dictYearIncome,
  };
  AJAX.request<Record<number, string>>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      columns.yearIncome = RecordUtils.recordToPickerOption(res.data);
    }
  });
};
// 加载旧版省市区树：仅供旧数据展示与源站不可用时的降级兜底
const toProvinceAndCity = () => {
  const config = {
    ...API_PUBLIC.toProvinceAndCity,
  };
  AJAX.request<CascaderString[]>(config, "none").then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      cascaderColumns.citiesLegacy = res.data;
      // 新版数据不可用时选择器降级使用旧版树
      if (!usingNewAdminDivision.value) {
        cascaderColumns.cities = res.data;
      }
    }
  }).catch(() => {});
};
// 优先加载民政部直连 + Redis 缓存的新版行政区划级联树；失败自动降级旧省市
const loadAdminDivisionTree = () => {
  AJAX.request<CascaderString[]>({...API_PUBLIC.adminDivisionCascaderTree}, "none").then((res) => {
    if (res.code === StatusCode.SUCCESS && Array.isArray(res.data) && res.data.length > 0) {
      cascaderColumns.cities = res.data;
      usingNewAdminDivision.value = true;
      refreshLegacyAddressConfirm();
    }
  }).catch(() => {
    // 源站或缓存异常时不弹错，保持旧版省市可用
  });
};
const toProvinceAndSchool = () => {
  const config = {
    ...API_PUBLIC.toProvinceAndSchool,
  };
  AJAX.request<CascaderString[]>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      cascaderColumns.schools = res.data;
    }
  });
};
const selfUserIdToContactInformation = () => {
  const config = {
    ...API_BASIC_INFO.selfUserIdToContactInformation,
  };
  AJAX.request<ContactInformation>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      contactInformation.value = {...res.data};
    }
  });
};
const selfUserIdToEducationAndWork = () => {
  const config = {
    ...API_BASIC_INFO.selfUserIdToEducationAndWork,
  };
  AJAX.request<EducationAndWork>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      educationAndWork.value = {...res.data};
    }
  });
};
const selfUserIdToBasicInformation = () => {
  const config = {
    ...API_BASIC_INFO.selfUserIdToBasicInformation,
  };
  AJAX.request<BasicInformation>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      basicInformation.value = {...res.data};
      refreshLegacyAddressConfirm();
    }
  });
};
const save = () => {
  const config = {
    ...API_BASIC_INFO.saveBasicInformationAll,
    data: {
      basicInformation: basicInformation.value,
      educationAndWork: educationAndWork.value,
      contactInformation: contactInformation.value,
    },
  };
  AJAX.request<boolean>(config).then((res) => {
    if ((res.code) === StatusCode.SUCCESS) {
      showToast({
        type: "success",
        message: "修改基本信息成功",
      });
      goBack();
    }
  });
};
const onClickBack = () => {
  goBack();
};
const goBack = () => {
  router.back();
};
onMounted(() => {
  loadAdminDivisionTree();
  toProvinceAndCity();
  toProvinceAndSchool();
  dictWorkPosition();
  dictYearIncome();
  //先字典后取数
  selfUserIdToBasicInformation();
  selfUserIdToEducationAndWork();
  selfUserIdToContactInformation();
});
</script>

<style scoped>
/* 公司名称联想候选列表 */
.company-suggest-list {
  margin-top: 4px;
  border: 1px solid #ebedf0;
  border-radius: 6px;
  background-color: #ffffff;
  max-height: 200px;
  overflow-y: auto;
}

/* 单个联想候选 */
.company-suggest-item {
  padding: 10px 12px;
  font-size: 14px;
  line-height: 20px;
  color: #323233;
  text-align: left;
  border-bottom: 1px solid #ebedf0;
  word-break: break-all;
}

/* 最后一项不描底边线 */
.company-suggest-item:last-child {
  border-bottom: none;
}

/* 点击候选时的高亮反馈 */
.company-suggest-item:active {
  background-color: #f2f3f5;
}

/* 旧版地址升级提醒中的操作链接 */
.seen-upgrade-link {
  color: #1989fa;
  margin-left: 6px;
  text-decoration: underline;
}
</style>
../../../config../../../http/basic-info-service-api../../../http/dict-service-api../../../http/public-service-api../../../model/consumer/school/Education../../../model/consumer/user-info/Sex../../../model/sys/api-result../../../model/sys/option../../../util/cities-util../../../util/consumer/school/school-util../../../util/date-util../../../util/map-util../../../util/record-util
