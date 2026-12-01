# text：文本出口

> 覆盖 `bangumi/src/utils/text/` ｜ 核对 2026-11-30

## 功能介绍

三个叶子能力，都只做字符串处理、不做 I/O、不持有状态：

- **凭据脱敏**（`redact.ts`）：所有离开进程或展示给用户的文本都要过的裁剪工具——错误诊断、会话展示名、宿主日志与 SSE 共同消费，因此它不依赖 `error/` 与任何业务目录。它同时维护本地凭据集合（`registerCredentials`）与流式缓冲（`StreamingRedactor`），后者用于边下边裁的 SSE 文本。
- **会话展示名**（`session-name.ts`）：脱敏 + 控制字符清理 + 按 Unicode 字符截断到 20 字；Pi 侧标题注册（`bangumi/src/utils/agent/session/title.ts`）与 Web 侧会话列表（`bangumi/src/utils/web/session.ts`）共用。
- **提示词段渲染**（`prompt.ts`）：把 `{ tag, text }` 渲染成 `<tag>正文</tag>` 并校验标签名；`src/prompt` 拼系统提示词、`utils/agent` 的披露钩子拼工具契约都走它，避免两处各写一份标签拼接。

放在 `utils/text/` 的理由是让两侧都只依赖叶子域：错误域可以依赖它，它不依赖错误域；Web 与 agent 都从这里取，不各自实现一份截断。

## 读法

1. 要加一条脱敏规则（新的环境变量、新的密钥形态）→ `redact.ts` 的 `credentialValues` / `redact`。
2. 要处理流式文本的跨块凭据 → `redact.ts` 的 `StreamingRedactor`，不要自己拼字符串。
3. 要改会话名怎么显示 → `session-name.ts` 的 `sessionTitleText` / `sessionDisplayName`；上限常量是 `SESSION_TITLE_LIMIT`。
4. 外部只引 `index.ts`；域内文件互相直接引用。
5. 要改提示词标签的拼接方式（换行、校验规则）→ `prompt.ts` 的 `renderPromptSection` / `renderPromptSections`；文案与段顺序在 `src/prompt`。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/text/index.ts` | 唯一入口：再导出 `prompt.ts`、`redact.ts` 与 `session-name.ts` | 外部引用脱敏、展示名与段渲染 |
| `bangumi/src/utils/text/redact.ts` | `registerCredentials` / `credentialValues`（从环境变量收集凭据）、`redact`、`StreamingRedactor` | 加脱敏规则、登记本地凭据、处理流式文本 |
| `bangumi/src/utils/text/session-name.ts` | `SESSION_TITLE_LIMIT`（20）、`sessionTitleText`、`sessionDisplayName`：脱敏、控制字符清理、Unicode 截断 | 改会话名显示、改标题长度 |
| `bangumi/src/utils/text/prompt.ts` | `renderPromptSection` / `renderPromptSections`：校验标签名并按 `<tag>正文</tag>` 渲染，多段间空一行 | 改段渲染、排查标签拼错 |

## 规范

**1. 只做字符串处理。**

- **规则**：不读文件、不发请求、不持全局状态（本地凭据集合是唯一例外，由 `registerCredentials` 写入）。
- **为什么**：它被错误域、Web 与 agent 三处引用；带 I/O 后，任何一处引它都会顺带引入副作用与初始化顺序问题。

**2. 叶子域，不依赖任何业务目录。**

- **规则**：`text` 不 import `bangumi`、`agent`、`web`、`launcher`、`error`、`contract`；`error` 反向依赖它是允许的。提示词渲染因此只认 `{ tag, text }` 结构，不从契约层取类型。
- **为什么**：脱敏是「所有文本的最后一道」；它一旦依赖业务域，就会在错误路径上拉进半张依赖图。

**3. 脱敏覆盖所有外发文本，不只模型输入。**

- **规则**：诊断、日志、SSE、会话展示名在离开进程前都过 `redact`；新增长期凭据时在 `credentialValues` 里登记。
- **为什么**：漏一处就等于把密钥写进日志或浏览器；这类泄露没有回滚办法。

**4. 截断按 Unicode 字符，不按字节或 UTF-16 单元。**

- **规则**：`sessionTitleText` 用展开运算符切字符再拼接；上限只有一个来源 `SESSION_TITLE_LIMIT`。
- **为什么**：按字节切会把中文与 emoji 切成半个码点；上限写两份会让 Pi 侧标题与 Web 侧列表显示不同长度。

## 边界

不覆盖：错误形状与诊断构造（[error](../error/index.md)）；会话标题的生成时机与模型调用（[agent](../agent/index.md)）；SSE 下发（[web](../web/index.md)）。
