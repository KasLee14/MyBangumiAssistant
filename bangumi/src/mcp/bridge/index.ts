/**
 * 本地 MCP 服务与客户端桥接入口
 *
 * 职责：聚合 bridge/ 下各文件的公开面，作为该子域唯一的跨层出口。
 * 边界：只 re-export，不含逻辑；子域内部文件之间仍直接相互引用，避免 barrel 在成环目录间放大初始化顺序风险。
 */

export * from './client.js';
export * from './model-projection.js';
export * from './pi-tools.js';
export * from './server.js';
