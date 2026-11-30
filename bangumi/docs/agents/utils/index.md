# utils：宿主底层总览

> 覆盖 `bangumi/src/utils/` ｜ 核对 2026-11-30

## 功能介绍

工具面以外的全部宿主实现，按功能域分组：**每个域一个目录、一个 `index.ts`**，跨域只认入口。工具面在 `bangumi/src/tools/`，不在这一层——它由 `src/launcherMain.ts` 注入，`utils/` 任何文件都不得反向 import 它。

| 域 | 它是什么 | 什么时候进去 |
|---|---|---|
| `utils/launcher/` | 宿主编排：参数、数据目录、入口分派与释放 | 改启动参数、子命令、装配顺序 |
| `utils/agent/` | Pi 会话装配：扩展、运行时、会话标题 | 改模型请求、注册时机 |
| `utils/web/` | 浏览器服务端：投影、SSE、会话视图（跨端协议与块投影在 `@bgm/contract`） | 改 HTTP 命令、帧、工具视图 |
| `utils/bangumi/` | 只读数据域：客户端、代理、错误、归一与实体投影 | 改上游请求、错误码、字段投影 |
| `utils/contract/` | 跨域纯类型：工具声明、工具目录、呈现规格、注入契约 | 工具面与 Web 都需要同一种形状时 |
| `utils/generated/` | content 契约的宿主入口：再导出 `@bgm/contract/content`（zod schema、`CONTENT_SPECS`、`ContentKind` / `ContentProps` / `ContentBlock`、`contentGuidance()`）；生成物由根 `tools/gen-content.mjs` 写到契约包 | 查协议类型、排查工具参数、生成物过期 |
| `utils/error/` | 错误形状与结构化诊断 | 加错误码、改诊断字段 |
| `utils/text/` | 文本出口：凭据脱敏、会话展示名 | 加脱敏规则、改会话名显示 |

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/contract/tool.ts` | `ToolFamily` / `ToolPresentation`（含 `contentResult` / `contentKind` / `group`）/ `BangumiTool`（含 `terminate`）/ `ToolCatalog` / `HostCapability`：工具声明、目录与注入契约，工具面、装配与 Web 三方共用 | 加跨域工具契约 |
| `bangumi/src/utils/generated/index.ts` | 生成契约入口：再导出 `@bgm/contract/content`；生成物在 `packages/contract/src/content/index.ts`，由 `tools/gen-content.mjs` 生成，不手改 | 引用 content 契约、排查生成物 |
| `bangumi/src/utils/error/index.ts` | 组入口：再导出 `errors.ts` 与 `diagnostic.ts` | 外部引用错误契约与诊断 |
| `bangumi/src/utils/error/errors.ts` | `AppError` / `SafeError` / `safeError`、`sanitizeErrorDiagnostic` | 加错误码、改对外错误形状 |
| `bangumi/src/utils/error/diagnostic.ts` | 结构化诊断：`ERROR_DIAGNOSTIC_SCHEMA`、`createErrorDiagnostic`、`isErrorDiagnostic`、`errorCauses`、`fallbackErrorDiagnostic`、`rememberErrorDebug` / `takeErrorDebug`、`assistantErrorDiagnostic` / `classifyProviderFailure` / `withAssistantDiagnostic`、`correlateDiagnostic` / `correlatedDiagnostic` | 改诊断字段、给某类失败补诊断 |
| `bangumi/src/utils/error/diagnostic-types.ts` | 转发 `@bgm/contract` 的纯数据契约：`ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES` / `ErrorDiagnostic` | 浏览器只引用类型时（契约包） |
| `bangumi/src/utils/text/index.ts` | 组入口：再导出 `redact.ts` 与 `session-name.ts` | 外部引用脱敏与展示名 |
| `bangumi/src/utils/text/redact.ts` | `redact` / `credentialValues` / `registerCredentials`、`StreamingRedactor` | 加脱敏规则、登记本地凭据 |
| `bangumi/src/utils/text/session-name.ts` | 会话展示名：脱敏、控制字符清理、20 字截断（`sessionTitleText` / `sessionDisplayName`） | 改会话名显示 |

各业务域的详细索引在各自篇目：[launcher](../launcher/index.md)、[agent](../agent/index.md)、[web](../web/index.md)、[bangumi](../bangumi/index.md)。

## 规则

**1. 跨域只认 `index.ts`，域内文件互相直接引用。**

- **规则**：`utils/launcher/run/runtime.ts` 要用 agent 就 import `utils/agent/index.js`；不要在域外写 `../../agent/runtime/session.js`。
- **为什么**：域入口是这个域「对外承诺什么」的唯一表达；直达内部文件会让内部重构变成跨域改动。
- **后果**：改名内部文件时，报错会散落在别的域里。

**2. 依赖单向，叶子不反向。**

- **规则**：`launcher → {agent, web, contract, generated, error, text}`；`agent → {bangumi, contract, generated, error, text}`；`web → {bangumi, contract, generated, error, text, agent/runtime}`；`bangumi → {contract, error, text}`；`utils/contract` 与 `utils/generated` 都只依赖跨端契约包（`generated` 转发 `@bgm/contract/content`，后者只依赖 zod）；`error → text`；`text` 不依赖业务域。
- **为什么**：这条链是装配顺序的镜像；反向即成环，环上模块初始化顺序不确定。
- **后果**：症状随机、`tsc` 未必报错，排障要读初始化顺序。

**3. 新功能要么进已有域，要么新开一个带 `index.ts` 的域。**

- **规则**：不在 `utils/` 根平铺文件；新域必须有入口且有明确的一句话职责。
- **为什么**：`utils/` 已经装了七个域，根目录再散文件就退化成杂物袋，「底层不认识工具」这条边界也就没人守了。
- **后果**：平铺文件会被各处跨域直引，重构时无法收敛。

**4. 工具面不得出现在这一层。**

- **规则**：`utils/` 下不 import `src/tools`；需要工具事实时写成注入契约（`utils/contract/tool.ts`），由 `src/launcherMain.ts` 传进来。
- **为什么**：工具面是维护入口，底层持有工具就等于把工具重新埋回深链。
- **后果**：底层持有工具后，工具面重新被底层发现，改工具又要在深链里找。

## 边界

不覆盖：工具契约、实现与呈现（[tools](../tools/index.md)）、Pi 的对话循环与工具协议（归 Pi）、前端（`web/src/**`）。
