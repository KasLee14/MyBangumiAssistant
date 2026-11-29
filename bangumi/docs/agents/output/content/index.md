# output/content：12 种内容块与解码

> 覆盖 `bangumi/src/output/content/` ｜ 核对 2026-11-29

## 功能介绍

**「一段助手输出」的数据形状**。三种块：`text`、12 种组件（`SubjectCards` / `StatsCard` / `ProgressView` / `InfoBox` / `DataTable` / `Timeline` / `TagCloud` / `Gallery` / `CompareTable` / `QuoteBlock` / `Callout` / `LinkList`）、以及它们在流式中的半成品。

`content-schema.ts` 是契约本身：`COMPONENT_PAYLOAD_SCHEMAS`（每个组件的 props schema）、`MAX_CONTENT_BYTES` / `MAX_CONTENT_PARTS`、`ContentOutputError`（带 `offset` / `line` / `column` 的定位）。`content-decoder.ts` 把模型草稿解成块，`content-view.ts` 投影成前端的 `MessageBlock`，`resource-content.ts` 把「资源引用」展开成组件 props。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/output/content/content-types.ts` | `COMPONENT_KINDS`（12 个）、`ComponentPropsMap`、`ContentKind` | 加组件类型 |
| `bangumi/src/output/content/content-schema.ts` | payload schema、容量上限、`ContentOutputError`、`validateMixedContent`、`CONTENT_OUTPUT_SYSTEM_MARKER` | 改块契约 |
| `bangumi/src/output/content/content-decoder.ts` | 草稿 → 块（`ContentDecoder` / `ContentDelta`），保留未完成部分 | 改流式解码 |
| `bangumi/src/output/content/content-normalize.ts` | `deriveNextTypes`（连接关系是派生状态）与内容指纹 | 改块的顺序元数据 |
| `bangumi/src/output/content/content-view.ts` | 原生内容 → `MessageBlock`（`contentView`） | 改前端投影 |
| `bangumi/src/output/content/resource-content.ts` | 资源引用 → 组件 props（`expandResourceContent` / `resourceSelectionIdentities`） | 改卡片数据填充 |

## 规则

**1. 组件 props 必须过 schema，错误带位置。**

- **规则**：`ContentOutputError` 带 `location { offset, line, column }` 与失败 scope；`validateMixedPart` 是单块的唯一校验入口。
- **为什么**：模型输出的 JSON 经常在某个字符处断掉；没有位置就只能整段重来。
- **后果**：错误只有「schema 不合法」时，恢复逻辑无法判断该重写整段还是补一个字段。

**2. `nextType` 是派生状态，不是模型提供的事实。**

- **规则**：`deriveNextTypes` 按序列计算每个块的下一块类型；续写时只允许更新末段的派生字段（`content-normalize.ts` 的指纹比较）。
- **为什么**：模型自己写 `nextType` 会与前缀校验打架，导致「内容没变但指纹变了」。
- **后果**：前缀被误判为被改写，已发布正文被迫重来。

**3. 未完成部分留在内部，正文只发布稳定块。**

- **规则**：解码草稿与未闭合 JSON 不进正文；只有通过 schema 的完整块才进入 `bangumi/presentation` 快照。
- **为什么**：把半成品发给前端会让界面出现一闪而过的残缺卡片。
- **后果**：流式期间反复重排，用户看到卡片来回变形。

## 边界

不覆盖：什么时候请求混合内容协议（[provider](../provider/index.md)）、组件怎么准备与发布（[presentation](../presentation/index.md)）、资源引用怎么产生（[resource](../../mcp/tools/resource/index.md)）。
