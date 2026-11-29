# login：账户登录与凭据

> 覆盖 `bangumi/src/login/` ｜ 核对 2026-11-29

## 功能介绍

Bangumi 账户登录与凭据落盘。流程：邮箱 → 密码 → 人机验证（Turnstile）→ `/p1/me` 核实 → 保存会话。

**仅 Windows**：凭据保护走 DPAPI（`windowsProtector` 调 `powershell.exe` + `Security.Cryptography.ProtectedData`），非 Windows 直接抛 `BGM_AUTH_PLATFORM`。

只保存**会话白名单**（`account-session.dpapi`：`accountId` / `username` / `sessionId` / `savedAt` / `expiresAt`）；邮箱、密码、验证码都不入库。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/login/index.ts` | 唯一导出面 | 域外引用 |
| `bangumi/src/login/login.ts` | 登录主流程（`login`），仅 Windows | 改登录步骤 |
| `bangumi/src/login/account-session.ts` | `AccountSessionStore`：DPAPI 加密 + 文件锁 + 临时文件 rename | 改凭据存储 |
| `bangumi/src/login/session.ts` | `activeSession`：过期即抛 `BGM_AUTH_EXPIRED`，不自动重登 | 判断本机是否有效登录 |
| `bangumi/src/login/transport.ts` | `AccountTransport`、`VERIFICATION_ORIGIN`、统一超时/取消边界、`SubmissionRejection` | 改登录请求与错误分类 |
| `bangumi/src/login/verification.ts` | 人机验证：回环随机端口 + 一次性路径的 Turnstile 回调 | 改验证流程 |
| `bangumi/src/login/prompt.ts` | `LoginInputComponent`：独立 Pi 输入组件，不用普通 editor 的撤销历史 | 改终端输入 |
| `bangumi/src/login/browser.ts` | `openDefaultBrowser`（rundll32 / open / xdg-open） | 改打开浏览器 |
| `bangumi/src/login/protected-credentials.ts` | `windowsProtector`：DPAPI 加密/解密，数据只经 stdin | 改凭据保护 |

## 规则

**1. 密码与验证码只走交互通道的隐藏输入，永不进入聊天或模型。**

- **规则**：`agent/extension/commands/login.ts` 的注释写明这一点；`prompt.ts` 用独立组件，避免 Pi 普通 editor 的撤销历史与 kill ring 留下明文。
- **为什么**：输入一旦进入编辑器历史，就可能被同一会话里的其他功能回读。
- **后果**：密码落到会话文件或 trace 里。

**2. 凭据只经 stdin 传给子进程。**

- **规则**：`protected-credentials.ts` 的 PowerShell 脚本从 `[Console]::In.ReadToEnd()` 读，命令行参数与错误输出都不带凭据。
- **为什么**：命令行参数在同一台机器上可被其他进程读到（进程列表）。
- **后果**：同机其它进程能直接拿到用户的会话。

**3. 过期就要求重新登录，不自动重登。**

- **规则**：`activeSession` 读到 `expiresAt <= Date.now()` 抛 `BGM_AUTH_EXPIRED`；不保存密码，也不自动重放业务请求。
- **为什么**：自动重登需要长期保存可解密的口令，等于把「一次性会话」变成「常驻凭据」。
- **后果**：用户的密码必须在磁盘上长期可还原。

**4. 登录失败的错误要能区分「认证」与「网络」。**

- **规则**：`transport.ts` 产出 `SubmissionRejection` 与结构化诊断；读失败重规划按认证类单独处理（见 `mcp/tools/read/read-recovery.ts`）。
- **为什么**：把 401 与超时混在一起，模型会让用户重试一个注定失败的登录。
- **后果**：用户在网络抖动时被要求重新输密码。

## 边界

不覆盖：浏览器侧的登录弹窗（`web/src/page/mainPage/components/dialog/`）、命令注册（`agent/extension/commands/login.ts`）、上游请求本身（[upstream](../mcp/tools/upstream/index.md) 复用 `AccountTransport`）。
