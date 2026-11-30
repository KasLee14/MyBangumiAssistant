# error：错误形状与诊断

> 覆盖 `bangumi/src/utils/error/` ｜ 核对 2026-11-30

## 功能介绍

宿主对外只交一种错误形状，也只在收口处做一次脱敏：`AppError`（`code` + 中文 `message` + 可选诊断）、`safeError()`（把任意异常收敛成 `SafeError`）、结构化诊断（`ErrorDiagnostic` 与它的 JSON Schema）。浏览器看到的错误条目、宿主日志与诊断上报都从这一层出。

诊断是「给排障用的证据」，不是给模型或用户看的实现细节：字段白名单、长度上限、脱敏都在这里定。`diagnostic-types.ts` 单独存在，是因为浏览器侧只要类型与常量，不能把 `diagnostic.ts` 一起拖进来（那会拉入 Ajv 与本地 debug 缓冲）。

## 读法

1. 改对外错误码或错误文案 → `errors.ts` 的 `AppError` / `safeError`。
2. 给某类失败补诊断字段或分类 → `diagnostic.ts` 的 `createErrorDiagnostic` / `classifyProviderFailure` / `assistantErrorDiagnostic`。
3. 改诊断的字段白名单或长度上限 → `diagnostic.ts` 的 `ERROR_DIAGNOSTIC_SCHEMA`（`validate` 由它编译）。
4. 只在浏览器侧引用类型 → `diagnostic-types.ts`，不要引 `index.ts`。
5. 改脱敏规则不在这一层，去 [text](../text/index.md)。

## 索引

| 文件 | 它是什么 | 场景 |
|---|---|---|
| `bangumi/src/utils/error/index.ts` | 唯一运行时入口：再导出 `errors.ts` 与 `diagnostic.ts`；浏览器不引本文件 | 宿主内部引错误契约 |
| `bangumi/src/utils/error/errors.ts` | `AppError` / `SafeError` / `safeError`、`sanitizeErrorDiagnostic` | 加错误码、改对外错误形状 |
| `bangumi/src/utils/error/diagnostic.ts` | 结构化诊断：`ERROR_DIAGNOSTIC_SCHEMA`、`createErrorDiagnostic`、`isErrorDiagnostic`、`errorCauses`、`fallbackErrorDiagnostic`、`rememberErrorDebug` / `takeErrorDebug`、`assistantErrorDiagnostic` / `classifyProviderFailure` / `withAssistantDiagnostic`、`correlateDiagnostic` / `correlatedDiagnostic` | 改诊断字段、给某类失败补诊断 |
| `bangumi/src/utils/error/diagnostic-types.ts` | 转发 `@bgm/contract` 的纯数据契约：`ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES`、`DiagnosticIssue` / `DiagnosticCause` / `ErrorDiagnostic` | 浏览器只引用类型时 |

## 规范

**1. 对外只交一种错误形状。**

- **规则**：抛出 `AppError`（或数据域的 `BangumiError`），由 `safeError()` 统一收敛；不把原始异常、上游响应或堆栈直接交给模型与浏览器。
- **为什么**：错误形状一多，每个消费方都要自己判断「这是哪种错」，脱敏与文案也会各做一份。

**2. 诊断只装白名单字段，外发前再裁一刀。**

- **规则**：新字段先加进 `diagnostic.ts` 的 `evidenceKeys`，再进 `ERROR_DIAGNOSTIC_SCHEMA` 的 evidence 属性；对外前过 `sanitizeErrorDiagnostic`。
- **为什么**：诊断会进日志与 SSE，字段一旦开放就等于把上游报文与内部结构暴露出去。

**3. 浏览器只按类型引 `diagnostic-types.ts`。**

- **规则**：Web 侧需要诊断类型时引 `./diagnostic-types.js`，不引 `index.ts`，也不引 `diagnostic.ts`。
- **为什么**：`diagnostic.ts` 会拉入 Ajv 与本地 debug 缓冲，浏览器包不该为几个类型付这份体积。

**4. 诊断词表归跨端契约包。**

- **规则**：`ERROR_ORIGINS` / `ERROR_STAGES` / `ERROR_RECOVERIES` 只在 `packages/contract/src/error.ts` 加值，本域只转发。
- **为什么**：前端也按同一组词表分类展示，词表分裂会让同一错误在两端落到不同分类。

**5. 这一层不感知 Pi、Web 与数据域。**

- **规则**：错误域不 import `utils/web`、`utils/launcher`、`src/tools`；跨端类型从 `@bgm/contract` 取。
- **为什么**：它是所有域的收口层，反向依赖会立刻形成环。

## 边界

不覆盖：脱敏实现（[text](../text/index.md)）；SSE 与 HTTP 响应格式（[web](../web/index.md)）；上游错误码映射（[bangumi](../bangumi/index.md)）；前端错误条目布局（`web/src/**`）。
