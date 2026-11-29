# index：知识库入口

> 覆盖 `bangumi/docs/agents/` ｜ 核对 2026-11-29

## 功能介绍

这是 `bangumi/`（宿主侧）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

读法三步：在这里判断问题属于哪一层 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见本文档的「铁律」。

宿主一进程分三层，对应三条读法：**Bangumi 只读数据域**（客户端、格式化、17 个 handler 与 6 个聚合工具，从 [bangumi](bangumi/index.md) 进）、**Pi 会话宿主**（扩展装配与运行时，从 [agent](agent/index.md) 进）、**Web 终端服务端**（回环 HTTP + SSE，从 [web](web/index.md) 进）。进程启动、参数与数据目录在 [launcher](launcher/index.md)。

## 索引

### 数据域文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [bangumi](bangumi/index.md) | 只读数据域：客户端、代理、格式化、handler 与 6 个工具 | `bangumi/docs/agents/bangumi/index.md` | 改上游请求、加/改工具、改字段投影、查错误码 |

### 宿主层文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [launcher](launcher/index.md) | 进程启动、参数与数据目录 | `bangumi/docs/agents/launcher/index.md` | 改启动参数、子命令、数据目录 |
| [agent](agent/index.md) | Pi 会话装配总览 | `bangumi/docs/agents/agent/index.md` | 判断改扩展、运行时还是会话标题 |
| [agent/extension](agent/extension/index.md) | Pi 扩展：作用域、提示词与工具注册 | `bangumi/docs/agents/agent/extension/index.md` | 加注册工具、改系统提示词 |
| [agent/runtime](agent/runtime/index.md) | 运行时装配：提供方、服务、会话、传输 | `bangumi/docs/agents/agent/runtime/index.md` | 改模型请求、初始可见工具、传输 |
| [web](web/index.md) | 浏览器服务端：协议、投影、SSE、会话视图 | `bangumi/docs/agents/web/index.md` | 改 HTTP 命令、帧下发、工具视图、历史重建 |
| [support](support/index.md) | 无业务基础设施：错误、诊断、会话展示名 | `bangumi/docs/agents/support/index.md` | 改错误码、诊断字段、脱敏 |
| [pi](pi/index.md) | Pi 运行时代入面 | `bangumi/docs/agents/pi/index.md` | 借用 Pi 内部符号、升级 Pi |

### 横切文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [checks](checks/index.md) | 构建、类型与验证口径 | `bangumi/docs/agents/checks/index.md` | 改完不知道跑什么、判断某类改动的最低验证 |
| [code-style](code-style/index.md) | 文件头注释与命名约定 | `bangumi/docs/agents/code-style/index.md` | 写文件头、判断注释该写什么 |

## 铁律

**1. 知识库不是事实源。**

- **规则**：知识库只用于定位；把知识库作为依据时，必须到真实源码中交叉验证。发现文档与源码不符，向人暴露，不要自行裁决。
- **为什么**：文档会滞后、会写错；它给的是路径与线索，不是结论。这份知识库是 2026-11-29 按只读 6 工具架构重建的，旧文档里那些过期描述（71 个底层工具、MCP 子进程、账户修改链路）就是反例。
- **后果**：拿过期描述当依据，会直接改错地方，而且错误会被「文档就是这么写的」掩盖，事后极难发现。

**2. 修改代码后一定同步更新知识库，不再先问。**

- **规则**：任何改动都在**同一次改动内**更新对应篇目——新增/删除/重命名 `bangumi/src/` 下的文件、改工具清单或 schema、改构建命令、改分层边界都算。
- **为什么**：知识库一旦与源码脱节就不可信，比没有知识库更糟；宿主有六七个一级目录，读的人没有别的索引。
- **后果**：下一次对话按过期文档改错地方。宿主**没有**自动检查文档的门禁，这一条只能靠人执行。

**3. 文档里的路径必须真实存在。**

- **规则**：写路径时先确认它在磁盘上；引用不存在的文件比不写更糟。删文件时把引用它的篇目一起改。
- **为什么**：宿主没有 `check:docs` 这类门禁（前端有，宿主没有），断链不会被任何脚本拦住。
- **后果**：读者按图索骥找不到文件，会反过来怀疑整份知识库。
