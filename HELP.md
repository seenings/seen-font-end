# seen-font-end 操作运维手册（Windows PowerShell）

本文档只保留可直接执行的配置、开发、构建、部署与发布命令，按操作顺序编排。项目介绍见 [README.md](README.md)
（简体中文）/ [README.en.md](README.en.md)（English）。

## 一、本地开发与构建（一键执行）

执行前先确认本机私密环境变量文件（含 `SEEN_VERSION` 等）：

```powershell
edit D:\Users\CXH\data\secret\.env.secret.txt
```

将以下脚本整段复制到 PowerShell 运行一次，即可依次完成：加载环境变量 → 加入 Node → 切换项目目录 → 写入版本号并校验 → 安装依赖 → 单元测试 → 生产打包。

```powershell
# 1. 加载本机环境变量（含 SEEN_VERSION；自动忽略空行与 # 注释）
Get-Content -Encoding UTF8 D:\Users\CXH\data\secret\.env.secret.txt | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#')) {
        $index = $line.IndexOf('=')
        $key = $line.Substring(0, $index).Trim()
        $value = $line.Substring($index + 1).Trim()
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
    }
}

# 2. 将 IDE 内置 Node 加入 PATH 并校验（版本号按本机实际安装调整）
$env:PATH += ';' + $env:USERPROFILE + '\AppData\Roaming\JetBrains\IntelliJIdea2026.3\node\versions\26.15.1\'
npm -v
Write-Output "SEEN_VERSION=$env:SEEN_VERSION"

# 3. 切换项目目录
cd ~\IdeaProjects\seenings\seen-font-end

# 4. 将环境变量版本号写入 package.json 并校验
if ([string]::IsNullOrWhiteSpace($env:SEEN_VERSION)) { throw 'SEEN_VERSION 未设置' }
npm pkg set "version=$env:SEEN_VERSION";
npm pkg get version;

# 5. 安装依赖
npm install;

# 6. 单元测试（Vitest）
npm test;

# 7. 生产打包
npm run build;
```

> 说明：
> - 若本机 `.env.secret.txt` 路径不同，替换为实际路径；`SEEN_VERSION` 即版本号来源。
> - `package.json` 已定义 `test` 脚本（`vitest run`），也可直接调用 `npx vitest run`；用例默认运行在 node 环境（见 `vitest.config.ts`），无需安装 jsdom。
> - README 中不再硬编码版本号，统一以 `package.json` 的 `version` 字段为准。

## 二、Git 提交、打标签、推送流程（一键执行）

将以下脚本整段复制到 PowerShell 运行一次，即可依次完成：提交代码变更 → 拉取主线并变基 → 创建版本标签 → 推送标签与开发分支。

```powershell
# 1. 提交代码变更
git add .;
git commit -m "增加公司名称吹了，增加邮箱注册；#112";

# 2. 拉取主线并变基
git pull origin main --rebase;

# 3. 创建版本标签
git tag -a "v$env:SEEN_VERSION" -m "发布版本$env:SEEN_VERSION";

# 4. 推送标签与开发分支
git push origin "v$env:SEEN_VERSION";
git push origin dev_chixh;
```

> 说明：推送 `v*` 标签会自动触发 GitHub Actions 的 npm 发布任务（见第三节）。

## 三、发布流程（NPM）

发布工作流定义在 `.github/workflows/npm-publish.yml`（`Publish npm`），包含单个 `publish` 任务：

| 触发条件                                   | 执行内容                                                                                                          |
|--------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| 推送 `v*` 标签，或手动 `workflow_dispatch` | 校验标签与 `package.json` 版本一致 → `npm install` → `npm test` → `npm run build` → `npm publish --access public` |

### 1. 自动发布（推荐）

按第二节打好标签并推送即可：

```powershell
git push origin "v$env:SEEN_VERSION"
```

前置条件：在仓库 **Settings → Secrets and variables → Actions** 中配置 `NPM_TOKEN`（npm 官网生成的 Automation / Publish 类型
Token）。

### 2. 手动补发

在 GitHub 仓库 **Actions → Publish npm → Run workflow** 手动触发；已发布过的版本 npm 会拒绝重复发布，不会产生覆盖。

### 3. 本地手动发布（备用）

仅在 Actions 不可用时使用：

```powershell
npm login
npm publish --access public
```

> 说明：本地发布前须先确认 `package.json` 的 `version` 已按第一节更新，且 `npm test`、`npm run build` 均通过。

## 四、模拟验证（一键执行）

在 Windows 本机用 Chromium 模拟 iPhone 视口，执行前需先完成第一节构建；各脚本均基于 `dist` 产物启动临时静态服务并拦截后端接口，截图输出到 `test-output/ios-keyboard/`（已加入 `.gitignore`），不能替代 iOS Safari 真机验证。

### 1. iOS 软键盘布局验证

模拟 `visualViewport` 变化，验证键盘弹出、视口上推、iOS 26 `offsetTop` 残留与键盘收起场景下的聊天页布局：

```powershell
node scripts/verify-ios-keyboard.mjs
```

### 2. 桌面键盘录音面板验证

在移动触屏等同于桌面的指针环境下，验证录音面板、按住空格说话、Esc/点击退出与底部按钮单行布局：

```powershell
node scripts/verify-voice-panel.mjs
```

### 3. 移动端录音授权与播放链路验证

使用 Chromium 假音频设备执行真实 `getUserMedia` + `MediaRecorder`，验证触屏长按圆按钮录音、松开发送、上滑取消、点击退出（不依赖空格与 Esc），以及 REST 返回真实 WAV 的播放、暂停、播放结束复位、权限拒绝提示与授权期间提前松手释放麦克风：

```powershell
node scripts/verify-voice-mobile.mjs
```

### 4. 聊天输入草稿实时同步验证

用可控 EventSource 桩与双聊天页，验证发送端输入草稿节流推送（首字立即、窗口内合并、清空与发送后推送空草稿），以及接收端实时展示对方输入文字、过滤非当前聊天对象、保留换行、空草稿/过期/新消息到达自动隐藏：

```powershell
node scripts/verify-typing-draft.mjs
```

### 5. 登录页移除短信验证码开关回归验证

验证登录页已移除「使用验证码登录」开关与短信验证码输入框，手机号页签可直接手机号登录并保存令牌：

```powershell
node scripts/verify-login-sms-switch.mjs
```

### 6. 邮箱验证码注册/登录验证

验证登录页展示「手机号登录 / 邮箱验证码登录」页签、邮箱为空或格式错误时拦截不发请求、发送验证码携带归一化邮箱并进入 60 秒倒计时且锁定邮箱、验证码为空时拦截、邮箱登录/注册请求携带邮箱/`codeId`/验证码并保存令牌：

```powershell
node scripts/verify-email-login.mjs
```

### 7. 公司名称输入联想验证

验证公司名称关键字归一化、未输入不联想与请求参数构造：

```powershell
npx vitest run src/test/ts/company-name-util.spec.ts
```
