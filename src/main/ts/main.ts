import Vant from "vant";
import "vant/lib/index.css";
import { createApp } from "vue";
import App from "../vue/App.vue";
import "../css/assets/main.css";
import { router } from "./router";
import {installVisualViewportSync} from "./util/visual-viewport.ts";

// 同步 visualViewport 到 CSS 变量：iOS 软键盘弹出时固定底栏页面仍贴合键盘上沿
installVisualViewportSync();

const app = createApp(App);
app.use(router);
app.use(Vant);

app.mount("#app");
