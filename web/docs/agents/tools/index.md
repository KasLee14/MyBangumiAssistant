# tools：构建期与检查期脚本

> 覆盖 `web/tools/` ｜ 核对 2026-11-26

## 功能介绍

`web/tools/` 是 `web/` 这个 **workspace 成员**自己的构建期 / 检查期脚本目录：零依赖的 `.mjs`，不参与打包，挂在 `web/package.json` 的 `scripts` 上，用 `npm run …` 调用（也可以 `node tools/<名字>.mjs`）。依赖与锁文件由仓库根统一管理，本目录不自带 `package.json`。

它管的是编译器管不了的事：**生成物一致性**（仓库根 `tools/gen-content.mjs`，本目录不再放生成器）与**检查链的编排**（`npm run check` 的串行顺序）。脚本只用 TypeScript 的语法树、不建 Program——`createProgram` 会把整条 React 类型链拉进来，低配机器上会 OOM（该脚本头注释有记录）。

`web/` 的配置分散在三处，不在本目录：`vite.config.ts`（打包）、`eslint.config.js`（语法层规则）、`tsconfig.json`（类型）。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `check-docs.mjs` | 知识库与源码的一致性门禁：每篇的「覆盖」目录存在、正文里的 `web/…` / `bangumi/src/…` 路径存在、Markdown 相对链接可达；标题含「不要去找的旧路径」的段落、`web/dist`、`web/node_modules` 与 `<占位符>` 豁免 | `web/tools/check-docs.mjs` | 删 / 改名文件后 `check` 报红、改知识库路径或链接 |
| `check-comments.mjs` | 注释风格门禁：TS/TSX 的文件头为四行固定块（标题 / 空行 / `职责：` / `边界：`，标题 ≤20 字、两行正文各 ≤40 字）且在所有 import 之前，类型字段与函数/常量各一行 `/** */`（≤20 / ≤30 字）；CSS 每条规则上方恰好一行 `/* */`、其余位置零注释（`@media` / `@supports` / `@keyframes` 与关键帧步骤不算规则）；`components/content/` 的 `（例：值）` 不限长 | `web/tools/check-comments.mjs` | 写注释、`check:comments` 报红、改注释规范 |
| `gen-content.mjs`（仓库根） | 解析 `web/src/components/content/impl/<Kind>/index.tsx` 的 `<Kind>Props` 与 `<Kind>.meta.ts`，一次生成两份：`content-cards.generated.json`（实验室）与 `packages/contract/src/content/index.ts`（跨端 zod 契约）；顺序取自 `content/meta.ts` 的 `CONTENT_META` | `tools/gen-content.mjs` | 改生成物规则、给组件加字段、排查 `check:cards` 失败 |

## 检查链

`npm run check` 的六步串行、每步覆盖什么、失败怎么修，逐篇写在 [checks](../checks/index.md)——本目录不重复那份清单，只说明三个脚本各自的职责。

`gen:cards` 是生成器的写盘模式（内容没变则不写盘）；`check-docs.mjs` 与 `check-comments.mjs` 本身只读，没有写盘模式。

## 规则

### 单一真相源

**1. 生成物不许手改。**

- **规则**：`content-cards.generated.json` 与 `packages/contract/src/content/index.ts` 只由脚本产出；改组件 Props、JSDoc 或 `<Kind>.meta.ts` 后重跑 `npm run gen:content`（仓库根）或 `npm run gen:cards`（web 下的等价转发）。
- **为什么**：手改的部分会在下一次运行被覆盖，而 `check:cards` 会把「生成物与源码不一致」判成失败。
- **后果**：有人绕过脚本直接改生成物，实验室的控件与宿主的 content 契约会同时脱节，且没人知道哪一边是对的。

**2. 组件的 props interface 必须叫 `<Kind>Props`。**

- **规则**：载荷是数组根的另有一个 `<Kind>ItemProps`。
- **为什么**：脚本按这个名字找 interface；改名等于让这组字段从表单里消失。
- **后果**：`check:cards` 报「找不到 `<Kind>Props`」，而实验室里那个 kind 会退回空表单。

**3. 例值写在字段注释里，格式 `说明（例：值）`。**

- **规则**：没有例值时脚本按控件给一个空值（`text` → 空串、`number` → `0`、`select` → 第一个选项、`json` → `[]` / `{}`）。
- **为什么**：例值就是实验室打开时的初始载荷；缺例值时预览是一块空壳，看不出这个字段该怎么填。
- **后果**：控件能改，但改出来的载荷仍然不能渲染，问题被推给下一个使用者。

### 改动联动

**4. 脚本的参数、产出路径、校验对象与本文同改。**

- **规则**：改 `tools/gen-content.mjs` 的 CLI 参数、输出文件或双向校验对象时，本文件与 [../index.md](../index.md) 的索引行一起改。
- **为什么**：`tools/` 下只有这一个说明文件，它落伍就没有第二处能纠正，而脚本本身不会报错。
- **后果**：下一个人按旧说明跑错命令，或以为生成器的校验对象还是旧的那张表。

### 门禁

**5. 知识库也是被检查的对象。**

- **规则**：`check:docs` 扫描 `web/docs/agents/**`：每篇必须有 `> 覆盖 \`…\`` 行且目标存在；正文里的 `web/…`、`bangumi/src/…` 路径必须存在；Markdown 相对链接必须可达。已删除的路径只能写进标题含「不要去找的旧路径」的表格里。
- **为什么**：知识库的滞后大多是「文件没了、文档还指着」；只有把这件事变成失败，才不会靠人记得。
- **后果**：指向不存在文件的文档过不了 `npm run check`；想保留迁移记录，就放进「旧路径」表。
