/**
 * Web 的 ESLint 入口
 *
 * 职责：把 React、浏览器与内联样式规则交给共享配置包。
 * 边界：具体规则不在这里维护，改 packages/eslint-config。
 */
import web from '@bgm/eslint-config/web';

export default web;
