/**
 * 宿主错误契约
 *
 * 位置：对外唯一的错误形状（code / message / 诊断正文），并负责把诊断裁到安全字段。
 * 边界：诊断正文的构造在 `diagnostic.ts`，脱敏实现在 `../text/redact.ts`；
 * 这里不感知 Pi、Web 与数据域。
 */
import { credentialValues, redact } from '../text/index.js';
import { fallbackErrorDiagnostic, type ErrorDiagnostic } from './diagnostic.js';

/** 宿主统一错误：只携带对外稳定的错误码与消息。 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** 对外暴露的错误形状：最小信息，不含访问上下文与写回执。 */
export interface SafeError {
  code: string;
  message: string;
  diagnostic: ErrorDiagnostic;
}

/** 诊断正文进入模型、日志或终端前统一裁剪：长文本截断、凭据替换。 */
export function sanitizeErrorDiagnostic(diagnostic: ErrorDiagnostic): ErrorDiagnostic {
  const safe = structuredClone(diagnostic),
    secrets = credentialValues();
  // 本地随机关联ID不按正文脱敏，避免短凭据碰巧命中ID使关联契约失效。
  safe.issues = safe.issues.map(issue => ({
    ...issue,
    path: redact(issue.path, secrets).slice(0, 300),
    message: redact(issue.message, secrets).slice(0, 300),
    ...(issue.expected === undefined
      ? {}
      : { expected: redact(issue.expected, secrets).slice(0, 300) })
  }));
  safe.evidence = Object.fromEntries(
    Object.entries(safe.evidence).map(([key, value]) => [
      key,
      typeof value === 'string' ? redact(value, secrets).slice(0, 300) : value
    ])
  );
  safe.causes = safe.causes.map(cause => ({
    name: redact(cause.name, secrets).slice(0, 100),
    ...(cause.code === undefined ? {} : { code: redact(cause.code, secrets).slice(0, 100) })
  }));
  return safe;
}

export function safeError(error: unknown): SafeError {
  const code =
    error instanceof AppError
      ? error.code
      : error instanceof Error && error.name === 'AbortError'
        ? 'CANCELLED'
        : 'INTERNAL_ERROR';
  const diagnostic = sanitizeErrorDiagnostic(fallbackErrorDiagnostic(error, code));
  if (code === 'CANCELLED') return { code, message: '操作已取消。', diagnostic };
  if (error instanceof AppError)
    return { code, message: redact(error.message, credentialValues()), diagnostic };
  return { code, message: '内部执行失败；返回的诊断包含错误ID和底层原因。', diagnostic };
}
