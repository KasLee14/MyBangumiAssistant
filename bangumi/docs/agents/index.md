# index：知识库入口

> 覆盖 `bangumi/docs/agents/` ｜ 核对 2026-11-29

## 功能介绍

这是 `bangumi/`（宿主侧）知识库的**入口文件**。知识库只做两件事：**把 AI 送到该读的文件**、**统一开发风格**；它不是代码的事实源。

读法三步：在这里判断问题属于哪一层 → 进该篇文档的索引定位到具体文件 → 打开源码交叉验证。

各层文档按「父级只描述当前层级、子级靠对子级的索引引导」组织；文档中的路径一律**仓库根相对**，以 `bangumi/` 或 `web/` 开头。改完代码要同步知识库，见本文档的「铁律」。

宿主一进程戴三顶帽子，对应三条读法：**本地 MCP 工具层**（71 个底层工具，从 [mcp](mcp/index.md) 进）、**Pi 会话宿主**（装配与运行时，从 [agent](agent/index.md) 进）、**Web 终端服务端**（回环 HTTP + SSE，从 [web](web/index.md) 进）。

## 索引

### 宿主层文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [launcher](launcher/index.md) | 进程启动与参数 | `bangumi/docs/agents/launcher/index.md` | 改启动参数、子命令、数据目录、代理线路 |
| [agent](agent/index.md) | Pi 会话装配总览 | `bangumi/docs/agents/agent/index.md` | 判断改扩展、运行时还是会话标题 |
| [agent/extension](agent/extension/index.md) | Pi 扩展：工具、事件、命令、提示词 | `bangumi/docs/agents/agent/extension/index.md` | 加注册工具、改事件接线、改系统提示词 |
| [agent/runtime](agent/runtime/index.md) | 运行时装配：提供方、服务、会话、轮次 | `bangumi/docs/agents/agent/runtime/index.md` | 改模型请求、初始可见工具、轮次收尾判定 |
| [web](web/index.md) | 浏览器服务端：协议、投影、SSE、会话视图 | `bangumi/docs/agents/web/index.md` | 改 HTTP 命令、帧下发、工具视图、历史重建 |
| [login](login/index.md) | 账户登录与凭据 | `bangumi/docs/agents/login/index.md` | 改登录流程、DPAPI 存储、人机验证 |
| [interaction](interaction/index.md) | 确认与登录输入的通道契约 | `bangumi/docs/agents/interaction/index.md` | 判断某入口能不能取得写授权 |
| [output](output/index.md) | 正文与组件总览 | `bangumi/docs/agents/output/index.md` | 判断改内容块、展示发布、提供方还是恢复 |
| [tracing](tracing/index.md) | 执行轨迹与 `trace-analyze` | `bangumi/docs/agents/tracing/index.md` | 改日志字段、查一次执行轨迹 |
| [strategies](strategies/index.md) | 应用自带 Skill | `bangumi/docs/agents/strategies/index.md` | 加/改 Skill、改 Skill 读取范围 |
| [support](support/index.md) | 无业务基础设施 | `bangumi/docs/agents/support/index.md` | 改错误码、schema 校验、代理、队列 |
| [benchmark](benchmark/index.md) | 离线评测与版本对照 | `bangumi/docs/agents/benchmark/index.md` | 跑评测、加用例、看证据层 |
| [pi](pi/index.md) | Pi 运行时代入面 | `bangumi/docs/agents/pi/index.md` | 借用 Pi 内部符号、升级 Pi |

### MCP 工具层文档

