import {defineConfig} from 'vitest/config'
import vue from "@vitejs/plugin-vue";
import vueJsx from "@vitejs/plugin-vue-jsx";

// 单元测试配置：现有用例均为纯逻辑测试（城市/学校/记录/分片上传工具），使用 node 环境，无需安装 jsdom
export default defineConfig({
    test: {
        environment: 'node'
    },
    plugins: [
        vue(),
        vueJsx(),
    ],
})
