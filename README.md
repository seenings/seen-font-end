# seen-font-end 前端项目

> **池老师出品** — 「转觅」（SEEN）移动端 Web 前端：Vue 3 + TypeScript + Vite + Vant 4，按 PWA 标准交付，添加到主屏幕后可获得类原生 App 的全屏体验。

简体中文 | [English](README.en.md)

> **文档约定**：本文件与 [README.en.md](README.en.md) 为双语对照文档，章节编号、段落、表格行与链接一一对应；修改其中一份时必须同步修改另一份。本文件只做项目介绍，环境配置、开发、构建与发布命令见 [HELP.md](HELP.md)。

## 1 项目定位

| 项目属性 | 内容 |
|---|---|
| 所属产品 | 转觅（SEEN）社交应用移动端 |
| 工程坐标 | `seen-font-end`（npm 包名同名） |
| 当前版本 | 以 [package.json](package.json) 的 `version` 字段为准（由环境变量 `SEEN_VERSION` 写入，文档不再硬编码版本号） |
| 技术栈 | Vue 3 + TypeScript + Vite + Vant 4 + Vue Router + vite-plugin-pages |
| 运行形态 | 手机浏览器 H5 / PWA（`manifest.webmanifest`，`display: standalone`，`orientation: portrait`） |
| 线上地址 | <https://seenings.github.io/seen-font-end/> |
| 配套工程 | 后端 [seen-backend](../seen-backend/README.md) |
| 作者 | 池老师 |

## 2 功能模块

页面目录与 URL 一一对应（由 `vite-plugin-pages` 按 `src/main/vue/views` 目录自动生成路由）：

| 目录 | 页面 | 说明 |
|---|---|---|
| `consumer/index` | WelcomePage / LoginPage / BasicInfo / PageNotFound | 欢迎页、登录页、基础信息、404 |
| `consumer/first` | MainSwipe / ChatList / SettingPage | 主页（左右滑动推荐用户）、聊天列表、设置（底部三栏导航） |
| `consumer/chat` | ChatWindow | 聊天窗口，支持文本 / 图片 / 语音 / 视频消息；输入文字时节流把草稿经 SSE `typing` 事件实时推送给对方，并在输入栏上方实时展示对方正在输入的文字（过期、清空或新消息到达自动隐藏）；导航栏「解读」入口在设置开启后显示，新消息到达自动用古文解读最近对话；消息区分「加载中占位 / 加载失败 / 无法识别」三态；`consumer/first` 设置页提供解读开关与隐私协议确认 |
| `consumer/introduce` | PersonIntroduce / EditPersonIntroduce / EditTag / EditUserPhoto | 个人介绍浏览与编辑、标签编辑、照片编辑 |
| `consumer/info` | EditBasicInformation | 编辑基本资料（公司字段弹窗内置公司名称联想下拉与录入上报） |
| `consumer/friend` | SendUserInfo / RecUserInfo | 发送 / 接收好友信息 |
| `consumer/sys` | AboutSeen / PrivacySecurity | 关于转觅；隐私与安全（并列展示《转觅隐私保护指引》与《对话古文解读隐私保护协议》两个 Markdown 协议入口） |

## 3 工程结构

