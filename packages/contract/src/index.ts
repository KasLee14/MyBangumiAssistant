/**
 * 跨端契约入口
 *
 * 职责：导出浏览器与宿主共用的视图类型、诊断类型与纯投影函数。
 * 边界：只导出类型与纯函数。
 */
export * from './api.js';
export * from './age.js';
export * from './downloads.js';
export * from './error.js';
export * from './labels.js';
export * from './message-blocks.js';
export * from './results.js';
export * from './scenarios.js';
export * from './show.js';
export type * from './eval.js';
export type * from './visual.js';
export type * from './interaction.js';
export type * from './protocol.js';
export * from './tool-family.js';
export * from './tool-results.js';
export * from './regression.js';
