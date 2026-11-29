import { correlatedDiagnostic, type ErrorDiagnostic } from '../support/error-diagnostic.js';
import { sanitizeErrorDiagnostic, safeError } from '../support/errors.js';

/**
 * 错误视图
 *
 * 职责：把宿主异常投影成浏览器可见的错误条目（错误码 + 文案 + 脱敏诊断）。
 * 边界：只依赖 `safeError` 的形状；不生成前端详情布局，也不含任何工具语义。
 */
export function exceptionErrorView(error: unknown): { text: string; diagnostic?: ErrorDiagnostic } {
  const safe = safeError(error);
  return { text: `${safe.code}：${safe.message}`, ...(safe.diagnostic ? { diagnostic: sanitizeErrorDiagnostic(correlatedDiagnostic(safe.diagnostic)) } : {}) };
}
