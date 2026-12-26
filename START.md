# 启动方式

这份文档只回答一件事：**这个项目怎么启动**。功能说明、模型配置与只读范围见 [README.md](README.md)。

仓库是 npm workspaces 组成的 monorepo：`bangumi/`（宿主）、`web/`（前端）、`desktop/`（Electron 壳）三端，加上 `packages/contract/`（两端共用的跨端契约与 content 生成物），全部共用根 `package.json` 的依赖、锁文件与命令入口。**所有命令都在仓库根执行**，不需要先进子目录。

测试工作台由同级独立仓库 `../noir-test-workbench/` 维护。`web/package.json` 引用本仓库根目录下的 `noir-test-workbench-0.1.0.tgz` 与 `noir-test-workbench-schema-0.1.0.tgz`，日常安装、开发、构建均无需拉取工作台源码。业务接入见 [工作台配置](web/src/page/test/components/config.tsx)。升级时在工作台仓库更新子包版本，执行 `npm run check` 和 `npm run pack:libs`，将新归档复制到本仓库根目录，更新 `web/package.json` 的文件名，按安装流程刷新锁文件并运行 `npm run check:web`。归档、依赖声明和锁文件一起提交。

## 最短路径

```powershell
# 首次（安装依赖 + 构建全部产物，只需跑一次；换 Node 版本或拉了大改动后重跑）
npm run setup

# 日常开发：宿主 + 前端，改前端即时生效
npm run dev

# 桌面窗口形态：同一个页面装进 Electron 窗口
npm run dev:app
```

`npm run dev` 会自动打开 `http://127.0.0.1:5173/`；只想拿地址不开浏览器就加 `--no-open`（`npm run dev -- --no-open`）。`npm run dev:app` 不打开浏览器，窗口关掉就结束整个运行。

## 环境要求

- Node.js `>=24.14.0 <25`（只在根 `package.json` 的 `engines` 声明一次，`npm run setup` 会校验）
- npm
- 仅为 Windows 使用场景验证过，其它平台未验证

## 命令总表

### 仓库根（唯一入口）

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `npm run setup` | 根 `npm ci` 装齐三端依赖 → 构建宿主与前端 → 下载 Electron 二进制 → 在仓库外准备外部 Electron 运行时（Windows），**不启动** | 否 | — |
| `npm run dev` | 宿主 + Vite dev server + 浏览器 | 宿主 `bangumi/dist/src`（缺失或过期时启动前自动重建；前端不需要产物） | 是 |
| `npm run dev:app` | 同上，页面装进 Electron 窗口 | 宿主产物 + 外部 Electron 运行时 | 是 |
| `npm run doctor` | Windows 开发环境诊断：进程/仓库/Electron 完整性、外部运行时、userData 可写性（只读） | — | — |
| `npm run build` | 全量构建：跨端契约 → 宿主 `bangumi/dist/src` → 前端 `web/dist` | 否 | — |
| `npm run build:contract` | 只构建跨端契约 `packages/contract/dist`（改 `packages/contract/src/**` 后必须先跑） | 否 | — |
| `npm run build:host` | 先构建契约，再构建宿主 -> `bangumi/dist/src` | 否 | — |
| `npm run build:web` | 先构建契约，再构建前端 -> `web/dist` | 否 | — |
| `npm run build:icon` | 从 `assets/icon/app-icon.png` 生成 Windows 多尺寸 ICO 、Web 标签页图标及开屏和标题图标 | 否 | — |
| `npm run package:app` | 构建三端产物、准备宿主运行目录并生成 Windows NSIS 安装包；加 `-- --dir` 只生成未打包目录 | 否 | — |
| `npm run web` | 以产物形态起宿主 Web 终端（不开热更新） | 宿主产物 + `web/dist` | 否 |
| `npm run typecheck` | 契约、宿主与前端依次 `tsc --noEmit` | — | — |
| `npm run lint` | 四包 ESLint（bangumi / web / contract / desktop） | — | — |
| `npm run lint:extra` | 补跑 bangumi / contract / desktop 的 lint（`npm run lint` 已含，单独排障用） | — | — |
| `npm run format` / `format:check` | Prettier 写盘 / 只检查（根目录全量） | — | — |
| `npm run check:host` | 构建契约 + 宿主 `tsc --noEmit` | 否 | — |
| `npm run test:host` | 构建宿主后跑下载域、AGE、作品填表与 Agent 业务工具 Node 用例（假 qB/假服务，不访问真实网络） | 否 | — |
| `npm run check:web` | 构建契约 + 前端六步检查链（lint → typecheck → test → comments → format → build） | 否 | — |
| `npm run check:eval` | 手动：构建宿主后跑 带回放的契约用例（不访问真实上游、不耗模型额度） | 否 | — |
| `npm run check:visual` | 构建宿主后跑视觉回归（与基线比对） | 是（视觉基线） | — |
| `npm run check:interaction` | 构建宿主后跑交互用例（手动，不进 `npm run check`） | 否 | — |
| `npm run visual:approve` | 构建宿主后重跑视觉回归并重建基线 | 是（视觉基线） | — |
| `npm run check` | check:host 构建一次契约并检查宿主类型，随后构建宿主、运行离线测试、前端六步、其余三包 lint 和根格式检查 | 否 | — |
| `npm run test:host:built` | 复用最新宿主产物运行离线测试，单独测试优先用 test:host | 是 | — |
| `npm run test:regression` | 构建宿主并运行回归执行器的 Node 测试 | 否 | — |
| `npm run regression:audit` | 构建宿主并审计回归覆盖 | 否 | — |
| `npm run regression` | 按变更执行行为回归，需可用的目标服务 | 见下文 | — |

