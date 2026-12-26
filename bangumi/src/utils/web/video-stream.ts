/**
 * 本地视频响应
 *
 * 职责：处理浏览器探测、整段读取与单段字节范围请求。
 * 边界：文件由下载服务定位，连接断开即停止读取。
 */
import { open } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pipeline } from 'node:stream/promises';

import { SECURITY_HEADERS } from './http-response.js';

/** 解析单段、开放结尾和末尾字节范围 */
function rangeOf(header: string, size: number): [number, number] | null {
  const match = /^bytes=(\d*)-(\d*)$/iu.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  return start <= end ? [start, end] : null;
}

/** 从同一文件句柄读取长度和视频数据 */
export async function streamVideo(
  req: IncomingMessage,
  res: ServerResponse,
  source: { path: string; mime: string }
): Promise<void> {
  const file = await open(source.path, 'r');
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size === 0) throw new Error('视频不可用');
    const size = stat.size;
    const range = req.headers.range;
    const bounds = range === undefined ? ([0, size - 1] as const) : rangeOf(range, size);
    const headers = {
      ...SECURITY_HEADERS,
      'cross-origin-resource-policy': 'same-origin',
      'accept-ranges': 'bytes',
      'cache-control': 'no-store'
    };
    if (!bounds) {
      res.writeHead(416, { ...headers, 'content-range': 'bytes */' + size });
      res.end();
      return;
    }
    const [start, end] = bounds;
    res.writeHead(range === undefined ? 200 : 206, {
      ...headers,
      'content-type': source.mime,
      'content-length': end - start + 1,
      ...(range === undefined ? {} : { 'content-range': `bytes ${start}-${end}/${size}` })
    });
    if (req.method === 'HEAD') res.end();
    else await pipeline(file.createReadStream({ start, end }), res);
  } finally {
    await file.close();
  }
}
