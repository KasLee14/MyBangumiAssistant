# utils：无业务基础设施

> 覆盖 `bangumi/src/utils/` ｜ 核对 2026-11-29

## 功能介绍

不含 Bangumi 业务的基础设施，分两组：

- **error/**：统一错误形状与结构化诊断——一次失败是什么码、落在哪个阶段、能不能归因。
- **text/**：离开进程或展示给用户的文本先过一遍——凭据脱敏、会话展示名截断。

这一层被 Pi 侧、Web 侧与数据域同时引用，所以它**不能反过来依赖任何业务目录**（已由 `scripts/check-structure.mjs` 第 7 项断言）。两组各自只有一个入口 `index.ts`：外部只认 `utils/error/index.js` 与 `utils/text/index.js`，唯一的例外是浏览器侧按类型直引 `error/diagnostic-types.js`（走入口会把 Ajv 带进 bundle）。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/error/index.ts` | 组入口：再导出 `errors.ts` 与 `diagnostic.ts` | 外部引用错误契约与诊断 |
| `bangumi/src/utils/error/errors.ts` | `AppError` / `SafeError` / `safeError`、`sanitizeErrorDiagnostic` | 加错误码、改对外错误形状 |
| `bangumi/src/utils/error/diagnostic.ts` | 结构化诊断：`ERROR_DIAGNOSTIC_SCHEMA`、`createErrorDiagnostic`、`isErrorDiagnostic`、`errorCauses`、`fallbackErrorDiagnostic`、`rememberErrorDebug` / `takeErrorDebug`、`assistantErrorDiagnostic` / `classifyProviderFailure` / `withAssistantDiagnostic`、`correlateDiagnostic` / `correlatedDiagnostic` | 改诊断字段、给某类失败补诊断 |
| `bangumi/src/utils/error/diagnostic-types.ts` | 纯数据契约：`ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES` / `ErrorDiagnostic` | 浏览器只引用类型时（`web/protocol.ts`） |
| `bangumi/src/utils/text/index.ts` | 组入口：再导出 `redact.ts` 与 `session-name.ts` | 外部引用脱敏与展示名 |
| `bangumi/src/utils/text/redact.ts` | `redact` / `credentialValues` / `registerCredentials`、`StreamingRedactor` | 加脱敏规则、登记本地凭据 |
| `bangumi/src/utils/text/session-name.ts` | 会话展示名：脱敏、控制字符清理、20 字截断（`sessionTitleText` / `sessionDisplayName`） | 改会话名显示 |

## 规则

**1. 错误码是契约，改它等于改协议。**

- **规则**：`AppError` 只携带对外稳定的 `code` 与 `message`；`safeError` 把未知异常归成 `INTERNAL_ERROR`、把 `AbortError` 归成 `CANCELLED`。新增错误码时同步 `diagnostic.ts` 的默认映射（origin / stage / recovery）。
- **为什么**：Web 端按码给中文摘要，前端也按码决定提示文案；诊断三要素决定一次失败能不能被归因。
- **后果**：改码不更新映射，用户会看到「内部执行失败」而不知道错在哪。

**2. 脱敏在出口做，不要指望调用方。**

- **规则**：`redact` / `credentialValues` 在写日志、写 SSE、构造诊断时统一调用；模型密钥通过 `registerCredentials` 登记后参与脱敏；流式输出用 `StreamingRedactor` 保留跨片段的凭据尾部。
- **为什么**：凭据可能出现在上游错误正文里；只在某一个调用点脱敏，换个入口就漏。
- **后果**：API Key 进入诊断、终端输出或前端。

**3. 诊断必须是固定 schema。**

- **规则**：`createErrorDiagnostic` 造出的对象先用 Ajv 校验 `ERROR_DIAGNOSTIC_SCHEMA` 再返回；`sanitizeErrorDiagnostic` 负责把诊断裁到安全字段。
- **为什么**：诊断同时进模型、日志与浏览器，形状一旦漂移，三处消费方都要跟着改。
- **后果**：不校验时，一个多余字段就能让前端诊断面板渲染失败。

**4. 展示名只做字符串处理。**

- **规则**：`session-name.ts` 不读文件、不持有状态，只做脱敏、控制字符清理与按 Unicode 字符截断。
- **为什么**：Pi 侧标题与 Web 侧会话列表共用同一份实现；放进任一业务域都会让另一侧反向依赖。
- **后果**：两份实现会漂移成两种截断规则，同一会话在两个地方显示不同名字。

## 分层与依赖

```
error/errors.ts ──► text/index.ts（redact）
error/diagnostic.ts ──► error/diagnostic-types.ts
text/session-name.ts ──► text/redact.ts
```

`error` 依赖 `text` 是单向的（诊断正文要脱敏），`text` 不依赖 `error`；两组都不依赖 `agent/`、`bangumi/`、`web/`、`launcher/`、`pi/`。

## 边界

不覆盖：业务错误分类（数据域在 [bangumi](../bangumi/index.md)）、代理发现（`bangumi/src/bangumi/proxy.ts`）、Pi 的导入门禁（`bangumi/scripts/check-pi-imports.mjs`）。
