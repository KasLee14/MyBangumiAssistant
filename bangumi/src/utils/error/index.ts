/**
 * utils/error 的唯一运行时入口：错误契约、结构化诊断与诊断 DTO 类型。
 *
 * 浏览器侧不引用本文件（会经 `diagnostic.ts` 拉入 Ajv 与本地 debug 缓冲），
 * 只按类型引用 `./diagnostic-types.js`，那条路径是纯数据契约。
 */
export * from './errors.js';
export * from './diagnostic.js';
