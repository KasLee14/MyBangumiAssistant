/**
 * ESLint 基础配置
 *
 * 职责：四包共用的忽略项与 JS 推荐规则。
 * 边界：不含 TS 类型感知与框架规则，由上层入口叠加。
 */
import js from '@eslint/js';

/** 所有包都跳过的产物与依赖目录 */
export const ignores = ['**/node_modules/**', '**/dist/**', '**/dist-package/**'];

export default [{ ignores }, js.configs.recommended];
