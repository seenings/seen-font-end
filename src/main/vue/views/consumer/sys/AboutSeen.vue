<template>
  <go-back />
  <van-row>
    <van-col span="24" style="opacity: 0">1</van-col>
  </van-row>
  <van-row>
    <van-col span="24" style="opacity: 0">1</van-col>
  </van-row>
  <van-row>
    <van-col span="8" style="opacity: 0">1</van-col>
    <van-col span="8">
      <van-row>
        <van-col span="24" style="text-align: center">
          <van-image
            fit="cover"
            alt="welcome"
            :src="logoSeenSvg"
          />
        </van-col>
      </van-row>
      <van-row>
        <van-col span="24" style="text-align: center"
          >Version {{ version }}</van-col
        >
      </van-row>
    </van-col>
    <van-col span="8" style="opacity: 0">1</van-col>
  </van-row>
  <van-row :style="{ 'margin-top': height / 2 + 'px' }">
    <van-col span="4" style="opacity: 0">1</van-col>
    <van-col span="16" style="text-align: center">
      {{authorName}} 版权所有
    </van-col>
    <van-col span="4" style="opacity: 0">1</van-col>
  </van-row>
  <van-row>
    <van-col span="4" style="opacity: 0">1</van-col>
    <van-col span="16" style="text-align: center">
      {{ copyright }}
    </van-col>
    <van-col span="4" style="opacity: 0">1</van-col>
  </van-row>
</template>

<script lang="ts" setup>
import {useViewportSize} from "../../../../ts/util/consumer/viewport-size.ts";
import {ref} from "vue";
import GoBack from "../../../components/GoBack.vue";
import {envService} from "../../../../ts/config/sys/env";

import logoSeenSvg from "/icon/logo-seen.svg?url";

import packageConfig from "../../../../../../package.json"

const version = ref<string>(envService.getVersion());
const startYear = 2021;
const endYear = new Date().getFullYear();
const copyright = ref<string>("Copyright ©️ " + startYear + "-" + endYear);
const { height } = useViewportSize();

        const authorName: string = packageConfig.author.name;
</script>

<style scoped></style>
