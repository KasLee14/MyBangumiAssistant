# output/provider：提供方请求与输出

> 覆盖 `bangumi/src/output/provider/` ｜ 核对 2026-11-29

## 功能介绍

**「这一次请求要不要用应用自己的输出协议」**的判定与实现。

- `provider-options.ts`：`shouldUseMixedContent(model, context)` 只读**有效系统提示词**里的 `CONTENT_OUTPUT_SYSTEM_MARKER`（`[bangumi-provider-content-v2]`）；它同时决定要不要把组件 schema 下发成严格 schema（`strictProviderSchema` / `providerSchemaForComponents`）。
- `provider-content.ts`：混合内容的规范化与一份 `OutputAdjustment` 审计（`ignored_envelope_field` / `host_owned_pending` / `derived_next_type`）。
- `provider-output.ts`：流式输出的装载、增量解码与容量守卫。

启用协议时，模型输出是「文本 + 组件」的混合内容；不启用时是原生文字。两者走同一条流式管线，靠 marker 区分。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/output/provider/provider-options.ts` | `shouldUseMixedContent`、严格 schema 组装、DeepSeek 回放纠正的挂点 | 改「何时启用协议」 |
| `bangumi/src/output/provider/provider-content.ts` | `normalizeProviderContent` / `projectProviderComponentProps` / `PROVIDER_CONTENT_SCHEMA` | 改规范化与投影 |
| `bangumi/src/output/provider/provider-output.ts` | 流式装配、增量解码、`MAX_CONTENT_BYTES` / `MAX_CONTENT_PARTS` 守卫 | 改流式处理 |

## 规则

**1. 只用有效系统提示词判定，不看用户消息或工具结果。**

- **规则**：`shouldUseMixedContent` 读的是 `activeSystemPrompt(context)`，不读 `context.messages` 里的用户内容；用户或工具结果不能启用应用输出协议。
- **为什么**：否则一段包含 marker 的用户输入就能把会话切到「必须产出组件」的模式。
- **后果**：注入一段 marker 即可让模型按组件协议输出，绕过正常判定。

**2. 请求侧 schema 与校验侧 schema 同源。**

- **规则**：`strictProviderSchema` / `providerSchemaForComponents` 从 `content-schema.ts` 的 `COMPONENT_PAYLOAD_SCHEMAS` 派生；严格能力由 `support/provider-tool-arguments.ts` 按提供方能力判定。
- **为什么**：请求下发一套、校验另一套，模型会按 A 生成然后被 B 拒绝。
- **后果**：模型反复「格式错误」，每次重试都撞同一处不一致。

**3. 规范化审计要留下，不要静默修正。**

- **规则**：`OutputAdjustment` 记录每一次忽略信封字段、宿主接管 pending、派生 `nextType`。
- **为什么**：静默修正会让「模型到底输出了什么」无从复原；审计是排查误判的唯一线索。
- **后果**：出现「用户说没让改，但结果被改了」时无法定位是模型还是宿主。

## 边界

不覆盖：内容块 schema 本体（[content](../content/index.md)）、恢复与续写（[recovery](../recovery/index.md)）、模型历史投影（[model](../model/index.md)）、HTTP 传输（`agent/runtime/transport.ts`）。
