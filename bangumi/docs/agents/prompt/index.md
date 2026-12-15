# prompt：系统提示词与工具契约

## 功能介绍

模型侧的文案分两层，统一由 `prompt/index.ts` 的 `PROMPT_CONFIG` 描述：

- **系统提示词**：七段，`parts/` 下每段一个 `PromptSection` 对象（`{ tag, text }`），由 `index.ts` 按「身份 → 路由 → 规则 → 结果协议 → 展示意图 → 回答形状 → 回答方式」渲染成 `<tag>\n正文\n</tag>` 再拼接，导出 `BANGUMI_SYSTEM_PROMPT`。每段必须常驻，因为模型在任何一轮都可能用到。
- **本人账号段**：不在这七段里。账号是运行时值（用户在设置里改），由 `utils/agent/extension/profile.ts` 在每轮 `before_agent_start` 现场写进 `systemPromptOptions.sections.user_profile`，模型收到的系统段是七段 + 这一段。
- **工具契约**：`tools/` 下一个工具一个文件，写成一个 `ToolContract` 对象（`tag`、`readings` 数据口径、`example` 一条合法参数）。段文本**不手写**：入口的 `buildToolPrompts` 把对象与工具声明的 `results` 一起交给 `renderToolContract`，统一渲染成「首句列结果（中文名 + 默认意图）→ `口径：` → `示例：`」的 `<xxx_contract>`（标签如 `<search_contract>`）。它们**不进初始系统提示词**，由 `utils/agent/extension/disclosure.ts` 在该工具执行成功后追加到结果文本末尾，模型下一次请求才看到。
- **动态段**：`parts/notes.ts` 的 `PromptNoteRule`，带人读 `condition` 与机器判定 `when`（字段路径 + 目标值），工具成功后按 `when` 判定再追加；三个搜索工具共用 `<search_page_note>`（`page.hasMore = true` 时提示「其余条目未查看」）。

`PROMPT_CONFIG` 的三项分别是 `system`（段数组，顺序即渲染顺序）、`tool`（工具名到 `ToolContract` 的映射）与 `notes`（动态段）。入口从它取四样东西注入：渲染好的系统字符串、契约映射、渲染后的契约段与动态段。

展示知识按两层分工：`parts/view.ts` 的 `SHOW_CATALOG` 常驻，给出**十一种展示意图（show）与一句能力**、标记语法与六条硬规则（第 1 条定字段归属：展示为准、正文不逐条抄，用户点名要的数字可以写一次；第 5 条限定标记只能引用本轮已取到的数据；第 6 条说明资源卡用 `releases` 与 `ids` 区分同番多次筛选；看自己给的评分用 `collections` 带 `ids` 的口径在 `collections` 契约的 `readings` 里，调用后披露），保证模型在没调用工具的一轮也知道有哪些意图可用；工具契约的首句由 `results` 自动渲染出**该工具产出哪些结果、各默认哪个意图**，`readings` 再补字段口径与裁剪要求，只在调用后付 token。意图清单不手写——`@bgm/contract` 的 `SHOW_INTENTS` 与 `SHOW_SPECS`（中文名、一句能力、参数白名单、一条合法标记）是唯一来源，`SHOW_CATALOG` 由它们渲染，前端 `web/src/components/views/show/parse.ts` 也按同一份参数白名单校验正文标记。工具的参数与枚举不在这里重复——那是 `src/tools/impl/read/<工具>/schema.ts` 的 JSON Schema，每次请求随工具声明下发。

`prompt/index.ts` 还导出 `BANGUMI_PROMPT_SECTIONS`、`BANGUMI_TOOL_CONTRACTS`、`BANGUMI_PROMPT_NOTES` 与 `buildToolPrompts`：`src/launcherMain.ts` 先跑 `assertToolResultCoverage`，再渲染契约——工具清单与契约清单缺一个或多一个、`example` 不是该工具 schema 能解析的参数，都直接让启动失败；前三项同时供 `/api/prompts` 投影，工具契约还会多投影 `readings` / `example` 两个槽位。

## 读法

