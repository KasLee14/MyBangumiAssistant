# prompt：系统提示词

> 覆盖 `bangumi/src/prompt/` ｜ 核对 2026-11-30

## 功能介绍

模型每次请求都会收到一整段中文系统提示词，它由三段固定文案拼成：**身份**、**工具路由说明**、**回答方式**。这个目录是这三段文案的唯一来源，也是拼接发生的地方：`index.ts` 用 `join('\n\n')` 把三段按顺序拼成一个字符串导出为 `BANGUMI_SYSTEM_PROMPT`，`src/launcherMain.ts` 取走这一个字符串往下注入。

文案按作用分文件放在 `parts/`：`parts/system.ts` 是与工具无关的措辞（`IDENTITY_PROMPT` 回答「模型是谁」，`ANSWER_STYLE_PROMPT` 回答「怎么说话」）；`parts/instructions.ts` 是工具路由（点名 6 个查询工具、使用规则与「查询结果自动渲染成视图、不要复述」的展示口径）。`parts/` 只是分组、不是层：它没有入口文件，内部两段文案互不 import，外部只认 `prompt/index.ts`。

拼接发生在入口之后、装配之前，下游（`utils/launcher` → `utils/agent/runtime`）只透传完整字符串，不再认识三段之间的区别。Pi 会在末尾追加自己的 `<cwd>` 段，那是框架行为，不归这里管。

它与 `src/tools/` 的关系是「文案 vs 契约」：改工具参数时文案要一起改，但参数声明只写在 `src/tools/impl/read/<工具>/schema.ts`。

## 读法

1. 改「模型是谁」→ `parts/system.ts` 的 `IDENTITY_PROMPT`。
2. 改「怎么措辞、说多长、怎么给出处」→ `parts/system.ts` 的 `ANSWER_STYLE_PROMPT`。
3. 改「什么场景选哪个工具、有哪些硬规则」→ `parts/instructions.ts` 的 `BANGUMI_INSTRUCTIONS`。
4. 改「入口拿到什么、顺序与分隔符」→ `index.ts` 的 `BANGUMI_SYSTEM_PROMPT`；这里只做拼接。
5. 要确认模型实际收到什么，直接读 `BANGUMI_SYSTEM_PROMPT` 的最终字符串，不要跳着拼三段。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/prompt/index.ts` | `BANGUMI_SYSTEM_PROMPT`：按「身份 → 路由 → 回答方式」join 三段文案，入口只取它 | 改注入顺序与分隔符 |
| `bangumi/src/prompt/parts/system.ts` | `IDENTITY_PROMPT`（模型是谁）与 `ANSWER_STYLE_PROMPT`（结论先行、Markdown、长度、口径、出处、措辞） | 改人设、改回答方式 |
| `bangumi/src/prompt/parts/instructions.ts` | `BANGUMI_INSTRUCTIONS`：6 个查询工具的路由、使用规则，以及「查询结果会自动渲染成视图、不要复述视图字段」的展示口径 | 改路由说法、加工具后补用法 |

## 规范

**1. 系统提示词只在入口拼一次。**

- **规则**：三段文案在 `prompt/index.ts` 用 `join('\n\n')` 拼成 `BANGUMI_SYSTEM_PROMPT`，由 `launcherMain` 作为一项注入；拼接处不增删文案，`parts/` 内部互不 import、也不被 `parts/` 之外的文件引用；`utils/` 不 import 本目录。
- **为什么**：拼接散到下游时，要回答「模型到底收到什么」得跨目录读三处；集中后一个常量就是答案。

**2. 文案里不写工具名与参数的第二种说法。**

- **规则**：路由说明只写「怎么选工具」；参数名与枚举逐字对齐 `bangumi/src/tools/impl/read/<工具>/schema.ts`，不在提示词里复述 JSON Schema。展示不给字段清单：结果由前端视图渲染，提示词只要求「不复述视图里已有的字段」。
- **为什么**：schema 已经是模型可见的事实，抄第二遍后改参数必然留下一句过期说明，模型会按旧字段调用并收到 `INVALID_INPUT`。

**3. 只放模型该知道的事。**

- **规则**：写能力边界、匿名公开、分页与禁止编造 ID 这类承诺；文件路径、模块名、构建命令一律不写。
- **为什么**：提示词随每次请求发给提供方，内部名词会被模型当成用户可用的概念复述出来。

## 边界

不覆盖：工具参数与执行（[tools](../tools/index.md)）；提示词如何进入 Pi 请求（[agent](../utils/agent/index.md)）；注入点本身（`bangumi/src/launcherMain.ts`，见 [launcher](../utils/launcher/index.md)）；Pi 追加的 `<cwd>` 段（上游行为）。
