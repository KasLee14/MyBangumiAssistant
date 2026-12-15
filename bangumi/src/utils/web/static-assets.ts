import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import { extname, normalize, resolve, sep } from 'node:path';

import { SECURITY_HEADERS, sendText } from './http-response.js';

/** 只列前端产物会用到的扩展名；未登记的类型一律当「没有这个文件」。 */
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

export interface StaticAssets {
  /**
   * 静态资源；返回值表示「是否已经响应」，调用方据此决定还要不要试 SPA 兜底。
   *
   * `fallbackToIndex` 为真时，**只有请求路径没有扩展名**才回落到 `index.html`。这是前端
   * History 路由（`/`、`/lab`、以及任何打错的页面地址）需要的 SPA 兜底：那些地址不是磁盘上
   * 的文件，不兜底就是 404，深链与刷新全部失效。带扩展名的路径（`/nope.js`、`/assets/...`）
   * **不兜底**——它们是资源请求，拿 HTML 冒充资源会把「文件不见了」伪装成「页面正常」，
   * 浏览器只会报一个语法错误，排查方向会被带偏。
   */
  serve(res: ServerResponse, pathname: string, fallbackToIndex?: boolean): Promise<boolean>;
}

/**
 * 把 `assetsDir` 变成一个只能读它自己目录内文件的静态资源服务。
 *
 * 路径校验两道：`normalize` 折叠 `..`，再比对解析结果必须仍以 `assetsDir + sep` 开头；
 * 任何落到目录外的请求都按 404 处理，不暴露真实路径。
 */
export function createStaticAssets(assetsDir: string): StaticAssets {
  /**
   * 命中一个真实文件就发送它；返回 false 表示「这个路径没有对应文件」。
   *
   * `cache-control` 对**所有 `.html`** 都是 `no-store`：HTML 引用带内容哈希的 assets，
   * HTML 一旦进缓存（哪怕只有原来的 1 小时），改完前端后刷新拿到的仍是旧 HTML + 旧 assets，
   * 看起来就像「改动没生效」。实测踩过：只豁免 `index.html` 时，另外一个 HTML 入口落进
   * `max-age` 分支，组件库文档页长时间显示旧的示例数据（封面地址改了、页面上还是旧地址），
   * 排查方向会被完全带偏。现在只剩一个 HTML 入口，这条规则照旧（含 SPA 兜底发出的那份）。
   */
  const sendFile = async (res: ServerResponse, target: string): Promise<boolean> => {
    const type = MIME[extname(target).toLowerCase()];
    if (!type) return false;
    let info;
    try {
      info = await stat(target);
    } catch {
      return false;
    }
    if (!info.isFile()) return false;
    const html = extname(target).toLowerCase() === '.html';
    res.writeHead(200, {
      'content-type': type,
      'content-length': info.size,
      ...SECURITY_HEADERS,
      'cache-control': html ? 'no-store' : 'public, max-age=3600'
    });
    await new Promise<void>((finish, fail) => {
      const stream = createReadStream(target);
      stream.on('error', fail);
      stream.on('close', () => finish());
      stream.pipe(res);
    }).catch(() => {
      res.destroy();
    });
    return true;
  };

  const serve = async (
    res: ServerResponse,
    pathname: string,
    fallbackToIndex = false
  ): Promise<boolean> => {
    let relative: string;
    try {
      relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
    } catch {
      sendText(res, 400, '请求路径无效。');
      return true;
    }
    const target = resolve(assetsDir, normalize(relative));
    // `normalize` 已折叠 `..`，这里再挡一次前缀：解析结果必须仍落在静态目录内。
    if (!target.startsWith(assetsDir + sep)) {
      sendText(res, 404, '未找到资源。');
      return true;
    }
    if (await sendFile(res, target)) return true;
    if (fallbackToIndex && extname(relative) === '') {
      if (await sendFile(res, resolve(assetsDir, 'index.html'))) return true;
    }
    sendText(res, 404, '未找到静态资源；请先在 web/ 下运行 npm run build。');
    return true;
  };

  return { serve };
}
