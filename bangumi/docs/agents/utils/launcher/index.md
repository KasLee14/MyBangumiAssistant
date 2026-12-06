# launcher：宿主编排

> 覆盖 `bangumi/src/main.ts`、`bangumi/src/launcherMain.ts` 与 `bangumi/src/utils/launcher/` ｜ 核对 2026-11-30

## 功能介绍

进程启动分成两层。`main.ts` 只做引导：先静态引入 `preparePiEnvironment` 定住 Pi 的模块级缓存目录，之后才动态 import 入口（不能提前，`setup/isolation.ts` 不得 import 任何 Pi 模块）。`launcherMain.ts` 是唯一注入点，把工具清单与整段系统提示词交给 `utils/launcher/index.ts` 的 `runHost`。

`runHost` 只留六步：`parseLauncherArgs` → `reportInfo` → `buildToolCatalog` → `installToolCatalog` → `assembleHost` → `runEntry`（`finally` 里 `close`）。工具目录只投影一次，过程区呈现与 `/api/tools` 共用同一份。

真正跑对话循环的是 Pi；入口只有三种：`web` 子命令、Pi 原生单次输出（`--print` / `--mode json`）与 RPC（`--mode rpc`），`--list-models` 打完清单就结束。终端交互模式（TUI）已移除。代理没有启动参数：`setup/network.ts` 建一个进程级 `AutoProxyManager`，按「环境变量 → Windows 系统代理 → 直连」自动发现。

## 读法

