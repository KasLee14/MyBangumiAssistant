/**
 * 载荷读取原语
 *
 * 职责：提供一次读取的上下文与图片地址白名单校验。
 * 边界：不含 kind 知识，降级策略在各组件。
 */
/** 一次读取的上下文 */
export interface Reading {
  /** 块类型 */
  readonly kind: string;
  /** 记一次降级 */
  miss(field: string, reason: string): void;
}

/** 允许加载的 Bangumi 图片主机 */
const IMAGE_HOSTS = ['lain.bgm.tv', 'bgm.tv', 'bangumi.tv'];

/** 校验 Bangumi 图片地址 */
export function readImage(r: Reading, value: unknown, field: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    r.miss(field, '不是字符串');
    return undefined;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    r.miss(field, '不是合法地址');
    return undefined;
  }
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
