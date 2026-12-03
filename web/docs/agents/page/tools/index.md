# page/tools：工具管理

> 覆盖 `web/src/page/tools/` ｜ 核对 2026-12-01

## 功能介绍

`/tools` 是**宿主工具目录的只读页面**：左侧 280px 按工具组列出全部工具，右侧按工具类型分流。

- **查询工具**（目录项带 `api`）：走 API 视图——类型切换、端点卡、参数表、请求/响应示例与可回链的 bgm.tv 页面。每个请求类型（`target` / `mode` / `entity` / `kind`）一份独立的入参、出参与页面。
- **其余工具**（当前没有展示工具，`ToolDetail` 里仍保留回落分支）：中文标题、工具名、说明、注册配置、参数表与原始 JSON。

页面数据只有一处来源：`GET /api/tools` 返回的 `ToolCatalogView`。宿主的 `launcher/tool-catalog.ts` 由注入的工具清单投影目录；查询工具的 `api` 字段来自各工具目录的 `api.ts`（`BangumiTool.api`），一路带到视图，浏览器不写端点、入参或出参示例的第二份。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：拉取目录、单选状态、加载与错误态、顶部返回入口 | `web/src/page/tools/index.tsx` | 改页面骨架、拉取时机或状态 |
| `components/ToolSidebar.tsx` | 左列：按组列工具、中文名 + 工具名、当前项高亮 | `web/src/page/tools/components/ToolSidebar.tsx` | 改工具列表或选择交互 |
| `components/ToolDetail.tsx` | 右列分流：有 `api` 走 API 视图，否则沿用目录详情 | `web/src/page/tools/components/ToolDetail.tsx` | 改详情入口或旧详情 |
| `components/ToolApiDetail.tsx` | API 视图：类型切换、端点卡、参数表、请求/响应与页面行 | `web/src/page/tools/components/ToolApiDetail.tsx` | 改 API 视图的字段或排版 |
| `utils/schemaParams.ts` | 纯函数：JSON Schema 的 `properties` / `required` / `default` → 参数行；只给无 `api` 的工具用 | `web/src/page/tools/utils/schemaParams.ts` | 改旧参数表 |
| `types/toolParams.ts` | 页面私有的参数行形状 | `web/src/page/tools/types/toolParams.ts` | 改参数行字段 |
| `styles/tools.css` | 页面版式与皮肤；详情区底色是 `--bgm-bg`（白卡要浮起来），展示块材质来自共享 `.appCard`，本文件只管版式与 JSON 记号色 | `web/src/page/tools/styles/tools.css` | 改工具页样式 |

## 规则

### 单一真相源

**1. 工具与 API 都不在前端写第二份。**

- **规则**：页面只调用 `fetchTools()`；工具名、说明、参数 JSON Schema、`exposure` / `defaultActive` / `executionMode` 与 `api` 都由宿主下发。`api` 的类型是 `ToolApiView`（`packages/contract/src/protocol.ts`），由查询工具目录下的 `api.ts` 声明，`launcher/tool-catalog.ts` 投影到目录。每个请求类型带 `resultKind` 挂到一种结果；`pageUrl` 不是手写字符串，而是宿主用 `RESULT_SPECS.site.page` 模板加样例参数渲染好的成品，页面只负责显示。
- **为什么**：工具页要展示宿主真实注册结果与真实上游；在浏览器里再写一份端点或示例，工具改一次就要改两处。
- **后果**：页面显示旧端点或旧示例，类型检查与注释检查都不会报错。

**2. 参数表按来源分流。**

- **规则**：有 `api` 的工具用 `api.variants[].params`；没有 `api` 的仍由 `schemaParams` 从 JSON Schema 推。不为某个工具写特例。
- **为什么**：查询工具的调用参数与它上游的 API 入参不是同一套（例如 subject 搜索的 `subject_type` 会组装进 `filter.type`），直接显示声明的 API 入参比反推更准。
- **后果**：两份参数口径混用，用户看到的字段与模型实际传的不一致。

### 状态归属

**3. 选中的工具与请求类型都留在页面状态，不进 URL 与 store。**

- **规则**：工具选择 `selected` 在 `index.tsx`；请求类型 key 在 `ToolApiDetail` 的 `useState`。页面顶部只有回 `/` 的链接。
- **为什么**：这是「正在看哪个工具、哪种请求」的临时状态，不是页面级分流；进 URL 要处理刷新恢复与前进后退，进 store 则会让一个只读页参与全局状态。
- **后果**：刷新后选中的工具或类型丢失，用户会以为页面记不住选择。

### 失败可见

**4. 目录读取失败要显示原因，不静默空页。**

- **规则**：`fetchTools()` 抛错时把 `message` 显示在页面上；未完成前显示「正在读取宿主工具目录…」，不渲染空白列表。
- **为什么**：工具页没有本地兜底数据，失败时空白无法区分「宿主没有工具」与「请求失败」。
- **后果**：用户只看到空页，排查时无法判断是宿主未启动、鉴权失效还是接口异常。