局部改动按子包约定选择检查，完整质量检查不含行为回归。按 [regression.profile.json](regression.profile.json) 的 start 启动服务，使用 regression 或 localInteractions 中带 origin 的命令。full 会访问上游并消耗模型额度，仅在授权内执行。视觉基线须用户明确批准后更新。

**依赖只有一份**：根 `package-lock.json` 是唯一锁文件，`node_modules` 由根统一安装与提升。不要在各子目录单独 `npm install`，那会生成第二份锁文件并让版本各自漂移。

### 子包（等价命令）

子包自己的 `npm run …` 仍然可用（npm 会把根 `node_modules/.bin` 一并加入 PATH），它们与根的转发脚本等价：

#### `bangumi/`

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `npm run web` | 起宿主 Web 终端（产物形态） | `bangumi/dist/src` + `web/dist` | 否 |
| `npm run build` | 只构建宿主 -> `bangumi/dist/src` | 否 | — |
| `npm run eval` | 手动跑 18 条回放用例（需先 `npm run build`） | — | — |
| `npm run typecheck` | 宿主 `tsc --noEmit` | — | — |

#### `web/`

| 命令 | 起什么 | 需要已有产物 | 前端热更 |
|---|---|---|---|
| `npm run dev` | 只起 Vite（需另起宿主） | 宿主可选 | 是 |
| `npm run build` | 只构建前端 -> `web/dist` | 否 | — |
| `npm run preview` | 静态托管 `web/dist`，无 `/api` 代理 | `web/dist` | 否 |
| `npm run check` | check:host 构建一次契约并检查宿主类型，随后构建宿主、运行离线测试、前端六步、其余三包 lint 和根格式检查 | 否 | — |
| `npm run test:host:built` | 复用最新宿主产物运行离线测试，单独测试优先用 test:host | 是 | — |
| `npm run test:regression` | 构建宿主并运行回归执行器的 Node 测试 | 否 | — |
| `npm run regression:audit` | 构建宿主并审计回归覆盖 | 否 | — |
| `npm run regression` | 按变更执行行为回归，需可用的目标服务 | 见下文 | — |

局部改动按子包约定选择检查，完整质量检查不含行为回归。按 [regression.profile.json](regression.profile.json) 的 start 启动服务，使用 regression 或 localInteractions 中带 origin 的命令。full 会访问上游并消耗模型额度，仅在授权内执行。视觉基线须用户明确批准后更新。

另有两个 `bin` 别名（`my-bangumi-assistant` / `bangumi-agent`），`npm link` 或全局安装后等价于 `node dist/src/main.js`。

## 1. 首次初始化

```powershell
npm run setup
```

按顺序做：根 `npm ci` 装齐四个 workspace 的依赖 → 构建跨端契约包 → 宿主 `typecheck` → 宿主 `build` → 前端 `build` → 下载 Electron 二进制 → 在仓库外准备完整的外部 Electron 运行时（Windows）。任一失败即停。

参数：

| 参数 | 作用 |
|---|---|
| `--proxy <http(s)://...>` | 安装阶段走代理（不写进配置），透传方式：`npm run setup -- --proxy http://127.0.0.1:7890` |

产物落点：

