# MyBangumiAssistant

MyBangumiAssistant 是一个在本地运行的 Bangumi AI 助手。通过自然语言，你可以查询作品、角色、人物、章节、评论与用户的公开收藏。

它**只读、匿名公开**：不需要 Bangumi 账户，不修改任何账户数据，也不读取 NSFW（R18）条目与私密收藏。

例如，你可以直接说：

- “推荐几部我没看过的高分搞笑动画。”
- “《某部动画》的简介、制作人员和关联作品分别是什么？”
- “看看这个用户公开收藏里的动画。”

下载完成后，在对话资源卡、番剧详情或 **我的 Bangumi → 下载 → 已完成** 点击 **播放**。单集直接播放，合集可在播放器底部选文件。支持同番切集、倍速和本机续播。画面获得焦点时，空格暂停或继续，左右键跳转 10 秒，F 切换全屏。

点 **字幕** 可加载本机 UTF-8 编码的 SRT、VTT 或 ASS 文件（最大 8 MB，ASS 只显示对白）。支持尝试播放 MP4、M4V、MKV、WebM 和 MOV，具体音视频编码与内封字幕支持取决于浏览器或 Electron。

### 本地资源

打开 **我的 Bangumi → 本地资源** 可扫描当前下载目录。点目录路径进入下载设置。切换目录后只展示新位置的文件，旧文件留在原处。手动复制文件后可点「重新扫描」。

有下载记录时按番剧归组。没有记录时，建议每部番剧单独放在下载根目录下的一个文件夹中。文件名可用 `第 02 集.mp4`、`作品 - 02.mkv` 或 `S01E02.mkv`。展开番剧后点一集即可播放。

**删除会永久移除确认框中列出的视频**，保留字幕、图片和目录。删除某个任务的全部视频后，助手也会移出对应下载任务。只删合集的一部分时，仍在运行的下载器可能重新下载缺失文件。

## 1、部署与启动

### 准备环境与安装

当前以 Windows 为使用环境，需要 **Node.js `>=24.14.0 <25` 和 npm**。

仓库是 npm workspaces 组成的 monorepo：`bangumi/`（宿主）、`web/`（前端）、`desktop/`（Electron 壳）三端，加上 `packages/contract/`（宿主与前端共用的跨端契约），共用根 `package.json` 的一份依赖与锁文件。**依赖安装、构建与启动都在根目录用 `npm run` 完成**，不需要分别进各目录。

在项目根目录执行一次初始化：

```powershell
npm run setup
```

### 启动 Web 端

> 完整的启动方式（参数、产物形态启动、单独构建、排障）见 [START.md](START.md)。

在项目根目录执行：

```powershell
npm run dev
```

它会同时起宿主进程与前端热更新服务，并自动打开 `http://127.0.0.1:5173/`；改 `web/src` 即时生效。宿主默认 8787、前端默认 5173，被占用时自动顺延。

### 启动桌面端

```powershell
npm run dev:app
```

同一个前端页面被装进 Electron 窗口，热更新、接口与鉴权行为完全不变；关闭窗口即退出整个运行。`npm run dev` 仍是浏览器形态，桌面端首次需要下载 Electron 运行时，见 [START.md](START.md) 的桌面应用端一节。

**改 `bangumi/src` 不会热更新**：但它会在重跑 `npm run dev` 时自动重建（按源码时间戳判断，契约变了会连带重编宿主）；跑着的进程不吃新代码，必须重启。只想以构建产物形态启动（不开热更新）用 `npm run web`；更新前端产物用 `npm run build:web`。

### 打包 Windows 安装包

在仓库根目录执行：

```powershell
npm run package:app
```

生成的安装包在 `desktop/dist-package/BangumiAssistant-Setup-<版本>.exe`，按当前用户安装、不要求管理员权限，安装后可以直接从开始菜单或桌面快捷方式启动，不需要另外安装 Node.js。只生成未打包目录用 `npm run package:app -- --dir`。源码运行与开发仍要求 Node.js `>=24.14.0 <25`。

打包时若下载 NSIS 构建资源超时，可先设置 `$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"` 后重跑。

首次使用按下一节配置模型，然后直接提问。访问网络不需要手动配代理：宿主按「环境变量 → 系统代理 → 直连」自动发现。

## 2、配置 API Key

### 方式一：在 Web 中填写

启动 Web 后，点击右上角设置图标：

1. 在“模型配置”中点击“编辑”，选择提供方并填写 API Key。密钥保存至本机 Pi 的 `auth.json`；已保存的密钥可在该弹窗清除，环境变量与 `models.json` 配置不受影响。
2. 在“模型选择”中选择要使用的模型，同时保存为本机启动默认模型。
3. 返回聊天页面，发送请求。

### 方式二：使用本地配置文件

在 `%LOCALAPPDATA%\MyBangumiAssistant-Pi\pi` 中手动创建以下两个文件（目录不存在时先创建）。

**1. 创建 `models.json`，填写接口地址、API Key 和模型 ID。** 以下示例适用于兼容 OpenAI Chat Completions 的接口：

```json
{
  "providers": {
    "bangumi-model": {
      "baseUrl": "https://example.invalid/v1",
      "api": "openai-completions",
      "apiKey": "your-api-key",
      "models": [{ "id": "your-model" }]
    }
  }
}
```

将 `baseUrl` 替换为实际接口根地址（不带末尾的 `/chat/completions`），`your-api-key` 替换为你的密钥，`your-model` 替换为实际模型 ID。`bangumi-model` 是可自定义的提供方名称。

**2. 创建 `settings.json`，指定默认模型。**

```json
{
  "defaultProvider": "bangumi-model",
  "defaultModel": "your-model",
  "defaultThinkingLevel": "off"
}
```

`defaultProvider` 与上面的提供方名称一致，`defaultModel` 与模型 `id` 一致；`defaultThinkingLevel` 可选，`off` 表示关闭思考。

## 3、致谢

- [Pi](https://github.com/earendil-works/pi)：提供模型接入、对话循环与会话管理能力。
- [Bangumi](https://bgm.tv/) 与 [Bangumi API](https://github.com/bangumi/api)：提供作品、章节、人物、目录和收藏相关的数据与服务。
- 本项目使用的开源依赖及其维护者。

Pi 通过 npm 包引入，使用 MIT 许可证；本项目 Bangumi 应用源码使用 AGPL-3.0-only 许可证，详见 `bangumi/LICENSE`。
