import type {AxiosInstance, AxiosResponse, InternalAxiosRequestConfig} from "axios";
import axios from "axios";
import {showNotify} from "vant";
import {envService} from "../config/sys/env";
import {notifyRequestStarted, notifyRequestSettled} from "../util/consumer/page-loading.ts";

let seenAxios: AxiosInstance = axios.create();
seenAxios.interceptors.request.use(
    (config: InternalAxiosRequestConfig<object>) => {
        // 通知页面加载协调器：有业务请求开始，等待数据到达后再淡出骨架
        notifyRequestStarted();
        let tokenName = envService.getClientTokenName();
        config.headers[tokenName] = envService.getClientToken();
        return config;
    }
);
// 登录页路径，令牌失效时统一跳转到这里
const LOGIN_PATH = "/consumer/LoginPage";
// 防止并发请求同时返回 401 时重复触发页面跳转
let redirectingToLogin = false;

seenAxios.interceptors.response.use((res: AxiosResponse<string, object>) => {
    // 任一请求完成（含失败）均递减计数，避免骨架因异常常驻
    notifyRequestSettled();
    if (res.status === 500 || res.status == 400) {
        showNotify({message: res.status === 400 ? "请求参数有误" : "服务异常，请稍后重试", type: "danger"});
        console.error(res.data);
    }
    return res;
}, (error) => {
    // 请求失败同样递减计数，保证加载态及时退出
    notifyRequestSettled();
    // 读取响应状态码，兼容无响应体的网络异常
    const res = error.response;
    const status = res?.status;
    // 401 表示令牌缺失或已过期：清理本地令牌并跳转登录页
    if (status === 401) {
        envService.removeClientToken();
        // 当前不在登录页且尚未跳转时，携带原地址跳转登录页
        if (!redirectingToLogin && window.location.pathname !== LOGIN_PATH) {
            redirectingToLogin = true;
            // 记录当前完整路径（含查询参数），排除欢迎页避免登录后又回到 3 秒欢迎页
            const current = window.location.pathname + window.location.search;
            const needRedirect = current.startsWith("/consumer/")
                && !current.startsWith("/consumer/WelcomePage");
            const target = needRedirect
                ? `${LOGIN_PATH}?redirect=${encodeURIComponent(current)}`
                : LOGIN_PATH;
            window.location.replace(target);
        }
        return Promise.reject(error);
    }
    // 服务端异常统一提示，避免直接暴露英文 statusText
    if (status === 500 || status === 503) {
        showNotify({message: "服务异常，请稍后重试", type: "danger"});
    }
    return Promise.reject(error);
});
export default seenAxios;
