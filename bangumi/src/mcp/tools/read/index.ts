/**
 * 只读查询与恢复入口
 *
 * 职责：聚合 read/ 下各文件的公开面，作为该子域唯一的跨层出口。
 * 边界：只 re-export，不含逻辑；子域内部文件之间仍直接相互引用，避免 barrel 在成环目录间放大初始化顺序风险。
 */

export * from '../../contract/read/account-read.js';
export * from '../../contract/read/browse-date.js';
export * from '../../contract/read/collection-query-input.js';
export * from '../../contract/read/collection-query.js';
export * from './lib/collection-reader.js';
export * from '../../contract/read/continuation-contract.js';
export * from '../../contract/read/episode-progress.js';
export * from '../../contract/read/read-context.js';
export * from '../../contract/read/read-recovery.js';
export * from './lib/read-routing.js';
