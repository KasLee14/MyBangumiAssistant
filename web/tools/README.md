# web/tools：前端构建期与检查期脚本

`web/` 是**自治的 npm 项目**（自己的 `package.json` / `vite.config.ts` / `node_modules`），这些
脚本挂在 `web/package.json` 的 `scripts` 上，在 `web/` 下用 `npm run …` 跑；也可以直接
`node tools/<名字>.mjs`。它们都是零依赖的 `.mjs`，不参与打包。

| 脚本 | npm 命令 | 管什么 |
|---|---|---|
| `gen-content-cards.mjs` | `gen:cards` / `check:cards` | 生成物：卡片元数据 JSON |
| `check-imports.mjs` | `check:imports` | 引用链方向（4 条规则） |

## `gen-content-cards.mjs`

解析 `web/src/components/content/` 下每个组件自己声明的 props interface（字段名、可选性、
枚举成员、JSDoc 说明与 `（例：…）` 例值），生成
`web/src/components/content/content-cards.generated.json`——卡片实验室（`/lab`）的字段表单
从它派生。

```bash
npm run gen:cards      # 写盘（内容没变则不写）
npm run check:cards    # 只比对，不一致就红（进 check）
```

规则：

1. **生成物不许手改**——改组件的 props 或 JSDoc，再跑一次。
2. 组件的 props interface 必须叫 `<Kind>Props`（载荷是数组根的另有 `<Kind>ItemProps`）。
3. 例值写在字段注释里，格式 `说明（例：值）`；没有例值时按控件给一个空值
   （`text` → 空串、`number` → `0`、`select` → 第一个选项、`json` → `[]` / `{}`）。
4. 左侧列表的**顺序与中文名**来自注册表 `CONTENT_TITLES`（`web/src/components/content/registry.tsx`），
   键序即列表顺序；新增 kind 时在那里加一条，不要改这里。
5. 脚本要求「组件目录的 kind 集合」与 `CONTENT_TITLES` 的键集合**双向相等**：
   加了组件没登记、或登记了没有组件，都会失败。

## `check-imports.mjs`

只看「谁引了谁」，不执行代码。四条规则：组件不引路由、工具不引页面/组件、页面之间不互引、
顶层通用目录不引 `page/**`。改这些规则之前先看脚本头部的注释——那里写了为什么不用 eslint 的
zone 规则。
