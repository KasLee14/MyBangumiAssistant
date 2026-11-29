/**
 * 候选漏斗入口
 *
 * 职责：聚合 candidate/ 下各文件的公开面，作为该子域唯一的跨层出口。
 * 边界：只 re-export，不含逻辑；子域内部文件之间仍直接相互引用，避免 barrel 在成环目录间放大初始化顺序风险。
 */

export * from '../../contract/candidate/candidate-contract.js';
export * from '../../contract/candidate/candidate-output-contract.js';
export * from './lib/candidate-output.js';
export * from '../../contract/candidate/candidate-presentation-contract.js';
export * from './lib/candidate-presentation.js';
export * from '../../contract/candidate/candidate-query.js';
export * from './lib/candidate-readers.js';
export * from '../../contract/candidate/candidate-store.js';
export * from '../../contract/candidate/person-candidates.js';
