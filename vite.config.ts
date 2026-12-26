import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import {defineConfig} from "vite";
// https://vitejs.dev/config/
import Pages from 'vite-plugin-pages';

export default defineConfig({
    base: "/",
    build: {
        rolldownOptions: {
            input: {
                main: "index.html",
                test: "test/index.html",
                "multi-photo": "test/multi-photo/index.html",
                "photo-title-db": "test/indexed-db/index.html",
                "photo-cache": "test/photo/photo-cache/index.html",
            }
        }
    },
    plugins: [
        vue(),
        vueJsx(),
        Pages({
            dirs: 'src/main/vue/views', // 需要生成路由的文件目录
            // 排除组件目录以及 404 页面（PageNotFound 在路由入口中作为通配兜底路由显式引入，不再自动生成路由，避免静态/动态重复导入告警）
            exclude: ['**/components/*.vue', '**/PageNotFound.vue'],
        })
    ],
    server: {
        port: 8101,
        proxy: {
            "/seen": {
                target: "http://[::1]:10082",
            },
        }
    },
});
