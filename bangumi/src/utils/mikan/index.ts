/**
 * 蜜柑数据域入口
 *
 * 职责：搜索客户端、解析器与类型的公共出口。
 * 边界：不依赖工具与 Web；HTTP 与解析各自独立。
 */
export { searchMikan } from './client.js';
export { parseSearchHtml } from './parse.js';
export type { MikanBangumi, MikanRelease, MikanSearchResult } from './types.js';
