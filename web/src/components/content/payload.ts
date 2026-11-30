/**
 * 载荷读取原语
 *
 * 职责：提供字段收窄、图片白名单、降级记录与子项读取。
 * 边界：不含 kind 知识，降级策略在各组件。
 */
/** 一次读取的上下文 */
export interface Reading {
  /** 块类型 */
  readonly kind: string;
  /** 记一次降级 */
  miss(field: string, reason: string): void;
}

/** 已告警的消息 */
const warned = new Set<string>();

/** 输出开发期告警 */
export function warnPayload(kind: string, field: string, reason: string): void {
  const message = `[content] ${kind} 的载荷字段 ${field} ${reason}，已按降级策略处理。`;
  if (warned.has(message)) return;
  warned.add(message);
  console.warn(message);
}

/** 创建一个读取上下文 */
export function reading(kind: string): Reading {
  return { kind, miss: (field, reason) => { warnPayload(kind, field, reason); } };
}

/** 带字段前缀的上下文 */
export function scoped(r: Reading, prefix: string): Reading {
  return { kind: r.kind, miss: (field, reason) => { r.miss(`${prefix}.${field}`, reason); } };
}

/** 判断是否为普通对象 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 收窄为对象，失败返回 null */
export function asRecord(r: Reading, value: unknown): Record<string, unknown> | null {
  if (isRecord(value)) return value;
  r.miss('载荷', '不是一个对象');
  return null;
}

/** 必填文本 */
export function readText(r: Reading, value: unknown, field: string, fallback = ''): string {
  if (typeof value === 'string') return value;
  r.miss(field, value === undefined ? '缺失' : '不是字符串');
  return fallback;
}

/** 可选文本 */
export function readMaybeText(r: Reading, value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string') return value;
  r.miss(field, '不是字符串');
  return undefined;
}

/** 可选数字 */
export function readNumber(r: Reading, value: unknown, field: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  r.miss(field, '不是有限数字');
  return undefined;
}

/** 必填布尔 */
export function readFlag(r: Reading, value: unknown, field: string, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (value !== undefined) r.miss(field, '不是布尔值');
  return fallback;
}

/** 枚举，越界回落 */
export function readChoice<T extends string>(
  r: Reading, value: unknown, field: string, allowed: readonly T[], fallback: T,
): T {
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as T;
  if (value !== undefined) r.miss(field, `不是 ${allowed.join(' / ')} 之一`);
  return fallback;
}

/** 可缺省枚举 */
export function readMaybeChoice<T extends string>(
  r: Reading, value: unknown, field: string, allowed: readonly T[],
): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && (allowed as readonly string[]).includes(value)) return value as T;
  r.miss(field, `不是 ${allowed.join(' / ')} 之一`);
  return undefined;
}

/** 校验 http(s) 绝对地址 */
export function readLink(r: Reading, value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) return value;
  r.miss(field, '不是 http(s) 绝对地址');
  return undefined;
}

/** 允许加载的 Bangumi 图片主机 */
const IMAGE_HOSTS = ['lain.bgm.tv', 'bgm.tv', 'bangumi.tv'];

/** 校验 Bangumi 图片地址 */
export function readImage(r: Reading, value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') { r.miss(field, '不是字符串'); return undefined; }
  let url: URL;
  try { url = new URL(value); } catch { r.miss(field, '不是合法地址'); return undefined; }
  if (url.protocol !== 'https:') {
    r.miss(field, '不是 https 地址');
    return undefined;
  }
  const host = url.hostname.toLowerCase();
  if (!IMAGE_HOSTS.some(item => host === item || host.endsWith(`.${item}`))) {
    r.miss(field, '不是 Bangumi 图片域名');
    return undefined;
  }
  return value;
}

/** 字符串数组 */
export function readTextList(r: Reading, value: unknown, field: string): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    r.miss(field, '不是数组');
    return undefined;
  }
  const out: string[] = [];
  value.forEach((entry, index) => {
    if (typeof entry === 'string') out.push(entry);
    else r.miss(`${field}[${index}]`, '不是字符串');
  });
  return out;
}

/** 子项读法 */
export type ItemReader<T> = (raw: Record<string, unknown>, r: Reading) => T | null;

/** 数组字段 */
export function readList<T>(
  r: Reading, value: unknown, field: string, read: ItemReader<T>,
): T[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    r.miss(field, '不是数组');
    return undefined;
  }
  const out: T[] = [];
  const path = field === '' ? '' : field;
  value.forEach((entry, index) => {
    const at = path === '' ? `[${index}]` : `${path}[${index}]`;
    if (!isRecord(entry)) {
      r.miss(at, '不是一个对象');
      return;
    }
    const item = read(entry, scoped(r, at));
    if (item !== null) out.push(item);
  });
  return out;
}

/** 对象字段 */
export function readObject(
  r: Reading, value: unknown, field: string,
): Record<string, unknown> | undefined {
  if (value === undefined) return undefined;
  if (isRecord(value)) return value;
  r.miss(field, '不是一个对象');
  return undefined;
}