| 层 | 路径 | 由谁生成 |
|---|---|---|
| 跨端契约 | `packages/contract/dist` | `npm run build:contract` |
| 宿主 | `bangumi/dist/src` | `npm run build:host` |
| 前端 | `web/dist` | `npm run build:web` |

日常开发不用手动跑这三条：`npm run dev` 会按源码时间戳重建过期的前两层（见下一节），前端产物只在 `npm run web` 这种产物形态下才需要。

## 2. 日常开发（推荐）

```powershell
npm run dev
```

它做三件事：起宿主（`bangumi/dist/src/main.js web`）、从宿主输出里取一次性令牌、用该令牌起 Vite 并让 `/api` 反代回宿主。所以浏览器走 `5173`，请求走宿主，两者同一个会话状态。

| 参数 | 默认 | 作用 |
|---|---|---|
| `--web` / `--app` | `--web` | 打开浏览器页面，或把同一页面装进 Electron 窗口 |
| `--host-port <端口>` | 8787 | 宿主端口，被占用时向后顺延 |
| `--web-port <端口>` | 5173 | 前端端口，被占用时向后顺延 |
| `--no-open` | 关闭 | 只打印地址，不打开浏览器（`--app` 本来就不开浏览器） |
| `--no-build` | 关闭 | 不检查产物新旧、不重建：产物过期也照旧启动 |
| `--force-build` | 关闭 | 跳过新旧判断，先把契约与宿主产物各重建一次 |
| `-- <参数...>` | — | 原样传给宿主，例如 `npm run dev -- -- --model deepseek-chat` |

`npm run dev` 只转发到 `dev.mjs`，等价于 `node dev.mjs`；参数要用 `--` 隔开才能传进去。

**代理自动发现**：没有手动开关，宿主按「环境变量 → 系统代理 → 直连」自动决定线路，Bangumi 查询与模型请求共用同一个判定。

**启动前的构建**：它逐文件比较 `bangumi/src`、`packages/contract/src` 与各自产物的修改时间（`tsconfig.json` 改过也算过期），过期就按「契约 → 宿主」顺序重建；契约变了会连带重编宿主，因为宿主编译期读契约的 `.d.ts`。构建失败会打印 tsc 原文并直接退出，**不会**带着旧产物假装启动。`--no-build` 跳过这一步，`--force-build` 无条件重建。

**它不做的事**：不热更宿主（跑起来的进程只加载启动时的产物），也不重建前端产物 `web/dist`（dev 形态由 Vite 直读 `web/src`）。

**退出时会发生什么**：`npm run dev` 自己只是个编排进程，底下的两个子进程是宿主与 Vite dev server。任一个先退出（宿主崩了、或你关掉了 Vite），它立刻把另一个也停掉，避免留下占着端口的孤儿进程，并打两行：

```
宿主已退出，正在停止前端开发服务器（避免留下占着端口的孤儿进程）…
已全部停止：宿主与前端开发服务器。
```

按 Ctrl+C 走同一套收尾，第一行换成 `收到 Ctrl+C，正在停止宿主与前端开发服务器…`。收尾退出码：Ctrl+C 与信号退出算 0，子进程异常退出的码会透传（Windows 强制结束报的 `4294967295` 之类归一成 1）。5 秒内还有进程没停，会如实写「已放弃等待」而不是假装成功。

**热更新边界**：

- 改 `web/src/**`：立即生效，不用重启。
- 改 `bangumi/src/**` 或 `packages/contract/src/**`：**不生效也不报错**，跑的是旧产物。重跑 `npm run dev` 即可——它会先重建过期产物，再起宿主与 Vite；跑着的进程不会热更。
- 改 `web/` 的构建配置（`vite.config.ts`）：Vite 会自己重启 dev server，看终端提示。

## 3. 桌面应用端

```powershell
npm run dev:app
```

**它是什么**：`desktop/` 是一个 Electron 外壳，只负责开窗口并加载 `dev.mjs` 已经起好的前端地址（开发时是 Vite 的 `http://127.0.0.1:5173/`）。页面、样式、接口、SSE、鉴权与热更新全部还是 `web/` 与 `bangumi/` 的那一套，桌面端**没有第二份界面**。`desktop/` 里是主进程入口 `main.js`、`shell/`（窗口外观、无边框标题栏、外链、启动加载页与加载失败页）、`preload.cjs`（窗口按钮与页面之间的桥）与 `package.json`（electron 依赖）。Windows 上实际执行的 `electron.exe` 来自仓库外运行时（见下文），`node_modules/electron` 只负责版本与下载。打包形态在宿主就绪前显示本地品牌加载页；启动失败或加载失败时显示可展开诊断详情的失败页，两种页面都不依赖 Web 产物或网络。

