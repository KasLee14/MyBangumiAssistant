# prompt：系统提示词与工具契约

> 覆盖 `bangumi/src/prompt/` ｜ 核对 2026-12-02

## 功能介绍

模型侧的文案分两层，统一由 `prompt/index.ts` 的 `PROMPT_CONFIG` 描述：

- **系统提示词**：七段，`parts/` 下每段一个 `PromptSection` 对象（`{ tag, text }`），由 `index.ts` 按「身份 → 路由 → 规则 → 结果协议 → 视图清单 → 展示口径 → 回答方式」渲染成 `<tag>\n正文\n</tag>` 再拼接，导出 `BANGUMI_SYSTEM_PROMPT`。每段必须常驻，因为模型在任何一轮都可能用到。
- **工具契约**：`tools/` 下一个工具一个文件，写成一个 `ToolContract` 对象（`tag`、`readings` 数据口径、`display` 展示补充、`example` 一条合法参数）。段文本**不手写**：入口的 `buildToolPrompts` 把对象与工具声明的 `results` 一起交给 `renderToolContract`，统一渲染成「首句列结果（中文名 + 视图名）→ `口径：` → `展示：` → `示例：`」的 `<xxx_contract>`（标签如 `<search_contract>`）。它们**不进初始系统提示词**，由 `utils/agent/extension/disclosure.ts` 在该工具执行成功后追加到结果文本末尾，模型下一次请求才看到。
- **动态段**：`parts/notes.ts` 的 `PromptNoteRule`，带人读 `condition` 与机器判定 `when`（字段路径 + 目标值），工具成功后按 `when` 判定再追加；目前只有 `search` 的 `<search_page_note>`（`page.hasMore = true` 时提示「其余条目未查看」）。

`PROMPT_CONFIG` 的三项分别是 `system`（段数组，顺序即渲染顺序）、`tool`（工具名到 `ToolContract` 的映射）与 `notes`（动态段）。入口从它取四样东西注入：渲染好的系统字符串、契约映射、渲染后的契约段与动态段。

视图知识按这两层分工：`parts/view.ts` 的 `VIEW_CATALOG` 常驻，给出**视图名与一句能力**、标记语法与选择原则，保证模型在没调用工具的一轮也知道有视图可用；工具契约的首句由 `results` 自动渲染出**该工具产出哪些结果、各配哪个视图**，`readings` 与 `display` 再补字段口径与裁剪要求，只在调用后付 token。视图名清单不手写——`@bgm/contract` 的 `VIEW_NAMES` 与 `VIEW_SUMMARIES` 是唯一来源，`VIEW_CATALOG` 由它们渲染，前端 `VIEW_SPECS` 也由 `ViewName` 强制对齐。工具的参数与枚举不在这里重复——那是 `src/tools/impl/read/<工具>/schema.ts` 的 JSON Schema，每次请求随工具声明下发。

`prompt/index.ts` 还导出 `BANGUMI_PROMPT_SECTIONS`、`BANGUMI_TOOL_CONTRACTS`、`BANGUMI_PROMPT_NOTES` 与 `buildToolPrompts`：`src/launcherMain.ts` 先跑 `assertToolResultCoverage`，再渲染契约——工具清单与契约清单缺一个或多一个、`example` 不是该工具 schema 能解析的参数，都直接让启动失败；前三项同时供 `/api/prompts` 投影，工具契约还会多投影 `readings` / `display` / `example` 三个槽位。

## 读法

