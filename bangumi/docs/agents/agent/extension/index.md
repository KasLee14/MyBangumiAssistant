# agent/extension：Pi 扩展

> 覆盖 `bangumi/src/utils/agent/extension/` ｜ 核对 2026-11-30

## 功能介绍

一次扩展的装配：建作用域，注册会话标题，再把工具注册交给入口注入的函数。**这一层没有工具清单**——`config.installTools` 由 `src/launcherMain.ts` 注入，扩展只负责「什么时候调」。

作用域 `scope.ts` 是这次装配内唯一的状态持有者：配置、一个 `BangumiClient` 与当前模型。它不注册任何工具。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/agent/extension/factory.ts` | 唯一装配入口，只表达顺序：建作用域 → 注册会话标题 → 调 `installTools` | 改注册顺序 |
| `bangumi/src/utils/agent/extension/scope.ts` | 作用域：配置归一化、复用注入的客户端/代理、观察当前模型；自建客户端时在 `session_shutdown` 关闭 | 找一个能力的持有者 |
| `bangumi/src/utils/agent/extension/config.ts` | `BangumiExtensionConfig`：`timeoutMs`、必填的 `installTools`、可注入的 `generateSessionTitle` / `client` / `proxyManager` | 加入口注入项 |
| `bangumi/src/utils/agent/extension/prompt.ts` | `systemPrompt(instructions)`：固定文案 + 注入的工具路由文案 | 改系统提示词 |
| `bangumi/src/utils/agent/extension/index.ts` | 子域唯一导出面 | 域外取扩展工厂 |

## 规则

**1. 工具清单不得出现在这一层。**

- **规则**：不 import `src/tools`，不写工具名表；注册的唯一通道是 `config.installTools(pi, scope.client)`。
- **为什么**：工具面是维护入口，底层一旦持有清单就从「注入」退回「发现」，改工具又要在深链里找。
- **后果**：触发 `check-structure.mjs` 的反向依赖断言；工具面与装配层重新耦合。

**2. 提示词只有一个来源，路由文案靠注入。**

- **规则**：`systemPrompt(instructions)` 只放固定文案与语气；工具路由来自 `src/tools/lib/instructions.ts`，由 `launcherMain` 注入。
- **为什么**：两处各写一份路由，改工具参数后提示词会给出旧用法。
- **后果**：模型按过期路由调用，返回 `INVALID_INPUT`。

**3. 6 个工具必须全量对模型可见。**

- **规则**：`src/tools/lib/blueprint.ts` 对每个工具设 `exposure: 'direct'` 与 `defaultActive: true`；不恢复按需发现，也不加发现工具。
- **为什么**：只读 6 工具的数量少到不需要发现层；取消发现后工具名与参数就是唯一的模型契约。
- **后果**：改回按需发现会让模型在首轮看不到工具，表现为「不知道能查什么」。

## 边界

不覆盖：工具契约与实现（在 [tools](../../tools/index.md)）、工具面到 Pi 的投影（在 `src/tools/lib/blueprint.ts`）、模型请求与初始可见工具集（在 [agent/runtime](../runtime/index.md)）。
