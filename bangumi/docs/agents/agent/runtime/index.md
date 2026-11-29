# agent/runtime：运行时装配

> 覆盖 `bangumi/src/utils/agent/runtime/` ｜ 核对 2026-11-29

## 功能介绍

把「一次运行时」与「每次会话」的装配顺序收敛成两个函数（`host.ts` 的 `createBangumiRuntime`），其余文件各管一段：提供方注入、Pi 服务、会话创建与可见工具、请求期模型登记、undici 传输。

运行时与扩展的关系是：运行时装 Pi 服务并挂扩展工厂；扩展给的是能力，运行时决定「本轮模型能看到哪些能力」。工具路由文案（`instructions`）由入口注入并随运行时入参下传，`services.ts` 用 `systemPrompt(instructions)` 拼出系统提示词——运行时同样不认识具体工具。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/runtime/host.ts` | `createBangumiRuntime`：每次建会话按「模型 → 设置 → 服务 → 会话」重新装配，模型运行时除外 | 改装配顺序 |
| `bangumi/src/utils/agent/runtime/provider.ts` | `withProviderFetch` / `openModelRuntime`：把宿主 HTTP 传输与终止错误脱敏包在 Pi 原生 Provider 外，重试交给 Pi 会话层（`maxRetries: 0`） | 改一次模型请求怎么发出 |
| `bangumi/src/utils/agent/runtime/services.ts` | `openSettings` / `openServices`：隔离设置、内联扩展工厂、不加载其它扩展与项目上下文、用 `systemPrompt(instructions)` 注入系统提示词 | 改服务装配 |
| `bangumi/src/utils/agent/runtime/session.ts` | 解析模型与思考级别、建会话、把初始可见工具集收敛成「全部已注册工具」、开串行执行 | 改初始可见工具、串行开关 |
| `bangumi/src/utils/agent/runtime/transport.ts` | `createPiTransport`：按目标 URL 从共用 `AutoProxyManager` 取 dispatcher 的 fetch | 改传输 |
| `bangumi/src/utils/agent/runtime/request-model.ts` | 把「本次请求实际使用的模型」记在上下文（WeakMap） | 需要在提供方包装里读实际模型时 |
| `bangumi/src/utils/agent/runtime/types.ts` | 运行时装配类型：从 Pi 推导的类型别名与 `BangumiRuntimeOptions`（含入口注入的 `instructions`） | 加装配入参 |

## 规则

**1. 能力白名单与初始可见集必须同源。**

- **规则**：`createAgentSessionFromServices` 的 `tools` 是**允许能力集合**（全部已注册工具），`installSessionOverrides` 的 `initialActiveTools` 也用同一份清单；不要用初始可见集去填白名单，也不要缩窄可见集。
- **为什么**：`session.ts` 的边界写明「工具能不能用由工具注册表决定（能力白名单 = 全部已注册工具），这里只决定可见哪些」。
- **后果**：白名单写窄了，模型调用已注册工具会被 Pi 永久排除——现象是「工具存在但调不到」，很难从报错看出原因。

**2. 模型运行时共享，只注入一次传输。**

- **规则**：首个运行时建 `ModelRuntime`，Web 新会话通过 `runtimeFor(..., modelRuntime)` 复用；`installProviderFetch` 用 `WeakMap` 记录已注入的 fetch，只有换 fetch 才重新注册 provider。
- **为什么**：重建会重读 `models.json` 与密钥，并丢掉已注入的传输；而 `fetch` 为 `undefined` 时 `get()` 也返回 `undefined`，所以必须带 `has()` 判定。
- **后果**：重复注册会让同一请求走两套 Provider 包装，诊断重复或传输丢失。

**3. 会话行为的赋值只在 `session.ts` 的 `installSessionOverrides`，判定留在本目录。**

- **规则**：`sequentialTools`、`initialActiveTools`、`streamFunction`、`finishTurn` 的赋值统一由 `session.ts` 的 `installSessionOverrides` 完成；「这轮算不算完成」这类判定写在调用方。
- **为什么**：赋值集中在一处，「我们到底改了 Pi 的哪些行为」才能一眼回答；分散赋值会让最终生效者取决于 import 顺序。
- **后果**：赋值散落到业务模块后，升级 Pi 无法判断影响面。

**4. 代理只有一个实例。**

- **规则**：`launcher/setup/network.ts` 的 `proxyManager()` 是进程级唯一 `AutoProxyManager`；Pi 传输与 `BangumiClient` 共用它。
- **为什么**：各建一份会让代理判定（环境变量 → Windows 系统代理 → 直连）分裂成两套行为，同一会话里数据域与模型请求走不同线路。
- **后果**：用户改了系统代理，只有一半请求生效，排障时看不出差异。

## 边界

不覆盖：对话循环、重试、工具协议解析（归 Pi）、工具实现（[bangumi](../../bangumi/index.md)）、Web 帧下发（[web](../../web/index.md)）。
