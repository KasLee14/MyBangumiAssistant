# agent/extension：Pi 扩展

> 覆盖 `bangumi/src/utils/agent/extension/` ｜ 核对 2026-11-30

## 功能介绍

一次扩展的装配：建作用域，注册会话标题，再把入口注入的工具清单逐个投影成 Pi 定义装进 Pi。**这一层不持有清单本身**——`config.tools` 由 `src/launcherMain.ts` 注入，扩展只负责「什么时候装」。

作用域 `scope.ts` 是这次装配内唯一的状态持有者：配置、一个 `BangumiClient` 与当前模型。它不注册任何工具。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/extension/factory.ts` | 唯一装配入口，只表达顺序：建作用域 → 注册会话标题 → 按 `config.tools` 逐个 `registerTool` | 改注册顺序 |
| `bangumi/src/utils/agent/extension/blueprint.ts` | 工具声明 → Pi `ToolDefinition`：zod 转 JSON Schema、`exposure: 'direct'`、参数校验与错误信封；`toolBlueprint` 另供目录页取注册形状 | 改模型可见形状 |
| `bangumi/src/utils/agent/extension/scope.ts` | 作用域：配置归一化、复用注入的客户端/代理、观察当前模型；自建客户端时在 `session_shutdown` 关闭 | 找一个能力的持有者 |
| `bangumi/src/utils/agent/extension/config.ts` | `BangumiExtensionConfig`：`timeoutMs`、必填的 `tools`、可注入的 `generateSessionTitle` / `client` / `proxyManager` | 加入口注入项 |
| `bangumi/src/utils/agent/extension/index.ts` | 子域唯一导出面 | 域外取扩展工厂与工具投影 |

## 规则

**1. 工具清单不得出现在这一层。**

- **规则**：不 import `src/tools`，不写工具名表；注册的唯一通道是 `config.tools` 经 `blueprint.ts` 投影后交给 `pi.registerTool`。
- **为什么**：工具面是维护入口，底层一旦持有清单就从「注入」退回「发现」，改工具又要在深链里找。
- **后果**：工具面与装配层重新耦合，工具又回到深链里。

**2. 扩展不持有提示词，系统提示词由入口整段注入。**

- **规则**：这一层只在 `factory.ts` 里注册工具与命令；模型收到的整段系统提示词由 `src/prompt/` 拼好、经 `launcherMain` 注入，运行时在 `runtime/services.ts` 原样交给 Pi。扩展内不写人设、不拼路由。
- **为什么**：提示词一处写、一处拼，改文案不必进装配层；扩展再写一份就成了第三个来源。
- **后果**：模型收到两套说法（或旧工具名），且改工具参数时提示词不会跟着变。

**3. 全部 18 个工具必须全量对模型可见。**

- **规则**：`blueprint.ts` 对每个工具设 `exposure: 'direct'` 与 `defaultActive: true`；6 个查询工具与 12 个展示工具都全量可见，不恢复按需发现，也不加发现工具。
- **为什么**：工具名与参数是唯一模型契约；展示工具的场景靠 description 首句区分，不需要发现层。
- **后果**：改回按需发现会让模型在首轮看不到工具，表现为「不知道能查什么」或「不知道能展示什么」。

## 边界

不覆盖：工具契约与实现（在 [tools](../../tools/index.md)）、模型请求与初始可见工具集（在 [agent/runtime](../runtime/index.md)）、工具目录页的分组与视图（在 [launcher](../../launcher/index.md)）。
