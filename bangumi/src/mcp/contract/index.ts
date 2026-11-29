/**
 * MCP 域契约出口
 *
 * 职责：聚合跨域共享的类型、schema 与宿主信封（访问上下文、写入授权、批次与已核对快照、查询覆盖）。
 * 边界：只 re-export，不含逻辑；本目录不依赖任何 MCP 业务域，域外引用优先走这里。
 */
export * from './access-context.js';
export * from './batch-context.js';
export * from './prepared.js';
export * from './search-coverage.js';
export * from './write-guard.js';
