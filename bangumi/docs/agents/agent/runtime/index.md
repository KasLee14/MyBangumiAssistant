# agent/runtime：运行时装配

> 覆盖 `bangumi/src/agent/runtime/` ｜ 核对 2026-11-29

## 功能介绍

把「一次运行时」与「每次会话」的装配顺序收敛成两个函数（`host.ts` 的 `createBangumiRuntime`），其余文件各管一段：提供方注入、Pi 服务、会话创建与可见工具、轮次收尾判定、请求期绑定、undici 传输。

运行时与扩展的关系是：运行时装 Pi 服务并挂扩展工厂；扩展给的是能力，运行时决定「本轮模型能看到哪些能力」。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/agent/runtime/host.ts` | `createBangumiRuntime`：两次装配的顺序与所有权 | 改装配顺序 |
| `bangumi/src/agent/runtime/provider.ts` | `withProviderFetch`：把宿主传输、内容解码、资源解析、脱敏、历史投影包在 Pi 原生 Provider 外 | 改一次模型请求怎么发出、怎么投影 |
| `bangumi/src/agent/runtime/services.ts` | 建隔离的设置，把扩展工厂接进 Pi 会话服务 | 改服务装配 |
| `bangumi/src/agent/runtime/session.ts` | 解析模型与思考级别、建会话、收敛初始可见工具 | 改初始可见工具、串行开关 |
| `bangumi/src/agent/runtime/turn.ts` | 轮次终结判定：整批工具全成功、属本轮、无未结案写入、非取消/排队 | 改「一轮什么时候算完成」 |
| `bangumi/src/agent/runtime/bindings.ts` | 每次请求前绑定展示装配器、资源解析器、组件目录、实际模型 | 加一个请求期依赖 |
| `bangumi/src/agent/runtime/transport.ts` | `createPiTransport`：复用代理快照的 undici fetch，支持运行时换线路 | 改传输 |
| `bangumi/src/agent/runtime/request-model.ts` | 把「本次请求实际使用的模型」记在上下文（WeakMap） | 展示工具要读实际模型时 |
| `bangumi/src/agent/runtime/types.ts` | 运行时装配类型，避免 session/turn/bindings 各写一份 | 加装配入参 |

## 规则

**1. 初始可见工具集不能替代能力白名单。**

- **规则**：`createAgentSessionFromServices` 的 `tools` 是**允许能力集合**（全部已注册工具），初始可见集只是其中一小部分；不能用初始可见集去填白名单。
- **为什么**：`session.ts` 的注释写明「工具能不能用由工具注册表决定（能力白名单 = 全部已注册工具），这里只决定初始对模型可见哪些」。
- **后果**：白名单写窄了，模型通过 `discover_bangumi_tools` 加载到的工具会被 Pi 永久排除——现象是「加载了但调用不存在」，很难从报错看出原因。

**2. 会话行为的赋值只在 `pi/session.ts`，判定留在本目录。**

- **规则**：`streamFunction`、`finishTurn`、`sequentialTools`、`initialActiveTools` 的赋值统一由 `installSessionOverrides` 完成；「这轮算不算完成」这类判定写在 `turn.ts`。
- **为什么**：`pi/session.ts` 要求「赋值动作只在这里发生，业务判定留在调用方」，这样「我们到底改了 Pi 的哪些行为」能一眼回答。
- **后果**：赋值散落到业务模块后，升级 Pi 无法判断影响面。

**3. 换线路不重建运行时。**

- **规则**：`transport.ts` 的 `update` 让同一个 dispatchers 闭包换代理，Pi 侧注入的 fetch 不用重建。
- **为什么**：重建运行时会丢掉会话与缓存，用户在设置里改一次代理等于重开会话。
- **后果**：重建后正在进行的回合与已发布正文前缀都会丢。

## 边界

不覆盖：对话循环、重试、工具协议解析（归 Pi）、正文发布（[output/presentation](../../output/presentation/index.md)）、恢复预算（[output/recovery](../../output/recovery/index.md)）。
