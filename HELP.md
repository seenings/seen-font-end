# seen-font-end 操作运维手册（Windows PowerShell）

本文档只保留可直接执行的配置、开发、构建、部署与发布命令。项目介绍见 [README.md](README.md)
（简体中文）/ [README.en.md](README.en.md)（English）。

## 一、环境前置配置

### 1. 配置环境变量

编辑本机私密环境变量文件：

```powershell
edit D:\Users\CXH\data\secret\.env.secret.txt
```

### 2. 加载 IDE 内置 Node到环境变量

```shell
Get-Content -Encoding UTF8 D:\Users\CXH\data\secret\.env.secret.txt | ForEach-Object {$l=$_.Trim();if($l -and !$l.StartsWith("#")){$i=$l.IndexOf('=');$k=$l.Substring(0,$i).Trim();$v=$l.Substring($i+1).Trim();[Environment]::SetEnvironmentVariable($k,$v,"Process")}} ; 
; $env:PATH+=";"+$env:USERPROFILE+"\AppData\Roaming\JetBrains\IntelliJIdea2026.3\node\versions\26.13.1\" ;
# 校验npm版本
npm -v;
echo "SEEN_VERSION=$env:SEEN_VERSION";
```

### 3. 切换项目目录

```shell
cd ~\IdeaProjects\seenings\seen-font-end
```

## 二、本地开发与构建

### 1. 安装依赖

```powershell
npm install
```

### 2. 本地热更新开发

```powershell
npm run dev
```

### 3. 生产打包

```powershell
npm run build
```

### 4. 预览构建产物

```powershell
npm run preview
```

### 5. 单元测试（Vitest）

```powershell
npm test
```

> 说明：`package.json` 已定义 `test` 脚本（`vitest run`），也可直接调用 `npx vitest run`；用例默认运行在 node 环境（见 `vitest.config.ts`），无需安装 jsdom。

## 三、日常开发版本迭代

### 1. 将环境变量版本号写入 package.json

```powershell
if ([string]::IsNullOrWhiteSpace($env:SEEN_VERSION)) { throw "SEEN_VERSION 未设置" }
npm pkg set "version=$env:SEEN_VERSION"
```

## 四、Git 提交、打标签、推送流程

```shell
# 提交代码变更
git add . ; 
git commit -m "feat: 增加解读功能、升级依赖";
# 拉取主线代码并变基，创建版本Tag
git pull origin main --rebase ; git tag -a v$env:SEEN_VERSION -m "发布版本$env:SEEN_VERSION";
```

```shell
# 推送标签与开发分支
git push origin v$env:SEEN_VERSION ; git push origin dev_chixh;
```

## 五、NPM 包发布流程

### 1. 登录 NPM 仓库

```shell
npm login
```

### 2. 发布当前包

```shell
npm publish
```