| 路径 | 说明 |
|---|---|
| `src/main/ts/config` | 环境与接口配置（`config/sys/env`、`config/sys/ajax`） |
| `src/main/ts/http` | 请求封装（`seen-axios.ts` 统一拦截）与接口定义 |
| `src/main/ts/model` | 数据模型枚举与类型（聊天消息、好友、照片、学校等） |
| `src/main/ts/router` | 路由实例、`PathEnum` 路径常量、`SeenRouterUtils` 跳转工具 |
| `src/main/ts/service` | 业务服务层（登录、照片等） |
| `src/main/ts/context` | 浏览器能力封装（`navigator-util.ts`：剪贴板写入） |
| `src/main/ts/util` | 工具方法（含视口尺寸 Hook `useViewportSize`、页面加载态协调器 `consumer/page-loading.ts`） |
| `src/main/vue/views` | 页面（目录即路由） |
| `src/main/vue/components` | 公共组件（底部导航栏、返回、上传、全局骨架屏 `consumer/SeenPageSkeleton.vue` 等） |
| `src/main/css/assets` | 全局样式：`style.css` 颜色变量 / 工具类 / 视口锁定 / 页面过渡与按压反馈 / 空态样式，`base.css` 组件库变量 |
| `public` | 静态资源：`icon` 图标、`img` 图片、`manifest.webmanifest` |
| `test` | 独立测试页入口（测试页、多图上传、IndexedDB 照片标题、照片缓存），入口脚本位于 `src/main/ts/test` |
| `scripts` | 辅助验证脚本：`verify-ios-keyboard.mjs` 模拟 iOS 软键盘布局、`verify-voice-panel.mjs` 验证桌面键盘录音交互、`verify-voice-mobile.mjs` 验证移动端触屏录音与播放链路、`verify-typing-draft.mjs` 验证聊天输入草稿实时同步、`verify-login-sms-switch.mjs` 回归验证登录页已移除验证码开关、`verify-email-login.mjs` 验证邮箱验证码注册/登录 |

## 4 关键设计

### 4.1 类 App 体验（PWA + 视口锁定）

1. `index.html` 声明 `viewport-fit=cover`、`theme-color`、`apple-mobile-web-app-*`、`manifest`、`favicon.svg`，添加到主屏幕后以 standalone 全屏运行；
2. 全局锁定视口：`html/body` 禁止整页滚动与回弹（`overflow: hidden` + `overscroll-behavior: none`），`body` 采用 `position: fixed` 并通过 `visualViewport` 同步 `--seen-vv-height` / `--seen-vv-offset-top` 驱动高度与顶部偏移，`#app` 高度跟随该变量；
3. 页面内容统一放进 `.seen-page` 滚动容器（`overscroll-behavior: contain`，滚动不向外传递）；自带固定底栏的页面使用 `.seen-page--fixed` 自行分配高度；
4. `useViewportSize` 替代 `useWindowSize`：优先读取 `visualViewport`，变化小于 120px 视为地址栏抖动直接忽略，仅屏幕旋转 / 软键盘等大幅变化才更新。

### 4.2 路由与请求

1. 路由由目录自动生成，路径常量集中在 `PathEnum`，跳转统一走 `SeenRouterUtils.toPage`；
2. 接口请求统一经 `seenAxios` 发出，开发服务端口 `8101`，`/seen` 代理到后端 `http://[::1]:10082`。

### 4.3 对话古文解读

1. 功能默认关闭，可在「设置 → 对话古文解读」中开启或关闭；开启前必须先阅读并同意《对话古文解读隐私保护协议》（Markdown 原文位于 `src/main/resources/chat-interpret-privacy-agreement.md`，随前端打包），协议版本升级后需重新同意；同意时调用 `POST /seen/rest-v1/chat/interpret/agreement/agree` 将同意记录写入服务端时态表 `user_agreement_consent`（`valid_from / valid_to` 保留全量历史，支持时间回溯），进入设置页时通过 `agreed` 接口校验并校准本地状态；协议全文与原有的《转觅隐私保护指引》（`src/main/resources/privacy-security.md`）并列放在「设置 → 隐私与安全」中随时查看；关闭后聊天窗口隐藏「解读」入口，不再自动解读；
2. 开启后，新消息到达（SSE 实时推送的文字消息或自己新发出的文字消息）会立即在后台自动解读最近文字对话，连续消息自动防抖合并；解读结果按对话内容缓存，弹层打开时直接展示最新结果并随新消息自动刷新，弹层未打开时导航栏「解读」显示未读小红点；弹层位于底部（占屏高 72%，内容区独立滚动），不改动消息列表、输入框与 SSE 连接，打开前自动收起输入法；
3. 只提交最近 12 条非空文字消息（按时间升序，标注「我 / 对方」），不提交整段历史；对话内容未变化时复用上次结果，「重新解读」强制刷新；
4. 接口 `POST /seen/rest-v1/chat/interpret/last-dialogue`，后端调用大模型（本地开发与线上均为 Ollama `qwen3.5:0.8b`，线上为 `shared` 网络内 Ollama 容器），要求只引用真实古文并标明篇段出处（如《论语·学而》第一则），返回整体解读与逐条古文、出处、白话释义、潜台词；最新一条消息必定纳入逐条解读（后端校验并在缺失时自动重试一次）；对话为英文时自动改用英文古典名句（出处如 Hamlet, Act 3, Scene 1），解读结果亦为英文；
5. 模型名等配置由后端决定（本地 `local-config/common-chixuehui.yml` 固定本机 Ollama，线上由 `ARK_AI_*` 环境变量指向 `http://ollama:11434/v1`），前端不接触密钥。

