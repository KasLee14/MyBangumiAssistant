# contract：跨端契约包

> 覆盖 `packages/contract/` ｜ 核对 2026-11-30

## 功能介绍

`packages/contract/` 是宿主与前端共用的**跨端契约包**（包名 `@bgm/contract`），也是 monorepo 里唯一被两端同时依赖的 workspace。它只装三类东西：

- **视图类型**：`protocol.ts` 里的 `TranscriptItemView`（9 种 kind）、`MessageBlock`、`ServerEvent`、全部客户端命令载荷与 `ToolCatalogView`；
- **纯数据与纯函数**：`error.ts`（诊断类型与 `ERROR_*` 词表）、`tool-family.ts`（工具族）、`message-blocks.ts`（载荷 → 内容块的投影，纯函数、只 `import type`）；
- **生成物**：`content/index.ts` 由 `tools/gen-content.mjs` 从前端组件 Props 生成，含 zod schema、`CONTENT_SPECS`、`ContentBlock` 与 12 个展示工具的入参。

包用 `tsc` 单独构建，产物在 `packages/contract/dist`；宿主（NodeNext）与前端（Vite / bundler 解析）都按包名解析 `dist` 的类型与运行时。**改契约后必须重建**：`npm run build:contract`，否则两端读到的还是旧 `dist`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `packages/contract/src/protocol.ts` | 跨端视图类型唯一来源；`ContentBlockView` 从生成物派生 | 改协议、加帧或命令字段 |
| `packages/contract/src/message-blocks.ts` | `blocksFromContent` / `blocksFromMessage` / `reasoningTextFrom` / `toolCallsFrom`；宿主投影与前端调试模拟器共用 | 改块投影 |
| `packages/contract/src/error.ts` | `ErrorDiagnostic` 与 `ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES` | 改诊断字段或词表 |
| `packages/contract/src/tool-family.ts` | `ToolFamily` 字面量联合；只服务呈现 | 加工具族 |
| `packages/contract/src/content/index.ts` | 生成物：zod schema + 类型 + 12 个展示工具入参；进 git，不手改 | 排查 schema、工具参数、生成物过期 |
| `packages/contract/package.json` | 两个 exports 入口：`.`（类型与纯函数）与 `./content`（生成物） | 改入口形状、加子路径 |
| `packages/contract/tsconfig.json` | 独立构建：`rootDir src` → `outDir dist`，`declaration` 打开 | 改编译目标 |

## 构建与引用

```text
tools/gen-content.mjs
  → packages/contract/src/content/index.ts
    → npm run build:contract
      → packages/contract/dist/{index,protocol,message-blocks,error,tool-family,content/index}.js + .d.ts
        → 宿主：import … from '@bgm/contract'（utils/web、utils/launcher 等）
        → 前端：web/src/types/protocol.ts 只 export type *，不打包 zod
```

**两个入口是硬边界**：`.` 只含类型与纯函数，前端从这里取；`./content` 含 zod 值，只给宿主用。前端引 `@bgm/contract/content` 会把生成物与 zod 打进浏览器包。

## 规则

**1. 契约只定义一次，宿主与前端都按包名引用。**

- **规则**：协议、诊断、工具族与消息块投影只写在这里；`web/src/types/protocol.ts` 只做 `export type * from '@bgm/contract'`，宿主侧只保留转发入口（`utils/generated/index.ts`、`utils/error/diagnostic-types.ts`、`utils/contract/tool.ts`）。
- **为什么**：两端各写一份「看起来一样」的类型，编译不报错、运行时字段落空；包名是唯一的依赖方向表达。
- **后果**：出现第二份定义时，改协议不会让另一端报错，只会在运行时丢掉字段。

**2. 改契约后重建 `dist`，再跑两端检查。**

- **规则**：改 `packages/contract/src/**` 后跑 `npm run build:contract`，然后 `npm run check:host` 与 `npm run check:web`；根 `npm run check` 已把这一步串进去。
- **为什么**：两端都按包名解析 `dist` 而不是源码目录，不重建等于改了对端看不见。
- **后果**：类型检查可能过（读的是旧 d.ts），运行时行为却与新源码不一致。

**3. 生成物不许手改。**

- **规则**：`packages/contract/src/content/index.ts` 只由 `npm run gen:content` 产出；`npm run check:content` 会比对与组件源码是否一致。
- **为什么**：它是 12 个展示工具入参与实验室字段表单的唯一来源，手改的部分下一次生成就被覆盖。
- **后果**：模型按新 schema 调用、宿主按旧 schema 校验，返回 `INVALID_INPUT`。

**4. 这一层不依赖任何一端。**

- **规则**：不 import `bangumi/` 或 `web/` 的源码，不用 Node 内置模块与浏览器 API；`content` 子路径的 zod 是唯一运行时依赖。
- **为什么**：被两端引用的一层一旦反向依赖某一端，就退化成那一端的内部文件。
- **后果**：前端构建会连带打包宿主实现，或宿主被浏览器专用代码污染。

## 边界

不覆盖：业务查询与工具实现（`bangumi/src/tools/`）、页面渲染（`web/src/**`）、HTTP 与 SSE 的连接与鉴权（`bangumi/src/utils/web/`）。生成规则本身在 `tools/gen-content.mjs`，见 [content](../content/index.md)。