1. 改「模型是谁、思考与回答语言」→ `parts/system.ts` 的 `IDENTITY`。
2. 改「怎么措辞、说多长、怎么给出处」→ `parts/system.ts` 的 `ANSWER_STYLE`。
3. 改「什么场景选哪个工具、选择顺序」→ `parts/instructions.ts` 的 `TOOL_ROUTING`。
4. 改「跨工具的硬规则」→ `parts/instructions.ts` 的 `TOOL_RULES`。
5. 改「工具结果里的标签与数据边界」→ `parts/instructions.ts` 的 `TOOL_RESULT_PROTOCOL`。
6. 改「有哪些视图、标记语法与选择原则」→ `parts/view.ts` 的 `VIEW_CATALOG`；视图名与一句能力在 `packages/contract/src/views.ts` 的 `VIEW_NAMES` / `VIEW_SUMMARIES`。
7. 改「视图与正文的分工」→ `parts/view.ts` 的 `RESULT_VIEW`。
8. 改单个工具的输出口径、展示补充与示例 → `tools/<工具>.ts`；改契约的排版（首句、`口径：`、`展示：`、`示例：`）→ `tools/render.ts`。
9. 改「按结果追加的短提示」→ `parts/notes.ts` 的 `PROMPT_NOTES`。
10. 要确认模型实际收到什么，直接看 `BANGUMI_SYSTEM_PROMPT` 的渲染结果，不要跳着拼七段。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/prompt/index.ts` | `PROMPT_CONFIG`（系统段、工具契约与动态段）与由它渲染的 `BANGUMI_SYSTEM_PROMPT` / `BANGUMI_TOOL_CONTRACTS` / `BANGUMI_PROMPT_NOTES` | 改注入顺序与总入口 |
| `bangumi/src/prompt/parts/system.ts` | `IDENTITY`（模型是谁、思考与回答语言）与 `ANSWER_STYLE`（结论先行、Markdown、长度、口径、出处、措辞，以及列表类只写一句结论、不写「几点说明」这类防御性段落） | 改人设、改回答方式 |
| `bangumi/src/prompt/parts/instructions.ts` | `TOOL_ROUTING`（场景与选择顺序）、`TOOL_RULES`（跨工具硬规则）、`TOOL_RESULT_PROTOCOL`（结果标签与数据边界） | 改路由、改通用规则 |
| `bangumi/src/prompt/parts/view.ts` | `VIEW_CATALOG`（由 `VIEW_NAMES` 渲染的视图名与一句能力、标记语法、选择原则，含「视图已展示的条目正文不重复列名」）与 `RESULT_VIEW`（视图与正文分工） | 加 / 改视图、改展示口径 |
| `bangumi/src/prompt/parts/notes.ts` | `PROMPT_NOTES`：按工具结果追加的动态段，目前是 search 的 `<search_page_note>` | 加 / 改结果驱动提示 |
| `bangumi/src/prompt/tools/index.ts` | `TOOL_CONTRACTS` 与 `buildToolPrompts`：工具名到契约对象的映射，以及「清单对账 + 示例校验 + 渲染」的注入前准备 | 加工具时登记契约 |
| `bangumi/src/prompt/tools/render.ts` | `renderToolContract`：把契约对象与工具声明的结果种类渲染成 `<xxx_contract>`，六段格式的唯一来源 | 改契约的排版格式 |
| `bangumi/src/prompt/tools/<工具>.ts` | 单工具契约：`tag`、`readings`（数据口径与硬约束）、`display`（视图标记用法）与 `example`（合法调用参数） | 改某工具的输出约束 |

## 规范

**1. 每段是一个 `PromptSection`，标签即身份。**

- **规则**：每段写成 `{ tag, text }`，`tag` 用小写蛇形（`/^[a-z][a-z0-9_]*$/`，与 Pi 的 section 名规则一致）；渲染统一走 `renderPromptSection`，不在别处手写 `<tag>`。
- **为什么**：标签是模型匹配「这段话属于哪一段」的依据；手写拼接时一个标签拼错，整段语义就降级为普通文本，且没有任何红灯。

**2. 系统提示词里不写工具参数。**

- **规则**：`TOOL_ROUTING` 只写「什么场景用哪个工具」与选择顺序，不写参数名、不枚举取值；参数唯一来源是 `schema.ts` 的 JSON Schema。
- **为什么**：schema 已经是模型可见的事实，抄第二遍后改参数必然留下一句过期说明，模型会按旧字段调用并收到 `INVALID_INPUT`。

**3. 视图知识分两层，视图名对应展示能力而不是数据形态。**

- **规则**：`VIEW_CATALOG` 常驻只写「视图名 + 一句能力 + 语法 + 选择原则」；字段细节、该工具配哪个视图、裁剪要求写在各工具契约里。视图名与一句能力只在 `packages/contract/src/views.ts` 加值，`VIEW_CATALOG` 由 `VIEW_NAMES` / `VIEW_SUMMARIES` 渲染，前端 `VIEW_SPECS` 由 `ViewName` 强制对齐。一个视图名描述一种展示能力（作品列表、人物列表），具体形态可以按数量或条目来源在前端决定：`subject-list` 按数量出卡片墙或比较表，`person-list` 按来源出卡片或 Staff 分组。语义不同的能力仍分开（作品角色、声优作品、角色搜索是三个视图）。
- **为什么**：全下放契约时，模型在没调用工具的一轮看不到任何视图清单，跨轮引用又依赖历史；全放常驻则每轮都为没用的视图付 token。分层后两边都成立；把形态从视图名里拿掉后，模型不必在一堆近义的视图名里选。名字手写两份时，加一个视图必然漏一处，且没有任何红灯。

**4. 工具契约必须与工具清单一一对应。**

- **规则**：新增/删除/重命名查询工具时，同一次改动里增删 `prompt/tools/<工具>.ts` 并在 `TOOL_CONTRACTS` 登记；`buildToolPrompts` 的对账会在缺项或多项时让启动失败。
- **为什么**：对账失败比「工具能用但模型不知道它的输出口径」更容易发现；后者只会在回答里表现为复述视图字段。

**5. 工具契约只有四个槽位，段文本由渲染器生成。**

- **规则**：`tools/<工具>.ts` 只写 `tag`、`readings`（结果字段怎么读、哪些不能推断，一行一条）、`display`（怎么用视图标记）与 `example`（一条合法参数）。首句「返回什么」不写——它由工具的 `results` 与 `RESULT_SPECS` 的 `label` / `view` 自动渲染。不写人设、不写其他工具怎么用、不写参数名与枚举（参数唯一来源是 `schema.ts` 的 `describe`）。
- **为什么**：契约随每次调用进入上下文，六段结构一致才不会让模型当成六种格式；而「有哪些结果、配哪个视图」已经是工具声明的事实，第二份手写既多付 token 又会漏项（改版前 `get_relations` 的首句就漏了「作品角色」）。

**6. 工具契约只写「调用后才有用」的内容。**

- **规则**：写字段口径（如 `page.total` 是估计值）、该工具特有的硬约束、视图标记用法与一个调用示例；不写人设、不写其他工具怎么用、不写参数枚举。
- **为什么**：契约随每次调用进入上下文，写宽了就变成「每次调用都重发一段系统提示词」，这正是渐进披露要避免的成本。

**7. 契约示例必须是该工具 schema 能解析的参数。**

- **规则**：每段 `example` 都要能被对应工具的 `schema` 解析，`buildToolPrompts` 在启动时校验；改 schema 或改示例都要让两边同时成立。
- **为什么**：示例是模型模仿的对象，字段名写错一句，模型就会照着编参数；而 schema 与示例的对账比「人读一遍」可靠。

**8. 只放模型该知道的事。**

- **规则**：写能力边界、匿名公开、分页与禁止编造 ID 这类承诺；文件路径、模块名、构建命令一律不写。
- **为什么**：提示词随每次请求发给提供方，内部名词会被模型当成用户可用的概念复述出来。

**9. 提示词配置只有一个维护面。**

- **规则**：段清单、顺序、工具契约映射与动态段都挂在 `PROMPT_CONFIG` 上；入口只从它取渲染后的字符串、契约映射与动态段，再交给 `buildToolPrompts` 渲染，不在别处拼段或维护第二份工具名列表。
- **为什么**：段顺序、归属与注入时机是本层唯一的结构事实，散在两处时改顺序要同时改渲染与披露两个调用点。

## 边界

不覆盖：工具参数与执行（[tools](../tools/index.md)）；提示词如何进入 Pi 请求、工具契约如何随结果披露（[agent](../utils/agent/index.md)）；注入点本身（`bangumi/src/launcherMain.ts`，见 [launcher](../utils/launcher/index.md)）；Pi 追加的 `<cwd>` 段（上游行为）。
