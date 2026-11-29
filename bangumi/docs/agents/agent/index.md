# agent：Pi 会话装配总览

> 覆盖 `bangumi/src/agent/` ｜ 核对 2026-11-29

## 功能介绍

宿主与 Pi 的交界面，分三个子域，每个子域都有自己的 `index.ts` 作为该层唯一导出面：

- `extension/`：一次 Pi 扩展（工具、事件、命令、提示词）。
- `runtime/`：一次会话运行时（提供方、服务、会话、轮次判定、传输）。
- `session/`：会话标题这类附加能力。

域的边界是「装配」：Pi 负责对话循环、工具协议、历史与落盘，宿主只做注册与投影。读代码时先判断问题落在哪个子域，再进子域篇。

## 索引

| 条目 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/agent/index.ts` | 域入口，只再导出扩展装配与会话运行时 | 域外引用 |
| [extension/](extension/index.md) | Pi 扩展：工具、事件、命令、提示词、作用域 | 加工具、改事件、改提示词 |
| [runtime/](runtime/index.md) | 运行时装配：模型请求、初始可见工具、轮次收尾 | 改请求、改可见工具集 |
| `bangumi/src/agent/session/title.ts` | 会话标题：20 字上限、10s 超时、不阻塞主对话；注册 `/session-name` | 改标题生成、改会话名显示 |
| `bangumi/src/agent/session/index.ts` | 子域入口：`registerSessionTitles` / `sessionTitleText` / `sessionDisplayName` | `bangumi/src/web/session.ts` 取标题函数 |

## 规则

**1. 域外引用优先走 `agent/index.ts`。**

- **规则**：需要整个扩展装配或运行时构造时从域入口取；只需要单个子域能力时（例如 `bangumi/src/web/session.ts` 只要标题函数）走子域 `index.ts`。
- **为什么**：`agent/index.ts` 的注释写明「宿主其余目录只需认识扩展装配与会话运行时」；走子域入口能避免把整个扩展装配拖进只读依赖。
- **后果**：一律从域入口取会让 `web/` 与 `benchmark/` 拉进 MCP 连接与写入边界，启动更慢、耦合更重。

**2. 会话标题不能阻塞主对话。**

- **规则**：`title.ts` 用 10s 超时与独立 trace（`purpose: session_title`），超时就放弃标题。
- **为什么**：标题是附赠能力；让主对话等一次模型调用，用户会看到首字延迟。
- **后果**：超时缺失时，模型服务慢会直接卡住第一个回答。

## 边界

不覆盖：Pi 的对话循环、工具协议、历史压缩与落盘。借用 Pi 内部符号的入口在 [pi](../pi/index.md)。
