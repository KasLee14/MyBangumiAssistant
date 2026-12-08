/**
 * Electron 配置
 *
 * 职责：基础 JS 规则 + Electron 主进程所在的 Node 全局。
 * 边界：不启用 TS 类型感知；desktop 是纯 JS，没有 tsconfig。
 */
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import globals from 'globals';

import base from './base.mjs';

export default [
  ...base,
  {
    files: ['**/*.{js,cjs,mjs}'],
    languageOptions: {
      globals: { ...globals.node }
    }
  },
  eslintConfigPrettier
];
