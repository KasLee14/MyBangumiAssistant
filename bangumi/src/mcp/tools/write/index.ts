/**
 * 写入链路出口
 *
 * 职责：让交互层只依赖「确认组件」这一个入口，不直连内部文件。
 * 边界：只 re-export，不含逻辑；写入授权与执行仍全在 write-boundary。
 */
export { confirmWrite, type WriteConfirmOptions } from './lib/confirm.js';
