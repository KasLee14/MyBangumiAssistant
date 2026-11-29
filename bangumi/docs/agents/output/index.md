# output：正文与组件总览

> 覆盖 `bangumi/src/output/` ｜ 核对 2026-11-29

## 功能介绍

模型输出变成用户可见正文的整条链路，分五个子域：

| 子域 | 职责 | 文档 |
|---|---|---|
| `content/` | 12 种内容块的类型、schema、解码与投影 | [content](content/index.md) |
| `presentation/` | 组件准备、原子发布、回复装配、历史投影 | [presentation](presentation/index.md) |
| `provider/` | 提供方请求选项与流式输出（什么时候启用混合内容协议） | [provider](provider/index.md) |
| `model/` | 模型侧历史投影与 DeepSeek Responses 回放纠正 | [model](model/index.md) |
| `recovery/` | 宿主定向恢复：续写、重规划、加载域快照 | [recovery](recovery/index.md) |

两条约束贯穿全部五个子域：**12 种组件类型只有一份定义**（来自 `bangumi/src/web/protocol.ts` 的 `ContentBlockView`，`content/content-types.ts` 只做映射）；**正文上限 128 KiB / 16 个块**（`content/content-schema.ts` 的 `MAX_CONTENT_BYTES` / `MAX_CONTENT_PARTS`）。

## 索引

| 想改什么 | 去 |
|---|---|
| 内容块类型、payload schema、解码失败诊断 | [content](content/index.md) |
| `render_<组件>` / `prepare_<组件>` / `present_component` / `present_text` | [presentation](presentation/index.md) |
| 组件目录、按用途发现、组件选择提示词 | [presentation](presentation/index.md) |
| 什么时候以混合内容协议请求模型、请求里的 schema | [provider](provider/index.md) |
| 模型历史里怎么归并展示调用、签名怎么保 | [model](model/index.md) |
| 输出中断后怎么续写、恢复能力怎么分域 | [recovery](recovery/index.md) |

## 规则

**1. 组件名与载荷只有 `bangumi/src/web/protocol.ts` 一份。**

- **规则**：`bangumi/src/output/content/content-types.ts` 第 1 行 `import type { ContentBlockView }` 与 `content-view.ts` 第 2 行 `import type { MessageBlock }` 是全仓仅有的两处「非 web → web」引用，都是刻意的 `import type`；新增第 13 种组件时宿主一个字节都不用改类型映射，但要过 `ComponentKindCoverage` 的编译期断言。
- **为什么**：协议与宿主各写一份，必然在某一端漂移，而漂移只表现为「界面渲染不出来」。
- **后果**：组件名对不上时，前端静默丢弃该块，宿主侧看不到任何错误。

**2. 容量下限是硬约束，超限整次拒绝。**

- **规则**：`MAX_CONTENT_BYTES = 128 * 1024`、`MAX_CONTENT_PARTS = 16`；每个准备回合最多 64 个组件（`PRESENTATION_LIMIT`）。
- **为什么**：一次请求的输出要能被前端一次性渲染与回放；无上限会让 SSE 帧与历史重建一起变慢。
- **后果**：超限时抛 `CONTENT_LIMIT_EXCEEDED` 而不是截断——截断会产出「看起来成功但少了半段」的正文。

**3. 原始审计不改写，正文只有一份。**

- **规则**：`bangumi/presentation`（`PRESENTATION_ENTRY_TYPE`）是正文唯一事实来源，原 JSONL、trace 与模型可见历史保持原样；`presentation_arguments` 只存参数审计。
- **为什么**：审计若被「美化」，事后无法判断模型到底输出了什么。
- **后果**：回放与历史重建会出现两个版本，互相覆盖。

## 边界

不覆盖：浏览器如何渲染（`web/src/**`）、工具注册（`agent/extension/tools/`）、内容缓存（`mcp/tools/resource/`）、错误展示（`bangumi/src/web/error-view.ts`）。
