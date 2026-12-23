import {createRouter, createWebHistory, type RouteRecordRaw} from "vue-router";
import routes from '~pages'
// 引入已有的 404 页面组件，用于兜底未匹配的路径
import PageNotFound from "../../vue/views/consumer/index/PageNotFound.vue";
// 引入环境服务，用于从本地读取登录令牌
import {envService} from "../config/sys/env";

// 登录页路径，未登录访问受保护页面时统一跳转到这里
const LOGIN_PATH = "/consumer/LoginPage";
// 无需登录即可访问的页面路径白名单
const PUBLIC_PATHS = new Set<string>([
    "/",
    "/consumer/WelcomePage",
    "/consumer/LoginPage",
    "/consumer/PageNotFound",
    "/consumer/sys/AboutSeen",
    "/consumer/sys/PrivacySecurity",
]);

/**
 * 判断目标路径是否为需要登录才能访问的页面。
 * 约定：/consumer/ 下的页面除白名单外均受保护，/test 等调试页面不受限制。
 *
 * @param path 路由路径
 * @returns 是否需要登录
 */
export const isProtectedPath = (path: string): boolean => {
    // 去掉末尾斜杠，保证 /consumer/first/ChatList/ 与 /consumer/first/ChatList 判定一致
    const normalized = path.length > 1 ? path.replace(/\/+$/, "") : path;
    // 仅 /consumer/ 前缀属于正式业务页面
    if (!normalized.startsWith("/consumer/")) {
        return false;
    }
    // 白名单页面无需登录
    return !PUBLIC_PATHS.has(normalized);
};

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

// 全局前置守卫：未登录访问受保护页面时跳转登录页，并携带 redirect 参数
router.beforeEach((to) => {
    // 未匹配任何页面的兜底 404 路由直接放行，保证未知路径能看到 404 页面而不是被带去登录页
    if (to.name === "PageNotFoundCatchAll" || !isProtectedPath(to.path)) {
        return true;
    }
    // 已存在本地令牌直接放行，令牌有效性由接口 401 统一处理
    if (envService.getClientToken()) {
        return true;
    }
    // 未登录：跳转登录页并记录原目标地址，登录成功后回跳
    return {
        path: LOGIN_PATH,
        query: {
            redirect: to.fullPath,
        },
    };
});
export * from "./SeenRouterUtils.ts";

import {PathEnum} from "./path-enum.ts";

export {PathEnum}