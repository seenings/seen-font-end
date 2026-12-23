import {createRouter, createWebHistory, type RouteRecordRaw} from "vue-router";
import routes from '~pages'
// 引入已有的 404 页面组件，用于兜底未匹配的路径
import PageNotFound from "../../vue/views/consumer/index/PageNotFound.vue";

// 合并自动生成路由与兜底路由：未匹配任何页面时命中 404 而不是白屏
const appRoutes: RouteRecordRaw[] = [
    ...(routes as RouteRecordRaw[]),
    // 通配兜底路由必须放在最后，避免提前匹配正常页面
    {
        path: "/:pathMatch(.*)*",
        name: "PageNotFoundCatchAll",
        component: PageNotFound,
    },
];

export const router = createRouter({
    history: createWebHistory(),
    routes: appRoutes,
});
export * from "./SeenRouterUtils.ts";

import {PathEnum} from "./path-enum.ts";

export {PathEnum}