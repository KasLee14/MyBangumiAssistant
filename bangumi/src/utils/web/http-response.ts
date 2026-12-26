import type { ServerResponse } from 'node:http';

/** 全部响应共用的安全头。 */
export const SECURITY_HEADERS: Record<string, string> = {
  // `img-src` 只放行 **Bangumi 图床**域名，而不是整个 `https:`。
  // 内容组件的封面按协议确实必须是外域绝对地址，但图片请求是一条**无需脚本、无需点击**的
  // 单向外发通道：载荷里的 `image` 由模型输出决定，敞开 `https:` 就等于让任意第三方域名拿到
  // 用户的出口 IP / UA。收成 Bangumi 域名后 `SubjectCards` / `Gallery` 的封面照常显示，
  // 其它图床会被 `payload.ts` 的 `readImage` 丢弃并回落成「无封面」。
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://lain.bgm.tv https://bgm.tv https://*.bgm.tv https://bangumi.tv https://*.bangumi.tv; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin'
};

/** 发一个 JSON 响应；命令结果与错误都走它。 */
export function sendJson(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
    ...SECURITY_HEADERS
  });
  res.end(body);
}

/** 发一段纯文本响应；鉴权失败、静态资源缺失这类非命令结果用它。 */
export function sendText(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    ...SECURITY_HEADERS
  });
  res.end(message);
}

/** 发一张 PNG；视觉回归的截图与差异图走它。 */
export function sendPng(res: ServerResponse, bytes: Buffer): void {
  res.writeHead(200, {
    'content-type': 'image/png',
    'cache-control': 'no-store',
    'content-length': bytes.length,
    ...SECURITY_HEADERS
  });
  res.end(bytes);
}
