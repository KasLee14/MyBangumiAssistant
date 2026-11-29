/**
 * 候选漏斗入口
 *
 * 职责：聚合 candidate/ 下各文件的公开面，作为该子域唯一的跨层出口。
 * 边界：只 re-export，不含逻辑；子域内部文件之间仍直接相互引用，避免 barrel 在成环目录间放大初始化顺序风险。
 */

export * from './candidate-contract.js';
export * from './candidate-output-contract.js';
export * from './candidate-output.js';
export * from './candidate-presentation-contract.js';
export * from './candidate-presentation.js';
export * from './candidate-query.js';
export * from './candidate-readers.js';
export * from './candidate-store.js';
export * from './person-candidates.js';
