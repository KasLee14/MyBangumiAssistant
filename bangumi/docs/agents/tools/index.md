# tools：工具面

> 覆盖 `bangumi/src/tools/` ｜ 核对 2026-11-30

## 功能介绍

模型看到的全部能力都在这一层：**6 个只读查询工具 + 12 个展示工具**。这是日常迭代的主入口——加能力、改参数、改中文标题都从这里开始。

查询工具一个工具一个文件夹（`impl/read/<工具>/`），固定三个文件：`index.ts` 只声明 `name`、`description`、`presentation` 并整合 `schema` 与 `execute`；`schema.ts` 只放 zod 输入契约；`execute.ts` 收纳全部执行逻辑（模式互斥、上游分派与载荷拼装）。展示工具不手写，由 `impl/content/index.ts` 遍历跨端 content 契约（`@bgm/contract/content`）为每种卡片生成一个 `render_*`。

两者都在 `lib/catalog.ts` 汇总成 `BANGUMI_TOOLS`，`src/launcherMain.ts` 只从这里取清单注入宿主。Pi 的注册定义、工具目录与过程区标题都由 `utils/` 从这份清单投影，这一层不再交出注册函数或目录；给模型的路由文案在 [prompt](../prompt/index.md)，不在这一层。

它只依赖 `utils/bangumi`（客户端与投影）、`utils/contract`（`BangumiTool` 声明形状）与 `utils/generated`（展示工具契约），不依赖 agent、web、launcher——工具是被注入的，不是被底层发现的。

## 读法

1. **改一个工具的输入** → `impl/read/<工具>/schema.ts`，只动 zod 与字段说明。
2. **改一个工具的行为** → `impl/read/<工具>/execute.ts`，模式互斥与上游分派都在这里。
3. **改工具名、中文标题、摘要字段** → `impl/read/<工具>/index.ts` 的 `defineTool` 声明。
4. **加一个查询工具** → 新建 `impl/read/<工具>/` 三文件，再到 `lib/catalog.ts` 的 `BANGUMI_TOOLS` 登记。
5. **加一张卡片（展示工具）** → 不改这一层，去改前端 `web/src/components/content/impl/<Kind>/` 并跑 `npm run gen:content`。
6. 先看 `lib/contract.ts` 的 `defineTool` 形状，再读具体工具；读展示工具一律从 `impl/content/index.ts` 开始。

## 查询工具与上游

| 工具 | 文件夹 | 覆盖的上游 |
|---|---|---|
| `search` | `bangumi/src/tools/impl/read/search/` | `/v0/search/subjects`、`/v0/search/persons`、`/v0/search/characters` |
| `browse` | `bangumi/src/tools/impl/read/browse/` | `/calendar`、`/v0/subjects` |
| `get_details` | `bangumi/src/tools/impl/read/details/` | `/v0/subjects/{id}`、`/v0/persons/{id}`、`/v0/characters/{id}`、`/v0/episodes/{id}` |
| `get_relations` | `bangumi/src/tools/impl/read/relations/` | `/v0/subjects/{id}/{...}`、`/v0/persons/{id}/{...}`、`/v0/episodes` |
| `get_subject_comments` | `bangumi/src/tools/impl/read/comments/` | `/p1/subjects/{id}/comments` |
| `get_user_collections` | `bangumi/src/tools/impl/read/collections/` | `/v0/users/{username}/collections` |

