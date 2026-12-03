# generated：content 生成契约入口

> 覆盖 `bangumi/src/utils/generated/` ｜ 核对 2026-12-01

## 功能介绍

只有一个文件，一行再导出：把跨端契约包里的 content 生成物（`@bgm/contract/content`）转给宿主内部使用。真正的内容在 `packages/contract/src/content/index.ts`，由仓库根 `tools/gen-content.mjs` 产出，不手写。

**当前是空契约**：11 个展示卡片全砍之后，卡片源（`web/src/components/content/impl/` 与 `meta.ts`）已删除，生成器检测不到卡片源时只写一份最小模块：

- `CONTENT_SPECS = {}`、`CONTENT_KINDS = []`；
- `contentGuidance()` 返回空串（系统提示词不再有展示工具路由）；
- 不再产出 `content-cards.generated.json`。

这个目录单独存在，是为了让宿主只有一个「取 content 契约」的入口：`src/tools/impl/content/index.ts` 与 `utils/contract/tool.ts` 都从这里取，依赖方向保持单向。

## 读法

1. 查「当前有没有展示工具」→ `src/tools/impl/content/index.ts` 的 `CONTENT_TOOLS`（按 `exposed` 过滤后为空）。
2. 查「生成物有哪些导出」→ 只有 `CONTENT_SPECS` / `ContentKind` / `CONTENT_KINDS` / `contentGuidance()`。
3. 排查「生成物过期」→ 跑 `npm run check:content`（仓库根）或 `npm run gen:content`。
4. 要恢复卡片 → 先重建前端卡片目录与 `<Kind>.meta.ts`（`exposed: true`），再重新生成；契约里的 `exposed` 是唯一开关。

## 索引

| 位置 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/generated/index.ts` | 宿主唯一入口：`export * from '@bgm/contract/content'` | 引用 content 契约 |
| `packages/contract/src/content/index.ts` | 生成物：当前是空契约；进 git，不手改 | 排查工具参数、生成物过期 |
| `tools/gen-content.mjs` | 仓库根生成器：有卡片源时读组件 Props 与 meta，无卡片源时写空契约 | 改生成规则、重跑生成物 |
| `web/src/components/content/impl/<Kind>/index.tsx`（已删除） | 曾是的唯一类型源：`<Kind>Props` 与渲染 | 恢复卡片时才需要重建 |
| `web/src/components/content/impl/<Kind>/<Kind>.meta.ts`（已删除） | 曾是的展示元数据源：`title` / `usage` / `toolName` / `root` / `exposed` | 恢复卡片时才需要重建 |

## 规范

**1. 生成物不许手改。**

- **规则**：`packages/contract/src/content/index.ts` 只由 `npm run gen:content` 产出；`npm run check:content` 会比对它与生成器模板是否一致。
- **为什么**：手改的部分下一次生成就被覆盖；而且生成器模板是唯一知道「空契约长什么样」的地方。

**2. 改前端卡片源后重跑生成器，并在同一次改动里提交生成物。**

- **规则**：恢复卡片后，改 `web/src/components/content/impl/**` 的 Props、JSDoc 或 `<Kind>.meta.ts`，跑 `npm run gen:content`，再 `npm run typecheck && npm run build:host`。
- **为什么**：协议类型、展示工具的 `props` 参数、工具描述与系统提示词路由都从这份生成物派生；不重跑，宿主仍用旧 schema。

**3. 宿主只从这个入口取 content 契约。**

- **规则**：`bangumi/src` 内不直接 import `@bgm/contract/content`，一律经 `utils/generated/index.ts`。
- **为什么**：入口只有一个时，换生成位置或加转发层只改一处；散着引会让「生成物从哪来」没有单一答案。

**4. 可选字段写成 `key?: T | undefined`（恢复卡片时适用）。**

- **规则**：前端 Props 的可选字段必须显式带 `| undefined`，否则生成后在前端赋值处会被 `exactOptionalPropertyTypes` 拦下。
- **为什么**：生成器保留可选性，类型检查器只认显式写法；否则改完字段会得到一处与业务无关的编译错误。

## 边界

不覆盖：工具结果视图与展示取数的渲染（`web/src/components/views/` 与 `web/src/styles/views.css`）；展示工具的执行与 `terminate`（[tools](../../tools/index.md)）；跨端协议类型与消息块投影（`packages/contract/src/` 的其余文件）。