**分两级**：`mcp/` 根只留 `service.ts`（分派），`catalog/` 是目录与派生，`tools/` 收束 11 个实现域。

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [mcp](mcp/index.md) | 工具层总览与依赖方向 | `bangumi/docs/agents/mcp/index.md` | 判断一次工具调用穿过哪几层 |
| [mcp/catalog](mcp/catalog/index.md) | 工具目录、发现与 schema 派生 | `bangumi/docs/agents/mcp/catalog/index.md` | 加一个工具声明、改模型可见 schema |
| [mcp/service](mcp/service/index.md) | 业务分派、缓存与响应校验 | `bangumi/docs/agents/mcp/service/index.md` | 改 `dispatch`、看缓存与输出校验 |
| [mcp/tools](mcp/tools/index.md) | 8 个实现域总表 | `bangumi/docs/agents/mcp/tools/index.md` | 定位某个工具文件 |
| [mcp/contract](mcp/contract/index.md) | 跨域契约、输出 schema 与候选投影 | `bangumi/docs/agents/mcp/contract/index.md` | 改共享契约、查某个 schema 归谁 |
| [mcp/tools/read](mcp/tools/read/index.md) | 账户、收藏、浏览与只读恢复 | `bangumi/docs/agents/mcp/tools/read/index.md` | 改收藏查询、分页、读失败重规划 |
| [mcp/tools/candidate](mcp/tools/candidate/index.md) | 候选漏斗、稳定投影与封面 | `bangumi/docs/agents/mcp/tools/candidate/index.md` | 改候选字段、筛选、表卡片输出 |
| [mcp/tools/subject](mcp/tools/subject/index.md) | 作品、章节、人物与角色 | `bangumi/docs/agents/mcp/tools/subject/index.md` | 改实体读取、输出规范化、人物出场 |
| [mcp/tools/relation](mcp/tools/relation/index.md) | 关系展开与血缘 | `bangumi/docs/agents/mcp/tools/relation/index.md` | 改关系分页状态机 |
| [mcp/tools/community](mcp/tools/community/index.md) | 社区只读内容 | `bangumi/docs/agents/mcp/tools/community/index.md` | 改吐槽箱、评论、目录、日志读取 |
| [mcp/tools/resource](mcp/tools/resource/index.md) | 缓存资源、输出 schema 与投影 | `bangumi/docs/agents/mcp/tools/resource/index.md` | 改资源引用、输出契约、图片尺寸 |
| [mcp/bridge](mcp/bridge/index.md) | 本地 MCP 子进程与 Pi 桥接 | `bangumi/docs/agents/mcp/bridge/index.md` | 改 stdio 服务、client、模型字段投影 |
| [mcp/upstream](mcp/upstream/index.md) | Bangumi 上游 HTTP | `bangumi/docs/agents/mcp/upstream/index.md` | 改上游路径、超时、取消、四条来源 |
| [mcp/tools/write](mcp/tools/write/index.md) | **写入链路与安全边界** | `bangumi/docs/agents/mcp/tools/write/index.md` | 动授权、确认、额度、回读前必读 |

### 横切文档

| 文档 | 含义 | 路径 | 场景 |
|---|---|---|---|
| [checks](checks/index.md) | 构建、类型与验证口径 | `bangumi/docs/agents/checks/index.md` | 改完不知道跑什么、判断某类改动的最低验证 |
| [code-style](code-style/index.md) | 文件头注释与命名约定 | `bangumi/docs/agents/code-style/index.md` | 写文件头、判断注释该写什么 |

## 铁律

**1. 知识库不是事实源。**

- **规则**：知识库只用于定位；把知识库作为依据时，必须到真实源码中交叉验证。发现文档与源码不符，向人暴露，不要自行裁决。
- **为什么**：文档会滞后、会写错；它给的是路径与线索，不是结论。这份知识库是 2026-11-29 按源码重建的，旧文档里那些过期数字（mcp.md 体积、工具数量、大文件字节数）就是反例。
- **后果**：拿过期描述当依据，会直接改错地方，而且错误会被「文档就是这么写的」掩盖，事后极难发现。

**2. 修改代码后一定同步更新知识库，不再先问。**

- **规则**：任何改动都在**同一次改动内**更新对应篇目——新增/删除/重命名 `bangumi/src/**` 下的文件、改工具清单或 schema、改构建命令、改分层边界与写入约束都算。
- **为什么**：知识库一旦与源码脱节就不可信，比没有知识库更糟；宿主有 71 个工具、十几个一级目录，读的人没有别的索引。
- **后果**：下一次对话按过期文档改错地方。宿主**没有**自动检查文档的门禁，这一条只能靠人执行。

**3. 文档里的路径必须真实存在。**

- **规则**：写路径时先确认它在磁盘上；引用不存在的文件比不写更糟。删文件时把引用它的篇目一起改。
- **为什么**：宿主没有 `check:docs` 这类门禁（前端有，宿主没有），断链不会被任何脚本拦住。
- **后果**：读者按图索骥找不到文件，会反过来怀疑整份知识库。