12 个展示工具由 `CONTENT_KINDS` 生成，工具名是 `render_subject_cards`、`render_stats_card`、`render_progress_view`、`render_info_box`、`render_data_table`、`render_timeline`、`render_tag_cloud`、`render_gallery`、`render_compare_table`、`render_quote_block`、`render_callout`、`render_link_list`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/tools/index.ts` | 唯一导出面：`BANGUMI_TOOLS` | 入口注入 |
| `bangumi/src/tools/lib/catalog.ts` | 有序清单：6 个查询工具 + `CONTENT_TOOLS` | 加查询工具、调声明顺序 |
| `bangumi/src/tools/lib/contract.ts` | `defineTool`、`rejectUnexpectedFields`、`SUBJECT_TYPE` | 加共享输入原语 |
| `bangumi/src/tools/impl/read/<工具>/index.ts` | 单工具声明：name、description、presentation，整合 schema 与 execute | 改工具名 / 中文标题 / 摘要字段 |
| `bangumi/src/tools/impl/read/<工具>/schema.ts` | 单工具 zod 输入契约与字段说明 | 改参数 |
| `bangumi/src/tools/impl/read/<工具>/execute.ts` | 单工具执行：模式互斥、上游分派与载荷拼装 | 改行为 |
| `bangumi/src/tools/impl/content/index.ts` | 遍历 `CONTENT_SPECS`，为每种卡片生成一个 `render_*` 展示工具 | 改展示工具的 `props` 包装、`terminate`、描述模式 |

## 规范

**1. 查询工具一个文件夹，三个文件职责固定。**

- **规则**：`index.ts` 只声明并整合，`schema.ts` 只放 zod 契约，`execute.ts` 只放执行逻辑。
- **为什么**：三份职责各自单点修改——改参数只动 `schema.ts`、改行为只动 `execute.ts`、改标题只动 `index.ts`；执行逻辑写回 `index.ts` 后，契约、文案与业务逻辑会重新混在一处。

**2. 展示工具不手写。**

- **规则**：新增展示工具不是加文件，而是在 `web/src/components/content/impl/<Kind>/` 加组件与 meta，跑仓库根 `npm run gen:content`，`impl/content/index.ts` 会自动多出一个 `render_*`。
- **为什么**：展示工具的 name、description、`props` schema 全部来自 content 契约；手写会与前端 Props 漂移，模型按旧字段调用收到 `INVALID_INPUT`。

**3. 呈现规格与工具声明同文件。**

- **规则**：查询工具的 `presentation`（中文标题、`family`、`summaryKeys`）写在 `impl/read/<工具>/index.ts`；展示工具的 `presentation` 由生成器从 `title` / `contentKind` 填，`group: 'display'`、`contentResult: true`、`terminate: true`。
- **为什么**：改名或换摘要字段时，声明与展示必须一起改；分两处就会漂成两个来源。漏改时过程区回退「工具调用」，且没有红灯。

**4. 工具名与参数是模型契约，改它等于改协议。**

- **规则**：6 个查询工具名与参数名逐字固定；12 个展示工具名由 `<Kind>.meta.ts` 的 `toolName` 固定（`render_<snake_case>`）。新增能力优先扩展现有工具的 `mode` / `entity` / `kind`，不新起同义工具。
- **为什么**：模型按名字与参数调用，`BANGUMI_INSTRUCTIONS`（见 [prompt](../prompt/index.md)）也按它们写，改名会让模型按旧路由调用。

**5. 展示工具执行后跳过自动追随的模型请求。**

- **规则**：`render_*` 在 `defineTool` 里带 `terminate: true`，`blueprint.ts` 把它透传进 `AgentToolResult`；只有一批工具全部 terminate 时 Pi 才跳过后续请求。
- **为什么**：卡片只是展示，没有新信息需要模型再回答一次；不 terminate 会多一轮「正在处理」。混合批次里查询工具不 terminate，模型会正常继续。

**6. 工具面只增不改的能力边界。**

- **规则**：不增加修改类工具、账户凭据通道、NSFW 与私有收藏读取，也不恢复按需发现；12 个展示工具全量可见。
- **为什么**：匿名公开只读是既定产品口径，工具清单就是这条口径的可执行版本。

## 边界

不覆盖：系统提示词的路由文案（[prompt](../prompt/index.md)）；HTTP 客户端、代理、错误码与实体投影（[bangumi](../utils/bangumi/index.md)）；content 契约本身与生成器（[generated](../utils/generated/index.md)）；声明到 Pi 定义的投影（[agent](../utils/agent/index.md)）；工具目录与过程区呈现（[launcher](../utils/launcher/index.md)、[web](../utils/web/index.md)）。