**窗口外观（Windows）**：没有系统标题栏（`frame: false`），页面铺满整个窗口；窗口边框保持系统默认（强调色）。最小化、最大化/还原与关闭按钮由 `shell/titlebar.js` 注入到页面右上角。按住窗口最顶部一条窄带（约 12px）、主区顶部约 36px 或侧栏顶行的空白处拖动窗口（`-webkit-app-region: drag`，即系统原生窗口拖动）；主区那条拖拽带高度常驻不变，对话内容从它下方开始，滚到任何位置都不会被挡住。

**边界**：

- 壳只接受本机回环地址（`127.0.0.1` / `localhost` / `[::1]`），不把任意网页当应用界面。
- 内容里的外链（作品页、图源等）交给系统浏览器打开，不会把站外页面塞进窗口；实现用 Electron 的 `shell.openExternal`（与 DSH 桌面端一致），由 `setWindowOpenHandler` 与 `will-navigate` 拦截。
- 窗口关闭即退出，宿主与 Vite 随之一并停止；按 `Ctrl+C` 走同一套收尾。
- 前端端口默认 5173、被占用时向后顺延，桌面窗口加载的是 Vite 实际打印的地址而不是固定的 5173；起窗口前会先真连一次，加载失败也会重试几次，仍不行才显示加载失败页。
- 排障快捷键：`F12` 或 `Ctrl+Shift+I` 打开 DevTools。

**三处与浏览器不同的启动设置**（已写进代码，一般不用管）：

- **代理与宿主同一条线路**：启动时按「环境变量 `HTTPS_PROXY`/`HTTP_PROXY` → Windows 系统代理 → 直连」给 Chromium 设置代理，再开窗口。图片、字体这些由渲染进程自己发的请求因此和宿主查询走同一出口；设置结果会打印一行 `[desktop] 代理：…`。

- **缓存不放系统用户目录**：Chromium 的用户数据写在仓库根的 `runtime/desktop`（已被 `.gitignore` 忽略）。部分机器的 `%APPDATA%` 对 Chromium 的沙箱文件访问返回「拒绝访问」，GPU 缓存建不起来会让 Electron 在 `ready` 之前以 `0xC0000005` 崩溃（本机 Windows 11 build 26300 实测）。要换位置用环境变量 `BGM_APP_DATA_DIR`。
- **沙箱默认开启**：页面只来自本机回环地址，渲染进程也拿不到 Node（`contextIsolation` + `nodeIntegration: false`），没有理由关掉它。启动前会检查当前进程与实际执行的 Electron 的完整性，Low 时拒绝启动并给出原因。`BGM_APP_SANDBOX=0` 只用于确认「是不是 Chromium 沙箱初始化失败」，不是长期方案。

**Windows 完整性标签与外部 Electron 运行时**

Codex、DSH 等 Windows 沙箱工具可能给工作目录设置可继承的 Low 完整性标签（`Mandatory Label\Low Mandatory Level:(OI)(CI)(NW)`）。Windows 启动进程时取「调用者」与「可执行文件」中较低的完整性级别，于是仓库内新下载或重装的 `electron.exe` 会继承 Low，Electron 在 `app.whenReady()` 之前静默退出：

- `npm run dev:app` 失败，退出码 `0x80000003`（STATUS_BREAKPOINT）或 `0xC0000005`；
- 没有任何 `[desktop]` 日志；
- 有时主进程正常，渲染进程反复崩溃；
- 关掉 Chromium 沙箱（`BGM_APP_SANDBOX=0`）能暂时恢复。

这不是业务代码问题，也不该靠每次手动改 ACL 解决。开发启动实际执行的 Electron 现在放在仓库外：

```
%LOCALAPPDATA%\bgm-assistant-v2\electron\
    <electron 版本>\
        win32-<arch>\
            electron.exe
            resources\
            locales\
            ...
```

- **准备时机**：`npm run setup` 与首次 `npm run dev:app` 都会按 `desktop/package.json` 里的 electron 版本自动准备；之后启动只校验，不重复下载或复制。
- **来源与校验**：用 Electron 官方的 `@electron/get` 下载（校验 `checksums.json` 的 SHA-256），用官方解压器展开完整 dist；不用硬链接，也不只搬 `electron.exe`。
- **版本管理**：升级 electron 依赖后按新版本另建目录；旧版本可以手动删除，不影响当前版本。
- **完整性校验**：准备与每次启动都会检查运行时目录、`electron.exe` 的完整性标签与文件清单（路径 + 大小）；外部运行时为 Low 会自动重建，仍为 Low 则拒绝启动并给出提示。
- **缓存**：下载缓存仍由 `@electron/get` 管理（通常是 `%LOCALAPPDATA%\electron\Cache`）；`npm run setup` 已下载过的 zip 会被复用。

