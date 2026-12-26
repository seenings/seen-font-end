# seen-font-end 操作运维手册（Windows PowerShell）

本文档只保留可直接执行的配置、开发、构建、部署与发布命令，按操作顺序编排。项目介绍见 [README.md](README.md)
（简体中文）/ [README.en.md](README.en.md)（English）。

## 一、环境前置配置

### 1. 加载本机环境变量（含 `SEEN_VERSION`）

编辑本机私密环境变量文件：

```powershell
edit D:\Users\CXH\data\secret\.env.secret.txt
```

将文件中的 `KEY=VALUE` 逐行加载到当前 PowerShell 进程（自动忽略空行与 `#` 注释）：

```powershell
Get-Content -Encoding UTF8 D:\Users\CXH\data\secret\.env.secret.txt | ForEach-Object {
    $line = $_.Trim()
    if ($line -and -not $line.StartsWith('#')) {
        $index = $line.IndexOf('=')
        $key = $line.Substring(0, $index).Trim()
        $value = $line.Substring($index + 1).Trim()
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
    }
}
```

> 说明：`SEEN_VERSION` 即版本号来源；若该文件路径与本机不同，替换为实际路径。

### 2. 将 IDE 内置 Node 加入 PATH 并校验

```powershell
# Node 使用 IntelliJ IDEA 内置版本（版本号按本机实际安装调整）：
$env:PATH += ';' + $env:USERPROFILE + '\AppData\Roaming\JetBrains\IntelliJIdea2026.3\node\versions\26.15.1\'
npm -v
Write-Output "SEEN_VERSION=$env:SEEN_VERSION"
```

### 3. 切换项目目录

```powershell
cd ~\IdeaProjects\seenings\seen-font-end
```

## 二、本地开发与构建

### 1. 安装依赖

```powershell
npm install;
```

### 2. 单元测试（Vitest）

```powershell
npm test;
```

> 说明：`package.json` 已定义 `test` 脚本（`vitest run`），也可直接调用 `npx vitest run`；用例默认运行在 node 环境（见 `vitest.config.ts`），无需安装 jsdom。

### 3. 本地热更新开发

```powershell
npm run dev;
```

> 说明：开发服务端口 `8101`，`/seen` 代理到后端 `http://[::1]:10082`（见 `vite.config.ts`）。

### 4. 生产打包

```powershell
npm run build;
```

### 5. 预览构建产物

```powershell
npm run preview;
```

## 三、日常开发版本迭代

### 1. 将环境变量版本号写入 `package.json`

```powershell
if ([string]::IsNullOrWhiteSpace($env:SEEN_VERSION)) { throw 'SEEN_VERSION 未设置' }
npm pkg set "version=$env:SEEN_VERSION";
```

### 2. 校验写入结果

```powershell
npm pkg get version;
```

> 说明：README 中不再硬编码版本号，统一以 `package.json` 的 `version` 字段为准。

## 四、Git 提交、打标签、推送流程

### 1. 提交代码变更

```powershell
git add .;
git commit -m "时区适配；#110";
```

### 2. 拉取主线并变基

```powershell
git pull origin main --rebase;
```

### 3. 创建版本标签

```powershell
git tag -a "v$env:SEEN_VERSION" -m "发布版本$env:SEEN_VERSION";
```

### 4. 推送标签与开发分支

```powershell
git push origin "v$env:SEEN_VERSION";
git push origin dev_chixh;
```

> 说明：推送 `v*` 标签会自动触发 GitHub Actions 的 npm 发布任务；推送到 `main` 分支会自动触发 GitHub Pages 部署（见第五节）。

## 五、发布流程（GitHub Actions 与 NPM）

发布工作流统一在 `.github/workflows/github-pages.yml` 中定义，包含两个任务：

| 任务      | 触发条件                                       | 执行内容                                                                                                          |
|-----------|------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| `deploy`  | 推送到 `main` 分支，或手动 `workflow_dispatch` | `npm install` → `npm test` → `npm run build` → 部署 `./dist` 到 GitHub Pages                                      |
| `npm_job` | 推送 `v*` 标签，或手动 `workflow_dispatch`     | 校验标签与 `package.json` 版本一致 → `npm install` → `npm test` → `npm run build` → `npm publish --access public` |

### 1. 自动发布（推荐）

按第四节打好标签并推送即可：

```powershell
git push origin "v$env:SEEN_VERSION"
```

前置条件：在仓库 **Settings → Secrets and variables → Actions** 中配置 `NPM_TOKEN`（npm 官网生成的 Automation / Publish 类型 Token）。

### 2. 手动补发

在 GitHub 仓库 **Actions → Deploy Pages and Publish npm → Run workflow** 手动触发；已发布过的版本 npm 会拒绝重复发布，不会产生覆盖。

### 3. 本地手动发布（备用）

仅在 Actions 不可用时使用：

```powershell
npm login
npm publish --access public
```

> 说明：本地发布前须先确认 `package.json` 的 `version` 已按第三节更新，且 `npm test`、`npm run build` 均通过。
