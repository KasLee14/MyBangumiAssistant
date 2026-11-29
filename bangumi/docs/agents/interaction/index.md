# interaction：交互通道契约

> 覆盖 `bangumi/src/interaction/` ｜ 核对 2026-11-29

## 功能介绍

**只有真人在场才能做的两类交互**：写入确认与登录输入。这里只定义契约，不定义实现。

`InteractionChannel` 五个能力：`canConfirm` / `confirm` / `canLogin` / `login` / `notify`。实现有两处：

- 终端：`createTerminalChannel()`，条件是 `ctx.mode === 'tui' && ctx.hasUI`——把 print / json / rpc 挡在外面。
- Web：`WebInteractionChannel`，留在 `bangumi/src/web/session.ts`，与 `WebSession` 状态机一体。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/interaction/channel.ts` | `InteractionChannel` 契约与 `NoticeType` | 加一种交互能力 |
| `bangumi/src/interaction/terminal.ts` | 终端实现：沿用 Pi 原生写入预览与隐藏输入组件 | 改终端行为 |
| `bangumi/src/interaction/index.ts` | 出口（channel + terminal） | 域外引用 |

## 规则

**1. `canConfirm` 是写授权的第一道闸。**

- **规则**：`canConfirm` 为假时，写入链路抛 `AUTHORIZATION_REQUIRED`（「没有已连接的 Web 终端，未提交修改。」），不挂起等待。
- **为什么**：无人应答的挂起与「用户正在思考」无法区分；非交互入口若能确认，写授权就等于没有。
- **后果**：见 [写入链路](../mcp/tools/write/index.md) 规则 1。

**2. Web 实现不能搬出 `bangumi/src/web/session.ts`。**

- **规则**：`WebInteractionChannel` 与 `WebSession` 同文件；`interaction/` 只放契约与终端实现。
- **为什么**：搬出来会让 `interaction/` 依赖 `web/`，而 `web/` 又依赖 `interaction/`，直接成环；`index.ts` 的边界写明「搬出来会成环」。
- **后果**：环上初始化顺序不确定，症状随机。

**3. `interaction/` 不得依赖 `agent/`、`launcher/`、`web/`。**

- **规则**：它被这四个方向引用，反向即成环；`mcp/tools/write/lib/confirm.ts` 与 `login/prompt.ts` 留在各自业务目录，`terminal.ts` 只做接线。
- **为什么**：`check-structure.mjs` 会断言这条边界。
- **后果**：结构门禁报红；即便强行通过，也会在运行期出现循环初始化。

## 边界

不覆盖：终端确认组件的分页与默认拒绝（`mcp/tools/write/lib/confirm.ts`）、登录输入组件（`login/prompt.ts`）、Web 侧确认与登录的收发（`bangumi/src/web/session.ts`）。
