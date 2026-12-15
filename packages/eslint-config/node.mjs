/**
 * Node 配置
 *
 * 职责：TS 类型感知 + Node 全局。
 * 边界：宿主与 contract 共用；不引入浏览器或 Electron 全局。
 */
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import globals from 'globals';

import ts from './ts.mjs';

export default [
  ...ts,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      globals: { ...globals.node }
    },
    rules: {
      /** 宿主大量接口方法保持 async 签名、内部同步完成；这条规则会把契约实现判成错 */
      '@typescript-eslint/require-await': 'off',
      /** 字符串枚举与 Pi 的事件字面量联合比较是本项目的事件表写法，规则按跨枚举判 */
      '@typescript-eslint/no-unsafe-enum-comparison': 'off',
      /** 宿主以空串/0 作为回落条件是常见语义，`||` 是刻意选择而不是漏写 `??` */
      '@typescript-eslint/prefer-nullish-coalescing': 'off'
    }
  },
  eslintConfigPrettier
];