1. 改「模型是谁、思考与回答语言」→ `parts/system.ts` 的 `IDENTITY`。
2. 改「怎么措辞、说多长、要不要展开、追问怎么接」→ `parts/system.ts` 的 `ANSWER_STYLE`；事实、数字、出处与剧透这些硬要求集中在它末尾的「事实与数据」一段，不跟表达规则混写。
3. 改「什么场景选哪个工具、选择顺序」→ `parts/instructions.ts` 的 `TOOL_ROUTING`。
4. 改「跨工具的硬规则」→ `parts/instructions.ts` 的 `TOOL_RULES`。
5. 改「工具结果里的标签与数据边界」→ `parts/instructions.ts` 的 `TOOL_RESULT_PROTOCOL`。
6. 改「有哪些展示意图、标记语法与选择原则」→ `parts/view.ts` 的 `SHOW_CATALOG`；意图名、中文名与一句能力在 `packages/contract/src/show.ts` 的 `SHOW_INTENTS` / `SHOW_SPECS`。
7. 改「答案形状（正文给判断、展示给数据、什么时候用自然段、什么时候分条）」→ `parts/view.ts` 的 `ANSWER_SHAPE`。
8. 改单个工具的输出口径与示例 → `bangumi/src/prompt/tools/<工具>.ts`；改契约的排版（首句、`口径：`、`示例：`）→ `bangumi/src/prompt/tools/render.ts`。
9. 改「按结果追加的短提示」→ `parts/notes.ts` 的 `PROMPT_NOTES`。
10. 要确认模型实际收到什么，直接看 `BANGUMI_SYSTEM_PROMPT` 的渲染结果，不要跳着拼七段。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/prompt/index.ts` | `PROMPT_CONFIG`（系统段、工具契约与动态段）与由它渲染的 `BANGUMI_SYSTEM_PROMPT` / `BANGUMI_TOOL_CONTRACTS` / `BANGUMI_PROMPT_NOTES` | 改注入顺序与总入口 |
| `bangumi/src/prompt/parts/system.ts` | `IDENTITY`（模型是谁、思考与回答语言）与 `ANSWER_STYLE`（先说答案、说完就停、像回一条消息、不写边界与过程、追问只补新信息；事实与数据要求单独成段，末尾附四条对话示例） | 改人设、改回答方式 |
| `bangumi/src/prompt/parts/instructions.ts` | `TOOL_ROUTING`（场景与选择顺序）、`TOOL_RULES`（跨工具硬规则）、`TOOL_RESULT_PROTOCOL`（结果标签与数据边界） | 改路由、改通用规则 |
| `bangumi/src/prompt/parts/view.ts` | `SHOW_CATALOG`（十一种展示意图的中文名与一句能力、标记语法、六条硬规则）与 `ANSWER_SHAPE`（答案形状：正文写判断、展示写数据、简单问题用自然段、按需分条、标记只引用本轮数据） | 加 / 改展示意图、改展示口径 |
| `bangumi/src/prompt/parts/notes.ts` | `PROMPT_NOTES`：按工具结果追加的动态段，目前是 search 的 `<search_page_note>` | 加 / 改结果驱动提示 |
| `bangumi/src/prompt/tools/index.ts` | `TOOL_CONTRACTS` 与 `buildToolPrompts`：工具名到契约对象的映射，以及「清单对账 + 示例校验 + 渲染」的注入前准备 | 加工具时登记契约 |
| `bangumi/src/prompt/tools/render.ts` | `renderToolContract`：把契约对象与工具声明的结果种类渲染成 `<xxx_contract>`，首句、`口径：`、`示例：`三段格式的唯一来源 | 改契约的排版格式 |
| `bangumi/src/prompt/tools/<工具>.ts` | 单工具契约：`tag`、`readings`（数据口径与硬约束）与 `example`（合法调用参数） | 改某工具的输出约束 |

## 规范

**1. 每段是一个 `PromptSection`，标签即身份。**

- **规则**：每段写成 `{ tag, text }`，`tag` 用小写蛇形（`/^[a-z][a-z0-9_]*$/`，与 Pi 的 section 名规则一致）；渲染统一走 `renderPromptSection`，不在别处手写 `<tag>`。
- **为什么**：标签是模型匹配「这段话属于哪一段」的依据；手写拼接时一个标签拼错，整段语义就降级为普通文本，且没有任何红灯。

**2. 系统提示词里不写工具参数。**

- **规则**：`TOOL_ROUTING` 只写「什么场景用哪个工具」与选择顺序，不写参数名、不枚举取值；参数唯一来源是 `schema.ts` 的 JSON Schema。
- **为什么**：schema 已经是模型可见的事实，抄第二遍后改参数必然留下一句过期说明，模型会按旧字段调用并收到 `INVALID_INPUT`。

**3. 展示知识分两层，意图对应展示能力而不是数据形态。**

- **规则**：`SHOW_CATALOG` 常驻只写「意图名 + 中文名 + 一句能力 + 语法 + 守恒规则」；字段细节、该工具默认哪个意图写在各工具契约里。意图名、中文名与一句能力只在 `packages/contract/src/show.ts` 写一次，`SHOW_CATALOG` 由 `SHOW_INTENTS` / `SHOW_SPECS` 渲染，前端 `web/src/components/views/show/parse.ts` 也按同一份参数白名单校验标记。一个意图描述一种展示能力（放送表、条目比较、单条档案），具体形态由前端按参数与数量决定：`airing` 整周出七列、带 `weekday` 时只出那一天；`entities` 的作品不超过 4 条出卡片墙、超过出卡行列表，人物与角色一律卡片网格；`ranked`（分类浏览）不超过 4 条出卡片墙、超过出榜单表；`works`（配音角色）出角色卡；`collections` 带 `ids` 时只出指定的几部。关联作品与参与作品没有专属意图，模型用 `entities` 摆，走同一套作品卡片。作品卡片的事实行是类型、排名与评分，补充行是日期与评分人数，比较所需的信息都在卡片内。语义不同的能力仍分开（角色与声优、制作人员、配音角色是三个意图）。
- **为什么**：全下放契约时，模型在没调用工具的一轮看不到任何意图清单，跨轮引用又依赖历史；全放常驻则每轮都为没用的意图付 token。分层后两边都成立；把形态从意图名里拿掉后，模型不必在一堆近义的意图名里选。名字手写两份时，加一个意图必然漏一处，且没有任何红灯。

**4. 工具契约必须与工具清单一一对应。**

- **规则**：新增/删除/重命名查询工具时，同一次改动里增删 `prompt/tools/<工具>.ts` 并在 `TOOL_CONTRACTS` 登记；`buildToolPrompts` 的对账会在缺项或多项时让启动失败。
- **为什么**：对账失败比「工具能用但模型不知道它的输出口径」更容易发现；后者只会在回答里表现为复述已展示的字段。

**5. 工具契约只有三个槽位，段文本由渲染器生成。**

- **规则**：`tools/<工具>.ts` 只写 `tag`、`readings`（结果字段怎么读、哪些不能推断，一行一条）与 `example`（一条合法参数）。首句「返回什么」不写——它由工具的 `results` 与 `RESULT_SPECS` 的 `label` / `intent` 自动渲染。不写人设、不写其他工具怎么用、不写参数名与枚举（参数唯一来源是 `schema.ts` 的 `describe`）。
- **为什么**：契约随每次调用进入上下文，三段结构一致才不会让模型当成三种格式；而「有哪些结果、默认哪个意图」已经是工具声明的事实，第二份手写既多付 token 又会漏项。

**6. 工具契约只写「调用后才有用」的内容。**

- **规则**：写字段口径（如 `page.total` 是估计值）、该工具特有的硬约束、标记写法与一个调用示例；不写人设、不写其他工具怎么用、不写参数枚举。
- **为什么**：契约随每次调用进入上下文，写宽了就变成「每次调用都重发一段系统提示词」，这正是渐进披露要避免的成本。

**7. 契约示例必须是该工具 schema 能解析的参数。**

- **规则**：每段 `example` 都要能被对应工具的 `schema` 解析，`buildToolPrompts` 在启动时校验；改 schema 或改示例都要让两边同时成立。
- **为什么**：示例是模型模仿的对象，字段名写错一句，模型就会照着编参数；而 schema 与示例的对账比「人读一遍」可靠。

**8. 只放模型该知道的事。**

- **规则**：写能力边界、匿名公开、分页与禁止编造 ID 这类承诺；文件路径、模块名、构建命令一律不写。
- **为什么**：提示词随每次请求发给提供方，内部名词会被模型当成用户可用的概念复述出来。

**9. 回答表达与事实要求分开写。**

- **规则**：`ANSWER_STYLE` 先写表达（先说答案、篇幅、措辞、追问），再用一段「事实与数据」写数字、出处与剧透这些硬要求；不把「要简短」和「必须说明来源」写进同一条，也不用「通常认为」「应注意」这类词替代直接判断。
- **为什么**：两类规则的目标不同，混在一条里时模型会优先满足看得见的格式，补出防御性铺垫（例如强制声明「这是背景知识」）；分开后每条都能单独核对，也不容易互相拆台。
- **后果**：混写时每加一条事实要求就多一句铺垫，回答越来越像免责说明。

**10. 提示词配置只有一个维护面。**

- **规则**：段清单、顺序、工具契约映射与动态段都挂在 `PROMPT_CONFIG` 上；入口只从它取渲染后的字符串、契约映射与动态段，再交给 `buildToolPrompts` 渲染，不在别处拼段或维护第二份工具名列表。
- **为什么**：段顺序、归属与注入时机是本层唯一的结构事实，散在两处时改顺序要同时改渲染与披露两个调用点。

## 边界

不覆盖：工具参数与执行（[tools](../tools/index.md)）；提示词如何进入 Pi 请求、工具契约如何随结果披露（[agent](../utils/agent/index.md)）；注入点本身（`bangumi/src/launcherMain.ts`，见 [launcher](../utils/launcher/index.md)）；Pi 追加的 `<cwd>` 段（上游行为）。
