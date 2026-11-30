# prompt：系统提示词

> 覆盖 `bangumi/src/prompt/` ｜ 核对 2026-11-30

## 功能介绍

模型每次请求都会收到一整段中文系统提示词，它由三段固定内容拼成：人设、工具路由说明、回答方式。这个目录是这三段文案的**唯一来源**，也是拼接发生的地方：`index.ts` 导出拼好的 `BANGUMI_SYSTEM_PROMPT`，`launcherMain` 取走这一个字符串往下传。

拼接发生在入口之后、装配之前，下游（`utils/launcher` → `utils/agent/runtime`）只透传完整字符串，不再认识「人设」与「路由」的区别。Pi 会在末尾追加自己的 `<cwd>` 段，那是框架行为，不归这里管。

它与 `src/tools/` 的关系是「文案 vs 契约」：路由说明点名了 6 个查询工具与 12 个展示工具，工具的 zod 参数仍在 `src/tools/impl/read/<工具>/schema.ts` 与 `src/tools/impl/content/`；展示工具的路由表不是手写，而是 `instructions.ts` 调 `contentGuidance()` 从宿主 content 契约生成。改工具参数时路由说法要一起改，但不放在同一层，避免工具面同时维护两套措辞。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/prompt/index.ts` | `BANGUMI_SYSTEM_PROMPT`：把固定文案与路由说明拼成整段提示词，入口只取它 | 改注入内容 |
| `bangumi/src/prompt/system.ts` | `composeSystemPrompt(instructions)`：人设与回答方式的固定文案 | 改人设、改回答方式 |
| `bangumi/src/prompt/instructions.ts` | `BANGUMI_INSTRUCTIONS`：面向模型的 6 查询工具路由、展示工具路由（`contentGuidance()` 生成）与使用规则 | 改路由说法、加工具后补用法 |

## 规则

**1. 系统提示词只在入口拼一次。**

- **规则**：两段文案在 `prompt/index.ts` 拼成 `BANGUMI_SYSTEM_PROMPT`，`launcherMain(argv, systemPrompt = BANGUMI_SYSTEM_PROMPT)` 把它作为一项注入 `runHost`；`utils/` 内不再出现「人设 + 路由」的拼接，也不 import 本目录。
- **为什么**：拼接分散到 `utils/agent/runtime/services.ts` 时，要回答「模型到底收到什么」得跨两个目录读三处；集中到入口后，一个常量就是答案。
- **后果**：拼接回落到下层后，下游会重新要求传「路由文案」而不是「完整提示词」，两份入参必然漂移。

**2. 文案里不写工具名与参数的第二种说法。**

- **规则**：路由说明只写「怎么选工具、序号规则」，参数名与枚举逐字对齐 `src/tools/impl/read/<工具>/schema.ts` 的 zod 声明；展示工具的 kind 与字段说明来自 `contentGuidance()`（宿主 content 契约），不在提示词里复述 JSON Schema。
- **为什么**：schema 已经是模型可见的事实，提示词再抄一遍，改参数时就会留下一句过期说明。
- **后果**：模型照旧路由调用，收到 `INVALID_INPUT`，且报错位置与提示词对不上。

**3. 这一段是模型可见的承诺，不放内部实现。**

- **规则**：只写模型该知道的事（能力边界、匿名公开、分页、禁止编造 ID）；文件路径、模块名、构建命令一律不写。
- **为什么**：系统提示词会随每次请求发给提供方，泄露内部结构既无收益，也会让模型把内部名词当作用户可用的概念。
- **后果**：模型开始向用户复述仓库结构，或在回答里引用不存在的内部命令。

## 边界

不覆盖：工具契约与实现（在 [tools](../tools/index.md)）；提示词如何进入 Pi 请求（在 [agent/runtime](../agent/runtime/index.md)）；注入点本身（`bangumi/src/launcherMain.ts`，见 [launcher](../launcher/index.md)）；Pi 追加的 `<cwd>` 段（上游行为）。
