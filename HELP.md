# seen-font-end 操作运维手册（Windows PowerShell）

## 一、环境前置配置

### 1. 配置环境变量

编辑本机私密环境变量文件：

```powershell
edit D:\Users\CXH\data\secret\.env.secret.txt
```

### 2. 加载 IDE 内置 Node到环境变量

```shell
Get-Content D:\Users\CXH\data\secret\.env.secret.txt | ForEach-Object {$l=$_.Trim();if($l -and !$l.StartsWith("#")){$i=$l.IndexOf('=');$k=$l.Substring(0,$i).Trim();$v=$l.Substring($i+1).Trim();[Environment]::SetEnvironmentVariable($k,$v,"Process")}} ; 
; $env:PATH+=";"+$env:USERPROFILE+"\AppData\Roaming\JetBrains\IntelliJIdea2026.3\node\versions\26.13.1\" ;
# 校验npm版本
npm -v;
echo "SEEN_VERSION=$env:SEEN_VERSION";
```

### 3. 切换项目目录

```shell
cd ~\IdeaProjects\seenings\seen-font-end
```

## 二、日常开发版本迭代

### 1. 将环境变量版本号写入 package.json

```powershell
if ([string]::IsNullOrWhiteSpace($env:SEEN_VERSION)) { throw "SEEN_VERSION 未设置" }
npm pkg set "version=$env:SEEN_VERSION"
```

## 三、Git 提交、打标签、推送流程

```shell
# 提交代码变更
git add . ; 
git commit -m "feat: 手机上传图片已处理、手机验证码不做处理、jooq替换，closes #81";
# 拉取主线代码并变基，创建版本Tag
git pull origin main --rebase ; git tag -a v$env:SEEN_VERSION -m "发布版本$env:SEEN_VERSION";
# 推送标签与开发分支
git push origin v$env:SEEN_VERSION ; git push origin dev_chixh;
```

## 四、NPM 包发布流程

### 1. 登录 NPM 仓库

```shell
npm login
```

### 2. 发布当前包

```shell
npm publish
```