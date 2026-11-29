/**
 * 缓存资源契约与输出入口
 *
 * 职责：聚合 resource/ 下各文件的公开面，作为该子域唯一的跨层出口。
 * 边界：只 re-export，不含逻辑；子域内部文件之间仍直接相互引用，避免 barrel 在成环目录间放大初始化顺序风险。
 */

export * from '../../contract/resource/resource-contract.js';
export * from './lib/resource-decode.js';
export * from '../../contract/resource/resource-images.js';
export * from '../../contract/resource/resource-output.js';
export * from '../../contract/resource/resource-policy.js';
export * from '../../contract/resource/resource-schemas.js';
export * from './lib/resource-store.js';
