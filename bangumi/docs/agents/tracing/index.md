# tracing：执行轨迹与 trace-analyze

> 覆盖 `bangumi/src/tracing/` ｜ 核对 2026-11-29

## 功能介绍

独立于 Pi 会话与本应用写入授权的执行轨迹：每次 Agent 执行周期一份 trace，落在应用数据目录的 `tracelog/` 下，与 Pi 的会话文件分开保存。

**轨迹不提供写入授权，也不用于恢复或重放修改。**

目录结构：

```text
tracelog/
  YYYY-MM-DD/           本机时区下的日期
    SESSION_ID/
      TRACE_ID/         32 位随机十六进制
        events.jsonl
        summary.json
```

身份三级：`session_id` 是 Pi 的稳定会话身份；`trace_id` 是一次 Agent 执行周期；`span_id` 是一次模型请求、工具执行或宿主操作。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/tracing/recorder.ts` | `TraceRecorder` / `TraceRun` / `traceModel`：事件登记与关联 | 加 trace 字段 |
| `bangumi/src/tracing/writer.ts` | 每份 trace 一个串行文件队列；正文按哈希去重 | 改落盘 |
| `bangumi/src/tracing/redact.ts` | `traceHash` / `traceRedact` / `tracePayloadReference`：引用来自宿主哈希，不二次改写 | 改脱敏 |
| `bangumi/src/tracing/analyze.ts` | `analyzeEvents` / `analyzeTrace`：只用已记录事实与指纹 | 改分析报告 |
| `bangumi/src/tracing/pi-hooks.ts` | Pi 事件 → trace 的接线（含工具声明与 Skill 清单快照） | 改钩子 |
| `bangumi/src/tracing/schema.ts` | `TRACE_SCHEMA_VERSION`、`TracePhase`、`TraceOutcome`、`TraceOptions` | 改 schema |
| `bangumi/src/tracing/cli.ts` | `runTraceAnalyze`：不加载模型、MCP 目录或账户运行时 | 改 CLI |

## 用法

在 `bangumi/` 下执行：

```powershell
npm run web
npm run web -- --trace off
npm run web -- --trace-dir "E:\BangumiTrace"
node dist/src/main.js trace-analyze "E:\BangumiTrace\2026-10-04\SESSION_ID\TRACE_ID"
```

- 默认目录是应用数据目录下的 `tracelog`；`--data-dir` 或 `BANGUMI_PI_HOME` 可以改它。
- `--trace local|off` 覆盖环境变量 `BANGUMI_TRACE`，默认 `local`；`--trace-dir` 覆盖 `BANGUMI_TRACE_DIR`。
- `--no-session` 只关 Pi 会话落盘，tracelog 仍独立保存；关日志要显式 `--trace off`。
- 嵌入式调用通过 `createBangumiExtension({ ..., trace: { directory } })` 开启；省略 `trace` 时不保存。

执行边界：一次 trace 从 `before_agent_start` 开始到 `agent_settled` 结束，包含多轮模型与工具循环；执行期间追加的输入进入同一 trace 的 `inputs`，不覆盖首个输入。后台标题生成单独保存为 `purpose: "session_title"`，经 `parent_trace` 关联，不计入主任务用量，也不阻塞主任务。

## 规则

**1. 轨迹只记录，不参与决策。**

- **规则**：写入授权、恢复、重放都不得读取 trace 作为依据。
- **为什么**：trace 是观察者，如果它变成事实源，就会与真实执行状态分叉，且分叉无法被发现。
- **后果**：恢复基于一份可能滞后的日志，做出错误的续写判断。

**2. 正文与凭据按哈希与白名单处理。**

- **规则**：`writer.ts` 正文按哈希去重；`redact.ts` 对凭据值统一脱敏；宿主生成的哈希引用不再二次改写（否则会破坏引用一致性）。
- **为什么**：trace 会长期留在磁盘上，正文里的 Cookie 与用户隐私必须挡在写入前。
- **后果**：凭据落盘，或哈希引用被改写后无法回查同一段正文。

**3. 分析只用已记录的事实与指纹，不猜。**

- **规则**：`analyze.ts` 只统计 `mcp.end` 这类已记录事件，不推断「模型是否利用了某段资料」。
- **为什么**：推断得出的结论无法与证据对齐，排查时会引向错误方向。
- **后果**：报告给出看似确定的归因，实际没有证据。

## 边界

不覆盖：Pi 会话文件（归 Pi）、错误诊断结构（[support](../support/index.md)）、写入事实账本（[write](../mcp/tools/write/index.md) 的 `write-journal.ts`）。
