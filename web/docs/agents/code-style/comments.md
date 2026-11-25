# comments：注释风格

> 覆盖 `web/src/` ｜ 核对 2026-11-27

## 功能介绍

`web/src/**` 的注释只回答**这是什么**：TS/TSX 只在三处各写一行，CSS 每条规则上方写一行，其余位置的注释一律删除。

理由是读代码的人（含 AI）不该为了懂一个文件先过滤它的历史。两者都由 `web/tools/check-comments.mjs` 强制（`npm run check` 第 5 步）。红线写在 `web/AGENTS.md`「必须做的事」第 2 条，本文是细则。

## TS / TSX：三处一行

| 位置 | 写什么 | 上限 |
|---|---|---|
| 文件头 | 四行块：标题 / 空行 / `职责：` / `边界：`，置于所有 import 之前 | 标题 20 字，两行正文各 40 字 |
| 类型字段 | 自解释复合名词 | 20 字 |
| 函数与模块级常量 | 动词短语 | 30 字 |

```ts
/**
 * 流式正文摊平
 *
 * 职责：按时间逐字推进流式正文的显示。
 * 边界：只决定显示节奏，不改权威正文。
 */
import { useEffect } from 'react';

/** 每个字的显示间隔 */
const MS_PER_CHAR = 1000 / 60;

/** 推进一帧显示；无进展返回 null */
export function advanceFrame(target: MessageBlock[], displayed: MessageBlock[], budget: number): MessageBlock[] | null {
```

边界里可以提模块名（`判定在 relativeTime`），不写路径——路径会随重构失效。字数是去掉空白后的字符数。

## CSS：每条规则一行

规则上方一行 `/* 说明 */`，其余全删；每条规则之间空一行。

- `:root`、`@font-face`、单行的 `.foo { … }` **都算一条规则**，各给一行。
- `@media` / `@supports` 本身**不**注释（它不是类），但**内部每条规则各一行**。
- `@keyframes` 内不做注释（`from` / `to` / `0%, 49%` 不是选择器）。
- 文件头块、分区标题（`/* ---- 侧栏 ---- */`）、规则块内的说明、`:root` 里逐令牌的注释，全部删除。

```css
/* 思考强度触发器 */
.thinkingTrigger { … }

/* 输入卡 */
.appComposerCard { … }

@supports not selector(::-webkit-scrollbar) {
  /* 标准滚动条属性（无 webkit 伪元素的引擎） */
  body,
  body * { … }
}

/* 焦点环与滚动条令牌 */
:root { … }
```

## 删除清单

| 删什么 | 例外 |
|---|---|
| 行内 `//`（整行与行尾）、JSX `{/* … */}` | `eslint-disable-…`、`@ts-expect-error` 指令 |
| 跨行的 `/** */` 长段落（TS） | 文件头是四行块，但不许写成散文 |
| CSS 的分区标题与块内注释 | 无 |
| 注释里的路径与文件名 | 模块名可以提 |
| 历史与决策（「改造前」「第几轮」「定稿」「实测」「用户裁示」） | 无 |
| 局部变量上的 `/** */` | 空 `catch` 里的一句极短说明 |

**例值例外**：`web/src/components/content/` 的 props 字段带 `（例：值）`，由 `web/tools/gen-content-cards.mjs` 解析，长度不限、括号内容一个字都不能改。**vendor 例外**：`web/src/components/motion/vendor/` 是上游逐字拷入，不参与统一。

## 机器校验

```bash
npm run check:comments                          # 全量
node web/tools/check-comments.mjs page/mainPage # 只查子目录（相对 web/src）
```

TS/TSX 报错四类：缺文件头或文件头不是四行固定块、注释不是单行、注释超字数、出现行内注释。脚本对三种情况放行：URL 里的 `//`、正则里的 `\/\/`、JSX 里的 eslint 指令；字段注释含 `（例：` 时长度不限。

CSS 报错三类：规则上方缺单行注释、注释出现在规则之外的任何位置（文件头、分区标题、规则体内）、行内注释。`@media` / `@supports` / `@keyframes` 自身与其内部步骤不要求注释。

`web/src/components/motion/vendor/` 整目录跳过。

## 已知取舍

删掉历史叙述会连带删掉一些「当年踩过的坑」（竞态判断、防御分支的原因）。这些信息现在只存在于代码命名、`web/docs/agents/` 的层文档与提交记录里。再踩到同一个坑时写进层文档，不要往注释里补一段。
