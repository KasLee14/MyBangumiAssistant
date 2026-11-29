# mcp/catalog：工具目录、发现与派生

> 覆盖 `bangumi/src/mcp/catalog/` ｜ 核对 2026-11-29

## 功能介绍

回答三个问题：**有哪些工具**、**模型看到什么 schema**、**怎么按用途发现**。

- 目录由 `createCatalog()` 工厂装配：注册声明、注入候选字段、派生输出/模型 schema、编译输入 schema，返回只读的 `ToolCatalog`；模块底部导出 `catalog` 单例，`TOOL_DEFINITIONS`、`findToolDefinition` 等具名导出都指向它。工具声明在 `tools/<域>/<工具>.ts`。
- 每个工具声明带 `effect`（`read` / `write`），`agent/extension/tools/registry.ts` 与确认政策都按它自动跟随。
- 发现走 `discover_bangumi_tools`：中文用途、分类、可遍历索引；加载后只在**下一次请求**的真实工具声明里出现完整 schema。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/catalog/index.ts` | 子域唯一出口（catalog / search-capabilities / tool-discovery） | 域外引用 |
| `bangumi/src/mcp/catalog/catalog.ts` | 目录装配：`createCatalog()` 工厂、`catalog` 单例、`TOOL_DEFINITIONS`、`validateToolArguments`、`findToolDefinition`、`BROWSE_CATEGORIES` | 改目录或参数校验 |
| `bangumi/src/mcp/catalog/definitions.ts` | 把 `tools/index.ts` 收束的对象逐项交给注册器；重复名与总数在启动期失败 | 改注册遍历 |
| `bangumi/src/mcp/catalog/schema-kit.ts` | 字段构造器与共享常量（分页、媒体类型、用户名、图片尺寸） | 给工具加字段 |
| `bangumi/src/mcp/catalog/schema-kit-types.ts` | `McpToolDefinition` 形状（纯类型） | 改声明形状 |
| `bangumi/src/mcp/catalog/tool-discovery.ts` | `discover_bangumi_tools` 与 `TOOL_DISCOVERY_INSTRUCTION` | 改发现体验 |
| `bangumi/src/mcp/catalog/search-capabilities.ts` | 搜索/浏览的可见范围：`searchFilter`、`compileSubjectSearch`、`SEARCH_LIMITATIONS` | 改搜索参数与覆盖说明 |
| `bangumi/src/mcp/catalog/derivation/output.ts` | 输出 schema 派生 | 改工具输出契约 |
| `bangumi/src/mcp/catalog/derivation/model.ts` | 模型可见 schema 派生 | 改模型看到的字段 |

## 规则

**1. 新增工具只写声明，不改目录的逐个登记。**

- **规则**：在 `tools/<域>/<工具>.ts` 导出 `definition` 与 `execute`，在 `tools/index.ts` 的 import、`all` 数组和 `EXECUTORS`（写工具用 `WRITE_EXECUTORS`）各登记一行。`catalog.ts` 只按 `effect` 派生。
- **为什么**：`catalog.ts` 的注释写明「不再逐个登记工具，只做装配与派生」；`definitions.ts` 负责「重复名与总数在启动期失败」。
- **后果**：回到逐个登记的老路后，声明与目录两处会漂移，`mcp.md` 与真实工具表不一致。

**2. 发现索引不是元数据读取权限。**

- **规则**：索引只含用途与字段名；加载只返回工具名、版本和状态；完整 schema 只出现在下一次真实请求的声明里。
- **为什么**：`tool-discovery.ts` 的说明写明「索引只缓存发现信息；新渲染能力由固定注册表及本次真实声明确定」。
- **后果**：把索引当权限，模型会按一页结果当全部能力，漏掉未列出的工具。

**3. 新增能力后 `mcp.md` 要重新生成。**

- **规则**：改完 schema 后 `cd bangumi && npm run build && node scripts/sync-mcp-doc.mjs`（或 `--check` 自查）。它**不**随 `npm run build` 自动跑。
- **为什么**：`mcp.md` 从 `dist` 产物渲染，读的是编译后的 `TOOL_DEFINITIONS` 与 `BATCH_INPUT_SCHEMA`。
- **后果**：不重新生成，字段表会静默停在旧版本，且没有任何测试会发现它过期。

## 边界

不覆盖：工具实现（在 `tools/`）、业务分派（在 [service](../service/index.md)）、模型可见工具集的装配（在 `agent/extension/tools/`）。
