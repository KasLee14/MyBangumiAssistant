/**
 * 诊断类型入口
 *
 * 职责：把跨端契约里的错误诊断类型与常量转出给宿主内部使用。
 * 边界：只有类型与常量，诊断的构造与校验在 diagnostic.ts。
 */
export { ERROR_ORIGINS, ERROR_STAGES, ERROR_RECOVERIES } from '@bgm/contract';
export type { DiagnosticIssue, DiagnosticCause, ErrorDiagnostic } from '@bgm/contract';
