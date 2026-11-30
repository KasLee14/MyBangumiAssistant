# launcher：进程启动与参数

> 覆盖 `bangumi/src/launcherMain.ts` 与 `bangumi/src/utils/launcher/` ｜ 核对 2026-11-30

## 功能介绍

进程启动分成两层。`bangumi/src/main.ts` 只做引导：先静态引入 `preparePiEnvironment` 定住 Pi 的模块级缓存目录，之后才动态 import 入口（不能提前，`isolation.ts` 不得 import 任何 Pi 模块）。`bangumi/src/launcherMain.ts` 是唯一注入点，把工具清单与整段系统提示词交给 `utils/launcher/` 的 `runHost`。

`runHost` 只留六步：`parseLauncherArgs` → `reportInfo` → `buildToolCatalog` → `installToolCatalog` → `assembleHost` → `runEntry`（`finally` 里 `close`）。`buildToolCatalog` 把注入的清单投影成目录，只算一次，过程区呈现与 `/api/tools` 共用同一份。

真正跑对话循环的是 Pi；入口只剩三种：`web` 子命令、Pi 原生单次输出（`--print` / `--mode json`）与 RPC（`--mode rpc`）；`--list-models` 打完清单就结束。终端交互模式（TUI）已经移除。

代理没有启动参数：`setup/network.ts` 建一个进程级 `AutoProxyManager`，按「环境变量 → Windows 系统代理 → 直连」自动发现，Pi 模型请求与 Bangumi 数据域共用它。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/main.ts` | 进程入口：环境隔离 + 动态 import 入口；`package.json` 的 `bin` 指向 `dist/src/main.js` | 改进程引导、隔离时机 |
| `bangumi/src/launcherMain.ts` | **唯一注入点**：签名是 `launcherMain(argv, systemPrompt = BANGUMI_SYSTEM_PROMPT)`，把 `tools`（`BANGUMI_TOOLS`）与整段 `systemPrompt` 交给 `runHost`；注册定义与工具目录都由清单投影 | 换工具集、换系统提示词、改注入内容 |
| `bangumi/src/utils/launcher/index.ts` | `runHost`：六步编排与释放 | 改启动顺序 |
| `bangumi/src/utils/launcher/host.ts` | `HostContext` / `LauncherHost`：进程级产物一次装齐（含注入的 `capability` 与投影出的 `catalog`）与释放顺序 | 改设施所有权 |
| `bangumi/src/utils/launcher/tool-catalog.ts` | 工具目录投影：`buildToolCatalog` 把注入的声明清单按 `presentation.group` 投影成查询/展示两组，`toolCatalogView` 再转成 `/api/tools` 的只读视图 | 改工具页展示字段或分组 |
| `bangumi/src/utils/launcher/entry.ts` | `reportInfo`（`--help` / `--version`）与入口条件判定（缺消息时 `MESSAGE_REQUIRED`） | 判断某参数会让进程走哪条入口 |
| `bangumi/src/utils/launcher/types.ts` | `LauncherOptions` / `WebOptions` | 加启动参数的类型 |
| `bangumi/src/utils/launcher/args/specs.ts` | 选项清单、默认端口 8787、透传给 Pi 的名单、本应用消费的两个带值选项（`--data-dir`、`--timeout`） | 加一个选项的第一步 |
| `bangumi/src/utils/launcher/args/parse.ts` | 扫描并消费本应用选项与 `web` 子命令的 `--port` / `--no-open`，其余原样给 Pi；未支持参数直接报错 | 改解析规则 |
| `bangumi/src/utils/launcher/args/values.ts` | `isTimeoutMs`（1000～300000）/ `isPortNumber`（1～65535）的合法区间 | 改阈值 |
| `bangumi/src/utils/launcher/args/help.ts` | `--help` 全文（含代理自动发现一句） | 改帮助文案 |
| `bangumi/src/utils/launcher/setup/paths.ts` | 数据目录推导与创建（副作用唯一处） | 改目录布局 |
| `bangumi/src/utils/launcher/setup/isolation.ts` | `preparePiEnvironment`：写 `PI_CODING_AGENT_DIR` 与 `PI_OFFLINE` | 改隔离目录、`--data-dir` |
| `bangumi/src/utils/launcher/setup/session.ts` | 四种会话打开方式（指定 / 内存 / 最近 / 新建），全由 Pi 决定 | 改 resume/continue 的选择 |
| `bangumi/src/utils/launcher/setup/network.ts` | `proxyManager()`：进程级唯一 `AutoProxyManager`；`openTransport()`：注入 Pi 的 fetch | 改代理发现、传输装配 |
| `bangumi/src/utils/launcher/setup/index.ts` | 装配子目录出口 | 域外取装配函数 |
| `bangumi/src/utils/launcher/run/index.ts` | 建首个运行时，再按入口分派 | 加一个新子命令 |
| `bangumi/src/utils/launcher/run/runtime.ts` | `runtimeFor` / `startRuntime` / `printModels`：首会话与 Web 新建会话共用的唯一工厂；把 `capability.tools` 转成扩展配置与运行时入参 | 改运行时构造差异 |
| `bangumi/src/utils/launcher/run/pi.ts` | Pi 原生入口：rpc 与单次输出（text / json） | 改 Pi 侧启动 |
| `bangumi/src/utils/launcher/run/web.ts` | Web 入口：多会话登记 + 回环 HTTP/SSE；起终端前用 `ctx.catalog` 生成工具目录 | 改 Web 启动 |

## 规则

**1. 工具只从 `launcherMain` 注入，编排层只透传。**

- **规则**：`runHost(argv, capability)` 的 `capability` 只有两项——`tools`（声明清单）与 `systemPrompt`（完整系统提示词），由入口构造，一路放进 `HostContext`、扩展配置、运行时入参与工具目录投影；`utils/launcher/` 不 import `src/tools` 与 `src/prompt`，也不判断「有哪些工具」「提示词是什么」。目录的唯一分组文案固定在 `tool-catalog.ts`，不随工具增减变化。
- **为什么**：入口是唯一读起来像「这个应用有什么能力」的地方；编排层一旦自己知道工具，注入就退化成发现。目录若再要入口传一份，就等于维护两处清单，改工具要看两个文件。
- **后果**：`utils/` 反向依赖工具面后，注入退化成发现，环也回到编排层；目录再手写一份则两处必然漂移。

**2. 新增一个启动选项要三处同时改。**

- **规则**：`args/specs.ts`（清单与默认值）、`args/parse.ts`（消费或透传）、`args/help.ts`（文案）；有区间校验的再进 `args/values.ts`，类型进 `types.ts`。
- **为什么**：`specs.ts` 的注释写明「标识与取值规则集中在这里，扫描逻辑在 parse.ts」，`values.ts` 写明「阈值只写一份，避免解析与帮助文案漂移」。
- **后果**：只加解析不加帮助，用户看不到这个选项；只加帮助不加解析，它会被当成未支持参数直接报错。

**3. 目录与网络的副作用只在 `setup/` 发生。**

- **规则**：`mkdirSync`、代理发现、会话打开、传输装配都放 `setup/`；`index.ts` 只编排。
- **为什么**：`paths.ts` 的注释是「目录副作用只在这个文件发生」；启动顺序错一步，Pi 就会拿到未初始化的路径。
- **后果**：副作用散到编排层后，释放顺序无法推演，退出时会留下半开的连接或半建的目录。

**4. 代理不提供手动开关。**

- **规则**：不新增手动代理参数；线路由 `AutoProxyManager` 按「环境变量 → Windows 系统代理 / ProxyOverride → 直连」决定，`--help` 里只写这一句。
- **为什么**：同一条判定同时服务数据域与模型请求；两个手动开关会让两者各走一套线路。
- **后果**：新增手动开关就等于再造一套代理状态，模型请求与数据请求可能分裂。

**5. 入口只有三种，不再有终端交互。**

- **规则**：`resolveEntry` 在既没有 `web`、也不是 rpc / list-models、还没有消息时抛 `MESSAGE_REQUIRED`；不给终端交互留后门。
- **为什么**：终端交互模式已按产品口径移除，留下入口会让用户以为还能用。
- **后果**：空消息进入 print 模式会跑一轮什么也不做的会话。

## 边界

不覆盖：对话循环、工具协议、会话落盘（都在 Pi）；运行时装配细节在 [agent/runtime](../agent/runtime/index.md)；Web 服务的连接与帧在 [web](../web/index.md)。
