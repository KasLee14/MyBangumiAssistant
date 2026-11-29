# tools：工具面

> 覆盖 `bangumi/src/tools/` ｜ 核对 2026-11-30

## 功能介绍

模型看到的全部能力都在这一层，**日常迭代只碰这个目录**：加一个工具就是新建一个 `impl/<工具>.ts`，再在 `lib/catalog.ts` 的 `BANGUMI_TOOLS` 加一行。入口 `src/launcherMain.ts` 只从这里取 `BANGUMI_TOOLS`（工具清单）注入宿主；Pi 的注册定义、工具目录与过程区标题都由 `utils/` 从这份清单投影，这一层不再交出注册函数或目录。给模型的路由文案不在这里，见 [prompt](../prompt/index.md)。

它只依赖 `utils/bangumi`（客户端与投影）和 `utils/contract`（跨域类型，含 `BangumiTool` 声明形状），不依赖 agent、web、launcher——工具是被注入的，不是被底层发现的。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/tools/index.ts` | 唯一导出面：`BANGUMI_TOOLS` | 入口注入 |
| `bangumi/src/tools/impl/search.ts` | `search`：zod 契约、模式互斥、上游分派、中文标题与摘要字段 | 改搜索参数 / 行为 |
| `bangumi/src/tools/impl/browse.ts` | `browse`：calendar 与 catalog 两种模式 | 改发现类查询 |
| `bangumi/src/tools/impl/details.ts` | `get_details`：subject / person / character / episode | 改详情字段 |
| `bangumi/src/tools/impl/relations.ts` | `get_relations`：六类关联列表 | 改关联查询 |
| `bangumi/src/tools/impl/comments.ts` | `get_subject_comments` | 改评论查询 |
| `bangumi/src/tools/impl/collections.ts` | `get_user_collections` | 改公开收藏查询 |
| `bangumi/src/tools/lib/contract.ts` | `defineTool`、`rejectUnexpectedFields`、`SUBJECT_TYPE`（声明形状 `BangumiTool` 在 `utils/contract/tool.ts`） | 加共享输入原语 |
| `bangumi/src/tools/lib/catalog.ts` | 6 个工具的有序清单 `BANGUMI_TOOLS` | 加工具、调顺序 |

## 规则

**1. 加工具只改两处，且都在 `src/tools/`。**

- **规则**：新建 `impl/<工具>.ts`（用 `defineTool` 写契约、`presentation`、`execute`），在 `lib/catalog.ts` 的 `BANGUMI_TOOLS` 里登记；路由文案若变化，同一次改 `src/prompt/instructions.ts`。Pi 注册、目录页与过程区标题都会自动跟随。
- **为什么**：`defineTool` 的返回值是唯一声明事实，`utils/agent/extension/blueprint.ts`（Pi 投影）与 `utils/launcher/tool-catalog.ts`（目录页）都只从它投影。
- **后果**：漏登记只少这一个工具——清单只有一处，不会出现「注册了但目录里没有」的第二种状态。

**2. 呈现规格与工具同文件。**

- **规则**：`presentation`（中文标题、`family`、`summaryKeys`）写在该工具的 `defineTool` 里，不在 `utils/web` 另维护工具名表。
- **为什么**：改名或换摘要字段时，声明与展示必须一起改；分两处就会漂成两个来源（改造前 `web/tool-view.ts` 的 `EXACT` 表就是反例）。
- **后果**：漏改时工具仍有回退标题「工具调用」，过程区丢失中文标题与参数摘要，且没有红灯。

**3. 工具名与参数是模型契约，改它等于改协议。**

- **规则**：6 个名字与参数名逐字固定；新增能力优先扩展现有工具的 `mode` / `entity` / `kind`，不新起同义工具。
- **为什么**：模型按名字与参数调用，`BANGUMI_INSTRUCTIONS`（见 [prompt](../prompt/index.md)）与前端文档也按它们写。
- **后果**：改名会让模型按旧路由调用，返回 `INVALID_INPUT`。

## 边界

不覆盖：HTTP 客户端、代理、错误码与实体投影（在 [bangumi](../bangumi/index.md)）；声明形状与跨域类型（在 [utils](../utils/index.md) 的 `contract/`）；声明到 Pi 定义与目录的投影（[agent/extension](../agent/extension/index.md)、[launcher](../launcher/index.md)）；注入点本身（`bangumi/src/launcherMain.ts`）；过程区渲染（在 [web](../web/index.md)）。
