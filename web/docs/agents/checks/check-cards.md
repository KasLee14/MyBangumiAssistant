# check-cards：生成物一致性检查

> 覆盖 `web/tools/gen-content-cards.mjs` ｜ 核对 2026-11-26

## 功能介绍

检查链第 4 步。卡片实验室的左列与字段表单不手写，而是由生成器从各内容块组件自己声明的 props 里解析出来，落成 `web/src/components/content/content-cards.generated.json`。这一步只做比对：重新解析一遍、渲染出应有的内容，与磁盘上的 JSON 逐字比较。

同一个脚本两种模式：`gen:cards` 写盘（内容没变就不写，避免 dev 期触发 HMR），`check:cards` 只比对。生成物永远不许手改——手改的部分会在下一次运行被覆盖，而这一步会先把它判红。

## 命令

```bash
npm run check:cards                      # 在 web/ 下；= gen-content-cards.mjs --check
npm run gen:cards                        # 写盘模式
node tools/gen-content-cards.mjs --check # 等价
```

- 通过：`content-cards.generated.json 与源码一致`，退出码 0。
- 失败：`生成失败：<原因>`（脚本自判错误）或 `生成失败（未预期错误）：<堆栈>`，退出码 1。

## 解析与校验

| 环节 | 口径 |
|---|---|
| 扫描范围 | `web/src/components/content/` 下的 `*.tsx`，跳过分发器、注册表、原语、兜底块等非内容块文件（`index.tsx`、`registry.tsx`、`payload.ts`、`ContentRaw.tsx`、`ContentErrorBoundary.tsx`、`ContentSkeleton.tsx`、`MessageBlocks.tsx`、`markdown.tsx`） |
| props interface | 文件名即 kind，必须能找到 `<Kind>Props`；载荷是数组根时另需 `<Kind>ItemProps` |
| 字段元数据 | 字段名、可选性、字符串字面量联合（进下拉）、数组元素形状（进结构化列表）、跨文件的字面量别名（从 `bangumi/src/utils/web/protocol.ts` 读）、JSDoc 里的 `说明（例：值）` |
| 双向校验 | 组件目录里的每个 kind 必须在注册表 `CONTENT_TITLES` 有对应条目，反之亦然——加了组件没登记、登记了没组件，都会失败 |
| 顺序与中文名 | 取自 `web/src/components/content/registry.tsx` 的 `CONTENT_TITLES`：键序就是实验室左列的顺序 |

生成器只用 TypeScript 的语法树、不建 Program：`createProgram` 会把整条 React 类型链拉进来，低配机器上会 OOM。代价是它只按语法形状推断字段类型，解析不了的字段直接判失败，而不是猜一个控件。

## 失败与修复

| 报错 | 含义 | 修法 |
|---|---|---|
| `content-cards.generated.json 与组件源码不一致` | 组件 props 或 JSDoc 改了，生成物没重跑 | `npm run gen:cards` 后重新提交 |
| `读不出 registry.tsx 的 CONTENT_TITLES` | 注册表的表结构被改坏 | 恢复 `CONTENT_TITLES` 的对象字面量写法 |
| `组件目录里没有 <Kind>.tsx（CONTENT_TITLES 有它）` | 登记了但文件不存在 / 文件名不匹配 | 补组件或删登记 |
| `<Kind>.tsx 没有对应的 CONTENT_TITLES 条目` | 加了组件没登记 | 在注册表登记并给中文名 |
| `找不到 <Kind>Props interface` | props 接口没按约定命名 | 改名成 `<Kind>Props`；数组根再用 `<Kind>ItemProps` |
| `类型无法进表单` | 字段类型没有对应的实验室控件 | 换成基础类型、字面量联合、数组或内联对象 |

## 边界

- 只保证「生成物与源码一致」，不保证实验室里预览渲染得对——那是运行时行为。
- `（例：值）` 的括号与格式是生成器的解析契约，改一个字就可能让这个字段退回空值；`components/content/` 下这类注释不受 `check:comments` 字数上限约束，正因如此。
- 不查生成物的语义：字段 hint 写错、例值不合理，它照样通过。
