# index：知识库入口

> 覆盖 `bangumi/docs/agents/` ｜ 核对 2026-11-30

## 功能介绍

这是 `bangumi/`（宿主侧）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

读法三步：在这里判断问题属于哪一层 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

宿主现在有三个一级目录，加两个根文件：

- **`bangumi/src/tools/`**：工具面，**日常迭代只碰这里**。模型看到 6 个查询工具 + 12 个展示工具：查询工具一个文件夹（`impl/read/<工具>/`，声明 / 契约 / 执行三文件），展示工具由 `impl/content/index.ts` 从 content 契约生成；工具清单是唯一维护面，注册定义与工具目录都由 `utils/` 从它投影。
- **`bangumi/src/prompt/`**：系统提示词。固定文案、路由说明与两段的拼接都在这一层，入口只从这里取一个字符串。
- **`bangumi/src/utils/`**：宿主底层，按功能域分组（launcher / agent / web / bangumi / contract / error / text）。工具面以外的实现都在这里，工具作者通常不需要进来。
- **`bangumi/src/launcherMain.ts`**：唯一注入点。工具清单（`BANGUMI_TOOLS`）与系统提示词（`BANGUMI_SYSTEM_PROMPT`）从这里交给宿主，往下的参数解析、装配、目录投影与分派都在 `utils/launcher/` 与 `utils/agent/`。
- **`bangumi/src/main.ts`**：进程引导，先做环境隔离再动态加载入口，不可再短。

各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见本文档的「铁律」。

## 索引

### 维护面

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [tools](tools/index.md) | 工具面：6 个查询 + 12 个展示工具的契约、实现、呈现与注入 | `bangumi/docs/agents/tools/index.md` | 加/改工具、改参数、改中文标题 |
| [content](content/index.md) | 内容契约：前端 Props → 宿主 zod schema、12 个展示工具与提示词 | `bangumi/docs/agents/content/index.md` | 加/改内容卡片、改展示工具、排查生成物 |
| [prompt](prompt/index.md) | 系统提示词：固定文案、路由说明与拼接 | `bangumi/docs/agents/prompt/index.md` | 改人设、改回答方式、改路由说法 |

### 跨端

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [contract](contract/index.md) | 跨端契约包：协议类型、诊断、工具族与消息块投影，宿主与前端共用 | `bangumi/docs/agents/contract/index.md` | 改协议、改块投影、排查两端类型不一致 |

### 底层文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [bangumi](bangumi/index.md) | 只读数据域：客户端、代理、错误、归一原语与实体投影 | `bangumi/docs/agents/bangumi/index.md` | 改上游请求、加错误码、改字段投影 |
| [launcher](launcher/index.md) | 宿主编排：参数、数据目录、入口分派与释放 | `bangumi/docs/agents/launcher/index.md` | 改启动参数、子命令、装配顺序 |
| [agent](agent/index.md) | Pi 会话装配总览 | `bangumi/docs/agents/agent/index.md` | 判断改扩展、运行时还是会话标题 |
| [agent/extension](agent/extension/index.md) | Pi 扩展：作用域与工具声明到 Pi 定义的投影 | `bangumi/docs/agents/agent/extension/index.md` | 改注册顺序、改可见形状 |
| [agent/runtime](agent/runtime/index.md) | 运行时装配：提供方、服务、会话、传输 | `bangumi/docs/agents/agent/runtime/index.md` | 改模型请求、初始可见工具、传输 |
| [web](web/index.md) | 浏览器服务端：协议、投影、SSE、会话视图 | `bangumi/docs/agents/web/index.md` | 改 HTTP 命令、帧下发、工具视图、历史重建 |
| [utils](utils/index.md) | 底层总览：各功能域入口、依赖方向与叶子约定 | `bangumi/docs/agents/utils/index.md` | 不知道某段底层在哪 |

### 横切文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [checks](checks/index.md) | 构建、类型与验证口径 | `bangumi/docs/agents/checks/index.md` | 改完不知道跑什么、判断某类改动的最低验证 |
| [code-style](code-style/index.md) | 文件头注释与命名约定 | `bangumi/docs/agents/code-style/index.md` | 写文件头、判断注释该写什么 |

## 铁律

**1. 知识库不是事实源。**

- **规则**：知识库只用于定位；把知识库作为依据时，必须到真实源码中交叉验证。发现文档与源码不符，向人暴露，不要自行裁决。
- **为什么**：文档会滞后、会写错；它给的是路径与线索，不是结论。这份知识库是 2026-11-30 按「工具面 + 底层」两层结构重建的，旧文档里那些按目录分层的描述就是反例。
- **后果**：拿过期描述当依据，会直接改错地方，而且错误会被「文档就是这么写的」掩盖，事后极难发现。

**2. 修改代码后一定同步更新知识库，不再先问。**

- **规则**：任何改动都在**同一次改动内**更新对应篇目——新增/删除/重命名 `bangumi/src/` 下的文件、改工具清单或 schema、改构建命令、改分层边界都算。
- **为什么**：知识库一旦与源码脱节就不可信，比没有知识库更糟；宿主只有三个一级目录，但 `utils/` 下有七个域，读的人需要索引。
- **后果**：下一次对话按过期文档改错地方。宿主**没有**自动检查文档的门禁，这一条只能靠人执行。

**3. 文档里的路径必须真实存在。**

- **规则**：写路径时先确认它在磁盘上；引用不存在的文件比不写更糟。删文件时把引用它的篇目一起改。
- **为什么**：宿主没有 `check:docs` 这类门禁（前端有），断链不会被任何脚本拦住。
- **后果**：读者按图索骥找不到文件，会反过来怀疑整份知识库。
