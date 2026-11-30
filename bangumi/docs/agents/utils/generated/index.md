# generated：content 生成契约入口

> 覆盖 `bangumi/src/utils/generated/` ｜ 核对 2026-11-30

## 功能介绍

只有一个文件，一行再导出：把跨端契约包里的 content 生成物（`@bgm/contract/content`）转给宿主内部使用。真正的内容在 `packages/contract/src/content/index.ts`，由仓库根 `tools/gen-content.mjs` 从前端组件 Props 与 `<Kind>.meta.ts` 生成，不手写。

这个目录单独存在，是为了让宿主只有一个「取 content 契约」的入口：`src/tools/impl/content/index.ts`、`src/prompt/instructions.ts` 与 `utils/contract/tool.ts` 都从这里取，依赖方向保持单向。

生成物导出：`CONTENT_SPECS`（kind → schema / toolName / title / usage / root / fields）、`CONTENT_KINDS`、`ContentKind` / `ContentSpecOf` / `ContentProps` / `ContentBlock`、`contentBlockSchema` 与 `contentGuidance()`（系统提示词里的展示工具路由）。

## 读法

1. 查「某个展示工具收哪些字段」→ 读 `CONTENT_SPECS` 里对应 kind 的 `schema` 与 `fields`，它们就是 `render_*` 的 `props` 契约。
2. 查「展示工具叫什么、中文名是什么」→ 同一项的 `toolName` / `title` / `usage`。
3. 排查「生成物过期」→ 对照 `web/src/components/content/impl/<Kind>/` 的 Props 与 `<Kind>.meta.ts`，再跑 `npm run check:content` 或 `npm run gen:content`。
4. 要改字段 → 不改这里的生成物，去改前端 Props 与 meta，再重新生成。

## 索引

| 位置 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/generated/index.ts` | 宿主唯一入口：`export * from '@bgm/contract/content'` | 引用 content 契约 |
| `packages/contract/src/content/index.ts` | 生成物：zod schema + 类型 + 11 个展示工具的入参；进 git，不手改 | 排查 schema、工具参数、生成物过期 |
| `tools/gen-content.mjs` | 仓库根生成器：读组件 Props 与 meta，写 `packages/contract/src/content/index.ts` 与 `web/src/components/content/content-cards.generated.json` | 改生成规则、重跑生成物 |
| `web/src/components/content/impl/<Kind>/index.tsx` | 唯一类型源：`<Kind>Props` 与渲染 | 改字段（生成器的输入） |
| `web/src/components/content/impl/<Kind>/<Kind>.meta.ts` | 唯一展示元数据源：`title` / `usage` / `toolName` / `root` | 改中文名、场景、工具名、根形态 |
| `web/src/components/content/meta.ts` | 聚合 12 个 meta，键序即工具声明顺序与实验室顺序 | 加卡片、调顺序 |

## 规范

**1. 生成物不许手改。**

- **规则**：`packages/contract/src/content/index.ts` 只由 `npm run gen:content` 产出；`npm run check:content` 会比对它与前端源码是否一致。
- **为什么**：它是 11 个展示工具入参与卡片实验室字段表单的唯一来源，手改的部分下一次生成就被覆盖；模型会按新 schema 调用、宿主按旧 schema 校验，返回 `INVALID_INPUT`。

**2. 改前端 Props 或 meta 后重跑生成器，并在同一次改动里提交两份生成物。**

- **规则**：改 `web/src/components/content/impl/**` 的 Props、JSDoc 或 `<Kind>.meta.ts` 后跑 `npm run gen:content`，再 `npm run typecheck && npm run build:host`。
- **为什么**：协议类型、11 个展示工具的 `props` 参数、工具描述与系统提示词路由都从这份生成物派生；不重跑，宿主仍用旧 schema。

**3. 宿主只从这个入口取 content 契约。**

- **规则**：`bangumi/src` 内不直接 import `@bgm/contract/content`，一律经 `utils/generated/index.ts`。
- **为什么**：入口只有一个时，换生成位置或加转发层只改一处；散着引会让「生成物从哪来」没有单一答案。

**4. 可选字段写成 `key?: T | undefined`。**

- **规则**：前端 Props 的可选字段必须显式带 `| undefined`，否则生成后在 `registry.tsx` 的赋值处会被 `exactOptionalPropertyTypes` 拦下。
- **为什么**：生成器保留可选性，类型检查器只认显式写法；否则改完字段会得到一处与业务无关的编译错误。

## 边界

不覆盖：卡片渲染与样式（`web/src/components/content/` 与 `web/src/styles/`）；展示工具的执行与 `terminate`（[tools](../../tools/index.md)）；跨端协议类型与消息块投影（`packages/contract/src/` 的其余文件）。
