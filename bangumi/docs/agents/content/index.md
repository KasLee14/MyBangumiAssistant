# content：内容契约

> 覆盖 `bangumi/src/utils/generated/content/`、`web/src/components/content/`、`tools/gen-content.mjs` ｜ 核对 2026-11-30

## 功能介绍

内容卡片是**前端驱动**的：组件 Props 是唯一类型源，`<Kind>.meta.ts` 是唯一展示元数据源。仓库根 `tools/gen-content.mjs` 读这两者，一次生成两份产物：

- `bangumi/src/utils/generated/content/index.ts`：宿主 zod schema、`CONTENT_SPECS`、`ContentKind` / `ContentProps` / `ContentBlock`、`contentBlockSchema`、`contentGuidance()`；
- `web/src/components/content/content-cards.generated.json`：卡片实验室的字段表单与左列数据。

宿主不手写 12 种字段，也不手写 12 个展示工具：`impl/content/index.ts` 遍历 `CONTENT_SPECS` 生成 `render_*`。

## 索引

| 位置 | 含义 | 场景 |
|---|---|---|
| `web/src/components/content/impl/<Kind>/index.tsx` | 组件与 `<Kind>Props`（唯一类型源）；组件内 `readXxx` 做运行时降级 | 改字段、改渲染、改降级 |
| `web/src/components/content/impl/<Kind>/<Kind>.meta.ts` | 展示元数据：`title` / `usage` / `toolName` / `root` | 改中文名、场景、工具名、根形态 |
| `web/src/components/content/meta.ts` | 聚合 12 个 meta，键序即工具声明与实验室顺序 | 加卡片、调顺序 |
| `web/src/components/content/registry.tsx` | kind → 组件；`CONTENT_TITLES` 从 `CONTENT_META` 派生 | 加渲染项 |
| `web/src/components/content/payload.ts` | 收窄原语 + `readImage` 图片白名单 | 改字段读取、改图片域名 |
| `tools/gen-content.mjs` | 根脚本：Props/meta → 两份生成物 | 改生成规则、重跑生成物 |
| `bangumi/src/utils/generated/content/index.ts` | 生成物：宿主契约；进 git，不手改 | 排查 schema / 工具参数 |
| `bangumi/src/tools/impl/content/index.ts` | 遍历契约生成 12 个展示工具 | 改工具的 `props` 包装、`terminate` |
| `bangumi/src/utils/web/protocol.ts` | `ContentBlockPayload` 从生成物派生；旧 `*View` 保留为别名 | 协议类型 |
| `bangumi/src/utils/web/tool-view.ts` | `contentResultOf`：工具结果 → 正文 `MessageBlock` | 改投影 |

## 生成物

`bangumi/src/utils/generated/content/index.ts` 由根脚本生成，包含：

```ts
export const CONTENT_SPECS = { /* kind → schema / toolName / title / usage / root / fields */ } as const;
export type ContentKind = keyof typeof CONTENT_SPECS;
export type ContentProps<K extends ContentKind> = z.infer<ContentSpecOf<K>['schema']>;
export type ContentBlock = { [K in ContentKind]: { kind: K; props: ContentProps<K> } }[ContentKind];
export const contentBlockSchema = z.union([/* 12 个 { kind, props } 分支 */]);
export function contentGuidance(): string; // 系统提示词里的展示工具路由
```

宿主 `protocol.ts` 的 `ContentBlockView` 从 `ContentBlock` 派生；前端 `web/src/types/protocol.ts` 只 `export type *`，浏览器不会打包生成物或 zod。

## 一致性链

```text
组件 Props（impl/<Kind>/index.tsx）
  → tools/gen-content.mjs
    → bangumi/src/utils/generated/content/index.ts（zod schema + 类型）
      → protocol.ts 的 ContentBlockPayload
        → 前端 MessageBlock / ContentBlockView
          → registry.tsx 的 <Kind view={block.props} />
```

- 组件 Props 与生成物不一致 → `registry.tsx` 的 `view={block.props}` **编译失败**；
- `CONTENT_META` 的 `satisfies Record<ContentKind, ContentMeta>` 漏一个 kind → 编译失败；
- `CONTENT_RENDERERS` 的 `satisfies { [K in ContentKind]: … }` 漏一个 kind → 编译失败；
- 改了 Props/meta 没重跑生成器 → `npm run check:cards` 失败；
- 展示工具的 `props` 参数、工具描述、系统提示词路由都从生成物自动更新。

## 加一种卡片

1. 新建 `web/src/components/content/impl/<Kind>/index.tsx`（`<Kind>Props` + 渲染 + `readXxx`）；
2. 新建 `web/src/components/content/impl/<Kind>/<Kind>.meta.ts`（`title` / `usage` / `toolName` / `root`）；
3. 在 `web/src/components/content/meta.ts` 聚合一行；
4. 在 `web/src/components/content/registry.tsx` 加 render 一项；
5. 跑仓库根 `node tools/gen-content.mjs`，提交两份生成物。

## 迭代字段

1. 改 `impl/<Kind>/index.tsx` 的 Props 与渲染；
2. 跑 `node tools/gen-content.mjs`；
3. 宿主 `npm run typecheck && npm run build`，web `npm run check`。

字段的 JSDoc `说明（例：值）` 同时进实验室与 zod 的 `.describe()`；可选字段写成 `key?: T | undefined`，否则在 `registry.tsx` 的赋值处会被 `exactOptionalPropertyTypes` 拦下。

## 图片白名单

`payload.ts` 的 `readImage` 只放行 `lain.bgm.tv`、`bgm.tv`、`bangumi.tv`（含子域）。模型给的其它域名会被丢弃，`SubjectCards` / `Gallery` 显示占位块。`url` 字段仍由 `readLink` 只校验 `http(s)`。

## 边界

不覆盖：展示工具的执行与目录分组（[tools](../tools/index.md)）；Pi 的注册投影（[agent/extension](../agent/extension/index.md)）；正文卡片如何进 `assistant` 条目（[web](../web/index.md)）；卡片样式（`web/src/styles/content.css`）。