### 4.4 时区展示与偏好

1. 服务端时间统一为 UTC 绝对时刻，`DateUtil.parseServerDateTime` 对带 `Z`/偏移字符串按绝对时刻解析、对无偏移字符串按 UTC 解释，`DateUtil.formatInZone` 按指定 IANA 时区格式化；纯日期（如生日）用 `createLocalDate` / `parseDateOnly`，不参与时区换算；
2. 设置页「时区」项支持「跟随设备（自动探测设备时区）」、常用 IANA 时区与自定义输入，保存时调用 `POST /seen/rest-v1/user/self-info/save-time-zone` 写入服务端 `user.time_zone` 并同步本地缓存（`seen-time-zone`）；`self-user-info` 返回 `timeZone`，未设置（`null`）表示跟随设备；
3. 登录成功后自动同步时区：服务端已有时区则以服务端为准，未设置则上报当前设备时区；时间展示统一经 `TimeZoneUtil.formatDateTime` 按用户生效时区格式化。

### 4.5 开发环境约定

1. 推荐 VSCode，安装 Volar 与 TypeScript Vue Plugin (Volar)，并禁用旧版 Vetur；
2. 可让 Volar 接管 TS 服务以提升编译速度：命令面板执行 `Extensions: Show Built-in Extensions` → 禁用 `TypeScript and JavaScript Language Features`（工作区）→ `Developer: Reload Window`；
3. TS 默认无法识别 `.vue`，类型校验使用 `vue-tsc` 替代原生 `tsc`，编辑器依赖 Volar 识别组件类型。

### 4.6 聊天输入草稿实时同步

1. 发送端监听文本输入框 `currentInputText`，经 `createTypingDraftScheduler` 节流（首字立即、窗口内合并为最新、250ms 窗口）调用 `POST /seen/sse-v1/chat/two-chat/typing`，请求体 `{toUserId, text}`，文字去首尾空白并截断到 500 字符；清空输入框、切换离开文本输入态、发送消息与离开聊天页时推送空草稿通知对方隐藏；
2. 接收端在聊天页既有 SSE 连接上监听命名事件 `typing`（默认事件仍为消息 ID 推送，保持旧客户端兼容），仅接受 `fromUserId` 等于当前聊天对象的事件，在输入栏上方展示「对方正在输入」与实时草稿文字（保留换行、长草稿自动滚到底部）；空草稿、对方停止输入超过 6 秒或收到新消息后自动隐藏；
3. 草稿仅在内存中经 `seen-socket` 推送不落库，发送端网络异常静默忽略，不影响正常消息发送。

### 4.7 登录页与邮箱验证码注册/登录

