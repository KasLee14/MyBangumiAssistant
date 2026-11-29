# launcher：进程启动与参数

> 覆盖 `bangumi/src/launcher/` ｜ 核对 2026-11-29

## 功能介绍

进程启动的唯一编排层。`bangumi/src/main.ts` 先静态引入 `preparePiEnvironment` 定住 Pi 的模块级缓存目录，之后才动态 import 启动器（不能提前，`scripts/check-structure.mjs` 禁止 `isolation.ts` import 任何 Pi 模块）。`launcherMain` 只留五步：`parseLauncherArgs` → `reportInfo` → `assembleHost` → `runEntry` → `finally close`。

真正跑对话循环的是 Pi；`run/` 只做入口分派（交互 / print / json / rpc / list-models / web / trace-analyze）。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/main.ts` | 唯一 bin 入口，`package.json` 的 `bin` 指向 `dist/src/main.js` | 改进程入口、异常输出 |
| `bangumi/src/launcher/index.ts` | 五步编排与释放 | 改启动顺序 |
| `bangumi/src/launcher/host.ts` | `HostContext` / `LauncherHost`：进程级产物一次装齐与释放顺序 | 改设施所有权 |
| `bangumi/src/launcher/entry.ts` | 入口形态判定（Pi 交互 / print / JSON / RPC / Web） | 判断某参数会让进程走哪条入口 |
| `bangumi/src/launcher/types.ts` | `LauncherOptions` / `WebOptions` | 加启动参数的类型 |
| `bangumi/src/launcher/args/specs.ts` | 选项清单、默认端口、透传给 Pi 的名单 | 加一个选项的第一步 |
| `bangumi/src/launcher/args/parse.ts` | 扫描并消费本应用选项，其余原样给 Pi | 改解析规则 |
| `bangumi/src/launcher/args/values.ts` | `isTimeoutMs` / `isPortNumber` 的合法区间 | 改阈值 |
| `bangumi/src/launcher/args/help.ts` | `--help` 全文 | 改帮助文案 |
| `bangumi/src/launcher/setup/paths.ts` | 数据目录推导与创建（副作用唯一处） | 改目录布局 |
| `bangumi/src/launcher/setup/isolation.ts` | `preparePiEnvironment`：写 `PI_CODING_AGENT_DIR` 与 `PI_OFFLINE` | 改隔离目录、`--data-dir` |
| `bangumi/src/launcher/setup/session.ts` | 四种会话打开方式，全由 Pi 决定 | 改 resume/continue 的选择 |
| `bangumi/src/launcher/setup/network.ts` | 代理发现与 fetch 传输：启动定一次，运行中可切换 | 改代理优先级 |
| `bangumi/src/launcher/setup/facilities.ts` | 交互通道、账户队列、写入额度与事实账本 | 改进程级设施 |
| `bangumi/src/launcher/run/index.ts` | 建首个运行时，再按入口分派 | 加一个新子命令 |
| `bangumi/src/launcher/run/runtime.ts` | `runtimeFor`：首会话与 Web 新建会话共用的唯一工厂 | 改运行时构造差异 |
| `bangumi/src/launcher/run/pi.ts` | Pi 原生入口：rpc / 交互 / 单次输出 | 改 Pi 侧启动 |
| `bangumi/src/launcher/run/web.ts` | Web 入口：多会话登记 + 回环 HTTP/SSE | 改 Web 启动 |

## 规则

**1. 新增一个启动选项要三处同时改。**

- **规则**：`args/specs.ts`（清单与默认值）、`args/parse.ts`（消费或透传）、`args/help.ts`（文案）；有区间校验的再进 `args/values.ts`，类型进 `types.ts`。
- **为什么**：`specs.ts` 的注释写明「标识与取值规则集中在这里，扫描逻辑在 parse.ts」，`values.ts` 写明「阈值只写一份，避免解析与帮助文案漂移」。
- **后果**：只加解析不加帮助，用户看不到这个选项；只加帮助不加解析，它会被当成 Pi 的参数静默吞掉。

**2. 目录与网络的副作用只在 `setup/` 发生。**

- **规则**：`mkdirSync`、代理发现、会话打开、设施创建都放 `setup/`；`index.ts` 只编排。
- **为什么**：`paths.ts` 的注释是「目录副作用只在这个文件发生」；启动顺序错一步，Pi 就会拿到未初始化的路径。
- **后果**：副作用散到编排层后，释放顺序无法推演，退出时会留下半开的连接或半建的目录。

## 边界

不覆盖：对话循环、工具协议、会话落盘（都在 Pi）；运行时装配细节在 [agent/runtime](../agent/runtime/index.md)；Web 服务的连接与帧在 [web](../web/index.md)。
