# tools：工具面

> 覆盖 `bangumi/src/tools/` ｜ 核对 2026-11-30

## 功能介绍

模型看到的全部能力都在这一层：**6 个只读查询工具 + 12 个展示工具**。查询工具一个工具一个文件夹（`impl/read/<工具>/`），固定三个文件：`index.ts` 只声明 `name`、`description`、`presentation` 并整合 `schema` 与 `execute`；`schema.ts` 只放 zod 输入契约；`execute.ts` 收纳全部执行逻辑（模式互斥、上游分派与载荷拼装）。展示工具由 `impl/content/index.ts` 从跨端 content 契约（`@bgm/contract/content`，生成物在 `packages/contract/src/content/index.ts`）生成；两者都在 `lib/catalog.ts` 汇总成 `BANGUMI_TOOLS`，入口 `src/launcherMain.ts` 只从这里取清单注入宿主。Pi 的注册定义、工具目录与过程区标题都由 `utils/` 从这份清单投影，这一层不再交出注册函数或目录。给模型的路由文案不在这里，见 [prompt](../prompt/index.md)。

它只依赖 `utils/bangumi`（客户端与投影）、`utils/contract`（跨域类型，含 `BangumiTool` 声明形状）与 `@bgm/contract/content`（展示工具契约），不依赖 agent、web、launcher——工具是被注入的，不是被底层发现的。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/tools/index.ts` | 唯一导出面：`BANGUMI_TOOLS` | 入口注入 |
| `bangumi/src/tools/impl/read/search/index.ts` | `search` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/search/schema.ts` | `search` 的 zod 输入契约与字段说明 | 改搜索参数 |
| `bangumi/src/tools/impl/read/search/execute.ts` | `search` 执行：模式互斥、筛选条件拼装、三路上游分派 | 改搜索行为 |
| `bangumi/src/tools/impl/read/browse/index.ts` | `browse` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/browse/schema.ts` | `browse` 的 zod 输入契约：calendar 与 catalog 两种模式 | 改浏览参数 |
| `bangumi/src/tools/impl/read/browse/execute.ts` | `browse` 执行：两种模式的互斥校验与上游分派 | 改发现类查询 |
| `bangumi/src/tools/impl/read/details/index.ts` | `get_details` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/details/schema.ts` | `get_details` 的 zod 输入契约：实体、ID、include 与文本上限 | 改详情参数 |
| `bangumi/src/tools/impl/read/details/execute.ts` | `get_details` 执行：include 校验与四类实体分派 | 改详情字段 |
| `bangumi/src/tools/impl/read/relations/index.ts` | `get_relations` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/relations/schema.ts` | `get_relations` 的 zod 输入契约：源类型、kind、过滤与分页 | 改关联参数 |
| `bangumi/src/tools/impl/read/relations/execute.ts` | `get_relations` 执行：源类型与 kind 互斥、六类关联分派 | 改关联查询 |
| `bangumi/src/tools/impl/read/comments/index.ts` | `get_subject_comments` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/comments/schema.ts` | `get_subject_comments` 的 zod 输入契约：作品 ID、分页与字数上限 | 改评论参数 |
| `bangumi/src/tools/impl/read/comments/execute.ts` | `get_subject_comments` 执行：读公开吐槽并投影分页载荷 | 改评论查询 |
| `bangumi/src/tools/impl/read/collections/index.ts` | `get_user_collections` 声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/collections/schema.ts` | `get_user_collections` 的 zod 输入契约：用户名、类型、状态与分页 | 改收藏参数 |
| `bangumi/src/tools/impl/read/collections/execute.ts` | `get_user_collections` 执行：用户名校验与公开收藏投影 | 改公开收藏查询 |
| `bangumi/src/tools/impl/content/index.ts` | 遍历 `CONTENT_SPECS`，为每种内容卡片生成一个 `render_*` 展示工具 | 改展示工具的生成规则、`terminate`、`props` 包装 |
| `bangumi/src/tools/lib/catalog.ts` | 有序清单：6 个查询工具 + `CONTENT_TOOLS` | 加查询工具、调顺序 |
| `bangumi/src/tools/lib/contract.ts` | `defineTool`、`rejectUnexpectedFields`、`SUBJECT_TYPE` | 加共享输入原语 |

## 规则

**1. 查询工具加在 `impl/read/`；展示工具不手写。**

- **规则**：新增查询工具时新建 `impl/read/<工具>/` 文件夹，放 `index.ts`（`defineTool` 声明 `name` / `description` / `presentation` 并整合 `schema` 与 `execute`）、`schema.ts`（zod 输入契约）、`execute.ts`（执行逻辑，导出 `execute`），再在 `lib/catalog.ts` 的 `BANGUMI_TOOLS` 登记；新增展示工具不是加文件，而是在 `web/src/components/content/impl/<Kind>/` 加组件与 meta，跑 `npm run gen:content`（仓库根），`impl/content/index.ts` 会自动多出一个 `render_*` 工具。
- **为什么**：三份职责各自单点修改——改参数只动 `schema.ts`、改行为只动 `execute.ts`、改标题只动 `index.ts`；展示工具的 name、description、`props` schema 全部来自 content 契约，手写会与前端 Props 漂移。
- **后果**：把执行逻辑写回 `index.ts` 或把契约写进 `execute.ts`，拆分就失效，模型契约、展示文案与业务逻辑重新混在一处；展示工具手写后，前端改字段、宿主 schema 不跟，模型会收到 `INVALID_INPUT`。

**2. 呈现规格与工具声明同文件。**

- **规则**：查询工具的 `presentation`（中文标题、`family`、`summaryKeys`）写在 `impl/read/<工具>/index.ts` 的 `defineTool` 里；展示工具的 `presentation` 由生成器从 `title` / `contentKind` 填，`group: 'display'`、`contentResult: true`、`terminate: true`。
- **为什么**：改名或换摘要字段时，声明与展示必须一起改；分两处就会漂成两个来源。
- **后果**：漏改时工具仍有回退标题「工具调用」，过程区丢失中文标题与参数摘要，且没有红灯。

**3. 工具名与参数是模型契约，改它等于改协议。**

- **规则**：6 个查询工具名与参数名逐字固定；12 个展示工具名由 `<Kind>.meta.ts` 的 `toolName` 固定（`render_<snake_case>`）。所有展示工具的参数统一是 `{ props: <卡片 Props> }`，`TagCloud` 的 `props` 是数组。新增能力优先扩展现有工具的 `mode` / `entity` / `kind`，不新起同义工具。
- **为什么**：模型按名字与参数调用，`BANGUMI_INSTRUCTIONS`（见 [prompt](../prompt/index.md)）与前端文档也按它们写。
- **后果**：改名会让模型按旧路由调用，返回 `INVALID_INPUT`。

**4. 展示工具执行后跳过自动追随的模型请求。**

- **规则**：`render_*` 工具在 `defineTool` 里带 `terminate: true`；`blueprint.ts` 把 `terminate` 透传进 `AgentToolResult`。只有一批工具全部 terminate 时 Pi 才跳过后续请求。
- **为什么**：卡片只是展示，工具结果没有新信息需要模型再回答一次；不 terminate 会多一轮「正在处理」。混合批次（展示 + 查询）仍有查询工具不 terminate，模型会正常继续。
- **后果**：去掉 terminate，每次展示都会多一轮模型请求，界面出现多余的收尾延迟。

**5. 展示工具的结果由 web 层投影成正文卡片。**

- **规则**：`presentation.contentResult` 与 `contentKind` 由生成器填；`utils/web/tool-view.ts` 的 `contentResultOf` 只对这类工具把 `details.value.props` 投影成 `MessageBlock`，`session.ts` 在实时 `tool_execution_end` 与历史 `toolResult` 两处各追加一条 `assistant` 条目。
- **为什么**：工具结果本身在过程区展开体；正文卡片必须走同一份投影，实时与历史才不会分叉。
- **后果**：绕过 `contentResultOf` 手写条目，历史切换后卡片会消失或位置不一致。

## 边界

不覆盖：content 契约本身与“加卡片”的完整流程（在 [content](../content/index.md)）；HTTP 客户端、代理、错误码与实体投影（在 [bangumi](../bangumi/index.md)）；声明到 Pi 定义与目录的投影（[agent/extension](../agent/extension/index.md)、[launcher](../launcher/index.md)）；过程区渲染与卡片投影（在 [web](../web/index.md)）。
