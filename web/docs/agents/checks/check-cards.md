# check-cards：生成物一致性检查

> 覆盖 `tools/gen-content.mjs` ｜ 核对 2026-12-01

## 功能介绍

检查链第 4 步。生成器原本从卡片源（`impl/<Kind>/index.tsx` 的组件 Props 与 `<Kind>.meta.ts`）解析出实验室表单与宿主的 content 契约，落成两份生成物。**11 种展示卡片已全部退场**，卡片源随之一并删除（见文末「不要去找的旧路径」），于是：

- 生成器检测不到卡片源时按「零张卡片」处理，只产出一份**空契约** `packages/contract/src/content/index.ts`（`CONTENT_SPECS = {}`、`CONTENT_KINDS = []`、`contentGuidance()` 返回空串）；
- 实验室生成物 `content-cards.generated.json` 不再产出（`gen:cards` 会打印「没有展示卡片，跳过」）。

同一个脚本两种模式：`gen:cards` 写盘（内容没变就不写，避免 dev 期触发 HMR），`check:cards` 只比对。生成物永远不许手改——手改的部分会在下一次运行被覆盖，而这一步会先把它判红。

模型侧现在有 10 个查询工具；`CONTENT_TOOLS` 当前直接导出空数组，恢复卡片时再按 `CONTENT_SPECS[kind].exposed` 装配。

## 命令

```bash
npm run check:cards                 # 在 web/ 下；= node ../tools/gen-content.mjs --check
npm run gen:cards                   # 写盘模式
npm run check:content               # 在仓库根；等价于 --check
npm run gen:content                 # 在仓库根；写盘
node tools/gen-content.mjs [--check]  # 直接跑脚本，两处目录都可用
```

- 通过：`content-cards.generated.json 与宿主 content 契约均与源码一致`（零卡片时只比对契约），退出码 0。
- 失败：`生成失败：<原因>`（脚本自判错误）或 `生成失败（未预期错误）：<堆栈>`，退出码 1。

## 解析与校验

恢复展示卡片时（当前不适用），生成器按下列口径解析：

| 环节 | 口径 |
|---|---|
| 扫描范围 | 卡片源 `impl/<Kind>/index.tsx`（相对 `web/src/components/content/`）；每个目录必须有 `<Kind>.meta.ts` |
| Props interface | 文件名即 kind，必须能找到 `<Kind>Props`；载荷是数组根时另需 `<Kind>ItemProps`，且根类型写成 `type <Kind>Props = <Kind>ItemProps[]` |
| 展示元数据 | `<Kind>.meta.ts` 必须提供 `title` / `usage` / `toolName` / `root`；`root` 与 Props 的根形态必须一致 |
| 是否对模型可见 | `<Kind>.meta.ts` 的 `exposed: true` 才会被 `contentGuidance()` 与 `CONTENT_TOOLS` 列出；缺省为 `false` |
| 顺序 | 取自卡片源的聚合表（`content/meta.ts` 的 `CONTENT_META` 键序）；键序就是工具声明与实验室左列的顺序 |
| 字段元数据 | 字段名、可选性、字符串字面量联合（进下拉）、数组元素形状（进结构化列表）、跨文件的字面量别名（从 `packages/contract/src/protocol.ts` 读）、JSDoc 里的 `说明（例：值）` |
| 宿主契约 | 从 Props 生成 zod schema；`z.infer` 生成 `ContentProps` / `ContentBlock`；每个 kind 生成一个展示工具的输入 `props` |
| 字段说明 | JSDoc 的 `hint` 同时写进实验室字段与 zod 的 `.describe()`，工具参数 JSON Schema 因此带说明 |

生成器只用 TypeScript 的语法树、不建 Program：`createProgram` 会把整条 React 类型链拉进来，低配机器上会 OOM。代价是它只按语法形状推断字段类型，解析不了的类型直接判失败，而不是猜一个控件。

## 失败与修复

| 报错 | 含义 | 修法 |
|---|---|---|
| `宿主 content 契约与组件源码不一致` | 生成器模板改了，`packages/contract/src/content/index.ts` 没重跑 | `npm run gen:content` 后提交 |
| `content-cards.generated.json 与组件源码不一致` | 有卡片源时生成物没重跑 | `npm run gen:cards` 后提交 |
| `缺少 <Kind>.meta.ts` | 新增目录时漏了展示元数据 | 补 `<Kind>.meta.ts`，写 title / usage / toolName / root |
| `读不出 meta.ts 的 CONTENT_META` | 聚合表被改坏 | 恢复 `CONTENT_META` 的对象字面量写法 |
| `meta.root 是 X，但组件 Props 的根形态是 Y` | 数组根与对象根写反了 | 改 meta 的 `root`，或把根类型改成数组 |
| `找不到 <Kind>Props interface` | props 接口没按约定命名 | 改名成 `<Kind>Props`；数组根再用 `<Kind>ItemProps` |
| `类型无法进表单` / `不支持的类型` | 字段类型没有对应的控件或 zod 转换 | 换成基础类型、字面量联合、数组、内联对象或 `Record` |
| `不支持的类型引用` | 字段引用了生成器不认识的类型 | 改成同文件 interface、协议字面量别名或内联类型 |

## 边界

- 只保证「生成物与源码一致」，不保证实验室里预览渲染得对——那是运行时行为。
- 组件 Props 可选字段必须写成 `key?: T | undefined`：生成物用 zod `.optional()`，`web/tsconfig` 开了 `exactOptionalPropertyTypes`。
- `（例：值）` 的括号与格式是生成器的解析契约，改一个字就可能让这个字段退回空值。
- 不查生成物的语义：字段 hint 写错、例值不合理，它照样通过。

## 不要去找的旧路径

下列路径随 11 种展示卡片一并删除，本文只在「恢复卡片时需要重建哪些东西」的语境下提到它们：

| 旧路径 | 现状 |
|---|---|
| `web/src/components/content/impl/` | 11 张卡片的组件与 `<Kind>.meta.ts` 已删除 |
| `web/src/components/content/meta.ts` | 聚合表已删除；没有卡片源时生成器直接产出空契约 |
| `web/src/components/content/content-cards.generated.json` | 实验室生成物已删除；没有卡片源时不再产出 |
