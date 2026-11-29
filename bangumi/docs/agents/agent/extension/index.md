# agent/extension：Pi 扩展

> 覆盖 `bangumi/src/agent/extension/` ｜ 核对 2026-11-29

## 功能介绍

一次扩展的装配：建作用域，然后按固定顺序注册工具、事件、命令与提示词。**工具的唯一入口是 `tools/registry.ts` 那张表**——组 id、中文标题、性质、名称清单、装配函数都在表里，启动期断言「表 = 装配结果」；`describeAgentTools()` 不构造运行时即可给可视化页面用。

作用域 `scope.ts` 是这次装配内唯一的状态持有者（读轮、展示、MCP 连接、写入边界、模型、输入快照）；工具、事件、命令三个方向拿的是同一份能力视图。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/agent/extension/factory.ts` | 唯一装配入口，只表达顺序：session-title → 工具 → 事件 → 命令 → trace | 改注册顺序 |
| `bangumi/src/agent/extension/scope.ts` | 作用域：配置归一化 + 创建读轮/展示/连接/写入边界 | 找一个能力的持有者 |
| `bangumi/src/agent/extension/config.ts` | 扩展配置契约（单独成文件，避免运行时环） | 加配置项 |
| `bangumi/src/agent/extension/accessors.ts` | 句柄 → 能力登记，供请求期绑定回取 | 加一个按会话区分的句柄 |
| `bangumi/src/agent/extension/prompt.ts` | 系统提示词与三段 section（内容输出、组件选择、工具发现） | 改提示词 |
| `bangumi/src/agent/extension/read-turn.ts` | 当前读取轮次的 ID、可见资源引用、查询输入状态 | 改读轮状态 |
| `bangumi/src/agent/extension/presentation.ts` | 一个真实用户回合的正文缓存、装配器、组件目录与终态 | 改展示回合 |
| `bangumi/src/agent/extension/connection.ts` | MCP 客户端生命周期与工具门面 | 改换线路/登录后的重建 |
| `bangumi/src/agent/extension/tools/registry.ts` | **工具注册表**：全部工具组与装配函数 | 加一组工具、调工具顺序 |
| `bangumi/src/agent/extension/tools/index.ts` | 工具子域唯一导出面 | 域外取工具清单 |
| `bangumi/src/agent/extension/tools/mcp-read.ts` | 只读业务工具装配（`effect === 'read'`） | 改模型可见的只读工具 |
| `bangumi/src/agent/extension/tools/write.ts` | 唯一写工具 `execute_write_batch`，Web 宿主下套账户队列 | 改写入入口 |
| `bangumi/src/agent/extension/tools/presentation.ts` | 12 种固定组件的 `render_<名>` 与 `prepare_<名>` | 改展示工具 |
| `bangumi/src/agent/extension/tools/component.ts` | `read_component_index` / `read_component_spec` | 改组件目录读取 |
| `bangumi/src/agent/extension/tools/discovery.ts` | `discover_bangumi_tools` | 改工具发现 |
| `bangumi/src/agent/extension/tools/skill.ts` | Pi 原生 `read`，收紧到应用 Skill 目录 | 改 Skill 读取 |
| `bangumi/src/agent/extension/events/index.ts` | 事件注册唯一导出面 | 加事件 |
| `bangumi/src/agent/extension/events/lifecycle.ts` | `input` / `before_agent_start` / `session_start` / `session_shutdown` | 改轮次开始与提示词下发 |
| `bangumi/src/agent/extension/events/presentation.ts` | `message_end` / `agent_settled` | 改正文收尾时机 |
| `bangumi/src/agent/extension/events/tools.ts` | `tool_result` / `tool_execution_*`：缓存事实登记与失败计数 | 改工具结果簿记 |
| `bangumi/src/agent/extension/commands/login.ts` | `/bangumi-login`、`/bangumi-login-status`、`/bangumi-logout` | 改账户命令 |

## 规则

**1. 新增一组工具只改注册表 + 新建装配文件。**

- **规则**：在 `tools/registry.ts` 的表里加一条记录（组 id / 中文标题 / 性质 / 名称 / 装配函数），再新建对应的装配文件；`tools/index.ts` 跟着列出新的装配函数。新增或删除**单个底层 MCP 工具**改 `mcp/catalog/`，本表按 `effect` 自动跟随。
- **为什么**：registry 的注释写明「本应用注册到 Pi 的全部工具，只在这里登记与装配」，并靠「表 = 装配结果」的启动期断言防止两边漂移。
- **后果**：绕过表直接注册，工具会在启动期断言或 `describeAgentTools()` 里消失，可视化页面与实际能力不一致。

**2. 注册顺序不能随意调。**

- **规则**：session-title 先注册（它依赖首个 `input` 与 `agent_settled` 的先后），trace 钩子最后（同一事件上业务处理器先于观察者执行）。
- **为什么**：`factory.ts` 把这两条写成顺序约束。
- **后果**：顺序反了，标题会读到空输入，或 trace 漏记业务处理器写下的字段。

**3. 展示状态只管契约，不创建工具与连接。**

- **规则**：`presentation.ts` 只处理「何时开启、何时收尾、参数审计落到哪里」；工具注册、读轮、MCP 连接各自独立。
- **为什么**：该文件边界写明「工具注册、读取轮次与 MCP 连接各自独立，不在这里创建」。
- **后果**：展示状态反向依赖连接后，一次登录重建就会把正文缓存一起重建。

## 边界

不覆盖：工具实现与业务判定（在 `mcp/`）、正文装配与组件契约（在 `output/presentation/`）、写入授权（在 `mcp/tools/write/`）。模型请求与初始可见工具集在 [agent/runtime](../runtime/index.md)。
