import type { ServerResponse } from 'node:http';

/** 全部响应共用的安全头。 */
export const SECURITY_HEADERS: Record<string, string> = {
  // `img-src` 只放行 **Bangumi 图床**这一个域名，而不是整个 `https:`。
  // 内容组件的封面按协议确实必须是外域绝对地址（`web/src/components/content/validate.ts` 的
  // `checkUrl`），但图片请求是一条**无需脚本、无需点击**的单向外发通道：载荷里的 `image`
  // 由模型输出决定，敞开 `https:` 就等于让任意第三方域名拿到用户的出口 IP / UA，还可以被
  // 间接提示注入当成数据出口（把内容编码进图片 URL 即可外发）。收成单一域名后
  // `SubjectCards` / `Gallery` 的 Bangumi 封面照常显示，其它图床会静默回落成「无封面」。
  // 更早的 `'self' data:` 则连 Bangumi 封面都拦（浏览器在发起请求之前就拦掉，宿主侧无任何
  // 报错，只有浏览器控制台有 CSP violation）。
  'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://lain.bgm.tv; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'cross-origin-opener-policy': 'same-origin',
};

/** 发一个 JSON 响应；命令结果与错误都走它。 */
export function sendJson(res: ServerResponse, status: number, value: unknown): void {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-length': Buffer.byteLength(body), ...SECURITY_HEADERS });
  res.end(body);
}

/** 发一段纯文本响应；鉴权失败、静态资源缺失这类非命令结果用它。 */
export function sendText(res: ServerResponse, status: number, message: string): void {
  res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', ...SECURITY_HEADERS });
  res.end(message);
}
