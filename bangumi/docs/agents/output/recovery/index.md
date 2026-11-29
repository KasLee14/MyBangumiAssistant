# output/recovery：宿主定向恢复

> 覆盖 `bangumi/src/output/recovery/` ｜ 核对 2026-11-29

## 功能介绍

输出坏掉、被截断、被取消之后，**宿主自己决定怎么续**，而不是等模型下一轮自我修复。

- `recovery.ts`（431 行）：恢复主循环。按失败类型决定续写、重准备、重规划读，还是如实结束；恢复前缀插在原生 leading thinking 之后。
- `recovery-checkpoint.ts`：`OutputCheckpoint`（已验证前缀、草稿、`failureScope`、`resumeAt`）挂到助手消息的 `bangumi_output_checkpoint` 诊断上；只保存已验证块与待修复对象，不复制思考、签名、原始线路或凭据。
- `recovery-loadout.ts`：把恢复能力分成**业务执行**与**宿主展示**两类；恢复只保存/限制/恢复执行域，展示集合始终取 Pi 当前 active 值。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/output/recovery/recovery.ts` | 恢复主循环、错误分类入口、预算与终止 | 改恢复策略 |
| `bangumi/src/output/recovery/recovery-checkpoint.ts` | `FailureScope`（envelope / part / json / transport / capacity / host）、`attachOutputCheckpoint` | 改检查点内容 |
| `bangumi/src/output/recovery/recovery-loadout.ts` | 执行域与展示域的分域恢复 | 改恢复能恢复什么 |

## 规则

**1. 已发布前缀不能重写。**

- **规则**：恢复只在已完成前缀之后续写；重试与重准备同内容不重复追加；耗尽时保留前缀并如实说明未完整生成。
- **为什么**：用户已经看到的内容若被改写，界面会整段闪回，且历史与正文出现两个版本。
- **后果**：一次恢复把用户读过的段落换掉，事后无法判断哪版是真的。

**2. 恢复旧快照不能覆盖后来加载的组件集合。**

- **规则**：`recovery-loadout.ts` 的展示集合按精确注册角色从 Pi **当前** active 集合取得；原生只读重规划限原许可读集；fatal / unknown 禁止业务执行。
- **为什么**：旧快照里的组件集合可能小于当前，恢复它等于把已经具备的展示能力撤掉。
- **后果**：恢复之后模型突然「不能渲染刚才还能渲染的组件」。

**3. 恢复失败也要留诊断。**

- **规则**：可恢复错误投影成 `source: host` 的独立思考过程，原诊断仍留在会话与 trace；失败报告只允许文字后缀，不能借失败恢复追加或替换组件。
- **为什么**：把错误藏起来，用户只会看到「回答突然停了」。
- **后果**：无从判断是模型的问题还是宿主恢复的问题。

**4. 恢复与展示纠参共享 Pi 剩余重试预算。**

- **规则**：`presentation-arguments.ts` 的纠参与业务恢复共用同一份预算；共用 `tool_call` 与顶层 guard 阻断嵌套 SDK 旁路。
- **为什么**：各算各的预算会让总重试次数失控，且可能绕开顶层授权。
- **后果**：一次故障触发多轮重试，撞上游限流。

## 边界

不覆盖：内容解码与容量（[content](../content/index.md)）、组件发布（[presentation](../presentation/index.md)）、轮次完成判定（`agent/runtime/turn.ts`）、读失败重规划（`mcp/tools/read/lib/read-recovery.ts`）。
