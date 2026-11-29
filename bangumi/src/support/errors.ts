/**
 * 宿主错误与凭据脱敏
 *
 * 职责：对外唯一的错误契约与脱敏工具：错误码、消息、诊断正文与凭据裁剪。
 * 边界：诊断正文的构造在 error-diagnostic.ts；这里不感知 Pi、Web 与数据域。
 */
import { fallbackErrorDiagnostic, type ErrorDiagnostic } from './error-diagnostic.js';

/** 宿主统一错误：只携带对外稳定的错误码与消息。 */
export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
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

const localSecrets = new Set<string>();

/** 本地凭据也参与模型、日志和终端的统一裁剪，原值不进入配置或会话。 */
export function registerCredentials(values: readonly string[]): void {
  for (const value of values) if (value) localSecrets.add(value);
}

export function redact(text: string, secrets: readonly string[] = []): string {
  let result = text;
  for (const secret of secrets) {
    if (secret) {
      result = result.split(secret).join('[REDACTED]');
      result = result.split(JSON.stringify(secret).slice(1, -1)).join('[REDACTED]');
    }
  }
  return result
    .replace(/\bBearer\s+[^\s"']+/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk-[a-zA-Z0-9_-]{8,})\b/g, '[REDACTED]')
    .replace(/((?:chiiNextSessionID|chii_auth|chii_sid|chii_sec_id|cf_clearance)=)[^\s;"']+/gi, '$1[REDACTED]')
    .replace(/([?&]gh=)[^\s&"']+/gi, '$1[REDACTED]');
}

/** 保留可能跨流式片段的凭据尾部，避免逐片段脱敏漏掉完整值。 */
export class StreamingRedactor {
  private pending = '';
  private readonly reserve: number;
  constructor(private readonly secrets: readonly string[]) {
    this.reserve = Math.max(1, ...secrets.map((secret) => secret.length)) - 1;
  }
  push(chunk: string): string {
    this.pending += chunk;
    let cut = Math.max(0, this.pending.length - this.reserve);
    for (const secret of this.secrets) {
      if (!secret) continue;
      let index = this.pending.indexOf(secret);
      while (index >= 0 && index < cut) {
        if (index + secret.length > cut) {
          cut = index;
          break;
        }
        index = this.pending.indexOf(secret, index + secret.length);
      }
    }
    const output = redact(this.pending.slice(0, cut), this.secrets);
    this.pending = this.pending.slice(cut);
    return output;
  }
  finish(): string {
    const output = redact(this.pending, this.secrets);
    this.pending = '';
    return output;
  }
}

export function credentialValues(env: NodeJS.ProcessEnv = process.env): string[] {
  return [
    ...localSecrets,
    ...Object.entries(env)
      .filter(([name, value]) => value && /(TOKEN|API_KEY|PASSWORD|SECRET|COOKIE|SESSION_ID)/i.test(name))
      .map(([, value]) => value!),
  ];
}

/** 诊断正文进入模型、日志或终端前统一裁剪：长文本截断、凭据替换。 */
export function sanitizeErrorDiagnostic(diagnostic: ErrorDiagnostic): ErrorDiagnostic {
  const safe = structuredClone(diagnostic),
    secrets = credentialValues();
  // 本地随机关联ID不按正文脱敏，避免短凭据碰巧命中ID使关联契约失效。
  safe.issues = safe.issues.map((issue) => ({
    ...issue,
    path: redact(issue.path, secrets).slice(0, 300),
    message: redact(issue.message, secrets).slice(0, 300),
    ...(issue.expected === undefined ? {} : { expected: redact(issue.expected, secrets).slice(0, 300) }),
  }));
  safe.evidence = Object.fromEntries(
    Object.entries(safe.evidence).map(([key, value]) => [
      key,
      typeof value === 'string' ? redact(value, secrets).slice(0, 300) : value,
    ]),
  );
  safe.causes = safe.causes.map((cause) => ({
    name: redact(cause.name, secrets).slice(0, 100),
    ...(cause.code === undefined ? {} : { code: redact(cause.code, secrets).slice(0, 100) }),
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
  if (error instanceof AppError) return { code, message: redact(error.message, credentialValues()), diagnostic };
  return { code, message: '内部执行失败；返回的诊断包含错误ID和底层原因。', diagnostic };
}