1. 登录页不再展示「使用验证码登录」短信开关与短信验证码输入框，手机号页签直接以手机号登录（请求 `POST /seen/public-v1/login/phone`，短信验证码功能默认关闭）；
2. 登录页提供「手机号登录 / 邮箱验证码登录」两个页签；选择邮箱页签后展示邮箱、邮箱验证码输入框与「发送验证码」按钮（60 秒倒计时，发送中锁定邮箱），点击「发送验证码」调用 `POST /seen/public-v1/login/email/send-code?email=...` 获取 `codeId`；
3. 邮箱格式在前端先校验（与后端规则一致：去空白转小写、长度不超过 128、合法邮箱格式），为空或格式错误不发请求并提示；点击「登录 / 注册」调用 `POST /seen/public-v1/login/email` 提交 `{email, codeId, code}`，首次使用该邮箱登录时由后端自动完成注册，已注册邮箱直接登录，成功后保存登录令牌并同步时区。

### 4.8 公司名称输入联想

1. 「编辑基础资料 → 公司」弹窗的输入框在用户输入时（去抖 250ms）调用 `GET /seen/rest-v1/user/company-name/suggest?keyword=...`，未输入或仅空白不发起请求并清空下拉；请求按序号丢弃过期响应，避免慢响应覆盖新输入；
2. 后端返回的候选以列表展示在输入框下方，点击候选项回填输入框并收起列表；关闭弹窗或确认时自动清空候选与待触发定时器；
3. 点击「确定」时调用 `POST /seen/rest-v1/user/company-name/record?companyName=...` 静默上报公司名称（归一化后为空不上报，失败不影响保存），后端仅在词库不存在时写入 Redis 并异步落库 MySQL；
4. 联想匹配规则在 `src/main/ts/util/consumer/company-name-util.ts` 中实现（关键字归一化、是否联想、请求参数构造），对应单测 `src/test/ts/company-name-util.spec.ts`。

### 4.9 页面加载态与交互体验

1. `/consumer` 下所有页面在数据未到达时由全局骨架屏 `SeenPageSkeleton.vue` 统一覆盖，按路由自动匹配版式：聊天列表 `list`、推荐卡片 `card`、个人主页/好友资料 `profile`、聊天窗口 `chat`、表单设置 `form`、其余 `detail`，骨架顶部带「正在加载内容…」提示与流光动画；
2. 加载协调器 `src/main/ts/util/consumer/page-loading.ts` 与 `seen-axios` 联动：路由进入后延迟 120ms 显示骨架（快请求不闪烁），统计首批业务请求，全部结束后保证最小展示 240ms 再淡出，最长 2.6 秒超时兜底；`WelcomePage`、`LoginPage`、`AboutSeen`、`PrivacySecurity`、`PageNotFound` 等静态页不显示骨架；
3. `App.vue` 为路由视图增加 `seen-view` 淡入过渡，`style.css` 补充触屏按压反馈（`@media (hover: none)` 下按钮、单元格、图片等 `:active` 轻微变淡）与通用空态 `.seen-empty-state`（图标 + 主文案 + 说明），聊天申请列表与推荐页空态已接入；
4. 加载协调器单测位于 `src/test/ts/page-loading.spec.ts`，覆盖版式映射、延迟显示与淡出、快速请求不闪烁、静态页跳过与超时兜底。

## 5 版本与发布规范

1. 版本号统一由本地 `.env.secret.txt` 读取 `SEEN_VERSION` 环境变量写入 `package.json`；
2. Node 使用 IDE 内置版本，具体路径见 [HELP.md](HELP.md)「本地开发与构建（一键执行）」；
3. npm 包发布由 `.github/workflows/npm-publish.yml` 完成，操作步骤见 [HELP.md](HELP.md) 第三节。

## 6 文档导航

| 文档 | 用途 |
|---|---|
| [README.md](README.md) | 项目介绍（简体中文，本文件） |
| [README.en.md](README.en.md) | Project introduction (English) |
| [HELP.md](HELP.md) | 操作运维手册：一键本地开发与构建、Git 提交与打标签、NPM 发布、模拟验证命令 |
| [Vite 配置参考](https://vitejs.dev/config/) | Vite 官方配置文档 |

---

池老师出品
