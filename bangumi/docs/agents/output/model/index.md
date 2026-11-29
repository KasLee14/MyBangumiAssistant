# output/model：模型侧历史投影

> 覆盖 `bangumi/src/output/model/` ｜ 核对 2026-11-29

## 功能介绍

**只改「发给模型的请求」，不改原 JSONL、trace 与 canonical 正文。** 三件事：

- `presentation-history.ts`（381 行）：把「展示类工具调用 + 结果」成对归并，在原可见来源处保留一份文字、组件身份、顺序与追问所需事实；带思考签名的调用组保守保留原位。
- `model-context.ts`：`transformMessages` 的宿主入口，装配历史投影选项。
- `deepseek-responses-replay.ts`：只在同一旧恢复消息的签名与既有 reasoning item 完全一致时，纠正宿主前缀顺序。

它的存在理由是上下文预算：一次会话里大量 `render_*` 调用对模型没有再用价值，但删掉就会破坏工具调用/结果配对。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/output/model/presentation-history.ts` | 归并规则、`PresentationHistoryToolRole`、`HISTORY_REFERENCE_NOTE_PREFIX`、来源指纹 | 改历史归并 |
| `bangumi/src/output/model/model-context.ts` | `bindPresentationHistory` / `transformMessages` 装配 | 改请求期挂载 |
| `bangumi/src/output/model/deepseek-responses-replay.ts` | `orderDeepSeekRecoveryReasoning` | 改 Responses 回放 |

## 规则

**1. 成对归并，绝不删半对。**

- **规则**：只归并「无签名绑定、完整可见、已完成」的展示 `toolCall` 与对应 `toolResult`；业务读取、写入与具体错误证据保持原样；历史引用标明不可重用。
- **为什么**：删掉一半会留下畸形调用样本，模型会模仿它生成缺字段的调用。
- **后果**：后续请求里出现「必填参数缺失」的单边调用，错误归因到模型不稳定。

**2. 绑定签名的思考调用保守保留原位。**

- **规则**：带 `thoughtSignature` 或 Responses reasoning 绑定的调用组不动；摘要只引用已有文字，不复制。
- **为什么**：签名与消息顺序绑定，挪动会让上游拒绝或让思考内容错位。
- **后果**：请求被上游拒绝，或思考内容被拼到另一条消息上。

**3. 来源不完整时不用宿主快照复活。**

- **规则**：完整来源指纹不一致，或压缩已移除来源，则不用宿主 `bangumi/presentation` 记录补回旧回答。
- **为什么**：宿主快照可能与模型实际看到的来源不是同一批，复活会造出模型从没见过的内容。
- **后果**：模型在「回忆」一段它并未收到的正文。

## 边界

不覆盖：正文发布与快照（[presentation](../presentation/index.md)）、内容块校验（[content](../content/index.md)）、恢复续写（[recovery](../recovery/index.md)）、Pi 的 `transformMessages` 本体（`bangumi/src/pi/index.ts` 只是代入面）。