1. 改「参数怎么解析」→ `args/specs.ts` 的清单 + `args/parse.ts` 的扫描；改区间阈值看 `args/values.ts`，改帮助看 `args/help.ts`。
2. 改「数据目录、隔离、会话打开、代理」→ `setup/`；副作用只在这里发生。
3. 改「哪条入口跑什么」→ `entry.ts` 的 `resolveEntry` 与 `run/` 的三个分派文件。
4. 改「一次运行里装了什么」→ `host.ts` 的 `HostContext` / `LauncherHost`。
5. 改「工具目录与工具页展示」→ `tool-catalog.ts`。
6. 判断某参数会让进程走哪条入口，先读 `entry.ts`，不要从 `run/` 反推。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/main.ts` | 进程引导：环境隔离 + 动态 import 入口；`package.json` 的 `bin` 指向 `dist/src/main.js` | 改进程引导、隔离时机 |
| `bangumi/src/launcherMain.ts` | **唯一注入点**：`launcherMain(argv, systemPrompt = BANGUMI_SYSTEM_PROMPT)`，先对账工具结果与 `RESULT_SPECS`、再由 `buildToolPrompts` 对账工具清单与契约清单并校验示例，然后把 `BANGUMI_TOOLS`、整段提示词、系统段原文、渲染后的工具契约、调用约定与动态段交给 `runHost` | 换工具集、换系统提示词、换工具契约 |
| `bangumi/src/utils/launcher/index.ts` | `runHost`：六步编排与 `finally` 释放 | 改启动顺序 |
| `bangumi/src/utils/launcher/host.ts` | `HostContext` / `LauncherHost`：进程级产物一次装齐（含注入的 `capability` 与投影出的 `catalog`）与释放顺序 | 改设施所有权 |
| `bangumi/src/utils/launcher/tool-catalog.ts` | 工具目录投影：`buildToolCatalog` 只组一个查询组（展示组随 11 张卡片一并删除），`toolCatalogView` 转成 `/api/tools` 的只读视图（查询工具带 `api` 字段） | 改工具页展示字段或分组 |
| `bangumi/src/utils/launcher/prompt-catalog.ts` | 提示词目录投影：`promptCatalogView` 把入口注入的系统段、工具契约（含 `readings` / `example` 槽位）与动态段转成 `/api/prompts` 的只读视图 | 改配置页展示字段 |
| `bangumi/src/utils/launcher/entry.ts` | `reportInfo`（`--help` / `--version`）与 `resolveEntry`（缺消息时 `MESSAGE_REQUIRED`） | 判断某参数走哪条入口 |
| `bangumi/src/utils/launcher/types.ts` | `LauncherOptions` / `WebOptions` | 加启动参数的类型 |
| `bangumi/src/utils/launcher/args/specs.ts` | 选项清单、默认端口 8787、透传给 Pi 的名单、本应用消费的带值选项 | 加一个选项的第一步 |
| `bangumi/src/utils/launcher/args/parse.ts` | 扫描并消费本应用选项与 `web` 的 `--port` / `--no-open`，其余原样给 Pi；未支持参数直接报错 | 改解析规则 |
| `bangumi/src/utils/launcher/args/values.ts` | `isTimeoutMs`（1000～300000）/ `isPortNumber`（1～65535）的合法区间 | 改阈值 |
| `bangumi/src/utils/launcher/args/help.ts` | `--help` 全文（含代理自动发现一句） | 改帮助文案 |
| `bangumi/src/utils/launcher/args/index.ts` | 参数子目录出口：解析、帮助与默认值 | 域外取解析函数 |
| `bangumi/src/utils/launcher/setup/paths.ts` | 数据目录推导与创建（目录副作用唯一处） | 改目录布局 |
| `bangumi/src/utils/launcher/setup/isolation.ts` | `preparePiEnvironment`：写 `PI_CODING_AGENT_DIR` 与 `PI_OFFLINE` | 改隔离目录、`--data-dir` |
| `bangumi/src/utils/launcher/setup/session.ts` | 四种会话打开方式（指定 / 内存 / 最近 / 新建），全由 Pi 决定 | 改 resume/continue 的选择 |
| `bangumi/src/utils/launcher/setup/network.ts` | `proxyManager()`：进程级唯一 `AutoProxyManager`；`openTransport()`：注入 Pi 的 fetch | 改代理发现、传输装配 |
| `bangumi/src/utils/launcher/setup/index.ts` | 装配子目录出口：目录、隔离、会话与网络 | 域外取装配函数 |
| `bangumi/src/utils/launcher/run/index.ts` | 建首个运行时，再按入口分派（list-models 早退 / web / Pi 原生） | 加一个新子命令 |
| `bangumi/src/utils/launcher/run/runtime.ts` | `runtimeFor` / `startRuntime` / `printModels`：首会话与 Web 新建会话共用的唯一工厂 | 改运行时构造差异 |
| `bangumi/src/utils/launcher/run/pi.ts` | Pi 原生入口：rpc 与单次输出（text / json） | 改 Pi 侧启动 |
| `bangumi/src/utils/launcher/run/web.ts` | Web 入口：多会话登记 + 回环 HTTP/SSE | 改 Web 启动 |

## 规范

**1. 工具只从 `launcherMain` 注入，编排层只透传。**

- **规则**：`runHost(argv, capability)` 的 `capability` 只有六项——`tools`、`systemPrompt`、`promptSections`、`toolPrompts`、`toolContracts` 与 `promptNotes`，一路放进 `HostContext`、扩展配置、运行时入参与工具目录投影；`utils/launcher/` 不 import `src/tools` 与 `src/prompt`，也不判断「有哪些工具」。
- **为什么**：入口是唯一读起来像「这个应用有什么能力」的地方；编排层一旦自己知道工具，注入就退化成发现，改工具要看两个文件。

**2. 新增一个启动选项要三处同时改。**

- **规则**：`args/specs.ts`（清单与默认值）、`args/parse.ts`（消费或透传）、`args/help.ts`（文案）；有区间校验的再进 `args/values.ts`，类型进 `types.ts`。
- **为什么**：只加解析不加帮助，用户看不到这个选项；只加帮助不加解析，它会被当成未支持参数直接报错。

**3. 目录与网络的副作用只在 `setup/` 发生。**

- **规则**：`mkdirSync`、代理发现、会话打开、传输装配都放 `setup/`；`index.ts` 只编排。
- **为什么**：启动顺序错一步，Pi 就会拿到未初始化的路径；副作用散到编排层后，释放顺序无法推演。

**4. 入口只有三种，不再有终端交互。**

- **规则**：`resolveEntry` 在既没有 `web`、也不是 rpc / list-models、还没有消息时抛 `MESSAGE_REQUIRED`；不给终端交互留后门。
- **为什么**：终端交互模式已按产品口径移除，留下入口会让用户以为还能用；空消息进入 print 模式会跑一轮什么也不做的会话。

**5. 代理不提供手动开关。**

- **规则**：不新增手动代理参数；线路由 `AutoProxyManager` 按「环境变量 → Windows 系统代理 / ProxyOverride → 直连」决定，`--help` 里只写这一句。
- **为什么**：同一条判定同时服务数据域与模型请求；两个手动开关会让两者各走一套线路。

**6. 释放只在 `finally` 里由句柄负责。**

- **规则**：`runHost` 用 `await runEntry(host)` 等运行结束，`finally` 里 `await host.close()`；`run/pi.ts` 的 `ownDisposal` 必须在 `runPrintMode` 之前触发。
- **为什么**：print 模式会自行释放运行时，外层再释放一次就是重复 dispose；不在 `finally` 释放则异常路径会留下半开的连接。

## 边界

不覆盖：对话循环、工具协议、会话落盘（都在 Pi）；运行时装配细节（[agent](../agent/index.md)）；Web 服务的连接与帧（[web](../web/index.md)）；工具实现（[tools](../../tools/index.md)）。
