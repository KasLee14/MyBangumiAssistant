# agent/extension：Pi 扩展

> 覆盖 `bangumi/src/agent/extension/` ｜ 核对 2026-11-29

## 功能介绍

一次扩展的装配：建作用域，注册会话标题，再把 6 个只读工具交给 Pi。**工具的唯一入口是 `tools/registry.ts` 那张表**——组 id、中文标题、性质、名称清单、装配函数都在表里，启动期断言「表 = 装配结果」；`describeAgentTools()` 不构造运行时即可给自检与可视化用。

作用域 `scope.ts` 是这次装配内唯一的状态持有者：配置、一个 `BangumiClient` 与当前模型。它不注册任何工具。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/agent/extension/factory.ts` | 唯一装配入口，只表达顺序：建作用域 → 注册会话标题 → 注册工具 | 改注册顺序 |
| `bangumi/src/agent/extension/scope.ts` | 作用域：配置归一化、复用注入的客户端/代理、观察当前模型；自建客户端时在 `session_shutdown` 关闭 | 找一个能力的持有者 |
| `bangumi/src/agent/extension/config.ts` | `BangumiExtensionConfig`：`timeoutMs`、可注入的 `generateSessionTitle` / `client` / `proxyManager` | 加配置项 |
| `bangumi/src/agent/extension/prompt.ts` | `SYSTEM_PROMPT`：固定文案 + 数据域的 `BANGUMI_INSTRUCTIONS` | 改系统提示词 |
| `bangumi/src/agent/extension/tools/registry.ts` | **工具注册表**：唯一的 `bangumi-read` 组（6 个只读工具）、`describeAgentTools`、`registerAgentTools`、表与装配结果的启动期断言 | 加工具、调工具顺序 |
| `bangumi/src/agent/extension/tools/index.ts` | 工具子域唯一导出面 | 域外取工具清单 |
| `bangumi/src/agent/extension/tools/mcp-read.ts` | 只读工具装配：`bangumiToolBlueprint`（zod 契约转 JSON Schema、`exposure: 'direct'`、全量 `defaultActive`、串行执行）与 `buildBangumiTools`（加执行、错误转 `{ error }` 信封） | 改模型可见的只读工具 |

## 规则

**1. 新增或删除工具只改两处。**

- **规则**：先在 `bangumi/src/bangumi/tools.ts` 声明工具（名字、描述、zod 输入、`execute`），`registry.ts` 的表按 `BANGUMI_TOOLS` 自动跟随；只有新增一个**工具组**时才改 `registry.ts`。
- **为什么**：registry 的注释写明「本应用注册到 Pi 的全部工具，只在这里登记与装配」，并靠「表 = 装配结果」的启动期断言防止两边漂移。
- **后果**：绕过表直接注册，工具会在启动期断言或 `describeAgentTools()` 里消失，自检结果与实际能力不一致。

**2. 6 个工具必须全量对模型可见。**

- **规则**：`buildBangumiTools` 对每个工具设 `exposure: 'direct'` 与 `defaultActive: true`；不恢复按需发现，也不加发现工具。
- **为什么**：只读 6 工具的数量少到不需要发现层；取消发现后工具名与参数就是唯一的模型契约。
- **后果**：改回按需发现会让模型在首轮看不到工具，表现为「不知道能查什么」。

**3. 提示词只有一个来源。**

- **规则**：`SYSTEM_PROMPT` 由固定文案与 `BANGUMI_INSTRUCTIONS` 拼成；工具路由不在这里重复维护，改路由只改数据域的 `BANGUMI_INSTRUCTIONS`。
- **为什么**：`prompt.ts` 的边界写明「只放文案；工具路由来自 BANGUMI_INSTRUCTIONS」。
- **后果**：两处各写一份路由，改工具参数后提示词给出旧用法。

## 边界

不覆盖：工具实现与业务判定（在 [bangumi](../../bangumi/index.md)）、模型请求与初始可见工具集（在 [agent/runtime](../runtime/index.md)）、Pi 的会话对象替换（在 [agent/runtime/session.ts](../runtime/index.md)）。

工具目录页复用 `bangumiToolBlueprint` 的同一份参数与注册配置，不另写工具投影；改工具声明后目录自动跟随。
