# mcp/tools/write：写入链路与安全边界

> 覆盖 `bangumi/src/mcp/tools/write/` ｜ 核对 2026-11-29

## 功能介绍

**全部写入的唯一入口**。模型只能调用一个写工具 `execute_write_batch`，每次提交**完整计划**——单项也提交一条 `operation`。14 个固定写工具（收藏、章节进度、目录编辑）被登记但**不出现在模型的工具列表**里，只由批量计划间接调用。

链路：

```
模型 → execute_write_batch（batch-write.ts）
  → createWriteBoundary（write-boundary.ts，1131 行）
      prepare / bind   冻结每个对象：before + after + guard
      reconcile        先核实同一范围是否还有未结案的旧写入，有则阻塞
      assertReady      ① 输入未变 ② channel.canConfirm ③ 有 Pi 事实记录 ④ 当前账户一致
      authorize        按 confirmation-policy.ts 决定是否弹确认；用深拷贝冻结授权范围
                       通过后发一个 permit（token → 冻结计划），模型拿不到 permit
      executeApproved  逐项执行，每项提交前再次 canConfirm 并重新核对输入
  → bridge/server.ts（stdio 子进程）writeGuard 校验 _meta 里的宿主 guard
  → service.ts → upstream/transport.ts（真实 HTTP）
  → 独立回读（write-verification.ts）→ status / actual / verification
```

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/mcp/tools/write/lib/batch-write.ts` | `execute_write_batch` 工具本体与 `BATCH_INPUT_SCHEMA` | 改批量入参形状 |
| `bangumi/src/mcp/tools/write/lib/write-boundary.ts` | **授权与执行边界**：`prepare` / `bind` / `reconcile` / `assertReady`(698) / `authorize`(705) / `executeApproved` / `beginBatch` / `finishApproved` | 改授权流程 |
| `bangumi/src/mcp/tools/write/lib/confirmation-policy.ts` | 要不要弹确认：固定写工具集合 + 两条理由 | 改确认政策 |
| `bangumi/src/mcp/tools/write/lib/write-preview.ts` | 中文业务文案与完整范围（`formatWritePreview` / `formatWriteItem`） | 改确认卡内容 |
| `bangumi/src/mcp/tools/write/lib/confirm.ts` | 终端确认组件（翻页查看、末页才能确认、Enter 未选中即取消） | 改终端确认交互 |
| `bangumi/src/mcp/tools/write/lib/write-stages.ts` | 复合操作的阶段拆分与回执合并（`mergeStageSubmission`） | 改多阶段写入 |
| `bangumi/src/mcp/tools/write/lib/write-recovery.ts` | 旧事实与冲突域（`pendingWriteFact` / `writeConflictKeys` / `allowedWriteSnapshot`） | 改未结案写入的判定 |
| `bangumi/src/mcp/tools/write/lib/write-verification.ts` | 独立回读口径（`isEpisodeWrite` / `ReadbackVerification`） | 改「生效」的判据 |
| `bangumi/src/mcp/tools/write/lib/write-rate-limit.ts` | 上游额度规则与等待 | 改限流 |
| `bangumi/src/mcp/tools/write/lib/write-journal.ts` | 追加式事实账本，拒绝凭据字段 | 改账本 |
| `bangumi/src/mcp/contract/write/submission.ts` | `SubmissionTracker`：每个网络阶段的真实投递事实 | 改回执分类 |
| `bangumi/src/mcp/tools/write/lib/batch-policy.ts` | `isBatchFatal`：整批停还是只跳过这一项 | 改失败处理 |
| `bangumi/src/mcp/tools/write/lib/batch-plan.ts` | 计划内依赖编号（负数目录引用） | 改依赖解析 |
| `bangumi/src/mcp/tools/write/lib/batch-display.ts` | CLI/TUI 的公开事实摘要 | 改终端显示 |
| `bangumi/src/mcp/tools/write/lib/service-write.ts` | 单个写工具在 service 侧的执行入口 | 改执行细节 |

## 规则

**1. 没有已连接的交互方就拒绝写入，不挂起等待。**

- **规则**：`WebInteractionChannel.canConfirm()` 是 `clients > 0 && session !== undefined`（第 232 行）；`requestConfirmation`（1236 行）在没有可用确认方时抛 `AUTHORIZATION_REQUIRED`；终端通道是 `ctx.mode === 'tui' && ctx.hasUI`，把 print / json / rpc 挡在外面。
- **为什么**：无人应答的挂起无法与「用户正在想」区分，最终会写到一个没人看过的范围上。
- **后果**：把待确认写入变成挂起，或让非交互入口取得写授权。

**2. 模型拿不到逐项写工具。**

- **规则**：`agent/extension/tools/mcp-read.ts` 只注册 `effect === 'read'`；底层 14 个写工具要求请求 `_meta` 带 `bangumi/guard`，缺失即 `AUTHORIZATION_REQUIRED`。
- **为什么**：拆成多个单项写调用就能绕过「一次完整计划一次授权」。
- **后果**：确认粒度失效，用户看到的范围与实际执行的范围不再一致。

**3. 一轮只能提交一个计划。**

- **规则**：`authorize` 用 `submittedGeneration` 拦住同一轮第二次提交，抛 `WRITE_PLAN_ALREADY_SUBMITTED`（710 行）；`input.generation` 在每次真实用户输入时递增。
- **为什么**：否则可以把大范围拆成多轮小计划，逐个绕过确认政策。
- **后果**：用户逐次确认若干个「看起来很小」的计划，合计改动远超预期。

**4. 确认政策只看固定能力，不解析自然语言风险。**

- **规则**：`writes` 集合必须与 `catalog` 里 `effect === 'write'` 的工具**逐项相等**，不等就在启动期 `throw`（第 14-16 行）；要求确认只有两条理由——「非章节操作超过一个」与「发布/修改作品短评」；**章节状态修改不计入批量审批数量**。
- **为什么**：政策若跟着模型自述走，模型说「这没关系」就能免确认。
- **后果**：政策与工具目录漂移，或凭模型自述决定要不要授权。

**5. 确认期间冻结授权范围。**

- **规则**：`authorize` 对 `target` / `args` / `guard` / `before` / `after` / `effects` / `baseline` 全部 `structuredClone`（713-716 行），之后以冻结副本为准；确认回执按 `id` 匹配，旧的确认卡不能确认新预览。
- **为什么**：确认之后参数被改，实际执行就超出用户看到并授权的范围。
- **后果**：确认卡显示 A，真正提交的是 B。

**6. 提交回执不是最终结果。**

- **规则**：`submission.ts` 记录每个网络阶段的投递事实（`acknowledged` / `rejected` / `unknown` / `not_attempted`）；`write-verification.ts` 另做宿主独立回读；**`value.verification` 才是结论**。
- **为什么**：上游 200 不等于数据已改；把回执当结果会误报成功或重复提交。
- **后果**：对已完成的写入再提交一次，或对失败的写入报告成功。

**7. 未知结果不重发，冲突域要隔离。**

- **规则**：`write-recovery.ts` 判断旧事实能否结案——实际值必须等于 `before` 或 `after`（多阶段中断时按字段递归组合）；`write-stages.ts` 逐项校验阶段回执与原计划一致，越界即 `MCP_INVALID_RESULT`；`batch-policy.ts` 的 `isBatchFatal` 决定整批停还是只跳过本项。
- **为什么**：结果未知时重发，会产生用户没要的第二次修改。
- **后果**：一次超时变成两笔写入，且第二笔可能覆盖用户期间手工改的内容。

**8. 额度等待在宿主，按网络阶段计数。**

- **规则**：`WRITE_RATE_RULES` 抄上游固定规则——Subject / Character / Person 15 次/5 分钟，Index / Episode 10 次/5 分钟，IndexEdit 15 次/5 分钟；`update_subject_collection` 的书籍进度与收藏字段共用 Subject 额度，所以 `writeRateRequests` 按网络阶段计数（`Number(fields) + Number(progress)`），`splitWriteStages` 先拆复合操作；启动时由 `restoreWriteRateLimits` 从账本重建。
- **为什么**：把两次网络写入当成一次额度，会被上游 429 拒绝。
- **后果**：批量进度更新到一半才撞限流，前半已生效、后半失败。

**9. 事实账本追加式，且不含凭据。**

- **规则**：`write-journal.ts` 走 `fsync` + `0o600`；`append` 遇到 `guard` / `permit` / `token` / `input` / `cookie` / `sessionId` 任一字段就抛 `WRITE_RECORD_INVALID`；读取时任何一行损坏都抛 `WRITE_JOURNAL_INVALID`，**不忽略未决修改**。
- **为什么**：账本会被跨聊天共享用来判断「有没有未结案写入」，混入凭据等于把 Cookie 写进磁盘。
- **后果**：凭据落盘；或损坏的账本被当成「没有未决写入」，导致重复提交。

**10. 终端确认默认拒绝，必须翻到末页。**

- **规则**：`WritePreviewComponent.canConfirm()` 要求 `viewedAll() && atEnd() && !completed` 且窗口足够（`width >= 20 && rows >= 6`）；`Enter` 在未选中确认项时等于取消。
- **为什么**：长预览被裁切后，用户实际没看到全文就授权了。
- **后果**：`Enter` 当成「默认 Yes」，长预览的末尾改动从未被人看过。

## 边界

不覆盖：确认卡在浏览器里的视觉与交互（`bangumi/src/web/session.ts` 的 `requestConfirmation`）；上游 HTTP 本身（[upstream](../../upstream/index.md)）；额度与账本的启动装配（`bangumi/src/launcher/setup/facilities.ts`）。

**验证口径**：不要用真实账户试错。改完跑 `npm run typecheck && npm run build`，再真实启动一次（启动期自检才会暴露），并用 `bangumi/benchmarks/` 的离线脚本对比 `bangumi/artifacts/` 里的 trace。