**诊断与恢复**：

```powershell
npm run doctor
```

它只读检查：当前进程、仓库根与 `node_modules`/`electron/dist`、Electron 实际执行文件、外部运行时、userData 可写性与 Chromium 沙箱开关。仓库为 Low 但外部运行时正常时允许继续。异常时：

- 外部运行时缺失、损坏或版本不匹配：下次 `npm run dev:app` 会自动重建；也可以先删掉 `%LOCALAPPDATA%\bgm-assistant-v2\electron\<版本>` 再重跑。
- `%LOCALAPPDATA%` 本身被标成 Low：用环境变量 `BGM_ELECTRON_RUNTIME_DIR` 指到一个正常的仓库外目录（不要指向仓库内）。
- 当前进程为 Low：换普通终端或 Medium 完整性的工具会话；这是工具链的启动方式问题，项目无法在 Low 进程里修。
- userData 不可写：用 `BGM_APP_DATA_DIR` 指到可写目录。

**一次性权限修复（可选，通常不需要）**：外部运行时正常时，仓库保持 Low 也能开发；只有打包、或希望停止 Low 继承时才需要修仓库 ACL。它需要管理员权限，并会递归修改整个仓库的完整性标签，属于一次性环境操作，**不是项目长期方案**。先确认路径，再在管理员 PowerShell 里执行：

```powershell
$app = "E:\code2\bgm-assistant-v2"
icacls "$app" /setintegritylevel "(OI)(CI)M" /T /C /Q
```

只想让打包产物可用时，把路径换成 `desktop\dist-package\win-unpacked`。不要默认给当前用户递归完全控制；项目不提供自动改 ACL 的脚本，也不会自动提权。打包仍使用 `node_modules/electron/dist`（`electronDist`），外部运行时只服务开发启动。

**Electron 二进制下载失败**（首次 `npm run setup` 时常见）：下载地址默认在 GitHub，国内网络可先设置镜像再重跑：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
npm run setup
```

**打包 Windows 安装包**

```powershell
npm run package:app
# 只生成未打包目录，不生成安装器
npm run package:app -- --dir
```

打包会先重建三端产物，再把宿主、前端产物、契约包与宿主的生产依赖放进 `resources/runtime/host`，最后由 electron-builder 生成 NSIS 安装包。默认按当前用户安装、不要求管理员权限，安装时可以选择目录。

安装包只保留 Electron 的 `zh-CN`、`zh-TW`、`en-US` 三种语言资源；NSIS 安装器语言与 Web 界面不受影响。宿主运行目录只对 `bangumi/dist`、`packages/contract/dist` 和生产依赖的递归复制跳过调试映射、TypeScript 声明（含其映射）与 `*.tsbuildinfo`；`web/dist`、`package.json`、普通 `.ts`、未知 `.map`、运行 JS、清单、JSON、WASM、原生文件与许可证保留。开发启动不经过这层过滤，行为不变。

- 安装包：`desktop/dist-package/BangumiAssistant-Setup-<版本>.exe`
- 未打包目录：`desktop/dist-package/win-unpacked/`

安装包不依赖外部 Node：Electron 主进程复用自带的 Node（`ELECTRON_RUN_AS_NODE`）启动打包进去的宿主，取得宿主的临时访问地址后加载页面，并把这个地址交给导航守卫。关闭窗口或退出应用时会结束宿主进程。宿主运行目录保留 `bangumi/dist`、`web/dist`、`node_modules` 的相对布局，宿主的静态资源路径与契约解析不需要为打包另写一套。

安装形态的 Chromium 缓存使用 Electron 的 userData；Pi 的配置与密钥仍在 `%LOCALAPPDATA%\MyBangumiAssistant-Pi`。需要改 Chromium 数据目录时用 `BGM_APP_DATA_DIR`。打包产物仍可能继承仓库的 Low 完整性标签，导致无法执行；按上文的一次性权限修复处理，打包本身不需要修改仓库 ACL。

打包时 electron-builder 会下载 NSIS 等构建资源；从 GitHub 超时或失败时可先设置镜像再重跑：

```powershell
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run package:app
```
