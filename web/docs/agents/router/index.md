# router：路由层

> 覆盖 `web/src/router/` ｜ 核对 2026-11-25

## 功能介绍

`web/src/router/` 只管一件事：**哪个地址渲染哪个页面**。路由装配、路由表与全局未命中页都在这里；会话切换、弹窗开合、过程区展开等状态**不进 URL**，它们在 `web/src/store/`。

地址字面量的唯一来源是 `web/src/constants/paths.ts`（本层引用它，不在路由表里写裸字符串）。

## 索引

本层只有装配点、路由表与未命中页三处：加页面路由改路由表。后两行不在本层目录，改到相关处才需要看。

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 唯一装配点：模块作用域建 `createBrowserRouter(routes)`，导出 `AppRouter`（`web/src/main.tsx` 只引用它） | `web/src/router/index.tsx` | 改路由实例的创建位置 |
| `routes.tsx` | 路由表：`/`、`/lab`、`/tools`、`/agent`、`*` 五项，**没有 layout 层**（原 `RootLayout` 只包一层裸 `<Outlet />`，已随文档页删除）；`/lab` 与 `/agent` 用 `lazy` 按需加载，示例载荷与配置目录只在这些路由被访问时下载 | `web/src/router/routes.tsx` | 加一个页面路由；改路由结构或按需加载 |
| `NotFound.tsx` | 全局未命中页（`*` 分支）：显示出错路径 + 一条明确出口，形态复用 `.appFallbackPage` / `.appEmpty*` / `.button` | `web/src/router/NotFound.tsx` | 改全局未命中页 |
| `paths.ts`（在 `constants/`，非本层） | `PATH`（`home` / `lab` / `tools` / `agent`）：地址字面量的唯一来源 | `web/src/constants/paths.ts` | 改地址（如 `/lab` 换成别的） |
| `server.ts`（在宿主，非本层） | SPA 回落：为无扩展名的未知路径返回 `index.html` | `bangumi/src/utils/web/server.ts` | 深链或刷新 404 时排查 |

## 规则

### 单一真相源

**1. 路径字面量只从 `constants/paths.ts` 取。**

- **规则**：`web/src/router/routes.tsx` 里不写 `'/lab'` 这类裸字符串，一律引用 `PATH`。
- **为什么**：路径常量同时被页面与组件消费（侧栏品牌行双击进实验室、侧栏按钮进工具管理），写两处就会有两份地址。
- **后果**：改地址时漏改一处，页面之间链接指向 404 而路由本身正常。

### 状态归属

**2. 只有页面级分流进 URL。**

- **规则**：会话、弹窗、过程区开合、设置子屏等一律留在 `web/src/store/`；`PATH` 里没有 `:sessionId` 一类的动态段，也没有任何动态段。
- **为什么**：这些状态是「正在做的事」，不是「在哪一页」；进了 URL 就要处理前进后退与刷新恢复。
- **后果**：URL 语义膨胀，刷新后会出现半截状态，返回键行为变得不可预测。

### 技术边界

**3. 用 History 模式，不用 hash。**

- **规则**：地址形如 `/lab`；代价由宿主承担——`bangumi/src/utils/web/server.ts` 必须为无扩展名的未知路径回落 `index.html`。
- **为什么**：地址可读、可分享、可深链。
- **后果**：宿主侧漏掉 SPA 回落时，深链与刷新都是 404，而应用内跳转一切正常（极易误判为前端 bug）。
