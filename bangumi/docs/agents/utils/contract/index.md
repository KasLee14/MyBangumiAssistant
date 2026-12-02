# contract：跨域纯类型

> 覆盖 `bangumi/src/utils/contract/` ｜ 核对 2026-11-30

## 功能介绍

两个文件：`tool.ts` 装**工具面、装配层与 Web 层三方共用的形状**（工具怎么声明、目录怎么描述、入口注入什么）；`prompt.ts` 装一段提示词与整套提示词配置的形状（标签名、正文、动态规则）。两者都不含实现与运行时依赖，所有 import 都是 `import type`。

这一层存在的理由是打断类型环：`src/tools/` 要声明工具、`utils/agent/` 要把它投影进 Pi、`utils/web/` 要按它渲染过程区——三方若各自定义一份「看起来一样」的类型，编译不报错、运行时字段落空。放在这里，谁都能引，谁也不依赖谁。

工具族词汇（`ToolFamily`）定义在跨端契约包 `@bgm/contract`，这里只转发给宿主内部；改词汇要去 `packages/contract/src/tool-family.ts`，不在这里加值。

## 读法

1. 要写一个新工具或改一个工具声明 → 先读 `BangumiTool` 与 `ToolPresentation`，它们规定了 `defineTool` 必须交出什么。
2. 要改工具目录页或过程区显示 → 读 `ToolCatalogEntry` / `ToolCatalog` / `ToolPresentation` 的 `summaryKeys` 与 `group`。
3. 要改入口注入项 → 读 `HostCapability`（`tools`、`systemPrompt`、`promptSections`、`toolPrompts`、`toolContracts` 与 `promptNotes` 六项）。
4. 要写一段提示词 → 读 `PromptSection`：`tag` 是小写蛇形标签名，`text` 是标签内正文；按结果追加的短提示用 `PromptNoteRule`（含 `condition` / `when`）；单个工具的调用约定用 `ToolContract`（`tag`、`readings`、`display`、`example`）；整套配置是 `PromptConfig`。渲染在 `utils/text/prompt.ts` 与 `src/prompt/tools/render.ts`，不在本目录。
5. 需要 `ToolFamily` 的合法值 → 去 `packages/contract/src/tool-family.ts`，不要在这里补字面量。

## 索引

| 类型 / 接口 | 它是什么 | 谁消费 |
|---|---|---|
| `ToolFamily` | 工具族词汇，转发自 `@bgm/contract`，只服务呈现 | 工具声明、Web 工具视图 |
| `ToolPresentation` | 呈现规格：`title`、`family`、`summaryKeys`；`contentResult` / `contentKind` / `group` 只在展示工具存在时才有意义（当前 `CONTENT_TOOLS` 为空） | 工具声明、目录投影、过程区标题 |
| `BangumiTool` | 一个工具的全部声明事实：`name`、`description`、`presentation`、`input`（`z.ZodRawShape`）、可选 `api`、可选 `results`（执行可能产出的结果种类）、可选 `terminate`、`execute` | `src/tools/` 声明、`utils/agent` 注册、`utils/web` 呈现 |
| `ToolCatalogEntry` | 目录页里一个工具的注册事实：JSON Schema、`exposure`、`defaultActive`、`executionMode` 与呈现规格 | 工具目录、`/api/tools` |
| `ToolCatalogGroup` / `ToolCatalog` | 一组工具的标题、说明、性质与成员；整张目录是只读数组 | 目录页、过程区分组 |
| `HostCapability` | 宿主注入契约：`tools`（声明清单）、`systemPrompt`（完整提示词）、`promptSections`（系统段原文）、`toolPrompts`（工具名到调用时披露段的映射）、`toolContracts`（工具名到渲染前调用约定的映射）与 `promptNotes`（结果驱动的动态段） | `launcherMain` → `utils/launcher` |
| `PromptSection` | 一段提示词的形状：`tag`（小写蛇形，同时是 XML 标签名）与 `text`（标签内正文） | `src/prompt` 的文案、`utils/text` 的渲染、`utils/agent` 的披露 |
| `ToolContract` | 一个工具的调用约定：`tag`、`readings`（数据口径，一行一条）、`display`（展示补充）与 `example`（一条合法参数，入口按工具 schema 校验）；渲染成 `<xxx_contract>` 在 `src/prompt/tools/render.ts` | `src/prompt/tools/` 的六个契约、`buildToolPrompts`、`/api/prompts` 的槽位投影 |
| `PromptNoteRule` | 一条动态段：`tag`、命中的 `tool`、人读 `condition`、机器判定 `when`（字段路径 + 目标值）与从已解包结果生成正文的 `text` | `src/prompt/parts/notes.ts`、`utils/agent` 的披露 |
| `PromptConfig` | 整套提示词配置：常驻 `system` 段数组、`tool`（工具名到 `ToolContract` 的映射）与 `notes` 动态段 | `src/prompt/index.ts` 的 `PROMPT_CONFIG` |

## 规范

**1. 只放类型，不放实现。**

- **规则**：本目录只允许 `import type` 与接口、类型别名；不 import 任何运行时值，不写函数。
- **为什么**：它要被 `utils/web` 与 `src/tools` 同时引用，一旦带来运行时依赖，纯类型层就变成了某一侧的实现细节。

**2. 形状只定义一次。**

- **规则**：工具的声明形状写在这里，`src/tools/lib/contract.ts` 的 `defineTool` 按它返回，`utils/agent/extension/blueprint.ts` 按它投影；任何一侧都不得再定义第二份同名字段。
- **为什么**：两端各写一份时，改协议不会让另一端报错，只会在运行时丢字段。

**3. 工具族词汇归跨端契约包。**

- **规则**：`ToolFamily` 只在 `packages/contract/src/tool-family.ts` 加值；本文件只转出类型。
- **为什么**：前端也按同一组族名渲染图标与配色，词汇分裂会让同一工具在两端归到不同族。

**4. 注入项只加「入口能提供的事实」。**

- **规则**：`HostCapability` 只放 `tools`、`systemPrompt`、`promptSections`、`toolPrompts` 与 `promptNotes`——前者是工具声明清单，其余是入口从 `src/prompt/` 渲染/取出的文案事实，且 `toolPrompts` 的键必须与 `tools` 的名字集合一致（对账在 `launcherMain`）。需要新事实时先问「它能不能由这五项投影出来」，能就不要加。
- **为什么**：入口是唯一注入点，注入项越多，底层越容易从「被注入」退回「自己知道」。

## 边界

不覆盖：跨端协议类型、诊断类型与消息块投影（在 `packages/contract/src/`，见 [generated](../generated/index.md) 与 [error](../error/index.md)）；工具实现（[tools](../../tools/index.md)）；注册投影（[agent](../agent/index.md)）。
