# checks：检查能力总览

> 覆盖 `web/docs/agents/checks/` ｜ 核对 2026-11-26

## 功能介绍

`web/` 是一套能独立跑的检查链：在 `web/` 下执行 `npm run check`，按固定顺序跑六步，任一步失败就停，后面不再执行。本目录一篇文档对应一步，写清「查什么、覆盖到哪、失败长什么样、怎么修」。

三端是同一个 npm workspaces monorepo：仓库根的 `npm run check:web` 等价于在 `web/` 下跑 `npm run check`，`npm run check` 则是「宿主 typecheck + 本链」。

规范本身不在这里：注释怎么写看 [code-style/comments](../code-style/comments.md)，脚本目录与生成物约定看 [tools](../tools/index.md)，检查链本身没有 CI 与 git hook 兜底，只能靠人跑。

## 索引

| 文档 | 步骤 | 查什么 | 场景 |
|---|---|---|---|
| [lint](lint.md) | 1 | ESLint 语法层规则：react-hooks、jsx-a11y、禁静态内联样式 | lint 报红、加规则、判断某条规则该不该关 |
| [typecheck](typecheck.md) | 2 | `tsc --noEmit` 全量类型检查 | 改类型、改协议、判断某处该由 tsc 还是 lint 管 |
| [check-docs](check-docs.md) | 3 | 知识库的「覆盖」目录、正文路径、相对链接是否可达 | 删 / 改名文件后报红、改知识库路径或链接 |
| [check-cards](check-cards.md) | 4 | 生成物与组件 Props / meta 是否一致、宿主 content 契约是否最新 | 改内容块 Props、`check:cards` 报「与源码不一致」 |
| [check-comments](check-comments.md) | 5 | 注释位置、行数、字数；CSS 规则注释 | `check:comments` 报红、只查某个子目录 |
| [build](build.md) | 6 | 能否用 Vite 打出 `web/dist` | 打包报错、排查产物问题 |

## 检查链

| 步 | 命令 | 执行体 | 覆盖范围 | 失败含义 |
|---|---|---|---|---|
| 1 | `npm run lint` | ESLint flat config | `web/src` | 语法层规则或内联样式口径被违反 |
| 2 | `npm run typecheck` | `tsc --noEmit` | `web/src/**/*.ts`、`web/src/**/*.tsx` | 类型不成立 |
| 3 | `npm run check:docs` | `web/tools/check-docs.mjs` | `web/docs/agents/**/*.md` | 文档指向了不存在的东西 |
| 4 | `npm run check:cards` | `tools/gen-content.mjs --check` | `web/src/components/content/` 与 `packages/contract/src/content/` | 生成物过期或宿主契约不一致 |
| 5 | `npm run check:comments` | `web/tools/check-comments.mjs` | `web/src` 的 `.ts` / `.tsx` / `.css` | 注释位置、数量或长度不合规 |
| 6 | `npm run build` | Vite | 整个 `web/` | 打不出可用的 `web/dist` |

顺序不是随意的：前五步都能秒级失败，把构建放在最后，避免为一个错别字等一次打包。`gen:cards` 是第 4 步的写盘模式（内容没变则不写）。

## 触发方式

- **手动**：`npm run check`（在 `web/` 下）或仓库根 `npm run check:web` / `npm run check`。`web/AGENTS.md` 要求改完 `web/src/**` 或 `web/tools/**` 后必跑，全绿才算改完。
- **单步**：`npm run lint` / `typecheck` / `check:docs` / `check:cards` / `check:comments` / `build`，改哪一层跑哪一步。
- **绕开 npm**：`node tools/check-docs.mjs`、`node tools/check-comments.mjs [子路径]`、`node ../tools/gen-content.mjs [--check]`（在 web/ 下）可直接跑。
- **没有自动触发**：仓库无 CI 工作流、无 git hook、也无 husky / lint-staged。仓库根的 `npm run dev` 只起进程不跑检查，`npm run setup` 负责安装依赖并构建宿主与前端。

## 边界

**这条链拦不住的东西**：运行时行为、渲染结果、交互与观感——前端没有测试运行器，全绿只等于「类型对、文档引用没断、生成物一致、能打包」。

`web/tools/*.mjs`、根 `tools/gen-content.mjs`、`web/vite.config.ts`、`web/eslint.config.js` 自身不在 `lint` 与 `typecheck` 覆盖内（`lint` 只跑 `eslint src`），改它们只能靠人读。引用链方向（路由 → 页面 → 组件 → 工具）也只有 [../../../AGENTS.md](../../../AGENTS.md) 的约定，没有脚本兜底。

## 规则

### 新增一篇

**1. 新增检查文档时两处登记、跑一次检查。**

- **规则**：在本目录 `index.md` 的索引表与检查链表各补一行，在 [../index.md](../index.md) 的顶层文档表补一行，然后跑 `npm run check:docs`。
- **为什么**：`check:docs` 只校验「覆盖行存在、路径存在、链接可达」，发现不了「新写了一篇但入口没登记」；不登记等于没人会读到它。
- **后果**：作者以为已经写进知识库，下一个人查检查覆盖范围时仍然只看到旧的那几行。

**2. 检查链的组成变了，本目录与代码同改。**

- **规则**：改 `web/package.json` 的 `scripts`、增减脚本、调整顺序或某步的覆盖范围，都在同一次改动里更新本文件与对应篇目。
- **为什么**：这里是「`npm run check` 到底查什么」的唯一说明处，脚本改了而文档没改，下一轮排查会照着不存在的步骤找问题。
- **后果**：文档承诺的检查与真实执行的检查分叉，读者要么漏跑一步，要么以为某步会拦住某类问题。
