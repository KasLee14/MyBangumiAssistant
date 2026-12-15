/**
 * 工具面入口
 *
 * 位置：全宿主唯一维护面：模型看到的工具清单从这里取。
 * 边界：只做再导出；工具实现在 impl/read/ 与 impl/content/，清单在 lib/。
 */
export { BANGUMI_TOOLS } from './lib/catalog.js';
export { assertToolResultCoverage } from './lib/coverage.js';
