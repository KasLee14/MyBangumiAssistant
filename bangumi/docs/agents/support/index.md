# support：无业务基础设施

> 覆盖 `bangumi/src/support/` ｜ 核对 2026-11-29

## 功能介绍

不含 Bangumi 业务的基础设施：错误与诊断、JSON Schema 校验、媒体类型、代理、串行队列、提供方严格能力判定。这一层被几乎所有目录引用，所以它**不能反过来依赖业务目录**。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/support/errors.ts` | `AppError` 家族、`safeError`、`redact` / `credentialValues`、`sanitizeErrorDiagnostic`、`SubmissionError` / `SubmissionRejection`、`ReadDiagnosis` 的常量集合 | 加错误码、改脱敏 |
| `bangumi/src/support/error-diagnostic.ts` | 结构化诊断：`createErrorDiagnostic`、`correlateDiagnostic`、`errorCauses`、`rememberErrorDebug`、`takeErrorDebug` | 改诊断字段 |
| `bangumi/src/support/error-diagnostic-types.ts` | 纯数据契约：`ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES` / `ErrorDiagnostic` | 浏览器只引用类型时 |
| `bangumi/src/support/tool-schema.ts` | Ajv 封装：`compileSchema`、`schemaArguments`、`outputIssues`、`validateSchema` | 改参数校验 |
| `bangumi/src/support/bangumi.ts` | `MEDIA_TYPES` / `MEDIA_LABELS`、`object` / `positiveId` / `mediaType` | 改媒体类型与形状助手 |
| `bangumi/src/support/provider-tool-arguments.ts` | `toolModelSupportsStrict`、`normalizeStrictOptionalNulls`、`toolConstraintState` | 改严格采样判定 |
| `bangumi/src/support/proxy.ts` | `ProxyPolicy` / `proxyForUrl` / `policyFor` / `environmentProxy` / `windowsProxy` | 改代理解析 |
| `bangumi/src/support/proxy-controller.ts` | `discoverProxy`：显式参数 > 应用环境变量 > 标准环境变量 > Windows 系统代理 > 直连 | 改发现顺序 |
| `bangumi/src/support/proxy-dispatcher.ts` | `ProxyDispatchers`：按 URL 生成 undici dispatcher，直连也显式指定 | 改直连行为 |
| `bangumi/src/support/task-queue.ts` | `TaskQueue`：同一宿主的账户变更串行执行 | 改账户队列 |

## 规则

**1. 错误码是契约，改它等于改协议。**

- **规则**：错误码（`MCP_INVALID_RESULT`、`AUTHORIZATION_REQUIRED`、`WRITE_RECORD_INVALID`、`CONTENT_*`、`BGM_*` 等）被前端、恢复逻辑与 benchmark 同时匹配；新增要同时更新诊断映射。
- **为什么**：`error-view.ts` 按码给中文摘要，恢复逻辑按码分组（临时性/能力/认证）。改码不更新映射，用户会看到「未知错误」。
- **后果**：一次改名让某一类错误失去恢复路径，且测试（没有测试）抓不住。

**2. 脱敏在出口做，不要指望调用方。**

- **规则**：`redact` / `credentialValues` 在写日志、写 trace、构造诊断时统一调用；`sanitizeErrorDiagnostic` 负责把诊断裁到安全字段。
- **为什么**：凭据可能出现在上游错误正文里；只在某一个调用点脱敏，换个入口就漏。
- **后果**：Cookie 或密码进入 trace、诊断或前端。

**3. 代理必须显式给 dispatcher，直连也是。**

- **规则**：`ProxyDispatchers` 对 `null` 也返回 `Agent` 实例，不用 `undefined` 让 undici 回落到全局配置。
- **为什么**：环境变量或全局 agent 可能意外带上代理，导致「本机直连」实际走了代理。
- **后果**：用户以为在直连，流量却经过一个不可见的出口。

## 边界

不覆盖：业务错误分类（各域自己的错误码）、Pi 的 schema 工具（`pi/index.ts` 的 `makeStrictJsonSchema`）、代理开关的界面（`web/src/page/mainPage/components/dialog/ProxyDialog.tsx`）。
