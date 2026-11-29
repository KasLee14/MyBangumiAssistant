# page/tools：工具管理

> 覆盖 `web/src/page/tools/` ｜ 核对 2026-11-29

## 功能介绍

`/tools` 是**宿主工具目录的只读页面**：左侧 280px 按工具组列出全部工具，右侧展示当前工具的中文标题、工具名、说明、注册配置、参数表与「原始 JSON」折叠块。顶部另有「系统提示词（模型可见）」折叠块，内容来自宿主的 `BANGUMI_SYSTEM_PROMPT`（`src/prompt/` 拼好的整段提示词）。

页面数据只有一处来源：`GET /api/tools` 返回的 `ToolCatalogView`。宿主的 `launcher/tool-catalog.ts` 由注入的工具清单（`BANGUMI_TOOLS`）投影出目录、再转成视图：注册形状来自 `agent/extension/blueprint.ts` 的 `toolBlueprint`，中文标题与摘要字段来自各工具声明的 `presentation`；浏览器不写工具名、说明、参数或注册配置的第二份。

## 索引

| 文件 | 含义 | 路径 | 场景 |
|---|---|---|---|
| `index.tsx` | 页面装配：拉取目录、单选状态、加载与错误态、顶部返回入口 | `web/src/page/tools/index.tsx` | 改页面骨架、拉取时机或状态 |
| `components/ToolSidebar.tsx` | 左列：按组列工具、中文名 + 工具名、当前项高亮 | `web/src/page/tools/components/ToolSidebar.tsx` | 改工具列表或选择交互 |
| `components/ToolDetail.tsx` | 右列：说明、注册配置、参数表与原始 JSON | `web/src/page/tools/components/ToolDetail.tsx` | 改详情展示 |
| `utils/schemaParams.ts` | 纯函数：JSON Schema 的 `properties` / `required` / `default` → 参数行 | `web/src/page/tools/utils/schemaParams.ts` | 改参数类型摘要或默认值文案 |
| `types/toolParams.ts` | 页面私有的参数行形状 | `web/src/page/tools/types/toolParams.ts` | 改参数行字段 |
| `styles/tools.css` | 页面版式与皮肤；两侧留白、详情列宽 920px | `web/src/page/tools/styles/tools.css` | 改工具页样式 |

## 规则

### 单一真相源

**1. 工具清单不在前端写第二份。**

- **规则**：页面只调用 `fetchTools()`；工具名、说明、参数 JSON Schema、`exposure` / `defaultActive` / `executionMode`、中文标题与工具族都由宿主下发。类型统一从 `web/src/types/protocol.ts` 转发，不在页面另定义工具形状。
- **为什么**：工具页要展示的是宿主真实注册结果；在浏览器里再列一份清单，任何工具增删或 schema 改动都会与宿主漂移。
- **后果**：页面显示旧工具或旧参数，且类型检查与注释检查都不会报错。

**2. 参数表由 JSON Schema 现推，不写字段名。**

- **规则**：`utils/schemaParams.ts` 只读 `properties`、`required` 与 `default`，按属性顺序生成参数行；参数类型、必填与说明也从 schema 取，不在页面为某个工具写特例。
- **为什么**：6 个工具的字段各不相同，手写字段表会与 `bangumi/src/tools/impl/` 里各工具的 zod 声明形成两份事实。
- **后果**：改工具 schema 后参数表缺项或显示旧说明，而页面不会报错。

### 状态归属

**3. 选中工具留在页面状态，不进 URL 与 store。**

- **规则**：`index.tsx` 的 `selected` 是组件内 `useState`；页面顶部只有回 `/` 的链接，侧栏入口只做 `navigate(PATH.tools)`。
- **为什么**：这是「正在看哪个工具」的临时状态，不是页面级分流；进 URL 要处理刷新恢复与前进后退，进 store 则会让一个只读页参与全局状态。
- **后果**：刷新后选中的工具丢失或回到第一个，用户会以为页面记不住选择。

### 失败可见

**4. 目录读取失败要显示原因，不静默空页。**

- **规则**：`fetchTools()` 抛错时把 `message` 显示在页面上；未完成前显示「正在读取宿主工具目录…」，不渲染空白列表。
- **为什么**：工具页没有本地兜底数据，失败时空白无法区分「宿主没有工具」与「请求失败」。
- **后果**：用户只看到空页，排查时无法判断是宿主未启动、鉴权失效还是接口异常。
